import { open } from './cdp.mjs'
import { writeFileSync } from 'node:fs'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const page = await open(`http://localhost:5173/?quality=high#debug`, { extraArgs: ['--autoplay-policy=no-user-gesture-required'] })
await page.waitFor(`!!document.querySelector('.start__button') && !document.querySelector('.start__button').hidden`, 90000)
await page.evaluate(`document.querySelector('.start__button')?.click(), true`).catch(() => {})
await sleep(7000)
const r = await page.evaluate(`window.__proto.navTest({ sections: 'D', captureFlicker: true }).then(r => ({ rows: r.rows.filter(x => x.id.startsWith('D')).map(x => x.id + ' ' + x.measured + ' ' + x.pass), caps: r.captures }))`, 600000)
console.log(r.rows.join('\n'))
for (const [k, v] of Object.entries(r.caps ?? {})) writeFileSync(`../flick-${k.replace(/[^a-z0-9_.@-]/gi, '_')}.png`, Buffer.from(v.split(',')[1], 'base64'))
page.close(); process.exit(0)
