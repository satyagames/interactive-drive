#!/usr/bin/env node
/**
 * `npm run verify` (doc 15 F3): every check and every budget, one pass/fail table.
 *
 *   npm run verify                 the full gate (before a hand-over): ~12-15 min
 *   npm run verify -- --quick      the pre-push gate: no badge test, soak or collider probe (~5 min)
 *   npm run verify -- --only=build,views     just these steps (ids in the table)
 *   npm run verify -- --config=<file>        another thresholds file (default verify.config.json)
 *   npm run verify -- --json                 print the report as JSON as well
 *
 * Thresholds live in verify.config.json, nowhere else. A failing row listed there under `debt` prints as DEBT
 * (and does not fail the gate) until it is fixed; a gate is never loosened to pass. The full report goes to
 * .verify/report.json (git-ignored). Exit 1 on any FAIL.
 *
 * Browser steps run the game's own dev-only checks (`window.__proto`) in headless Chrome against a Vite dev server
 * this script starts on 127.0.0.1; first load is measured on a production preview it also starts. Nothing leaves
 * the machine.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

import { openPage } from './lib/cdp.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const opt = (name) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3)
const quick = args.includes('--quick')
const only = opt('only')?.split(',')
const configPath = opt('config') ?? join(ROOT, 'verify.config.json')
const cfg = JSON.parse(readFileSync(configPath, 'utf8'))
const debt = new Map((cfg.debt ?? []).map((d) => [d.step, d]))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const rows = []
const report = { started: new Date().toISOString(), mode: quick ? 'quick' : 'full', config: configPath, steps: {} }
const want = (id) => !only || only.includes(id)

/** Record a step's result; a failing step listed under `debt` becomes DEBT. */
function record(id, label, status, measured, limit, ms, detail) {
  if (status === 'fail' && debt.has(id)) status = 'debt'
  rows.push({ id, label, status, measured: String(measured ?? ''), limit: String(limit ?? ''), ms })
  report.steps[id] = { label, status, measured, limit, ms, detail }
  const mark = { pass: 'PASS', fail: 'FAIL', warn: 'WARN', debt: 'DEBT', skip: 'skip', report: 'info' }[status]
  console.log(`  ${mark.padEnd(4)}  ${label}  ${measured ?? ''}${limit ? `  (limit ${limit})` : ''}`)
}
/** A threshold check: `value` against cfg entry `{ max, mode }`. */
function budget(id, label, value, entry, unit = '') {
  const ok = value <= entry.max
  const status = ok ? 'pass' : entry.mode === 'gate' ? 'fail' : entry.mode === 'warn' ? 'warn' : 'report'
  record(id, label, ok && entry.mode === 'report' ? 'report' : status, `${value}${unit}`, `≤ ${entry.max}${unit}`, 0, { why: entry.why })
}

