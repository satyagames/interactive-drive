// V0 driver: node run-audit.mjs <phase...>   phases: shots, intro, data, drive
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { open } from './cdp.mjs'

const REPO = 'D:/Deloitte/Projects/interactive-drive'
const OUT = `${REPO}/docs/pursuit-arena/lookdev/V0`
import { fileURLToPath } from 'node:url'
const SCR = fileURLToPath(new URL('.', import.meta.url))
mkdirSync(`${OUT}/ours`, { recursive: true })
const phases = process.argv.slice(2)
const seed = JSON.parse(readFileSync(`${REPO}/content/arena.seed.json`, 'utf8'))
const frames = { hq: { x: seed.hq.position[0], z: seed.hq.position[2], r: 22 }, rfp_gate: { x: seed.rfpGate.position[0], z: seed.rfpGate.position[2], r: 18 }, decade_drive: { x: 0, z: 70, r: 14 } }
for (const d of seed.territories) frames[d.id] = { x: d.position[0], z: d.position[2], r: 15 }
for (const d of seed.pillars) frames[d.id] = { x: d.position[0], z: d.position[2], r: 18 }
const bookmarks = { rfp_gate: [0, 112], hq_plaza: [0, 14], rnr_arena: [frames.rnr.x, frames.rnr.z] }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const hook = readFileSync(`${SCR}/hook.js`, 'utf8')
const auditSrc = readFileSync(`${SCR}/audit-page.js`, 'utf8')

async function boot(quality = 'high', { intro = false } = {}) {
  const page = await open(`http://localhost:5173/?quality=${quality}`, { preload: hook, port: Number(process.env.PORT ?? 9333), reducedMotion: process.env.RM === '1' })
  await page.waitFor(`!!document.querySelector('.start__button') && !document.querySelector('.start__button').hidden`, 90000)
  if (intro) {
    await sleep(500)
    await page.screenshot(`${OUT}/ours/intro-0-ready-${quality}.png`)
  }
  const t0 = Date.now()
  await page.evaluate(`document.querySelector('.start__button').click()`)
  if (intro) {
    for (const t of [400, 1000, 2000, 3500, 6000]) { await sleep(Math.max(0, t - (Date.now() - t0))); await page.screenshot(`${OUT}/ours/intro-${(t / 1000).toFixed(1)}s-${quality}.png`) }
  } else await sleep(6500)
  await page.evaluate(`window.__proto.gameWorld.streamRest().then(() => true)`)
  await page.evaluate(auditSrc + ';true')
  return page
}

async function settleShot(page, x, z, path) {
  await page.evaluate(`(() => { const P = window.__proto; P.cameraRig.clearFocus?.(); window.__v0.place(${x}, ${z}, 0); P.cameraRig.recenter(); P.cameraRig.reset(); return true })()`)
  // wait for the camera to stop moving (5 still samples)
  let still = 0, last = null
  for (let i = 0; i < 80 && still < 5; i++) {
    await sleep(120)
    const p = await page.evaluate(`window.__proto.camera.position.toArray().map(v => +v.toFixed(3)).join(',')`)
    still = p === last ? still + 1 : 0
    last = p
  }
  await sleep(1300) // board reveal fades (1 s)
  const info = await page.evaluate(`(() => { const r = window.__proto.renderer; r.info.autoReset = false; r.info.reset(); window.__proto.post.render(0.016); const o = { calls: r.info.render.calls, tris: r.info.render.triangles }; r.info.autoReset = true; return o })()`)
  await page.evaluate(`(() => { const P = window.__proto; if (P.stationPanel?.isOpen) P.stationPanel.hide(); return true })()`)
  await sleep(400)
  await page.screenshot(path)
  return info
}

