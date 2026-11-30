import * as THREE from 'three'

import { settings } from '../config.js'
import { morseTimeline } from '../game/morse.js'
import { impactDecision } from './carSoundModel.js'
import { noise, note, tone } from './synth.js'

/**
 * Every one-shot in doc 05 §3, synthesised, wired to the game's event bus:
 *
 *   impact ....... by \`sfx\` class -- metal ring, wood knock, paper swish,
 *                  plastic tick, brick thump, rubber boing, and the car's own
 *                  body. Whether it plays, how loud and at what pitch come
 *                  from the per-class table (settings.audio.impacts); the
 *                  pitch is random per hit. Faded and panned by distance
 *   collect ...... pentatonic chime climbing with the combo; golden = chord;
 *                  shuriken = a metallic "shing"
 *   stamp ........ ink thunk + crowd cheer      badge / rank .. sparkle arpeggio
 *   dash ......... countdown beeps, start, checkpoint blip, penalty buzz,
 *                  "submitted" fanfare
 *   minigames .... bulb dings, strike cheer, completion chime
 *   easter eggs .. Konami run-up, the beacon's Morse "10"
 *   horn ......... two-tone "dot-dot"
 *   opening ...... whoosh as the world rises, a low thump under the "10",
 *                  a soft knock per title letter, the cart's horn, and a
 *                  blip for the reduced-motion fade (doc 16 V6)
 *   pointer ...... a short soft tick when the mouse (or keyboard focus) lands on
 *                  something clickable, at most one per \`pointer.tickGap\` s; a
 *                  low pop for a prop nudge (doc 16 V7). A click itself is heard
 *                  as whatever it opens (the station chime)
 *
 * Each sound is one voice (a gain node every part of it goes into); at
 * most \`settings.audio.maxVoices\` play at once and the rest are dropped.
 */
const C5 = 523.25
const PENTATONIC = [0, 2, 4, 7, 9]

