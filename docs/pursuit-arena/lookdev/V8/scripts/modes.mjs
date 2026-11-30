// node modes.mjs [reduced|touch|keyboard|gamepad ...]  -> ../data/modes-v8.json, ../frames/mode-*.png
// Doc 16 V8: the build under reduced motion, on a 360 px touch screen, with the keyboard alone and with a gamepad
// (a software stand-in: navigator.getGamepads returns one standard-mapping pad the script presses). Needs a dev server.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { open } from './cdp.mjs'
const SCR = fileURLToPath(new URL('.', import.meta.url))
const BASE = process.env.BASE ?? 'http://localhost:5174'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const FILE = `${SCR}/../data/modes-v8.json`
const out = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {}
const errors = (page) => page.logs.filter((l) => /^(error|warning|EXC)/.test(l))
// Enter needs a keyDown with its character, or a focused button never activates (rawKeyDown has no char).
const key = async (page, k, code, vk, ms = 60) => {
  if (k === 'Enter') await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, text: String.fromCharCode(13), unmodifiedText: String.fromCharCode(13) })
  else await page.keyEv('rawKeyDown', k, code, vk)
  await sleep(ms)
  await page.keyEv('keyUp', k, code, vk)
}
/** Hold ArrowUp for `ms`, sampling the car: its top speed (the car leaves the spawn towards the gate letters). */
async function driveFor(page, ms) {
  await page.keyEv('rawKeyDown', 'ArrowUp', 'ArrowUp', 38)
  let top = 0
  for (let t = 0; t < ms; t += 100) { await sleep(100); top = Math.max(top, await page.evaluate(`window.__proto.vehicle.state.speed`)) }
  await page.keyEv('keyUp', 'ArrowUp', 'ArrowUp', 38)
  return +top.toFixed(2)
}
const KEYS = { Enter: ['Enter', 'Enter', 13], Escape: ['Escape', 'Escape', 27], Tab: ['Tab', 'Tab', 9], p: ['p', 'KeyP', 80], m: ['m', 'KeyM', 77], ArrowUp: ['ArrowUp', 'ArrowUp', 38] }
const press = (page, name, ms) => key(page, ...KEYS[name], ms)
const proto = (page, expr) => page.evaluate(`(() => { const P = window.__proto; return ${expr} })()`)
/** Put the car at rest inside the How to drive area (a test shortcut; driving there is covered by the nav test). */
const toPad = (page) => page.evaluate(`(() => { const P = window.__proto; const a = P.gameWorld.areas.find((x) => x.id === 'gate_how_to_drive'); P.vehicle.body.setTranslation({ x: a.position.x, y: 0.5, z: a.position.z }, true); P.vehicle.body.setLinvel({ x: 0, y: 0, z: 0 }, true); P.cameraRig.recenter(); P.cameraRig.reset(); return true })()`)

async function reduced() {
  const page = await open(`${BASE}/`, { reducedMotion: true })
  await page.waitFor(`!!document.querySelector('.start__button') && !document.querySelector('.start__button').hidden`, 120000)
  await page.evaluate(`document.querySelector('.start__button').click(), true`)
  await sleep(1500)
  const r = await proto(page, `({ mode: P.opening.stats.mode, liveAt: P.opening.stats.liveAt, live: P.opening.live, introCamera: P.cameraRig.introActive })`)
  // Camera FX are no-ops: a kick and a shake leave the camera where it was.
  r.fx = await page.evaluate(`(() => { const P = window.__proto; P.loop.stop(); P.loop.step(1 / 60); const fov = P.camera.fov, pos = P.camera.position.clone(); P.cameraRig.kick(6); P.cameraRig.shake(1); P.loop.step(1 / 60); const moved = P.camera.position.distanceTo(pos); const d = { fovChange: +(P.camera.fov - fov).toFixed(4), moved: +moved.toFixed(4) }; P.loop.start(); return d })()`)
  r.drives = await driveFor(page, 1000)
  await page.screenshot(`${SCR}/../frames/mode-reduced.png`)
  r.console = errors(page)
  r.pass = r.mode === 'reduced' && r.live && !r.introCamera && r.fx.fovChange === 0 && r.fx.moved === 0 && r.drives > 5 && r.console.length === 0
  out.reduced = r
  page.close()
}

