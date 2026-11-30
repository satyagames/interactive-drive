// node gpu.mjs  -> ../data/gpu-v8.json
// Doc 16 V8: GPU ms of the whole frame and of each post effect, high and low tier, at the RFP Gate and HQ plaza.
// Timer queries (EXT_disjoint_timer_query_webgl2) around 20 frames of the real post.render, median of 5 batches;
// an effect's cost is the frame with it on minus the frame with only it off. Shading (bounce, reveal, hover) is one
// shader and can't be switched off without a recompile: its V1 cost stands (lookdev/V1), and the hover adds a
// uniform test per fragment (V7).
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { open } from './cdp.mjs'
const SCR = fileURLToPath(new URL('.', import.meta.url))
const BASE = process.env.BASE ?? 'http://localhost:5174'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const views = { rfp_gate: [0, 112], hq_plaza: [0, 14] }
const out = {}
for (const quality of ['high', 'low']) {
  const page = await open(`${BASE}/?quality=${quality}&opening=short`, { width: 1600, height: 900 })
  await page.waitFor(`!!document.querySelector('.start__button') && !document.querySelector('.start__button').hidden`, 120000)
  await page.evaluate(`document.querySelector('.start__button').click(), true`)
  await page.waitFor(`window.__proto?.opening?.live === true`, 30000)
  await page.evaluate(`window.__proto.gameWorld.streamRest().then(() => true)`, 120000)
  await page.evaluate(readFileSync(SCR + 'audit-page.js', 'utf8') + ';true')
  out[quality] = { dpr: await page.evaluate(`window.__proto.renderer.getPixelRatio()`), views: {} }
  for (const [name, [x, z]] of Object.entries(views)) {
    await page.evaluate(`(() => { const P = window.__proto; window.__v0.place(${x}, ${z}, 0); P.cameraRig.recenter(); P.cameraRig.reset(); return true })()`)
    await sleep(3000)
    out[quality].views[name] = await page.evaluate(`(async () => {
      const P = window.__proto, gl = P.renderer.getContext(), post = P.settings.post
      const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2')
      if (!ext) return { error: 'no timer query' }
      P.loop.stop()
      async function batch() {
        const q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q)
        for (let i = 0; i < 20; i++) P.post.render(0.016)
        gl.endQuery(ext.TIME_ELAPSED_EXT)
        for (let t = 0; t < 300 && !gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE); t++) await new Promise((r) => setTimeout(r, 10))
        const ok = !gl.getParameter(ext.GPU_DISJOINT_EXT)
        const v = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6 / 20
        gl.deleteQuery(q)
        return ok ? v : null
      }
      const median = (a) => { const b = a.filter((v) => v !== null).sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : null }
      const saved = { enabled: post.enabled, bloom: post.bloom.enabled, tilt: post.tiltShift.enabled, glow: post.glow.enabled, aa: post.aa.mode }
      const restore = () => { post.enabled = saved.enabled; post.bloom.enabled = saved.bloom; post.tiltShift.enabled = saved.tilt; post.glow.enabled = saved.glow; post.aa.mode = saved.aa }
      // Warm up, then for each effect 8 interleaved pairs (on, off): the median difference, so a GPU clock change
      // between batches cancels instead of landing on one side (V1's lesson).
      for (let i = 0; i < 3; i++) await batch()
      async function pairs(off) {
        const on = [], diff = []
        for (let k = 0; k < 8; k++) {
          restore(); const a = await batch()
          off(); const b = await batch()
          restore()
          on.push(a)
          if (a !== null && b !== null) diff.push(a - b)
        }
        return { frame: median(on), cost: median(diff) }
      }
      const r = {}
      const add = async (name, off) => { const p = await pairs(off); r.frame ??= p.frame; r[name] = p.cost === null ? null : +p.cost.toFixed(3) }
      if (saved.bloom) await add('bloom', () => { post.bloom.enabled = false })
      if (saved.tilt) await add('tiltShift', () => { post.tiltShift.enabled = false })
      if (saved.glow) await add('glow', () => { post.glow.enabled = false })
      r.aaMode = saved.aa
      if (saved.aa !== 'none') await add('aa', () => { post.aa.mode = 'none' })
      if (saved.enabled) await add('allPost', () => { post.enabled = false })
      r.frame = +r.frame.toFixed(3)
      restore()
      P.loop.start()
      return r
    })()`, 300000)
    console.log(quality, name, JSON.stringify(out[quality].views[name]))
  }
  out[quality].console = page.logs.filter((l) => /^(error|warning|EXC)/.test(l))
  page.close()
  await sleep(800)
}
writeFileSync(`${SCR}/../data/gpu-v8.json`, JSON.stringify(out, null, 1))
process.exit(0)