export function createSounds({ ctx, bus, noiseBuffers, voices, vehicle, camera }) {
  const { white, brown } = noiseBuffers
  const right = new THREE.Vector3()
  const toSound = new THREE.Vector3()

  /**
   * Play one sound. \`build(out, at)\` schedules its parts into \`out\` and
   * returns when the last ends. \`position\` (optional) fades and pans it
   * relative to the car.
   */
  function play(build, { gain = 1, position = null, delay = 0 } = {}) {
    let level = gain
    let pan = 0
    if (position) {
      toSound.subVectors(position, vehicle.position)
      const distance = toSound.length()
      if (distance > settings.audio.hearing) return false
      level *= 1 / (1 + distance / 10)
      right.setFromMatrixColumn(camera.matrixWorld, 0)
      pan = distance > 0.5 ? Math.max(-1, Math.min(1, toSound.dot(right) / distance)) : 0
    }
    const free = voices.take()
    if (!free) return false
    const out = ctx.createGain()
    out.gain.value = level
    let tail = out
    if (pan !== 0) {
      const panner = ctx.createStereoPanner()
      panner.pan.value = pan * 0.8
      out.connect(panner)
      tail = panner
    }
    tail.connect(bus)
    const at = ctx.currentTime + 0.005 + delay
    const end = build(out, at)
    setTimeout(() => {
      tail.disconnect()
      if (tail !== out) out.disconnect()
      free()
    }, (end - ctx.currentTime) * 1000 + 50)
    return true
  }

  // ---- impacts ----------------------------------------------------------------

  const IMPACTS = {
    metal: (out, at, s, r) => {
      const f = 520 * r
      let end = noise(ctx, out, { buffer: white, filter: 'highpass', freq: 3000, at, decay: 0.03, gain: 0.25 })
      for (const [ratio, level] of [[1, 0.22], [2.76, 0.12], [5.4, 0.07], [8.93, 0.04]]) {
        end = Math.max(end, tone(ctx, out, { freq: f * ratio, at, decay: 0.25 + 0.35 * s / ratio, gain: level }))
      }
      return end
    },
    wood: (out, at, s, r) => {
      tone(ctx, out, { freq: 190 * r, to: 150 * r, at, decay: 0.12, gain: 0.35 })
      return noise(ctx, out, { buffer: white, freq: 900 * r, q: 3, at, decay: 0.07, gain: 0.4 })
    },
    paper: (out, at, s, r) =>
      noise(ctx, out, { buffer: white, filter: 'highpass', freq: 2500 * r, to: 5000 * r, at, attack: 0.03, decay: 0.18 + 0.1 * s, gain: 0.25 }),
    plastic: (out, at, s, r) => {
      tone(ctx, out, { type: 'triangle', freq: 420 * r, at, decay: 0.06, gain: 0.2 })
      return noise(ctx, out, { buffer: white, freq: 1600 * r, q: 4, at, decay: 0.05, gain: 0.35 })
    },
    brick: (out, at, s, r) => {
      tone(ctx, out, { freq: 95 * r, to: 55 * r, at, decay: 0.2, gain: 0.45 })
      return noise(ctx, out, { buffer: brown, filter: 'lowpass', freq: 700 * r, at, decay: 0.22 + 0.1 * s, gain: 0.6 })
    },
    rubber: (out, at, s, r) =>
      tone(ctx, out, { type: 'triangle', freq: 170 * r, to: 85 * r, at, decay: 0.2, gain: 0.4 }),
    // The car's own body against a wall: a dull panel thump with a short rattle.
    car: (out, at, s, r) => {
      tone(ctx, out, { freq: 120 * r, to: 60 * r, at, decay: 0.16, gain: 0.5 })
      tone(ctx, out, { type: 'triangle', freq: 610 * r, at, decay: 0.09, gain: 0.08 })
      return noise(ctx, out, { buffer: brown, filter: 'lowpass', freq: 900 * r, at, decay: 0.14 + 0.1 * s, gain: 0.55 })
    },
  }

  const lastImpact = new Map()
  const impactStats = { played: 0, tooSoon: 0, tooSoft: 0, lastRate: 1, lastVolume: 0 }

  /**
   * An `impact` event from the game bus. `speed` is the speed change of the
   * hit, m/s; `withCar` with no prop is the car against the world. Returns
   * the table's { volume, rate }, or null when it was not played.
   */
  function impact({ position, sfx, strength, speed, withCar, prop }) {
    const kind = withCar && !prop ? 'car' : (IMPACTS[sfx] ? sfx : 'plastic')
    const row = settings.audio.impacts[kind] ?? settings.audio.impacts.plastic
    const v = speed ?? strength * settings.impacts.fullDeltaV
    const decision = impactDecision(kind, v, lastImpact, ctx.currentTime * 1000)
    if (!decision) {
      if (v > row.velocityMin) impactStats.tooSoon += 1
      else impactStats.tooSoft += 1
      return null
    }
    impactStats.lastRate = decision.rate
    impactStats.lastVolume = decision.volume
    const make = IMPACTS[kind]
    if (play((out, at) => make(out, at, strength, decision.rate), { gain: decision.volume, position })) impactStats.played += 1
    return decision
  }

  // ---- pickups and progress -----------------------------------------------------

  const bell = (out, at, freq, gain = 0.25, decay = 0.5) => {
    tone(ctx, out, { freq: freq * 2, at, decay: decay * 0.5, gain: gain * 0.3 })
    return tone(ctx, out, { freq, at, decay, gain })
  }

  function collect({ kind, combo }) {
    // A Chronicles champion plate rings the golden dot's bell.
    if (kind === 'golden' || kind === 'champion') {
      play((out, at) => {
        let end = 0
        for (const [i, s] of [0, 4, 7, 12].entries()) end = Math.max(end, bell(out, at + i * 0.04, note(C5, s), 0.18, 0.9))
        return end
      })
    } else if (kind === 'shuriken') {
      play((out, at) => {
        noise(ctx, out, { buffer: white, filter: 'highpass', freq: 3000, to: 9000, at, attack: 0.04, decay: 0.25, gain: 0.25 })
        return tone(ctx, out, { freq: 1800, to: 3200, at, decay: 0.4, gain: 0.12 })
      })
    } else {
      // Dots climb the C-major pentatonic with the combo, two octaves at most.
      const step = Math.min(Math.max(combo, 1) - 1, 9)
      const semis = PENTATONIC[step % 5] + 12 * Math.floor(step / 5)
      play((out, at) => bell(out, at, note(C5, semis), 0.22, 0.45))
    }
  }

  function arpeggio(steps, { base = C5, gap = 0.07, type = 'triangle', gain = 0.16, decay = 0.35, delay = 0 } = {}) {
    play((out, at) => {
      let end = 0
      steps.forEach((s, i) => {
        end = Math.max(end, tone(ctx, out, { type, freq: note(base, s), at: at + i * gap, decay, gain }))
      })
      return end
    }, { delay })
  }

  /** A crowd: band-passed brown noise swelling, with a wobble for many voices. */
  const cheer = (out, at, seconds = 1.6, gain = 0.4) => {
    noise(ctx, out, { buffer: brown, freq: 900, q: 0.8, at, attack: 0.25, hold: seconds * 0.4, decay: seconds * 0.6, gain })
    return noise(ctx, out, { buffer: white, freq: 2400, q: 1.2, at: at + 0.05, attack: 0.3, hold: seconds * 0.3, decay: seconds * 0.6, gain: gain * 0.25 })
  }

  function stamp() {
    play((out, at) => {
      tone(ctx, out, { freq: 110, to: 45, at, decay: 0.25, gain: 0.5 })
      noise(ctx, out, { buffer: brown, filter: 'lowpass', freq: 500, at, decay: 0.15, gain: 0.6 })
      return cheer(out, at + 0.1)
    })
  }

  // ---- the Deadline Dash ----------------------------------------------------------

  function dash({ phase }) {
    if (phase === 'countdown') play((out, at) => tone(ctx, out, { type: 'square', freq: 660, at, hold: 0.08, decay: 0.08, gain: 0.08 }))
    else if (phase === 'start') play((out, at) => tone(ctx, out, { type: 'square', freq: 1320, at, hold: 0.25, decay: 0.15, gain: 0.08 }))
    else if (phase === 'checkpoint') arpeggio([7, 12], { gap: 0.08, gain: 0.14 })
    else if (phase === 'penalty') play((out, at) => tone(ctx, out, { type: 'sawtooth', freq: 110, at, hold: 0.18, decay: 0.1, gain: 0.08 }))
    else if (phase === 'finish') fanfare()
    else if (phase === 'cancel') arpeggio([7, 3, 0], { base: C5 / 2, gap: 0.1, gain: 0.1 })
  }

  /** "Submitted": a brassy C major run, then the chord held. */
  function fanfare(big = false) {
    play((out, at) => {
      const brass = (s, t, hold, gain = 0.1) =>
        tone(ctx, out, { type: 'sawtooth', freq: note(C5 / 2, s), at: at + t, attack: 0.03, hold, decay: 0.3, gain })
      ;[0, 4, 7].forEach((s, i) => brass(s, i * 0.12, 0.06))
      let end = 0
      for (const s of [0, 4, 7, 12]) end = Math.max(end, brass(s, 0.38, big ? 1.1 : 0.6, 0.07))
      if (big) end = Math.max(end, cheer(out, at + 0.3, 2.4, 0.35))
      return end
    })
  }

  // ---- the rest --------------------------------------------------------------------

  function horn() {
    // Two-tone "dot-dot": a major third, twice.
    play((out, at) => {
      let end = 0
      for (const t of [0, 0.2]) {
        for (const freq of [440, 554.37]) end = Math.max(end, tone(ctx, out, { type: 'square', freq, at: at + t, attack: 0.01, hold: 0.1, decay: 0.05, gain: 0.06 }))
      }
      return end
    })
  }

  // ---- the opening (doc 16 V6) ------------------------------------------------------

  function opening({ beat, gain = 1 }) {
    if (beat === 'whoosh') {
      // Air rushing past: band-passed noise sweeping up, then down.
      play((out, at) => {
        noise(ctx, out, { buffer: white, freq: 280, to: 2400, q: 0.9, at, attack: 0.3, decay: 0.12, gain: 0.22 * gain })
        return noise(ctx, out, { buffer: white, freq: 2400, to: 320, q: 0.9, at: at + 0.32, attack: 0.02, decay: 0.38, gain: 0.16 * gain })
      })
    } else if (beat === 'ten-land') {
      // The stamp's thunk, a fifth lower and longer: something heavy lands.
      play((out, at) => {
        tone(ctx, out, { freq: 73, to: 30, at, decay: 0.5, gain: 0.7 })
        return noise(ctx, out, { buffer: brown, filter: 'lowpass', freq: 320, at, decay: 0.4, gain: 0.7 })
      })
    } else if (beat === 'letter-land') {
      play((out, at) => {
        tone(ctx, out, { freq: 196, to: 120, at, decay: 0.09, gain: 0.12 })
        return noise(ctx, out, { buffer: brown, filter: 'bandpass', freq: 700, q: 1.4, at, decay: 0.07, gain: 0.18 })
      })
    } else if (beat === 'horn') {
      horn()
    } else if (beat === 'blip') {
      play((out, at) => tone(ctx, out, { freq: 660, to: 990, at, decay: 0.12, gain: 0.07 }))
    }
  }

  // ---- hover and click in the world (doc 16 V7) --------------------------------------

  let lastTick = -Infinity
  function pointer({ type }) {
    if (type === 'hover') {
      const now = ctx.currentTime
      if (now - lastTick < settings.pointer.tickGap) return
      lastTick = now
      play((out, at) => tone(ctx, out, { freq: 1760, to: 1480, at, attack: 0.002, decay: 0.035, gain: 0.035 }))
    } else if (type === 'nudge') {
      play((out, at) => tone(ctx, out, { freq: 240, to: 150, at, decay: 0.08, gain: 0.08 }))
    }
  }

  function morse() {
    play((out, at) => {
      let t = 0
      let end = 0
      for (const [on, off] of morseTimeline()) {
        end = tone(ctx, out, { freq: 880, at: at + t, attack: 0.01, hold: on - 0.02, decay: 0.03, gain: 0.08 })
        t += on + off
      }
      return end
    })
  }
  // The light repeats the code twice (src/vfx); so does the sound.
  const morseLength = morseTimeline().reduce((sum, [on, off]) => sum + on + off, 0)

  return {
    play,
    impact,
    impactStats,
    horn,
    /** Subscribe to the game's events. */
    listen(events) {
      events.on('impact', impact)
      events.on('collect', collect)
      events.on('stamp', stamp)
      events.on('badge', () => arpeggio([0, 4, 7, 11, 14], { gap: 0.06, gain: 0.12, delay: 0.15 }))
      events.on('rank', () => arpeggio([0, 7, 12, 16, 19], { gap: 0.08, gain: 0.12, delay: 0.3 }))
      events.on('station-open', () => play((out, at) => tone(ctx, out, { freq: 880, to: 1320, at, decay: 0.08, gain: 0.08 })))
      events.on('dash', dash)
      events.on('minigame', ({ id, phase, lit }) => {
        if (id === 'idea_spark' && phase === 'progress') play((out, at) => bell(out, at, note(C5, PENTATONIC[(lit - 1) % 5] + 12), 0.15))
        else if (id === 'strike_a_win' && phase === 'confetti') play((out, at) => cheer(out, at, 2))
        else if (phase === 'complete') arpeggio([0, 4, 7, 12], { gap: 0.08, gain: 0.13 })
        else if (phase === 'fail') arpeggio([4, 0], { base: C5 / 2, gap: 0.15, gain: 0.1 })
      })
      events.on('easter-egg', ({ id }) => {
        if (id === 'konami') arpeggio([0, 2, 4, 5, 7, 9, 11, 12, 16, 19, 24], { gap: 0.05, gain: 0.1, type: 'square' })
        if (id === 'beacon_morse') {
          morse()
          setTimeout(morse, morseLength * 1000)
        }
      })
      events.on('finale', () => fanfare(true))
      events.on('opening', opening)
      events.on('pointer', pointer)
    },
  }
}
