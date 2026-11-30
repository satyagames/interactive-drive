// node flow.mjs <url> <outJson>: Lighthouse a11y over the menu screens (a user flow of snapshots).
import { writeFileSync } from 'node:fs'
import puppeteer from 'puppeteer-core'
import { startFlow } from 'lighthouse'

const [url, out] = process.argv.slice(2)
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] })
const results = {}
for (const [label, width, height] of [['1280', 1280, 800], ['360', 360, 780]]) {
  const page = await browser.newPage()
  await page.setViewport({ width, height })
  const flow = await startFlow(page, { config: { extends: 'lighthouse:default', settings: { onlyCategories: ['accessibility'], formFactor: width < 600 ? 'mobile' : 'desktop', screenEmulation: { disabled: true } } } })
  await page.goto(url)
  await page.waitForSelector('.start__button:not([hidden])', { timeout: 120000 })
  const snap = async (name) => { await new Promise((r) => setTimeout(r, 700)); await flow.snapshot({ name }) }
  await snap('start (ready)')
  await page.click('.start__button')
  await new Promise((r) => setTimeout(r, 4000))
  await snap('playing (HUD)')
  await page.keyboard.press('Escape')
  await snap('menu')
  for (const view of ['controls', 'graphics', 'reset', 'credits']) {
    await page.click(`[data-view-open="${view}"]`)
    await snap(`menu: ${view}`)
    await page.keyboard.press('Escape')
    await new Promise((r) => setTimeout(r, 300))
  }
  await page.click('#passport-open')
  await snap('passport')
  await page.keyboard.press('Escape')
  await new Promise((r) => setTimeout(r, 300))
  if (await page.$eval('#menu', (m) => m.hidden)) await page.keyboard.press('Escape')
  await page.click('#sound-open')
  await snap('sound')
  await page.keyboard.press('Escape')
  await new Promise((r) => setTimeout(r, 300))
  if (!(await page.$eval('#menu', (m) => m.hidden))) await page.keyboard.press('Escape')
  // A station panel, and Things in view (V7).
  await page.evaluate(() => document.getElementById('app').focus())
  await page.keyboard.press('Tab')
  await snap('things in view')
  await page.keyboard.press('Enter')
  await snap('a panel from Things in view')
  const result = await flow.createFlowResult()
  results[label] = result.steps.map((s) => ({ name: s.name, score: Math.round((s.lhr.categories.accessibility?.score ?? 0) * 100), failing: Object.values(s.lhr.audits).filter((a) => a.score === 0 && a.scoreDisplayMode === 'binary').map((a) => a.id) }))
  await page.close()
}
await browser.close()
writeFileSync(out, JSON.stringify(results, null, 1))
for (const [k, v] of Object.entries(results)) console.log(k, v.map((s) => `${s.name}: ${s.score}${s.failing.length ? ' ' + s.failing.join(',') : ''}`).join(' | '))