const results = {}
if (phases.includes('shots')) {
  for (const quality of ['high', 'low']) {
    const page = await boot(quality, { intro: quality === 'high' })
    results[`shots_${quality}`] = {}
    for (const [name, [x, z]] of Object.entries(bookmarks)) results[`shots_${quality}`][name] = await settleShot(page, x, z, `${OUT}/ours/${name}-${quality}.png`)
    if (quality === 'high') {
      // extra moments: an area with its fence + ENTER, a project board, the letters, props with shadows
      const a = await page.evaluate(`(() => { const ar = window.__proto.gameWorld.areas.find(a => a.id.startsWith('hq') || true); return [ar.id, ar.position.x, ar.position.z] })()`)
      results.shots_high.area = { id: a[0], ...(await settleShot(page, a[1], a[2], `${OUT}/ours/area-${quality}.png`)) }
      results.shots_high.memory_lane = await settleShot(page, -91, -52, `${OUT}/ours/memory-lane-${quality}.png`)
      results.shots_high.letters = await settleShot(page, 0, 106, `${OUT}/ours/letters-${quality}.png`)
      results.shots_high.toolkit_props = await settleShot(page, frames.toolkit.x, frames.toolkit.z, `${OUT}/ours/toolkit-props-${quality}.png`)
      results.shots_high.studio_signs = await settleShot(page, frames.studio.x, frames.studio.z, `${OUT}/ours/studio-${quality}.png`)
    }
    results[`console_${quality}`] = page.logs.filter((l) => /^(error|warning|EXC)/.test(l)).slice(0, 20)
    page.close()
  }
}
if (phases.includes('data')) {
  const page = await boot('high')
  results.camera = await page.evaluate(`window.__v0.place(0, 14, 0), window.__proto.cameraRig.recenter(), window.__proto.cameraRig.reset(), window.__v0.cameraOffset()`)
  // put the car in the first area so an ENTER label is drawn
  await page.evaluate(`(() => { const P = window.__proto; P.loop.stop(); const ar = P.gameWorld.areas[0]; window.__v0.place(ar.position.x, ar.position.z, 0); for (let i = 0; i < 40; i++) P.loop.step(1/60); return true })()`)
  results.labels = await page.evaluate(`window.__v0.labels({ offset: ${JSON.stringify(results.camera.off)} })`)
  results.coverage = await page.evaluate(`window.__v0.coverage()`, 300000)
  results.oversized = await page.evaluate(`window.__v0.oversized()`, 300000)
  results.roads = await page.evaluate(`window.__v0.roads()`)
  results.probeTrunk = await page.evaluate(`(() => { const out = []; window.__proto.scene.traverse(o => { if (!o.isInstancedMesh) return; let vis = true; for (let p = o; p; p = p.parent) if (!p.visible) vis = false; const m = new (window.__proto.camera.matrixWorld.constructor)(); const v = new (window.__proto.camera.position.constructor)(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); m.premultiply(o.matrixWorld); v.setFromMatrixPosition(m); if (Math.hypot(v.x - 25.9, v.z - 71.5) < 1.5) out.push({ name: o.name, i, vis, scale: m.elements[0] }) } }); return out })()`)
  results.console_data = page.logs.filter((l) => /^(error|warning|EXC)/.test(l)).slice(0, 20)
  page.close()
}
if (phases.includes('drive')) {
  const page = await boot('low')
  await page.evaluate(`window.__proto.loop.stop(), true`)
  results.drive = await page.evaluate(`window.__v0.drive()`, 600000)
  results.edge = await page.evaluate(`window.__v0.edge()`, 600000)
  results.console_drive = page.logs.filter((l) => /^(error|warning|EXC)/.test(l)).slice(0, 20)
  page.close()
}
writeFileSync(`${SCR}/runtime-${phases.join('-')}.json`, JSON.stringify(results, null, 1))
console.log(JSON.stringify(results, (k, v) => (Array.isArray(v) && v.length > 6 ? `[${v.length} items]` : v), 1).slice(0, 4000))
process.exit(0)
