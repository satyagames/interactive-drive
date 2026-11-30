import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { open } from './cdp.mjs'
const SCR = fileURLToPath(new URL('.', import.meta.url))
const REPO = 'D:/Deloitte/Projects/interactive-drive'
const [label, quality = 'high', portArg] = process.argv.slice(2)
const base = process.env.BASE ?? 'http://localhost:5174'
const seed = JSON.parse(readFileSync(`${REPO}/content/arena.seed.json`, 'utf8'))
const views = { rfp_gate: [0, 112], hq_plaza: [0, 14], decade_drive: [0, 70] }
for (const d of [...seed.territories, ...seed.pillars]) views[d.id] = [d.position[0], d.position[2]]
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const page = await open(`${base}/?quality=${quality}`, { preload: readFileSync(SCR + 'hook.js', 'utf8'), reducedMotion: true })
await page.waitFor(`!!document.querySelector('.start__button') && !document.querySelector('.start__button').hidden`, 90000)
await page.evaluate(`document.querySelector('.start__button').click()`)
await sleep(6000)
// V6: measure after the opening has finished (its floor signs gone).
await page.waitFor(`window.__proto.opening.stats.signs === 0`, 30000)
await page.evaluate(`window.__proto.gameWorld.streamRest().then(() => true)`)
await page.evaluate(readFileSync(SCR + 'audit-page.js', 'utf8') + ';true')
const out = {}
for (const [name, [x, z]] of Object.entries(views)) {
  await page.evaluate(`(() => { const P = window.__proto; P.cameraRig.clearFocus?.(); window.__v0.place(${x}, ${z}, 0); P.cameraRig.recenter(); P.cameraRig.reset(); return true })()`)
  await sleep(2500)
  out[name] = await page.evaluate(`(() => {
    const P = window.__proto, r = P.renderer
    P.loop.stop()
    const orig = r.renderBufferDirect; const g = {}
    r.renderBufferDirect = function (cam, scene, geo, mat, obj, grp) {
      const parts = []; let n = obj; while (n) { parts.unshift(n.name || n.type); n = n.parent }
      const key = (obj.name||"?")+" @ "+parts.slice(1, 5).join('/') + ' | ' + (obj.isInstancedMesh ? 'inst' : obj.isMesh ? 'mesh' : obj.type)
      g[key] = (g[key] || 0) + 1
      return orig.apply(this, arguments)
    }
    r.info.autoReset = false; r.info.reset(); P.post.render(0.016)
    const calls = r.info.render.calls
    r.renderBufferDirect = orig
    const dyn = []; P.scene.traverse((o) => { if (o.userData?.dynamic) dyn.push(o) })
    for (const o of dyn) o.frustumCulled = false
    r.info.reset(); P.post.render(0.016)
    const callsNoCull = r.info.render.calls
    for (const o of dyn) o.frustumCulled = true
    r.info.autoReset = true
    P.loop.start()
    return { calls, callsNoCull, groups: Object.entries(g).sort((a, b) => b[1] - a[1]) }
  })()`)
  console.log(name, out[name].calls, out[name].callsNoCull)
}
writeFileSync(`${SCR}/attrib-${label}-${quality}.json`, JSON.stringify(out, null, 1))
page.close(); process.exit(0)
