// node collider-shots.mjs <outDir> [quality] -> Show-colliders frames (#debug -> Physics -> Show colliders)
// at the 3 bookmarks and the V3 fix spots. Needs the dev server on :5173 and ./cdp.mjs + ./hook.js + ./audit-page.js.
import { readFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { open } from './cdp.mjs'
const SCR = fileURLToPath(new URL('.', import.meta.url))
const REPO = 'D:/Deloitte/Projects/interactive-drive'
const [out, quality = 'high'] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const seed = JSON.parse(readFileSync(`${REPO}/content/arena.seed.json`, 'utf8'))
const at = (id) => { const d = [...seed.territories, ...seed.pillars].find((p) => p.id === id); return [d.position[0], d.position[2]] }
const views = {
  rfp_gate: [0, 112], hq_plaza: [0, 14], rnr_arena: at('rnr'),
  hq_zero_portal: [-6, 12], catalyst_bridge: at('catalyst'), studio_easel: at('studio'), consulting_gears: at('consulting'),
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const page = await open(`http://localhost:5173/?quality=${quality}#debug`, { preload: readFileSync(SCR + 'hook.js', 'utf8'), reducedMotion: true })
await page.waitFor(`!!document.querySelector('.start__button') && !document.querySelector('.start__button').hidden`, 90000)
await page.evaluate(`document.querySelector('.start__button').click()`)
await sleep(6000)
await page.evaluate(`window.__proto.gameWorld.streamRest().then(() => true)`)
await page.evaluate(readFileSync(SCR + 'audit-page.js', 'utf8') + ';true')
await page.evaluate(`(() => { window.__proto.settings.debug.showColliders = true; return true })()`)
for (const [name, [x, z]] of Object.entries(views)) {
  await page.evaluate(`(() => { const P = window.__proto; P.cameraRig.clearFocus?.(); window.__v0.place(${x}, ${z + 8}, 0); P.cameraRig.recenter(); P.cameraRig.reset(); return true })()`)
  await sleep(3000)
  await page.evaluate(`(() => { const P = window.__proto; if (P.stationPanel?.isOpen) P.stationPanel.hide(); return true })()`)
  await sleep(400)
  await page.screenshot(`${out}/colliders-${name}-${quality}.png`)
}
const errors = page.logs.filter((l) => /^(error|EXC)/.test(l))
console.log(errors.length ? errors.join('\n') : 'console clean')
page.close()
process.exit(0)
