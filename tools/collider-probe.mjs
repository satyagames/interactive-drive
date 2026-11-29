/**
 * `npm run probe:colliders` (doc 16 V3): starts a Vite dev server on
 * 127.0.0.1, opens the game in headless Chrome (low tier, reduced motion so
 * every district is in place), and runs src/debug/colliderProbe.js, which
 * drives the car into every landmark and along the roads and the arena edge,
 * drops each prop type and enters each station area across its edges.
 *
 * Options:
 *   --quick              a sample of each section (a smoke run, not the gate)
 *   --sections=a,b       only these (landmarks, roads, edge, props, areas, fit)
 *   --out=<file>         where to write the full JSON report
 *                        (default: probe-colliders.json in the OS temp folder)
 *   --url=<base>         use a server that is already running instead
 *   --integration=<json> try Rapier solver settings for this run (experiments)
 *   --only=<regex>       only the landmarks whose names match (with --sections=landmarks)
 *
 * Exits non-zero when any gate fails (see settings.debug.colliderProbe).
 */
import { writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { openPage } from './lib/cdp.mjs'

const args = process.argv.slice(2)
const opt = (name) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3)
const quick = args.includes('--quick')
const sections = opt('sections')?.split(',')
const out = opt('out') ?? join(tmpdir(), 'probe-colliders.json')
// Experiments: --integration='{"contact_natural_frequency":60}' (Rapier solver settings for this run only).
const integration = opt('integration') ? JSON.parse(opt('integration')) : null

let server = null
let base = opt('url')
if (!base) {
  const { createServer } = await import('vite')
  server = await createServer({ server: { host: '127.0.0.1', port: 5190, strictPort: false, open: false }, logLevel: 'error' })
  await server.listen()
  base = server.resolvedUrls.local[0]
}

const t0 = Date.now()
const page = await openPage(`${base.replace(/\/$/, '')}/?quality=low`, { reducedMotion: true })
let report
try {
  await page.waitFor(`!!document.querySelector('.start__button') && !document.querySelector('.start__button').hidden`, 120000)
  await page.evaluate(`document.querySelector('.start__button').click()`)
  await page.waitFor('!!window.__proto?.colliderProbe', 30000)
  await page.evaluate('window.__proto.gameWorld.streamRest().then(() => true)', 180000)
  await new Promise((r) => setTimeout(r, 1500))
  report = await page.evaluate(
    `window.__proto.colliderProbe({ quick: ${quick}, sections: ${JSON.stringify(sections ?? null)}, integration: ${JSON.stringify(integration)}, only: ${JSON.stringify(opt('only') ?? null)} })`,
    3600000,
  )
} finally {
  report ??= { passed: false, fails: ['probe did not finish'] }
  report.console = page.logs.filter((l) => l.type === 'error' || l.type === 'exception').map((l) => l.text)
  page.close()
  await server?.close()
}

writeFileSync(out, JSON.stringify(report, null, 1))
const s = report.sections ?? {}
const count = (rows, f) => (rows ?? []).filter(f).length
const lm = s.landmarks?.runs
const rd = s.roads?.runs
const rows = [
  ['landmarks', lm && `${lm.length} runs, ${s.landmarks.targets} targets, ${s.landmarks.skippedApproaches} approaches skipped`, lm && `peak ${Math.max(0, ...lm.map((r) => r.peak))} m, ${count(lm, (r) => r.flipped)} flipped`],
  ['roads', rd && `${count(rd, (r) => !r.skipped)} runs, ${count(rd, (r) => r.skipped)} skipped`, rd && `peak ${Math.max(0, ...rd.filter((r) => !r.skipped).map((r) => r.peak))} m`],
  ['edge', s.edge && `${s.edge.length} runs`, s.edge && `furthest ${Math.max(...s.edge.map((r) => r.maxR))} m (wall face 136.5)`],
  ['props', s.props && `${count(s.props, (r) => !r.skipped)} types dropped`, s.props && `lowest ${Math.min(...s.props.filter((r) => !r.skipped).map((r) => r.minLow))} m`],
  ['areas', s.areas && `${count(s.areas, (r) => !r.skipped)} edges, ${count(s.areas, (r) => r.skipped)} skipped, ${count(s.areas, (r) => r.overlap)} inside another area`, s.areas && `worst ${Math.max(0, ...s.areas.filter((r) => r.error !== null && r.error !== undefined).map((r) => Math.abs(r.error)))} m`],
  ['fit (report)', s.fit && `${s.fit.tested} vertices`, s.fit && `${s.fit.uncovered.length} cells > ${report.config?.fitTolerance} m, worst ${s.fit.uncovered[0]?.max ?? 0} m (${s.fit.uncovered[0]?.mesh ?? '-'})`],
].filter((r) => r[1])
console.table(Object.fromEntries(rows.map(([k, a, b]) => [k, { runs: a, worst: b }])))
for (const f of report.fails.slice(0, 40)) console.log(`FAIL  ${f}`)
if (report.fails.length > 40) console.log(`... and ${report.fails.length - 40} more`)
if (report.console.length) console.log(`console errors:\n  ${report.console.slice(0, 10).join('\n  ')}`)
console.log(`\nReport: ${out} (${Math.round((Date.now() - t0) / 1000)} s)`)
const passed = report.passed && report.console.length === 0
console.log(passed ? 'Collider probe passed.' : 'Collider probe failed.')
process.exit(passed ? 0 : 1)
