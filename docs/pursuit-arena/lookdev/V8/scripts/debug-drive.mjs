// node debug-drive.mjs [rm]: what the car does while ArrowUp is held (CDP keys), sampled during the hold.
import { open } from './cdp.mjs'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const rm = process.argv.includes('rm')
const page = await open(`${process.env.BASE ?? 'http://localhost:5174'}/?opening=short`, { reducedMotion: rm })
await page.waitFor(`!!document.querySelector('.start__button') && !document.querySelector('.start__button').hidden`, 120000)
const before = await page.evaluate(`({ active: document.activeElement?.className, hasFocus: document.hasFocus() })`)
await page.evaluate(`document.querySelector('.start__button').click(), true`)
await page.waitFor(`window.__proto?.opening?.live === true`, 30000)
await sleep(500)
const s = (label) => page.evaluate(`(() => { const P = window.__proto; return { label: ${JSON.stringify(label)}, speed: +P.vehicle.state.speed.toFixed(2), x: +P.vehicle.position.x.toFixed(2), z: +P.vehicle.position.z.toFixed(2), throttle: P.input.state.throttle, hold: P.opening.stats, active: document.activeElement?.id || document.activeElement?.tagName } })()`)
const rows = [before, await s('rest')]
await page.keyEv('rawKeyDown', 'ArrowUp', 'ArrowUp', 38)
for (const t of [300, 600, 1000, 1500]) { await sleep(t === 300 ? 300 : t === 600 ? 300 : t === 1000 ? 400 : 500); rows.push(await s(`held ${t}`)) }
await page.keyEv('keyUp', 'ArrowUp', 'ArrowUp', 38)
rows.push(await s('released'))
console.log(JSON.stringify(rows, null, 1).slice(0, 4000))
page.close()
process.exit(0)
