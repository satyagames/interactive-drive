// node gpu-ab.mjs  -> GPU ms (timer query) V0 (5174) vs V1 (5173), high/low, DSF 1 and 2, two views, interleaved
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { open } from './cdp.mjs'
const SCR = fileURLToPath(new URL('.', import.meta.url))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const views = { rfp_gate: [0, 112], hq_plaza: [0, 14], pace: null }
const seed = JSON.parse(readFileSync('D:/Deloitte/Projects/interactive-drive/content/arena.seed.json', 'utf8'))
const pace = [...seed.territories, ...seed.pillars].find((d) => d.id === 'pace'); views.pace = [pace.position[0], pace.position[2]]
const results = []
async function run(port, quality, dsf) {
  const page = await open(`http://localhost:${port}/?quality=${quality}`, { preload: readFileSync(SCR + 'hook.js', 'utf8'), reducedMotion: true, dsf, port: 9334 })
  await page.waitFor(`!!document.querySelector('.start__button') && !document.querySelector('.start__button').hidden`, 120000)
  await page.evaluate(`document.querySelector('.start__button').click()`)
  await sleep(6000)
  await page.evaluate(`window.__proto.gameWorld.streamRest().then(() => true)`)
  await page.evaluate(readFileSync(SCR + 'audit-page.js', 'utf8') + ';true')
  const row = { build: port === 5174 ? 'V0' : 'V1', quality, dsf, dpr: await page.evaluate('window.__proto.renderer.getPixelRatio()') }
  for (const [name, [x, z]] of Object.entries(views)) {
    await page.evaluate(`(() => { const P = window.__proto; P.cameraRig.clearFocus?.(); window.__v0.place(${x}, ${z}, 0); P.cameraRig.recenter(); P.cameraRig.reset(); return true })()`)
    await sleep(2500)
    row[name] = await page.evaluate(`(async () => {
      const P = window.__proto, gl = P.renderer.getContext()
      if (P.stationPanel?.isOpen) P.stationPanel.hide()
      P.loop.stop()
      const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2')
      for (let i = 0; i < 30; i++) P.post.render(0.016)
      const ms = []
      for (let k = 0; k < 15; k++) {
        const q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q)
        for (let i = 0; i < 40; i++) P.post.render(0.016)
        gl.endQuery(ext.TIME_ELAPSED_EXT)
        for (let t = 0; t < 400 && !gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE); t++) await new Promise((res) => setTimeout(res, 5))
        if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) ms.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6 / 40)
        gl.deleteQuery(q)
      }
      P.loop.start()
      ms.sort((a, b) => a - b)
      return +ms[Math.floor(ms.length / 2)].toFixed(3)
    })()`)
  }
  page.close()
  await sleep(800)
  results.push(row)
  console.log(JSON.stringify(row))
}
const PLAN = process.env.PLAN ?? 'full'
if (PLAN === 'high') { for (const dsf of [1, 2]) for (let rep = 0; rep < 3; rep++) { await run(5174, 'high', dsf); await run(5173, 'high', dsf) } }
else if (PLAN === 'low') { for (let rep = 0; rep < 3; rep++) { await run(5174, 'low', 1); await run(5173, 'low', 1) } }
else for (const dsf of [1, 2]) for (const quality of ['high', 'low']) for (let rep = 0; rep < 2; rep++) { await run(5174, quality, dsf); await run(5173, quality, dsf) }
writeFileSync(SCR + `gpu-ab-${process.env.TAG ?? PLAN}.json`, JSON.stringify(results, null, 1))
process.exit(0)
