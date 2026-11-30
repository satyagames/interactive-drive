// node opening.mjs [full|short|reduced|skip|cancel ...]  -> ../data/opening-<v>.json, ../frames/<v>-*.png, ../video/<v>.webm
// Doc 16 V6 acceptance for the opening (needs a dev server: window.__proto is dev-only; BASE, default :5174).
//   full / short / reduced  play the version (forced with ?opening=), record the canvas (MediaRecorder, WebM) and
//                           page frames (HTML included) at fixed wall times, log when control went live, then check
//                           the end state: every title letter and the "10" asleep at home, the cart at rest on the
//                           floor, the camera's intro over, the floor signs gone once the car drives off.
//   skip                    full version, a key press at 0.5 s: jumps to the end state; that press must not drive.
//   cancel                  full version, held throttle from 3.05 s: the crane and any drop in flight end at once.
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { open } from './cdp.mjs'
const SCR = fileURLToPath(new URL('.', import.meta.url))
const BASE = process.env.BASE ?? 'http://localhost:5174'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
for (const d of ['data', 'frames', 'video']) mkdirSync(`${SCR}/../${d}`, { recursive: true })

const END_STATE = `(() => {
  const P = window.__proto
  const props = P.gameWorld.props.props.filter((p) => p.district === 'rfp_gate' && p.type.startsWith('letter'))
  let worstMove = 0, worstTilt = 0, awake = 0
  for (const p of props) {
    const t = p.body.translation(), q = p.body.rotation(), h = p.home
    worstMove = Math.max(worstMove, Math.hypot(t.x - h.position.x, t.y - h.position.y, t.z - h.position.z))
    const dot = Math.abs(q.x * h.quaternion.x + q.y * h.quaternion.y + q.z * h.quaternion.z + q.w * h.quaternion.w)
    worstTilt = Math.max(worstTilt, 2 * Math.acos(Math.min(dot, 1)) * 180 / Math.PI)
    if (!p.body.isSleeping()) awake++
  }
  return {
    letters: props.length, awake, worstMoveCm: Math.round(worstMove * 1000) / 10, worstTiltDeg: Math.round(worstTilt * 100) / 100,
    cartAirborne: P.vehicle.state.airborne, cartSpeed: Math.round(P.vehicle.state.speed * 100) / 100,
    introCamera: P.cameraRig.introActive, dropping: P.gameWorld.props.dropping, signs: P.openingSigns.live, stats: P.opening.stats,
  }
})()`

