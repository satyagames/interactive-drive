// node sweep.mjs <label> [quality] [base]  -> sweep-<label>.json
// F1's 101-position draw-call sweep (docs/memory/progress.md "Baseline F1"): every district revealed, the car
// placed on a 22 m grid within 125 m of the centre, the camera recentred and waited on until it has not moved for
// 5 frames, then one scene render (no post) read from renderer.info. Needs ./cdp.mjs and ./audit-page.js beside it
// and a dev server (window.__proto is dev-only).
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { open } from './cdp.mjs'
const SCR = fileURLToPath(new URL('.', import.meta.url))
const [label = 'run', quality = 'high', base = process.env.BASE ?? 'http://localhost:5174'] = process.argv.slice(2)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const page = await open(`${base}/?quality=${quality}`, { width: 1024, height: 768 })
await page.waitFor(`!!document.querySelector('.start__button') && !document.querySelector('.start__button').hidden`, 90000)
await page.evaluate(`document.querySelector('.start__button').click()`)
await sleep(6000)
// V6: measure after the opening has finished (its floor signs gone).
await page.waitFor(`window.__proto.opening.stats.signs === 0`, 30000)
await page.evaluate(`window.__proto.gameWorld.streamRest().then(() => true)`)
await page.evaluate(readFileSync(SCR + 'audit-page.js', 'utf8') + ';true')
await page.evaluate(`(() => { const P = window.__proto; for (const id of [...P.reveal.pending]) P.reveal.revealDistrict(id); return true })()`)
await sleep(5000)
const rows = await page.evaluate(`(async () => {
  const P = window.__proto, r = P.renderer, out = []
  const frame = () => new Promise((res) => requestAnimationFrame(() => res()))
  const owner = (o) => { for (let p = o; p; p = p.parent) { if (p.name === 'vehicle' || /^cart/.test(p.name)) return 'car'; if (/^district:/.test(p.name)) return /:dyn:/.test(o.name) ? 'props' : 'world'; if (p.name === 'showcase') return 'showcase' } return 'rest' }
  for (let x = -132; x <= 132; x += 22) for (let z = -132; z <= 132; z += 22) {
    if (Math.hypot(x, z) > 125) continue
    P.cameraRig.clearFocus?.(); window.__v0.place(x, z, 0); P.cameraRig.recenter(); P.cameraRig.reset()
    let still = 0, last = P.camera.position.clone()
    for (let f = 0; f < 600 && still < 5; f++) { await frame(); still = P.camera.position.distanceToSquared(last) < 1e-8 ? still + 1 : 0; last.copy(P.camera.position) }
    const split = {}
    const orig = r.renderBufferDirect.bind(r)
    r.renderBufferDirect = (cam, scene, geo, mat, obj, group) => { const k = owner(obj); split[k] = (split[k] || 0) + 1; return orig(cam, scene, geo, mat, obj, group) }
    r.info.autoReset = false; r.info.reset(); r.render(P.scene, P.camera)
    out.push({ x, z, calls: r.info.render.calls, tris: r.info.render.triangles, split })
    r.info.autoReset = true; r.renderBufferDirect = orig
  }
  return out
})()`, 900000)
const calls = rows.map((r) => r.calls).sort((a, b) => a - b)
const q = (p) => calls[Math.min(calls.length - 1, Math.floor(p * calls.length))]
const summary = { label, quality, positions: rows.length, worst: calls.at(-1), median: q(0.5), p90: q(0.9), min: calls[0], atOrOver150: calls.filter((c) => c >= 150).length, maxTris: Math.max(...rows.map((r) => r.tris)) }
writeFileSync(`${SCR}/sweep-${label}.json`, JSON.stringify({ summary, rows }, null, 1))
console.log(summary)
console.log(page.logs.filter((l) => /^(error|EXC)/.test(l)).slice(0, 5).join('\n') || 'console clean')
page.close()
process.exit(0)
