// node pointer.mjs [frames|cost|touch ...]  -> ../data/pointer-*.json, ../frames/*.png
// Doc 16 V7 evidence (needs a dev server: window.__proto is dev-only; BASE, default :5174).
//   frames  high and low tier, 1280 x 720: for each kind of target (station pad, Memory Lane frame, newsstand cover,
//           signpost arm, people wall, reset pad, floor arrow, mascot) park the car beside it, move the real mouse
//           onto it (CDP), save the frame and the draw calls, then move off and count again (hover must add none).
//           Then Tab from the game into "Things in view" and save that frame.
//   cost    1920 x 1080, high: the real mouse swept round a circle for 10 s; the time spent in pointer.update per
//           frame (median, p95, max), and the same with the mouse still.
//   touch   360 x 780, touch emulation: a long press on a station pad shows the "Tap to ..." tooltip; saved.
import { writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { open } from './cdp.mjs'
const SCR = fileURLToPath(new URL('.', import.meta.url))
const BASE = process.env.BASE ?? 'http://localhost:5174'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
for (const d of ['data', 'frames']) mkdirSync(`${SCR}/../${d}`, { recursive: true })

async function startGame(page) {
  await page.waitFor(`!!document.querySelector('.start__button') && !document.querySelector('.start__button').hidden`, 120000)
  await page.evaluate(`document.querySelector('.start__button').click(), true`)
  await page.waitFor(`window.__proto?.opening?.live === true`, 30000)
  await page.evaluate(`window.__proto.gameWorld.streamRest().then(() => true)`, 120000)
  await sleep(1500)
}

// In-page: pick a target of a kind, park the car beside it on clear ground, return its box centre on screen.
const HELPERS = `(() => {
  const P = window.__proto
  const T = P.pointer.targets
  const boxOf = (t) => (typeof t.box === 'function' ? t.box() : t.box)
  const R = P.RAPIER
  const shape = new R.Cuboid(1.3, 0.5, 1.9)
  const clear = (x, z) => !P.world.intersectionWithShape({ x, y: 0.9, z }, { x: 0, y: 0, z: 0, w: 1 }, shape, R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, P.vehicle.body)
    && !P.gameWorld.areas.some((a) => Math.hypot(a.position.x - x, a.position.z - z) < Math.hypot(a.halfExtents.x, a.halfExtents.z) + 3)
  const screenOf = (t) => {
    const b = boxOf(t)
    const v = new P.camera.position.constructor(b.x, b.y, b.z).project(P.camera)
    if (v.z > 1 || Math.abs(v.x) > 0.95 || Math.abs(v.y) > 0.95) return null
    return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight }
  }
  window.__v7 = {
    find(which) {
      const tests = {
        pad: (t) => t.id === 'area:gate_how_to_drive',
        album: (t) => t.tag === 'album',
        issue: (t) => t.tag === 'issue',
        signpost: (t) => t.tag === 'signpost',
        wall: (t) => t.id?.startsWith('hotspot:') && /roster/.test(t.name()),
        reset: (t) => t.kind === 'act',
        arrow: (t) => t.kind === 'go',
        mascot: (t) => t.kind === 'greet' && t.name() !== 'Percy',
      }
      return T.filter(tests[which])
    },
    park(which, skip = 0) {
      const list = this.find(which)
      const t = list[0]
      const b = boxOf(t)
      for (let r = 4; r <= 20; r += 2) {
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * Math.PI * 2
          const x = b.x + Math.sin(a) * r
          const z = b.z + Math.cos(a) * r
          if (!clear(x, z) || skip-- > 0) continue
          P.vehicle.body.setTranslation({ x, y: 0.5, z }, true)
          P.vehicle.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
          P.vehicle.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
          P.cameraRig.recenter()
          P.cameraRig.reset()
          return true
        }
      }
      return false
    },
    aim(which) {
      for (const t of this.find(which)) {
        const s = screenOf(t)
        if (s && P.pointer.pick(s.x, s.y) === t) return { ...s, name: t.name(), kind: t.kind }
      }
      return null
    },
    // One full frame (scene + post), as measure.mjs counts it.
    /** Hover off and on in the same frame, the loop stopped: what the hover itself costs in draw calls. */
    pair(which) {
      const t = this.find(which).find((u) => u === P.pointer.hovered) ?? null
      if (!t) return null
      P.loop.stop()
      P.pointer.focus(null)
      const before = P.pointer.hovered
      P.pointer.focus(t)
      P.pointer.update(0.5)
      const on = this.calls()
      P.pointer.focus(null)
      P.renderer.domElement.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }))
      P.pointer.update(0.5)
      const off = this.calls()
      P.loop.start()
      return { off, on }
    },
    calls: () => { const r = P.renderer; r.info.autoReset = false; r.info.reset(); P.post.render(0.016); const n = r.info.render.calls; r.info.autoReset = true; return n },
    state: () => ({ hovered: P.pointer.hovered?.name() ?? null, tip: P.pointer.tipShown, cursor: P.renderer.domElement.classList.contains('is-pointing') }),
  }
  return true
})()`

const KINDS = ['pad', 'album', 'issue', 'signpost', 'wall', 'reset', 'arrow', 'mascot']

async function frames() {
  const out = {}
  for (const tier of ['high', 'low']) {
    const page = await open(`${BASE}/?quality=${tier}&opening=short`, { width: 1280, height: 720 })
    await startGame(page)
    await page.evaluate(HELPERS)
    const rows = []
    for (const kind of KINDS) {
      let parked = false
      let at = null
      for (let attempt = 0; attempt < 5 && !at; attempt++) {
        parked = await page.evaluate(`__v7.park('${kind}', ${attempt})`)
        if (!parked) break
        await sleep(2500) // settle, reveal
        at = await page.evaluate(`__v7.aim('${kind}')`)
      }
      if (!at) {
        rows.push({ kind, error: parked ? 'not on screen' : 'no clear spot' })
        continue
      }
      // Off first (draw calls without a hover), then on.
      await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 360 })
      await sleep(600)
      const offCalls = await page.evaluate(`__v7.calls()`)
      await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at.x, y: at.y })
      await sleep(600)
      const onCalls = await page.evaluate(`__v7.calls()`)
      const state = await page.evaluate(`__v7.state()`)
      await page.screenshot(`${SCR}/../frames/hover-${kind}-${tier}.png`)
      const same = await page.evaluate(`__v7.pair('${kind}')`)
      rows.push({ kind, target: at.name, ...state, offCalls, onCalls, sameFrame: same })
      await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 360 })
      await sleep(300)
    }
    // The keyboard list: Tab from the game.
    await page.evaluate(`__v7.park('pad')`)
    await sleep(2000)
    await page.evaluate(`window.__proto.renderer.domElement.focus(), true`)
    await page.keyEv('rawKeyDown', 'Tab', 'Tab', 9)
    await page.keyEv('keyUp', 'Tab', 'Tab', 9)
    await sleep(700)
    const list = await page.evaluate(`({ open: document.getElementById('pointables').classList.contains('is-open'), buttons: [...document.querySelectorAll('#pointables li button')].map((b) => b.textContent), focused: document.activeElement?.textContent, hovered: window.__proto.pointer.hovered?.name() ?? null })`)
    await page.screenshot(`${SCR}/../frames/keyboard-list-${tier}.png`)
    out[tier] = { rows, list, console: page.logs.filter((l) => /^(error|warning|EXC)/.test(l)) }
    page.close()
    await sleep(800)
  }
  writeFileSync(`${SCR}/../data/pointer-frames.json`, JSON.stringify(out, null, 1))
  console.log(JSON.stringify(out, null, 1))
}

