// node sweepattrib.mjs <base> <x,z;x,z...> -> per-object draws at those sweep positions (same placement as sweep.mjs)
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { open } from './cdp.mjs'
const SCR = fileURLToPath(new URL('.', import.meta.url))
const [base, list, port = '9333'] = process.argv.slice(2)
const spots = list.split(';').map((s) => s.split(',').map(Number))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const page = await open(`${base}/?quality=high`, { width: 1024, height: 768, port: Number(port) })
await page.waitFor(`!!document.querySelector('.start__button') && !document.querySelector('.start__button').hidden`, 90000)
await page.evaluate(`document.querySelector('.start__button').click()`)
await sleep(6000)
// V6: after the opening has finished (its floor signs gone); a V5 server has no opening.
await page.waitFor(`!window.__proto.opening || window.__proto.opening.stats.signs === 0`, 30000)
await page.evaluate(`window.__proto.gameWorld.streamRest().then(() => true)`)
await page.evaluate(readFileSync(SCR + 'audit-page.js', 'utf8') + ';true')
await page.evaluate(`(() => { const P = window.__proto; for (const id of [...P.reveal.pending]) P.reveal.revealDistrict(id); return true })()`)
await sleep(5000)
const out = await page.evaluate(`(async () => {
  const P = window.__proto, r = P.renderer, out = {}
  const frame = () => new Promise((res) => requestAnimationFrame(() => res()))
  for (const [x, z] of ${JSON.stringify(spots)}) {
    P.cameraRig.clearFocus?.(); window.__v0.place(x, z, 0); P.cameraRig.recenter(); P.cameraRig.reset()
    let still = 0, last = P.camera.position.clone()
    for (let f = 0; f < 600 && still < 5; f++) { await frame(); still = P.camera.position.distanceToSquared(last) < 1e-8 ? still + 1 : 0; last.copy(P.camera.position) }
    const g = {}
    const orig = r.renderBufferDirect.bind(r)
    r.renderBufferDirect = (cam, scene, geo, mat, obj, group) => { g[obj.name || '?'] = (g[obj.name || '?'] || 0) + 1; return orig(cam, scene, geo, mat, obj, group) }
    r.render(P.scene, P.camera)
    r.renderBufferDirect = orig
    out[x + ',' + z] = g
  }
  return out
})()`, 600000)
console.log(JSON.stringify(out))
page.close()
process.exit(0)
