import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { open } from './cdp.mjs'
const SCR = fileURLToPath(new URL('.', import.meta.url))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const out = process.argv[2]
const page = await open('http://localhost:5173/?quality=high', { preload: readFileSync(SCR + 'hook.js', 'utf8'), reducedMotion: true })
await page.waitFor(`!!document.querySelector('.start__button') && !document.querySelector('.start__button').hidden`, 90000)
await page.evaluate(`document.querySelector('.start__button').click()`)
await sleep(300)
await page.screenshot(`${out}/rm-0.3s-high.png`)
await sleep(6000)
await page.evaluate(readFileSync(SCR + 'audit-page.js', 'utf8') + ';true')
for (const [name, x, z] of [['edge-s', 0, 128], ['edge-ne', 92, -92]]) {
  await page.evaluate(`(() => { const P = window.__proto; window.__v0.place(${x}, ${z}, 0); P.cameraRig.recenter(); P.cameraRig.reset(); return true })()`)
  await sleep(1500)
  for (let i = 0; i < 30; i++) await page.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 640, y: 360, deltaX: 0, deltaY: 400 })
  await sleep(2500)
  await page.screenshot(`${out}/${name}-zoomout-high.png`)
}
console.log(page.logs.filter((l) => /^(error|warning|EXC)/.test(l)).join('\n') || 'console clean')
page.close(); process.exit(0)