async function cost() {
  const page = await open(`${BASE}/?quality=high&opening=short`, { width: 1920, height: 1080 })
  await startGame(page)
  await page.evaluate(HELPERS)
  await page.evaluate(`__v7.park('pad')`)
  await sleep(2500)
  // Time every pointer.update the loop makes.
  await page.evaluate(`(() => {
    const p = window.__proto.pointer
    const update = p.update
    window.__times = []
    p.update = (dt) => { const t0 = performance.now(); update(dt); window.__times.push(performance.now() - t0) }
    return true
  })()`)
  const stats = async () => page.evaluate(`(() => { const t = [...window.__times].sort((a, b) => a - b); window.__times = []; const q = (f) => Math.round(t[Math.min(t.length - 1, Math.floor(t.length * f))] * 1000) / 1000; return { frames: t.length, mean: Math.round(t.reduce((a, b) => a + b, 0) / Math.max(t.length, 1) * 1000) / 1000, median: q(0.5), p95: q(0.95), max: q(1), note: 'performance.now() is coarsened to 0.1 ms here: the mean is the honest figure' } })()`)
  await stats()
  const t0 = Date.now()
  let i = 0
  while (Date.now() - t0 < 10000) {
    const a = i++ * 0.05
    await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 960 + Math.cos(a) * 600, y: 540 + Math.sin(a) * 320 })
    await sleep(8)
  }
  const moving = await stats()
  await sleep(5000)
  const still = await stats()
  const out = { size: '1920x1080', targets: await page.evaluate(`window.__proto.pointer.count`), moving, still, mouseEvents: i }
  page.close()
  writeFileSync(`${SCR}/../data/pointer-cost.json`, JSON.stringify(out, null, 1))
  console.log(JSON.stringify(out))
}

async function touch() {
  const page = await open(`${BASE}/?quality=low&opening=short`, { width: 360, height: 780 })
  await page.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
  await startGame(page)
  await page.evaluate(HELPERS)
  await page.evaluate(`__v7.park('pad')`)
  await sleep(2500)
  const at = await page.evaluate(`__v7.aim('pad')`)
  const out = { at }
  if (at) {
    await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at.x, y: at.y }] })
    await sleep(800)
    out.held = await page.evaluate(`__v7.state()`)
    await page.screenshot(`${SCR}/../frames/touch-longpress-360.png`)
    await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await sleep(400)
    out.after = await page.evaluate(`({ ...__v7.state(), panel: window.__proto.stationPanel.isOpen })`)
  }
  out.console = page.logs.filter((l) => /^(error|warning|EXC)/.test(l))
  page.close()
  writeFileSync(`${SCR}/../data/pointer-touch.json`, JSON.stringify(out, null, 1))
  console.log(JSON.stringify(out))
}

const which = process.argv.slice(2)
for (const job of which.length ? which : ['frames', 'cost', 'touch']) await { frames, cost, touch }[job]()
process.exit(0)
