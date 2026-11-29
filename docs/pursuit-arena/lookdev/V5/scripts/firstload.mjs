// node firstload.mjs [url]  -> bytes fetched before the start button shows and within 15 s (production preview)
import { open } from './cdp.mjs'
const url = process.argv[2] ?? 'http://localhost:4173/'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const page = await open(url)
await page.waitFor(`!!document.querySelector('.start__button') && !document.querySelector('.start__button').hidden`, 90000)
const sum = `performance.getEntriesByType('resource').concat(performance.getEntriesByType('navigation')).reduce((s, e) => s + (e.decodedBodySize || 0), 0)`
const before = await page.evaluate(sum)
await sleep(15000)
const after = await page.evaluate(sum)
const font = await page.evaluate(`performance.getEntriesByType('resource').filter((e) => e.name.endsWith('.woff2')).map((e) => e.name.split('/').pop() + ' ' + e.encodedBodySize)`)
console.log({ beforeStartMB: (before / 1048576).toFixed(2), within15sMB: (after / 1048576).toFixed(2), font })
page.close()
process.exit(0)
