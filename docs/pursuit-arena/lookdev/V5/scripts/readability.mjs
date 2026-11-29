// node readability.mjs <label>  -> ../data/readability-<label>.json + a summary
// V0's text readability report (hook.js fillText log + audit-page.js labels()) at 1280 x 720, default zoom,
// with the V5 rule: titles >= 18 px cap height, secondary text >= 14 px, contrast >= 4.5:1, upright signs within
// 20 deg of the reading direction. A quad's role comes from `mesh.userData.roles[i]` ('title' | 'secondary');
// a quad without one counts as secondary. Back-to-back pairs count once (the face turned away is skipped).
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { open } from './cdp.mjs'
const SCR = fileURLToPath(new URL('.', import.meta.url))
const label = process.argv[2] ?? 'run'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const page = await open('http://localhost:5173/?quality=high', { preload: readFileSync(SCR + 'hook.js', 'utf8'), reducedMotion: true })
await page.waitFor(`!!document.querySelector('.start__button') && !document.querySelector('.start__button').hidden`, 90000)
await page.evaluate(`document.querySelector('.start__button').click()`)
await sleep(6000)
await page.evaluate(`window.__proto.gameWorld.streamRest().then(() => true)`)
await sleep(2000)
await page.evaluate(readFileSync(SCR + 'audit-page.js', 'utf8') + ';true')
const camera = await page.evaluate(`window.__v0.place(0, 14, 0), window.__proto.cameraRig.recenter(), window.__proto.cameraRig.reset(), window.__v0.cameraOffset()`)
await sleep(1500)
await page.evaluate(`(() => { const P = window.__proto; P.loop.stop(); const ar = P.gameWorld.areas[0]; window.__v0.place(ar.position.x, ar.position.z, 0); for (let i = 0; i < 40; i++) P.loop.step(1/60); return true })()`)
const rows = await page.evaluate(`(async () => {
  const rows = await window.__v0.labels({ offset: ${JSON.stringify(camera.off)} })
  const byName = new Map(); window.__proto.scene.traverse((o) => { if (o.isInstancedMesh) byName.set(o.name, o) })
  for (const r of rows) { const m = byName.get(r.mesh); r.role = m?.userData?.roles?.[r.i] ?? 'secondary' }
  return rows
})()`, 300000)
// 3D signs (extruded titles, floor titles, floor arrows) from the generators' manifest (blender/reports/*.json).
const REPORTS = 'D:/Deloitte/Projects/interactive-drive/blender/reports'
const { readdirSync } = await import('node:fs')
const signs = readdirSync(REPORTS).filter((f) => f.endsWith('.json') && f !== 'summary.json')
  .flatMap((f) => (JSON.parse(readFileSync(`${REPORTS}/${f}`, 'utf8')).signs ?? []))
const geo = await page.evaluate(`(async () => {
  const P = window.__proto
  const THREE = await import(performance.getEntriesByType('resource').map((e) => e.name).find((n) => n.includes('/deps/three.js')))
  const cam = new THREE.PerspectiveCamera(P.camera.fov, 1280 / 720, P.camera.near, P.camera.far)
  const off = new THREE.Vector3(...${JSON.stringify(camera.off)})
  const az = P.settings.isoCamera.azimuth * Math.PI / 180
  const out = []
  for (const s of ${JSON.stringify(signs)}) {
    const c = new THREE.Vector3(...s.position)
    const floor = s.facing === 'floor'
    const up = floor ? new THREE.Vector3(-Math.sin(az), 0, -Math.cos(az)) : new THREE.Vector3(0, 1, 0)
    let facingErrDeg = 0
    if (!floor) { const d = ((s.facing - az) * 180 / Math.PI + 540) % 360 - 180; facingErrDeg = Math.abs(d) }
    cam.position.copy(c).setY(0).add(off); cam.lookAt(c.x, 0, c.z); cam.updateMatrixWorld()
    const a = c.clone().addScaledVector(up, -s.cap / 2).project(cam), b = c.clone().addScaledVector(up, s.cap / 2).project(cam)
    const px = Math.hypot((a.x - b.x) * 640, (a.y - b.y) * 360)
    out.push({ mesh: '3d:' + s.name, i: 0, text: s.text, role: s.role, floor, capScreenPx: Math.round(px * 10) / 10, contrast: null, facingErrDeg: Math.round(facingErrDeg * 10) / 10 })
  }
  return out
})()`)
rows.push(...geo.filter((r) => r.role !== 'decor'))
const decor = geo.filter((r) => r.role === 'decor')
page.close()
const visible = rows.filter((r) => r.facingErrDeg <= 90 || r.floor)   // the culled back face of a pair is not read
const fails = []
for (const r of visible) {
  const min = r.role === 'title' ? 18 : 14
  const why = []
  if (r.capScreenPx < min) why.push(`${r.capScreenPx} px < ${min}`)
  if (r.contrast !== null && r.contrast < 4.5) why.push(`contrast ${r.contrast}`)
  if (!r.floor && r.facingErrDeg > 20) why.push(`faces ${r.facingErrDeg} deg off`)
  if (why.length) fails.push({ mesh: r.mesh, role: r.role, text: r.text, why: why.join(', ') })
}
const bySet = {}
for (const r of visible) {
  const k = r.mesh.replace(/^[a-z_]+:people:tiles$/, 'people:tiles').replace(/^3d:decal_.*_title$/, '3d:floor titles').replace(/^3d:arrow_.*/, '3d:floor arrows').replace(/^3d:letters_.*/, '3d:intro letters')
  const s = (bySet[k] ??= { n: 0, min: Infinity, max: 0, fails: 0 })
  s.n++; s.min = Math.min(s.min, r.capScreenPx); s.max = Math.max(s.max, r.capScreenPx)
}
for (const f of fails) bySet[f.mesh.replace(/^[a-z_]+:people:tiles$/, 'people:tiles').replace(/^3d:decal_.*_title$/, '3d:floor titles').replace(/^3d:arrow_.*/, '3d:floor arrows').replace(/^3d:letters_.*/, '3d:intro letters')].fails++
writeFileSync(`${SCR}/../data/readability-${label}.json`, JSON.stringify({ camera, total: rows.length, read: visible.length, fails, bySet, rows, decor }, null, 1))
console.table(Object.fromEntries(Object.entries(bySet).map(([k, v]) => [k, { n: v.n, minPx: v.min, maxPx: v.max, fails: v.fails }])))
console.log(`${visible.length} read, ${fails.length} fail`)
process.exit(0)