async function run(version) {
  const mode = ['skip', 'cancel'].includes(version) ? 'full' : version
  const page = await open(`${BASE}/?quality=high&opening=${mode}`, { reducedMotion: mode === 'reduced', extraArgs: ['--autoplay-policy=no-user-gesture-required'] })
  await page.waitFor(`!!document.querySelector('.start__button') && !document.querySelector('.start__button').hidden`, 120000)
  await sleep(1500)
  await page.screenshot(`${SCR}/../frames/${version}-ready.png`)
  const record = !['skip', 'cancel'].includes(version)
  // Page side: a per-frame log from Start, and the canvas recorder.
  await page.evaluate(`(() => {
    const P = window.__proto
    window.__log = []
    const tick = () => {
      if (window.__t0 !== undefined) {
        const s = P.opening.stats
        window.__log.push({ wall: (performance.now() - window.__t0) / 1000, game: s.time, live: P.opening.live, calls: P.renderer.info.render.calls })
        if (P.opening.live && window.__liveWall === undefined) window.__liveWall = (performance.now() - window.__t0) / 1000
      }
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
    if (${record}) {
      const stream = P.renderer.domElement.captureStream(30)
      const type = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm'
      window.__chunks = []
      window.__rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 6e6 })
      window.__rec.ondataavailable = (e) => e.data.size && window.__chunks.push(e.data)
      window.__rec.start(250)
    }
    return true
  })()`)
  await sleep(300)
  await page.evaluate(`(() => { window.__t0 = performance.now(); document.querySelector('.start__button').click(); return true })()`)
  const t0 = Date.now()
  const at = (s) => sleep(Math.max(0, s * 1000 - (Date.now() - t0)))
  const out = { version, mode }
  if (version === 'skip') {
    await at(0.5)
    await page.keyEv('rawKeyDown', 'w', 'KeyW', 87)
    await at(1.2)
    out.whileHeld = await page.evaluate(END_STATE)
    await page.keyEv('keyUp', 'w', 'KeyW', 87)
    await at(1.6)
    await page.screenshot(`${SCR}/../frames/skip-after.png`)
    await page.keyEv('rawKeyDown', 'w', 'KeyW', 87)
    await at(2.6)
    out.drivesAfterRelease = await page.evaluate(`window.__proto.vehicle.state.speed`)
    await page.keyEv('keyUp', 'w', 'KeyW', 87)
  } else if (version === 'cancel') {
    await at(3.05)
    await page.keyEv('rawKeyDown', 'ArrowUp', 'ArrowUp', 38)
    await at(3.3)
    out.afterThrottle = await page.evaluate(END_STATE)
    await at(4.5)
    await page.keyEv('keyUp', 'ArrowUp', 'ArrowUp', 38)
  } else {
    for (const s of [0.2, 0.6, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.5, 6.0, 8.0]) {
      if (mode !== 'full' && s > 4.5 && s < 8) continue
      await at(s)
      await page.screenshot(`${SCR}/../frames/${version}-${s.toFixed(1)}s.png`)
    }
  }
  await at(9)
  out.end = await page.evaluate(END_STATE)
  out.liveWall = await page.evaluate(`window.__liveWall ?? null`)
  const log = await page.evaluate(`window.__log`)
  out.frames = log.length
  out.medianFrameMs = Math.round(log.slice(1).map((f, i) => (f.wall - log[i].wall) * 1000).sort((a, b) => a - b)[Math.floor(log.length / 2)] * 10) / 10
  if (record) {
    const b64 = await page.evaluate(`new Promise((resolve) => {
      window.__rec.onstop = async () => {
        const blob = new Blob(window.__chunks, { type: 'video/webm' })
        const buf = new Uint8Array(await blob.arrayBuffer())
        let s = ''
        for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000))
        resolve(btoa(s))
      }
      window.__rec.stop()
    })`, 120000)
    writeFileSync(`${SCR}/../video/${version}.webm`, Buffer.from(b64, 'base64'))
    out.videoBytes = Buffer.from(b64, 'base64').length
  }
  // Drive off: the painted controls must go, then nothing of the opening is left to draw.
  if (version !== 'skip') {
    await page.keyEv('rawKeyDown', 'ArrowUp', 'ArrowUp', 38)
    await sleep(2500)
    await page.keyEv('keyUp', 'ArrowUp', 'ArrowUp', 38)
    await sleep(1500)
    out.afterDriving = await page.evaluate(`({ signs: window.__proto.openingSigns.live, caption: !document.getElementById('opening-caption').hidden })`)
  }
  out.console = page.logs.filter((l) => /^(error|warning|EXC)/.test(l))
  page.close()
  writeFileSync(`${SCR}/../data/opening-${version}.json`, JSON.stringify(out, null, 1))
  console.log(version, JSON.stringify({ liveWall: out.liveWall, liveGame: out.end.stats.liveAt, end: { ...out.end, stats: undefined }, whileHeld: out.whileHeld && { ...out.whileHeld, stats: undefined, skipped: out.whileHeld.stats.skipped }, drivesAfterRelease: out.drivesAfterRelease, afterThrottle: out.afterThrottle && { introCamera: out.afterThrottle.introCamera, dropping: out.afterThrottle.dropping }, afterDriving: out.afterDriving, console: out.console }))
}

const versions = process.argv.slice(2)
for (const v of versions.length ? versions : ['full', 'short', 'reduced', 'skip', 'cancel']) await run(v)
process.exit(0)
