// node shots.mjs <outDir> [quality] [--intro] [--dsf=2] [--rm]  -> bookmark frames + intro frames + console
import { readFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { open } from './cdp.mjs'
const SCR = fileURLToPath(new URL('.', import.meta.url))
const REPO = 'D:/Deloitte/Projects/interactive-drive'
const args = process.argv.slice(2)
const out = args[0]
const quality = args[1] && !args[1].startsWith('--') ? args[1] : 'high'
const intro = args.includes('--intro')
const rm = args.includes('--rm')
const dsf = Number((args.find((a) => a.startsWith('--dsf=')) ?? '--dsf=1').slice(6))
const extra = args.find((a) => a.startsWith('--views='))
mkdirSync(out, { recursive: true })
const seed = JSON.parse(readFileSync(`${REPO}/content/arena.seed.json`, 'utf8'))
const rnr = seed.pillars.find((p) => p.id === 'rnr') ?? seed.territories.find((p) => p.id === 'rnr')
let views = { rfp_gate: [0, 112], hq_plaza: [0, 14], rnr_arena: [rnr.position[0], rnr.position[2]] }
if (extra) views = Object.fromEntries(extra.slice(8).split(';').map((v) => { const [n, x, z] = v.split(','); return [n, [+x, +z]] }))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const page = await open(`${process.env.BASE ?? 'http://localhost:5174'}/?quality=${quality}`, { preload: readFileSync(SCR + 'hook.js', 'utf8'), reducedMotion: rm, dsf })
try { await page.waitFor(`!!document.querySelector('.start__button') && !document.querySelector('.start__button').hidden`, 60000) } catch (e) { console.log(page.logs.slice(0, 15).join(String.fromCharCode(10)).slice(0, 4000)); page.close(); process.exit(1) }
if (intro) { await sleep(500); await page.screenshot(`${out}/intro-0-ready-${quality}.png`) }
const t0 = Date.now()
await page.evaluate(`document.querySelector('.start__button').click()`)
if (intro) for (const t of [400, 1000, 2000, 3500, 6000]) { await sleep(Math.max(0, t - (Date.now() - t0))); await page.screenshot(`${out}/intro-${(t / 1000).toFixed(1)}s-${quality}.png`) }
else await sleep(7500)
await page.evaluate(`window.__proto.gameWorld.streamRest().then(() => true)`)
await page.evaluate(readFileSync(SCR + 'audit-page.js', 'utf8') + ';true')
for (const [name, [x, z]] of Object.entries(views)) {
  await page.evaluate(`(() => { const P = window.__proto; P.cameraRig.clearFocus?.(); window.__v0.place(${x}, ${z}, 0); P.cameraRig.recenter(); P.cameraRig.reset(); return true })()`)
  await sleep(3200)
  await page.evaluate(`(() => { const P = window.__proto; if (P.stationPanel?.isOpen) P.stationPanel.hide(); return true })()`)
  await sleep(400)
  await page.screenshot(`${out}/${name}-${quality}.png`)
}
console.log(page.logs.filter((l) => /^(error|warning|EXC)/.test(l)).slice(0, 12).join('\n') || 'console clean')
page.close()
process.exit(0)