async function touch() {
  const page = await open(`${BASE}/?quality=low&opening=short`, { width: 360, height: 780 })
  await page.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
  await page.waitFor(`!!document.querySelector('.start__button') && !document.querySelector('.start__button').hidden`, 120000)
  const tapAt = async (x, y) => { await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await sleep(60); await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) }
  const centre = async (sel) => page.evaluate(`(() => { const r = document.querySelector(${JSON.stringify(sel)})?.getBoundingClientRect(); return r && r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null })()`)
  await page.screenshot(`${SCR}/../frames/mode-touch-start.png`)
  const s = await centre('.start__button')
  await tapAt(s.x, s.y)
  await page.waitFor(`window.__proto?.opening?.live === true`, 30000)
  await sleep(800)
  const r = { started: true, pad: await page.evaluate(`document.body.classList.contains('has-touch-pad')`), noHorizontalScroll: await page.evaluate(`document.documentElement.scrollWidth <= innerWidth`) }
  // The joystick: hold it pushed up for 1.5 s.
  const j = await centre('#touch [data-joystick]')
  if (j) {
    await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: j.x, y: j.y, id: 1 }] })
    for (let i = 1; i <= 6; i++) { await page.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: j.x, y: j.y - i * 8, id: 1 }] }); await sleep(30) }
    await sleep(1500)
    r.joystickSpeed = await proto(page, `+P.vehicle.state.speed.toFixed(2)`)
    await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  }
  // Tap a station pad (V7): its panel opens as a bottom sheet.
  await toPad(page)
  await page.evaluate(`(() => { const P = window.__proto; P.vehicle.body.setTranslation({ x: P.vehicle.position.x + 9, y: 0.5, z: P.vehicle.position.z + 4 }, true); P.cameraRig.reset(); return true })()`)
  await sleep(2000)
  const t = await page.evaluate(`(() => { const P = window.__proto; const t = P.pointer.targets.find((u) => u.id === 'area:gate_how_to_drive'); const b = t.box; const v = new P.camera.position.constructor(b.x, b.y, b.z).project(P.camera); return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight } })()`)
  await tapAt(t.x, t.y)
  await sleep(700)
  r.padTapOpens = await proto(page, `P.stationPanel.isOpen`)
  await page.screenshot(`${SCR}/../frames/mode-touch-panel.png`)
  await proto(page, `(P.stationPanel.hide(), true)`)
  await sleep(300)
  const m = await centre('#menu-open')
  if (m) { await tapAt(m.x, m.y); await sleep(500) }
  r.menuOpens = await proto(page, `P.menu.isOpen`)
  await page.screenshot(`${SCR}/../frames/mode-touch-menu.png`)
  r.console = errors(page)
  r.pass = r.pad && r.noHorizontalScroll && r.joystickSpeed > 1 && r.padTapOpens && r.menuOpens && r.console.length === 0
  out.touch = r
  page.close()
}

async function keyboard() {
  const page = await open(`${BASE}/?opening=short`)
  await page.waitFor(`!!document.querySelector('.start__button') && !document.querySelector('.start__button').hidden`, 120000)
  const r = {}
  r.startFocused = await page.evaluate(`document.activeElement === document.querySelector('.start__button')`)
  await press(page, 'Enter')
  await page.waitFor(`window.__proto?.opening?.live === true`, 30000)
  await sleep(500)
  r.canvasFocused = await page.evaluate(`document.activeElement?.id === 'app'`)
  r.drives = await driveFor(page, 1000)
  await sleep(1500)
  await toPad(page)
  await sleep(1500)
  await press(page, 'Enter')
  await sleep(500)
  r.enterOpensPad = await proto(page, `P.stationPanel.isOpen`)
  await press(page, 'Escape')
  await sleep(300)
  r.escClosesPanel = !(await proto(page, `P.stationPanel.isOpen`))
  await page.evaluate(`document.getElementById('app').focus(), true`)
  await press(page, 'Tab')
  await sleep(600)
  r.thingsInView = await page.evaluate(`({ open: document.getElementById('pointables').classList.contains('is-open'), buttons: document.querySelectorAll('#pointables li button').length, focused: document.activeElement?.textContent })`)
  await page.screenshot(`${SCR}/../frames/mode-keyboard-list.png`)
  await press(page, 'Enter')
  await sleep(500)
  r.listEnterActs = await proto(page, `P.pointer.stats.activations > 0`)
  await press(page, 'Escape') // the panel it opened (or, if none, the list)
  await sleep(300)
  if (await page.evaluate(`document.getElementById('pointables').contains(document.activeElement)`)) await press(page, 'Escape')
  await sleep(300)
  await page.evaluate(`document.getElementById('app').focus(), true`)
  await press(page, 'p')
  await sleep(400)
  r.passport = await proto(page, `P.passport.isOpen`)
  await press(page, 'Escape')
  await sleep(300)
  r.passportCloses = !(await proto(page, `P.passport.isOpen`))
  const muted = await proto(page, `P.audio.muted`)
  await page.evaluate(`document.getElementById('app').focus(), true`)
  await press(page, 'm')
  await sleep(200)
  r.muteToggles = (await proto(page, `P.audio.muted`)) !== muted
  await press(page, 'Escape')
  await sleep(400)
  r.menuOpens = await proto(page, `P.menu.isOpen`)
  await page.screenshot(`${SCR}/../frames/mode-keyboard-menu.png`)
  await press(page, 'Escape')
  await sleep(400)
  r.menuCloses = !(await proto(page, `P.menu.isOpen`))
  r.focusBack = await page.evaluate(`document.activeElement?.id === 'app'`)
  r.console = errors(page)
  r.pass = r.startFocused && r.canvasFocused && r.drives > 5 && r.enterOpensPad && r.escClosesPanel && r.thingsInView.open && r.thingsInView.buttons > 0 &&
    r.listEnterActs && r.passport && r.passportCloses && r.muteToggles && r.menuOpens && r.menuCloses && r.focusBack && r.console.length === 0
  out.keyboard = r
  page.close()
}

