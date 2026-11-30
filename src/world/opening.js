import * as THREE from 'three'

import { settings } from '../config.js'
import { t } from '../content/ui.js'

/**
 * The grand entry at the RFP Gate (doc 16 V6; beats, timings and the reasons for them in
 * docs/pursuit-arena/lookdev/V6/storyboard.md). It owns the timeline; the pieces it drives
 * already exist:
 *
 *   shading.reveal   the ring that raises the world out of the floor
 *   reveal           the gate's props: the golden "10" lands, then PURSUIT and ARENA fall
 *   cameraRig        the start pose, held, then one crane down to the gameplay angle
 *   vehicle          the cart, hidden at rest until it drops in; headlight blink
 *   signs            the floor label at the gate and the painted controls
 *   caption          an HTML line (aria-live) under everything
 *
 * Sound and dust listen for `opening` events on the game bus ({ beat, position, gain }):
 * whoosh, ten-land, letter-land, horn, blip; `done` when it is over (the mascots wait for it).
 *
 * Versions: 'full' the first time this browser sees it, 'short' (1.5 s) afterwards,
 * 'reduced' under reduced motion (a fade, nothing moves). `?opening=full|short|reduced`
 * forces one (QA and the lookdev harness).
 *
 * Input: nothing reaches the car until control is live; any key, click or tap before
 * then skips to the end state, and that press does not also drive. Driving input after
 * live cancels whatever is still moving (crane, drops).
 */
const SEEN_KEY = 'pursuit-arena/opening-seen'

/** Which version this visit gets (decided at boot: the camera waits at the full version's start pose). */
export function openingMode({ reducedMotion = false } = {}) {
  const forced = new URLSearchParams(window.location.search).get('opening')
  if (['full', 'short', 'reduced'].includes(forced)) return forced
  return reducedMotion ? 'reduced' : readSeen() ? 'short' : 'full'
}

