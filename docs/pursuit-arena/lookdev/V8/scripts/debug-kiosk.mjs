// node debug-kiosk.mjs: why gen_ai_insider does not unlock (V8 finding). Stands the car where the badge test does and
// reports the area / hotspot state and what the press opens.
import { open } from './cdp.mjs'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const page = await open(`${process.env.BASE ?? 'http://localhost:5174'}/?opening=short`)
await page.waitFor(`!!document.querySelector('.start__button') && !document.querySelector('.start__button').hidden`, 120000)
await page.evaluate(`document.querySelector('.start__button').click(), true`)
await page.waitFor(`window.__proto?.opening?.live === true`, 30000)
await page.evaluate(`window.__proto.gameWorld.streamRest().then(() => true)`, 120000)
const r = await page.evaluate(`(async () => {
  const P = window.__proto, sc = P.showcase
  const seed = P.content.seed ?? null
  const kiosk = sc.modules.find((m) => m.name === 'newsstand')
  const layout = sc.layout.newsstand
  const district = 'innovation'
  const f = sc.frames.get(district)
  const c = f.toWorld(layout.lx, layout.lz)
  const out = { centre: c, radius: layout.radius }
  const opened = []
  P.stationPanel.onChange((n) => n && opened.push(n.id))
  const frame = () => new Promise((res) => requestAnimationFrame(() => res()))
  for (const k of [0, 1, 2]) {
    const a = sc.viewYaw + (k * Math.PI * 2) / 12
    const x = c.x + Math.sin(a) * (layout.radius + 2), z = c.z + Math.cos(a) * (layout.radius + 2)
    P.vehicle.body.setTranslation({ x, y: 0.6, z }, true); P.vehicle.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
    for (let i = 0; i < 4; i++) await frame()
    const state = { k, at: [+x.toFixed(1), +z.toFixed(1)], car: [+P.vehicle.position.x.toFixed(1), +P.vehicle.position.z.toFixed(1)], area: P.areas.active, hotspot: sc.activeHotspot }
    sc.hotspots.press()
    for (let i = 0; i < 3; i++) await frame()
    state.opened = opened.slice(-1)[0] ?? null
    out[k] = state
  }
  out.exhibitCounters = P.game.store.state.exhibits
  return out
})()`, 60000)
console.log(JSON.stringify(r, null, 1))
page.close()
process.exit(0)