/** Run a Node script as a step: pass on exit 0; the last output line is the measurement. */
function nodeStep(id, label, script, scriptArgs = [], timeout = 600000) {
  if (!want(id)) return
  const t0 = Date.now()
  const r = spawnSync(process.execPath, [join(ROOT, script), ...scriptArgs], { cwd: ROOT, encoding: 'utf8', timeout, maxBuffer: 64 * 1024 * 1024 })
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`.trim().split(/\r?\n/).filter(Boolean)
  const last = (out.at(-1) ?? (r.error ? String(r.error) : '')).replace(/\x1b\[[0-9;]*m/g, '').slice(0, 110)
  record(id, label, r.status === 0 ? 'pass' : 'fail', last, 'exit 0', Date.now() - t0, { tail: out.slice(-15) })
}

console.log(`verify (${report.mode}) — thresholds: ${configPath.replace(ROOT, '.')}\n`)

// ---- 1. Node checks ------------------------------------------------------------------------------------------------
nodeStep('content', 'content:check', 'tools/content-check.mjs')
nodeStep('docs', 'docs:check', 'scripts/checkDocs.mjs')
nodeStep('privacy-test', 'test:privacy', 'tests/privacy-scan.mjs')
nodeStep('serve', 'test:serve (offline servers)', 'tests/serve-parity.mjs')
nodeStep('feel', 'probe:feel (driving feel, doc 07)', 'tools/feel-probe.mjs')

// ---- 2. Build, privacy of what ships, JS size -------------------------------------------------------------------------
if (want('build') || want('privacy') || want('js')) {
  const t0 = Date.now()
  const r = spawnSync(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'build'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  const tail = `${r.stdout}${r.stderr}`.replace(/\x1b\[[0-9;]*m/g, '').trim().split(/\r?\n/)
  record('build', 'build', r.status === 0 ? 'pass' : 'fail', tail.find((l) => /built in/.test(l)) ?? tail.at(-1), 'exit 0', Date.now() - t0, { tail: tail.slice(-12) })
}
nodeStep('privacy', 'privacy:scan (dist/)', 'tools/privacy-scan.mjs')
if (want('js') && existsSync(join(ROOT, 'dist/index.html'))) {
  // First paint = what index.html loads (its module entry and modulepreloads) plus their static imports.
  const assets = join(ROOT, 'dist/assets')
  const html = readFileSync(join(ROOT, 'dist/index.html'), 'utf8')
  const start = [...html.matchAll(/(?:src|href)="\.?\/?assets\/([^"]+\.js)"/g)].map((m) => m[1])
  const seen = new Set()
  const queue = [...start]
  while (queue.length) {
    const f = queue.shift()
    if (seen.has(f) || !existsSync(join(assets, f))) continue
    seen.add(f)
    const code = readFileSync(join(assets, f), 'utf8')
    // Static imports only (`import ... from "./x.js"` / `import "./x.js"`); dynamic import() is not first paint.
    for (const m of code.matchAll(/(?:^|[;\n}])\s*import\s*(?:[^'"()]*?from\s*)?["']\.\/([^"']+\.js)["']/g)) queue.push(m[1])
  }
  const chunks = readdirSync(assets).filter((f) => f.endsWith('.js')).map((f) => ({ f, gz: gzipSync(readFileSync(join(assets, f))).length }))
  const heavy = (f) => /rapier|three/i.test(f)
  const firstPaint = chunks.filter((c) => seen.has(c.f) && !heavy(c.f)).reduce((s, c) => s + c.gz, 0)
  const kb = (n) => Math.round(n / 102.4) / 10
  report.js = { chunks: chunks.map((c) => ({ file: c.f, gzipKB: kb(c.gz), firstPaint: seen.has(c.f) })), firstPaintKB: kb(firstPaint) }
  budget('js', `JS at first paint, gzip (excl. three, Rapier; ${seen.size} file(s))`, kb(firstPaint), cfg.jsGzipKB, ' KB')
  record('js-total', 'JS all chunks, gzip (report)', 'report', chunks.map((c) => `${c.f.replace(/-[\w-]{8}\.js$/, '')} ${kb(c.gz)}`).join(', '), '', 0)
}

// ---- 3. In the browser (dev server) ----------------------------------------------------------------------------------
const browserSteps = ['views', 'pointer', 'nav', 'audio', 'badges', 'soak', 'console'].filter(want)
if (browserSteps.length) {
  const { createServer } = await import('vite')
  const server = await createServer({ root: ROOT, server: { host: '127.0.0.1', port: 5191, strictPort: false, open: false }, logLevel: 'error' })
  await server.listen()
  const base = server.resolvedUrls.local[0].replace(/\/$/, '')
  const page = await openPage(`${base}/?quality=high&opening=short`, { extraArgs: ['--js-flags=--expose-gc'] })
  const P = (expr, timeout) => page.evaluate(`(async () => { const P = window.__proto; return ${expr} })()`, timeout)
  try {
    await page.waitFor(`!!document.querySelector('.start__button') && !document.querySelector('.start__button').hidden`, 180000)
    // A real click on Start: the audio test's last check needs a running AudioContext, which only a gesture gives.
    const at = await page.evaluate(`(() => { const r = document.querySelector('.start__button').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } })()`)
    for (const type of ['mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, x: at.x, y: at.y, button: 'left', clickCount: 1 })
    await page.waitFor('window.__proto?.opening?.live === true', 60000)
    await P('P.gameWorld.streamRest().then(() => true)', 180000)
    await sleep(1500)
    // The nav test plants its flicker control "in the start view": run the tests from the spawn, before anything
    // moves the car (the 14 views and the soak come after).

    if (want('nav')) {
      const t0 = Date.now()
      const r = await P('P.navTest()', 1800000)
      report.nav = r
      const fails = r.rows.filter((x) => !x.pass)
      record('nav', 'Nav test (incl. flicker sweep, hover/click)', r.passed ? 'pass' : 'fail', `${r.rows.length - fails.length}/${r.rows.length}${fails.length ? ` failing: ${fails.map((x) => x.id).join(', ')}` : ''}`, 'all', Date.now() - t0)
    }
    if (want('audio')) {
      const t0 = Date.now()
      const r = await P('P.audioTest()', 1800000)
      report.audio = r
      const fails = (r.rows ?? []).filter((x) => !x.pass)
      record('audio', 'Audio test', r.passed ? 'pass' : 'fail', `${(r.rows ?? []).length - fails.length}/${(r.rows ?? []).length}${fails.length ? ` failing: ${fails.map((x) => x.id).join(', ')}` : ''}`, 'all', Date.now() - t0)
    }
    if (want('badges') && !quick) {
      const t0 = Date.now()
      const r = await P('P.gameTest()', 1800000)
      report.badges = r
      const got = (r.results ?? []).filter((x) => x.unlocked).length
      record('badges', 'Badge test (every badge, real paths)', r.passed ? 'pass' : 'fail', `${got}/${(r.results ?? []).length}${r.passed ? '' : ` missing: ${(r.results ?? []).filter((x) => !x.unlocked).map((x) => x.badge).join(', ')}`}`, 'all', Date.now() - t0)
    } else if (want('badges')) record('badges', 'Badge test', 'skip', 'quick gate', '', 0)
    if (want('views')) {
      // The 14 district views at high tier, as lookdev/V8/scripts/measure.mjs counts them (scene + post, one frame).
      const t0 = Date.now()
      const seed = JSON.parse(readFileSync(join(ROOT, 'content/arena.seed.json'), 'utf8'))
      const views = { rfp_gate: [0, 112], hq_plaza: [0, 14], decade_drive: [0, 70] }
      for (const d of [...seed.territories, ...seed.pillars]) views[d.id] = [d.position[0], d.position[2]]
      const out = {}
      for (const [name, [x, z]] of Object.entries(views)) {
        await P(`(P.vehicle.body.setTranslation({ x: ${x}, y: 0.6, z: ${z} }, true), P.vehicle.body.setLinvel({ x: 0, y: 0, z: 0 }, true), P.cameraRig.recenter(), P.cameraRig.reset(), true)`)
        await sleep(2500)
        out[name] = await P(`(() => { if (P.stationPanel.isOpen) P.stationPanel.hide(); const r = P.renderer; P.loop.stop(); r.info.autoReset = false; r.info.reset(); P.post.render(0.016); const o = { calls: r.info.render.calls, tris: r.info.render.triangles }; r.info.autoReset = true; P.loop.start(); return o })()`)
      }
      report.views = out
      const worstCalls = Object.entries(out).sort((a, b) => b[1].calls - a[1].calls)[0]
      const worstTris = Object.entries(out).sort((a, b) => b[1].tris - a[1].tris)[0]
      budget('views-calls', `Draw calls, worst of ${Object.keys(out).length} views (high)`, worstCalls[1].calls, cfg.drawCalls)
      rows.at(-1).measured += ` (${worstCalls[0]})`
      budget('views-tris', 'Triangles, worst view (high)', worstTris[1].tris, cfg.triangles)
      rows.at(-1).measured += ` (${worstTris[0]})`
      rows.at(-1).ms = Date.now() - t0
    }

    if (want('pointer')) {
      // Hover picking cost (V7): 600 picks across the screen, mean ms per pick.
      const ms = await P(`(() => { const t0 = performance.now(); for (let i = 0; i < 600; i++) P.pointer.pick(innerWidth * (0.2 + 0.6 * ((i * 37) % 100) / 100), innerHeight * (0.2 + 0.6 * ((i * 61) % 100) / 100)); return (performance.now() - t0) / 600 })()`)
      budget('pointer', 'Hover pick, mean per frame', Math.round(ms * 1000) / 1000, cfg.pointerFrameMs, ' ms')
    }

    if (want('soak') && !quick) {
      const t0 = Date.now()
      const leak = args.includes('--leak')   // verifying the verifier: an undisposed geometry per stop
      const r = await P(`P.soak({ frames: ${cfg.soak.frames}, leak: ${leak} })`, 3600000)
      report.soak = r
      const ms = Date.now() - t0
      budget('soak-geo', `Soak ${r.gameMinutes} game-min: geometries growth`, r.growth.geometries, cfg.soak.geometriesGrowth)
      rows.at(-1).ms = ms
      budget('soak-tex', 'Soak: textures growth', r.growth.textures, cfg.soak.texturesGrowth)
      if (r.growth.heapMB === null) record('soak-heap', 'Soak: JS heap growth', 'skip', 'performance.memory unavailable', '', 0)
      else budget('soak-heap', 'Soak: JS heap growth (after GC)', r.growth.heapMB, cfg.soak.heapGrowthMB, ' MB')
    } else if (want('soak')) record('soak', 'Soak (10 game-minutes)', 'skip', 'quick gate', '', 0)
    if (want('console')) {
      const problems = page.logs.filter((l) => ['error', 'warning', 'exception', 'assert'].includes(l.type))
      report.console = problems
      budget('console', 'Console errors and warnings (dev page)', problems.length, cfg.consoleProblems)
      if (problems.length) rows.at(-1).measured += `: ${problems[0].text.slice(0, 80)}`
    }
  } catch (error) {
    record('browser', 'Browser checks', 'fail', String(error.message ?? error).slice(0, 110), 'complete', 0)
  } finally {
    page.close()
    await server.close()
  }
}

// ---- 4. First load (production preview) ------------------------------------------------------------------------------
if (want('firstload') && existsSync(join(ROOT, 'dist/index.html'))) {
  const t0 = Date.now()
  const { preview } = await import('vite')
  const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4191, strictPort: false, open: false }, logLevel: 'error' })
  const page = await openPage(server.resolvedUrls.local[0])
  try {
    await page.waitFor(`!!document.querySelector('.start__button') && !document.querySelector('.start__button').hidden`, 180000)
    const bytes = await page.evaluate(`performance.getEntriesByType('resource').concat(performance.getEntriesByType('navigation')).reduce((s, e) => s + (e.decodedBodySize || 0), 0)`)
    budget('firstload', 'First load before Start (production, decoded)', Math.round((bytes / 1048576) * 100) / 100, cfg.firstLoadMB, ' MB')
    rows.at(-1).ms = Date.now() - t0
  } catch (error) {
    record('firstload', 'First load', 'fail', String(error.message ?? error).slice(0, 110), '', Date.now() - t0)
  } finally {
    page.close()
    await new Promise((r) => server.httpServer.close(r))
  }
}

// ---- 5. Collider probe (full gate) ----------------------------------------------------------------------------------
if (!quick && want('colliders')) {
  // The probe starts from props settled in real time, so a borderline wedge can show up in one run and not the next.
  // One retry: a pass on the second run is a WARN that names the first failure (an open item), never a silent PASS.
  nodeStep('colliders', 'probe:colliders', 'tools/collider-probe.mjs', [], 1800000)
  const first = rows.at(-1)
  if (first.status === 'fail') {
    const firstFail = (report.steps.colliders.detail.tail ?? []).filter((l) => /^FAIL/.test(l)).join('; ')
    rows.pop()
    nodeStep('colliders', 'probe:colliders (retry)', 'tools/collider-probe.mjs', [], 1800000)
    const second = rows.at(-1)
    second.ms += first.ms
    if (second.status === 'pass') {
      second.status = 'warn'
      second.measured = `passed on retry; first run: ${firstFail}`.slice(0, 110)
      report.steps.colliders.status = 'warn'
    }
    report.steps.colliders.firstRun = firstFail
  }
}
else if (want('colliders')) record('colliders', 'probe:colliders', 'skip', 'quick gate', '', 0)

// ---- the table -------------------------------------------------------------------------------------------------------
const failed = rows.filter((r) => r.status === 'fail')
const w = (k) => Math.max(...rows.map((r) => String(r[k]).length), k.length)
const line = (r) => `| ${r.status.toUpperCase().padEnd(6)} | ${r.label.padEnd(w('label'))} | ${String(r.measured).padEnd(w('measured'))} | ${String(r.limit).padEnd(w('limit'))} | ${(r.ms ? `${Math.round(r.ms / 1000)} s` : '').padStart(6)} |`
const head = line({ status: 'status', label: 'step', measured: 'measured', limit: 'limit', ms: 0 })
console.log(`\n${head.slice(0, head.lastIndexOf('|', head.length - 2))}|   time |`)
console.log(`|${'-'.repeat(8)}|${'-'.repeat(w('label') + 2)}|${'-'.repeat(w('measured') + 2)}|${'-'.repeat(w('limit') + 2)}|--------|`)
for (const r of rows) console.log(line(r))
report.finished = new Date().toISOString()
report.passed = failed.length === 0
report.table = rows
mkdirSync(join(ROOT, '.verify'), { recursive: true })
writeFileSync(join(ROOT, '.verify/report.json'), JSON.stringify(report, null, 1))
if (args.includes('--json')) console.log(JSON.stringify(report))
const debts = rows.filter((r) => r.status === 'debt').length
console.log(`\nverify ${report.mode}: ${failed.length ? `FAIL (${failed.length}: ${failed.map((r) => r.id).join(', ')})` : 'PASS'}${debts ? `, ${debts} budget debt row(s)` : ''} — report: .verify/report.json`)
process.exit(failed.length ? 1 : 0)
