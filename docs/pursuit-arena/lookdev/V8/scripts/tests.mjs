// node tests.mjs -> nav + audio tests on high (#debug), and console per tier
import { open } from './cdp.mjs'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const out = {}
for (const quality of ['high', 'medium', 'low']) {
  const page = await open(`${process.env.BASE ?? 'http://localhost:5174'}/?quality=${quality}#debug`, { extraArgs: ['--autoplay-policy=no-user-gesture-required'] })
  await page.waitFor(`!!document.querySelector('.start__button') && !document.querySelector('.start__button').hidden`, 90000)
  await page.click(640, 365)
  await page.evaluate(`document.querySelector('.start__button')?.click(), true`).catch(() => {})
  await sleep(7000)
  if (quality === 'high') {
    const nav = await page.evaluate(`window.__proto.navTest().then(r => ({ passed: r.passed, fails: r.rows.filter(x => !x.pass).map(x => JSON.stringify(x).slice(0, 200)), n: r.rows.length, notes: r.notes }))`, 600000)
    const audio = await page.evaluate(`window.__proto.audioTest().then(r => ({ passed: r.passed, fails: (r.rows ?? []).filter(x => !x.pass).map(x => JSON.stringify(x).slice(0, 200)), n: (r.rows ?? []).length, notes: r.notes }))`, 600000)
    out.nav = nav; out.audio = audio
    // The badge test (Debug -> Run badge test): every badge through the real detection paths; it reports in the console.
    await page.evaluate(`(() => { const b = [...document.querySelectorAll('.lil-gui .name')].find((n) => /Run badge test/.test(n.textContent)); b?.closest('.controller')?.querySelector('button')?.click(); return Boolean(b) })()`)
    for (let i = 0; i < 240 && !page.logs.some((l) => /Badge test:/.test(l)); i++) await sleep(500)
    out.badges = page.logs.filter((l) => /Badge test:/.test(l))
  }
  out[`console_${quality}`] = page.logs.filter((l) => /^(error|warning|EXC)/.test(l)).slice(0, 10)
  page.close()
  await sleep(800)
}
console.log(JSON.stringify(out, null, 1))
process.exit(0)
