// node badges.mjs  -> ../data/badges-v8.json
// The badge test (#debug -> Debug -> Run badge test): every badge through its real detection path, from a clean store
// (a fresh headless profile, so nobody's progress is touched). It reports through console.log; a hook keeps the report.
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { open } from './cdp.mjs'
const SCR = fileURLToPath(new URL('.', import.meta.url))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const page = await open(`${process.env.BASE ?? 'http://localhost:5174'}/?opening=short#debug`, { extraArgs: ['--autoplay-policy=no-user-gesture-required'] })
await page.waitFor(`!!document.querySelector('.start__button') && !document.querySelector('.start__button').hidden`, 120000)
await page.evaluate(`document.querySelector('.start__button').click(), true`)
await page.waitFor(`window.__proto?.opening?.live === true`, 30000)
await sleep(1000)
await page.evaluate(`(() => {
  window.__badge = null
  const orig = console.log
  console.log = (...a) => { if (/Badge test:/.test(String(a[0]))) { const r = a[1]; window.__badge = { msg: a[0], passed: r.passed, results: JSON.parse(JSON.stringify(r.results ?? [])), rest: JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(r).filter(([k]) => k !== 'results')))) }; console.log = orig } orig(...a) }
  ;[...document.querySelectorAll('.lil-gui button')].find((b) => /Run badge test/.test(b.textContent)).click()
  return true
})()`)
const t0 = Date.now()
await page.waitFor(`window.__badge !== null`, 900000)
const report = await page.evaluate(`window.__badge`)
report.seconds = Math.round((Date.now() - t0) / 1000)
report.console = page.logs.filter((l) => /^(error|EXC)/.test(l))
writeFileSync(`${SCR}/../data/badges-v8.json`, JSON.stringify(report, null, 1))
console.log(report.msg, report.passed, report.results.length, JSON.stringify(report.rest).slice(0, 300), report.seconds, 's', report.console.length)
page.close()
process.exit(0)