export function createOpening({
  mode, cameraRig, reveal, shading, origin, props, vehicle, shadowBlob, events, signs, caption, veil,
  isTouch = () => false, controlsAt,
}) {
  let playing = false
  let time = 0
  let live = false
  let liveAt = null
  let skipped = false
  let cartDropped = false
  let cartAirborne = false
  let cartLandedAt = null
  let blinkStep = 0
  let horned = false
  let craned = false
  let holdUntilIdle = false
  let controlsShown = false
  let controlsGone = false
  let done = false
  /** When to put the gate's title back to sleep at home once more (see `resettle`). */
  let resettleAt = null
  const liveFrom = new THREE.Vector3()
  const beats = []

  /** Before Start: the camera waits at the start pose (full version only). */
  function prepare() {
    if (mode === 'full') cameraRig.holdIntro(settings.opening.full)
  }

  function emit(beat, extra = {}) {
    events.emit('opening', { beat, ...extra })
  }

  function hideCar(hidden) {
    vehicle.object3D.visible = !hidden
    shadowBlob.mesh.visible = !hidden
  }

  function play() {
    if (playing) return
    playing = true
    writeSeen()
    signs.hideLabel()
    const o = settings.opening
    // The cart waits, hidden and at rest on its spawn, so the camera has a steady target.
    vehicle.respawn(undefined, { drop: 0 })
    // Short and reduced: the gate's title and "10" are already standing -- asleep exactly at home, not left
    // to rock on their bevelled feet.
    if (mode !== 'full') {
      for (const prop of props.props) if (prop.district === 'rfp_gate') props.resetProp(prop)
      resettleAt = 0.3
    }
    if (mode === 'reduced') {
      // A fade from the floor colour to the end state: nothing moves.
      veil.classList.add('is-covering')
      shading.reveal.finish()
      reveal.playIntro({ mode: 'short' })
      requestAnimationFrame(() => {
        veil.style.transitionDuration = `${o.reduced.fade * 1000}ms`
        veil.classList.remove('is-covering')
      })
      cartDropped = true
      emit('blip')
      return
    }
    hideCar(true)
    const v = o[mode]
    shading.reveal.play({ origin, speed: v.ringSpeed ?? 1 })
    if (mode === 'full') {
      reveal.playIntro({
        mode: 'full',
        onTenLand: (prop) => emit('ten-land', { position: prop.home.position }),
        onLetterLand: (prop) => emit('letter-land', { position: prop.home.position }),
      })
      beats.push([v.craneAt, () => {
        craned = true
        cameraRig.crane(v.craneTime)
      }])
    } else {
      cameraRig.endIntro()
      reveal.playIntro({ mode: 'short' })
    }
    emit('whoosh', { gain: v.whooshGain ?? 1 })
    beats.push([v.cartAt, () => dropCart(v.cartDrop)])
  }

  function dropCart(drop) {
    if (cartDropped) return
    cartDropped = true
    vehicle.respawn(undefined, drop === undefined ? {} : { drop })
    hideCar(false)
  }

  function goLive() {
    if (live) return
    live = true
    liveAt = time
    liveFrom.copy(vehicle.position)
    const o = settings.opening
    const right = (settings.isoCamera.azimuth * Math.PI) / 180
    // Beside the car: screen-right and a little towards the camera.
    const at = controlsAt ?? vehicle.position
    const x = at.x + Math.cos(right) * o.controlsRight + Math.sin(right) * o.controlsNear
    const z = at.z - Math.sin(right) * o.controlsRight + Math.cos(right) * o.controlsNear
    signs.showControls(x, z, { touch: isTouch() })
    controlsShown = true
    caption.textContent = t('start.caption')
    caption.hidden = false
    requestAnimationFrame(() => caption.classList.add('is-visible'))
  }

  /** Any key, click or tap before control is live: jump to the end state. */
  function skip() {
    if (!playing || live) return
    skipped = true
    beats.length = 0
    shading.reveal.finish()
    props.finishDrops()
    resettleAt = time + 0.3
    cameraRig.endIntro()
    if (!cartDropped || cartAirborne || vehicle.state.airborne) {
      cartDropped = true
      vehicle.respawn(undefined, { drop: 0 })
    }
    hideCar(false)
    vehicle.setHeadlights(false)
    cartLandedAt = time
    blinkStep = Infinity
    horned = true
    holdUntilIdle = true
    goLive()
  }

  /**
   * A sleeping prop has no ground contact until the first physics step after it wakes: for a few steps it falls,
   * lands and can lean. Once contacts exist, the title and the "10" are put back asleep at home -- unless they have
   * really been knocked (more than 15 deg or 0.5 m out).
   */
  function resettle() {
    for (const prop of props.props) {
      if (prop.district !== 'rfp_gate' || !prop.type.startsWith('letter')) continue
      const t = prop.body.translation()
      const q = prop.body.rotation()
      const h = prop.home
      const moved = Math.hypot(t.x - h.position.x, t.y - h.position.y, t.z - h.position.z)
      const dot = Math.abs(q.x * h.quaternion.x + q.y * h.quaternion.y + q.z * h.quaternion.z + q.w * h.quaternion.w)
      const tilt = 2 * Math.acos(Math.min(dot, 1))
      if (moved < 0.5 && tilt < (15 * Math.PI) / 180) props.resetProp(prop)
    }
  }

  const onPress = (event) => {
    if (live) return
    if (event.type === 'keydown' && (event.repeat || ['Shift', 'Control', 'Alt', 'Meta'].includes(event.key))) return
    skip()
  }

  function listen(on) {
    const method = on ? 'addEventListener' : 'removeEventListener'
    window[method]('keydown', onPress, true)
    window[method]('pointerdown', onPress, true)
  }

  /**
   * Per frame, after Start. `driving`: the visitor's driving input this frame. Returns true
   * while the car must not get that input (before live, or until the skipping press is let go).
   */
  function update(dt, driving) {
    if (!playing) return false
    if (time === 0) listen(true)
    time += dt
    const o = settings.opening
    for (let i = beats.length - 1; i >= 0; i--) {
      if (time < beats[i][0]) continue
      const run = beats[i][1]
      beats.splice(i, 1)
      run()
    }

    if (resettleAt !== null && time >= resettleAt) {
      resettleAt = null
      resettle()
    }

    // The cart's landing: blink, blink, horn.
    if (cartDropped && cartLandedAt === null) {
      if (vehicle.state.airborne) cartAirborne = true
      else if (cartAirborne || mode === 'reduced') cartLandedAt = time
    }
    if (cartLandedAt !== null && mode !== 'reduced') {
      const since = time - cartLandedAt
      while (blinkStep < o.blinks * 2 && since >= o.blinkDelay + blinkStep * o.blinkOn) {
        vehicle.setHeadlights(blinkStep % 2 === 0)
        blinkStep++
      }
      if (!horned && since >= o.hornDelay) {
        horned = true
        emit('horn')
      }
    }

    if (!live && time >= o[mode].liveAt) goLive()
    if (live) {
      listen(false)
      // Driving cancels whatever is still moving.
      if (driving && (cameraRig.introActive || props.dropping > 0)) {
        cameraRig.endIntro()
        props.finishDrops()
      }
      if (holdUntilIdle && !driving) holdUntilIdle = false
      if (controlsShown && !controlsGone) {
        const far = Math.hypot(vehicle.position.x - liveFrom.x, vehicle.position.z - liveFrom.z) > o.controlsDistance
        if (far || time > o.controlsMax) {
          controlsGone = true
          signs.hideControls()
        }
      }
      if (time > o.captionOut && caption.classList.contains('is-visible')) {
        caption.classList.remove('is-visible')
        setTimeout(() => {
          caption.hidden = true
        }, 600)
      }
    }
    // Over: the caption has gone or the car has driven off (the mascots may speak now).
    if (live && !done && (time > o.captionOut || controlsGone)) {
      done = true
      emit('done')
    }
    return !live || holdUntilIdle
  }

  return {
    prepare,
    play,
    skip,
    update,
    get mode() {
      return mode
    },
    get live() {
      return live
    },
    /** For the lookdev harness: when control went live (s after Start), and whether it was skipped. */
    get stats() {
      return { mode, time, liveAt, skipped, craned, cartLandedAt, signs: signs.live, done }
    },
  }
}

function readSeen() {
  try {
    return localStorage.getItem(SEEN_KEY) === '1'
  } catch {
    return false
  }
}

function writeSeen() {
  try {
    localStorage.setItem(SEEN_KEY, '1')
  } catch {
    // Not remembered: the next visit plays the full version again.
  }
}
