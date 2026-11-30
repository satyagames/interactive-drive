import { readFileSync, writeFileSync } from 'node:fs'
import { open } from './cdp.mjs'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const page = await open(`http://localhost:5173/?quality=high`, { reducedMotion: true })
await page.waitFor(`!!document.querySelector('.start__button') && !document.querySelector('.start__button').hidden`, 90000)
await page.evaluate(`document.querySelector('.start__button').click()`)
await sleep(5000)
await page.evaluate(`window.__proto.gameWorld.streamRest().then(() => true)`)
const r = await page.evaluate(`(() => {
  const out = { meshes: 0, verts: 0, nanPos: 0, badNormal: 0, colourOut: 0, vcMaterials: new Set(), noColourOnVc: 0, materials: new Set() }
  window.__proto.gameWorld.group.traverse((o) => {
    if (!o.isMesh) return
    out.meshes++
    const g = o.geometry, p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color
    out.materials.add(o.material.name)
    if (o.material.vertexColors) { out.vcMaterials.add(o.material.name); if (!c) out.noColourOnVc++ }
    for (let i = 0; i < p.count; i++) {
      out.verts++
      if (!Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i))) out.nanPos++
      if (n) { const l = Math.hypot(n.getX(i), n.getY(i), n.getZ(i)); if (!(Math.abs(l - 1) < 0.02)) { out.badNormal++; (out.bad ??= {})[o.name] = ((out.bad[o.name]) ?? []).concat([+l.toFixed(3)]).slice(0, 4) } }
      if (c) for (let k = 0; k < 3; k++) { const v = c.getComponent(i, k); if (!(v >= 0 && v <= 1.0001)) out.colourOut++ }
    }
  })
  return { bad: out.bad, ...out, vcMaterials: out.vcMaterials.size, materials: out.materials.size }
})()`)
console.log(JSON.stringify(r))
console.log(page.logs.filter((l) => /^(error|warning|EXC)/.test(l)).join('\n') || 'console clean')
page.close(); process.exit(0)