async function gamepad() {
  // A standard-mapping pad the page reads through navigator.getGamepads; window.__pad.set(index, value) presses.
  const preload = `(() => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }))
    const pad = { id: 'V8 stand-in (standard)', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons }
    window.__pad = { pad, set(i, v) { buttons[i] = { pressed: v > 0.5, touched: v > 0, value: v }; pad.timestamp++ }, axis(i, v) { pad.axes[i] = v; pad.timestamp++ } }
    navigator.getGamepads = () => [pad, null, null, null]
  })()`
  const page = await open(`${BASE}/?opening=short`, { preload })
  await page.waitFor(`!!document.querySelector('.start__button') && !document.querySelector('.start__button').hidden`, 120000)
  await page.evaluate(`document.querySelector('.start__button').click(), true`)
  await page.waitFor(`window.__proto?.opening?.live === true`, 30000)
  await sleep(500)
  const pad = (expr) => page.evaluate(`(window.__pad.${expr}, true)`)
  const r = {}
  await pad('set(7, 1)')
  let top = 0
  for (let t = 0; t < 1000; t += 100) { await sleep(100); top = Math.max(top, await proto(page, `P.vehicle.state.speed`)) }
  r.rtDrives = +top.toFixed(2)
  await pad('axis(0, -1)')
  await sleep(500)
  r.stickSteers = await proto(page, `P.input.gamepad?.state?.steer ?? null`)
  await pad('axis(0, 0)')
  await pad('set(2, 1)')
  await sleep(400)
  r.xBoost = await proto(page, `Boolean(P.vehicle.state.boosting)`)
  await pad('set(2, 0)')
  await pad('set(7, 0)')
  // B: from a run-up on clear ground (the spawn faces the gate letters), the car stops.
  await proto(page, `(P.vehicle.body.setTranslation({ x: 100, y: 0.6, z: 0 }, true), P.vehicle.body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true), P.cameraRig.reset(), true)`)
  await sleep(800)
  await pad('set(7, 1)')
  await sleep(700)
  const runUp = await proto(page, `P.vehicle.state.speed`)
  await pad('set(7, 0)')
  await pad('set(1, 1)')
  await sleep(1200)
  r.bBrakes = { from: +runUp.toFixed(2), to: await proto(page, `+P.vehicle.state.speed.toFixed(2)`) }
  await pad('set(1, 0)')
  const mode = await proto(page, `P.settings.cameraMode`)
  await pad('set(3, 1)'); await sleep(150); await pad('set(3, 0)'); await sleep(300)
  r.yCamera = (await proto(page, `P.settings.cameraMode`)) !== mode
  await pad('set(3, 1)'); await sleep(150); await pad('set(3, 0)'); await sleep(300)
  await pad('set(12, 1)'); await sleep(150); await pad('set(12, 0)'); await sleep(400)
  r.upPassport = await proto(page, `P.passport.isOpen`)
  await proto(page, `(P.passport.hide(), true)`)
  await sleep(300)
  await pad('set(9, 1)'); await sleep(150); await pad('set(9, 0)'); await sleep(400)
  r.menuOpens = await proto(page, `P.menu.isOpen`)
  r.console = errors(page)
  r.pass = r.rtDrives > 5 && r.stickSteers !== 0 && r.xBoost && r.bBrakes.from > 3 && r.bBrakes.to < 1 && r.yCamera && r.upPassport && r.menuOpens && r.console.length === 0
  out.gamepad = r
  page.close()
}

const jobs = { reduced, touch, keyboard, gamepad }
for (const name of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(jobs)) {
  try { await jobs[name]() } catch (e) { out[name] = { error: String(e).slice(0, 400), pass: false } }
  console.log(name, JSON.stringify(out[name]))
  await sleep(800)
}
writeFileSync(FILE, JSON.stringify(out, null, 1))
process.exit(0)
