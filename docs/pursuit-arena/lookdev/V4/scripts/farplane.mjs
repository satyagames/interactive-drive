// node farplane.mjs -> far-plane pop check: max zoom-out frames with far 130 vs 1000, pixel difference per view.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { open } from './cdp.mjs'
const SCR = fileURLToPath(new URL('.', import.meta.url))
const out = SCR + '../farplane'
mkdirSync(out, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const page = await open('http://localhost:5173/?quality=high', { reducedMotion: true })
await page.waitFor(`!!document.querySelector('.start__button') && !document.querySelector('.start__button').hidden`, 90000)
await page.evaluate(`document.querySelector('.start__button').click()`)
await sleep(6000)
await page.evaluate(`window.__proto.gameWorld.streamRest().then(() => true)`)
await page.evaluate(readFileSync(SCR + 'audit-page.js', 'utf8') + ';true')
const views = { rfp_gate: [0, 112], hq_plaza: [0, 14], rnr_arena: [91, -53], edge_ne: [80, -80], spoke_w: [-60, 0] }
const zooms = ['wheel', 'overview']
const result = {}
for (const zoom of zooms) for (const [name0, [x, z]] of Object.entries(views)) {
  const name = `${name0}-z${zoom}`
  const shots = {}
  for (const far of [1000, 1001, 240]) {
    await page.evaluate(`(() => { const P = window.__proto; P.settings.isoCamera.far = ${far === 1001 ? 1000 : far}; P.cameraRig.clearFocus?.(); window.__v0.place(${x}, ${z}, 0); P.cameraRig.recenter(); P.cameraRig.reset();
      const cv = P.renderer.domElement; for (let i = 0; i < 20; i++) cv.dispatchEvent(new WheelEvent('wheel', { deltaY: 500, bubbles: true, cancelable: true }));
      if ('${zoom}' === 'overview') window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyO', key: 'o', bubbles: true })), window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyO', key: 'o', bubbles: true }));
      return true })()`)
    await sleep(2500)
    shots[far] = await page.evaluate(`(() => { const P = window.__proto; P.loop.stop(); P.post.render(0.016); const c = P.renderer.domElement; const g = document.createElement('canvas'); g.width = 320; g.height = 180; g.getContext('2d').drawImage(c, 0, 0, 320, 180); const d = g.getContext('2d').getImageData(0, 0, 320, 180).data; P.loop.start(); return { url: c.toDataURL('image/jpeg', 0.85), px: Array.from(d) } })()`)
    writeFileSync(`${out}/${name}-far${far}.jpg`, Buffer.from(shots[far].url.split(',')[1], 'base64'))
  }
  const diff = (a, b) => { let changed = 0; for (let i = 0; i < a.length; i += 4) { const d = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); if (d > 24) changed++ } return +(100 * changed / (a.length / 4)).toFixed(3) }
  result[name] = { far240VsFar1000: diff(shots[1000].px, shots[240].px), noiseFar1000Twice: diff(shots[1000].px, shots[1001].px) }
}
console.log(result)
writeFileSync(`${out}/result.json`, JSON.stringify(result, null, 1))
page.close(); process.exit(0)
