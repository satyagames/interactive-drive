// node measure.mjs <label> [quality...]  -> measure-<label>.json : calls, tris, GPU ms per district view
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { open } from './cdp.mjs'
const SCR = fileURLToPath(new URL('.', import.meta.url))
const REPO = 'D:/Deloitte/Projects/interactive-drive'
const [label, ...qs] = process.argv.slice(2)
const qualities = qs.length ? qs : ['high', 'low']
const seed = JSON.parse(readFileSync(`${REPO}/content/arena.seed.json`, 'utf8'))
const views = { rfp_gate: [0, 112], hq_plaza: [0, 14], decade_drive: [0, 70] }
for (const d of [...seed.territories, ...seed.pillars]) views[d.id] = [d.position[0], d.position[2]]
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const out = {}
for (const quality of qualities) {
  const page = await open(`${process.env.BASE ?? 'http://localhost:5174'}/?quality=${quality}`, { preload: readFileSync(SCR + 'hook.js', 'utf8'), reducedMotion: true, dsf: Number(process.env.DSF ?? 1) })
  await page.waitFor(`!!document.querySelector('.start__button') && !document.querySelector('.start__button').hidden`, 90000)
  await page.evaluate(`document.querySelector('.start__button').click()`)
  await sleep(6000)
  // V6: measure after the opening has finished (its floor signs gone).
  await page.waitFor(`window.__proto.opening.stats.signs === 0`, 30000)
  await page.evaluate(`window.__proto.gameWorld.streamRest().then(() => true)`)
  await page.evaluate(readFileSync(SCR + 'audit-page.js', 'utf8') + ';true')
  out[quality] = { dpr: await page.evaluate('window.__proto.renderer.getPixelRatio()'), views: {} }
  for (const [name, [x, z]] of Object.entries(views)) {
    await page.evaluate(`(() => { const P = window.__proto; P.cameraRig.clearFocus?.(); window.__v0.place(${x}, ${z}, 0); P.cameraRig.recenter(); P.cameraRig.reset(); return true })()`)
    await sleep(2500)
    out[quality].views[name] = await page.evaluate(`(async () => {
      const P = window.__proto, r = P.renderer, gl = r.getContext()
      if (P.stationPanel?.isOpen) P.stationPanel.hide()
      P.loop.stop()
      r.info.autoReset = false; r.info.reset(); P.post.render(0.016)
      const o = { calls: r.info.render.calls, tris: r.info.render.triangles }
      r.info.autoReset = true
      const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2')
      if (ext) {
        const ms = []
        for (let k = 0; k < 5; k++) {
          const q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q)
          for (let i = 0; i < 20; i++) P.post.render(0.016)
          gl.endQuery(ext.TIME_ELAPSED_EXT)
          for (let t = 0; t < 200 && !gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE); t++) await new Promise((res) => setTimeout(res, 10))
          if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) ms.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6 / 20)
          gl.deleteQuery(q)
        }
        ms.sort((a, b) => a - b); o.gpuMs = +ms[Math.floor(ms.length / 2)].toFixed(3)
      }
      P.loop.start()
      return o
    })()`)
  }
  out[quality].console = page.logs.filter((l) => /^(error|warning|EXC)/.test(l)).slice(0, 10)
  page.close()
  await sleep(800)
}
writeFileSync(`${SCR}/measure-${label}.json`, JSON.stringify(out, null, 1))
for (const [q, v] of Object.entries(out)) {
  const rows = Object.entries(v.views)
  console.log(q, 'dpr', v.dpr, 'maxCalls', Math.max(...rows.map(([, o]) => o.calls)), 'maxTris', Math.max(...rows.map(([, o]) => o.tris)), 'medianGpu', rows.map(([, o]) => o.gpuMs).sort((a, b) => a - b)[rows.length >> 1])
  console.log(rows.map(([n, o]) => `${n}:${o.calls}/${o.tris}/${o.gpuMs}`).join('  '))
  console.log(v.console.join('\n'))
}
process.exit(0)
