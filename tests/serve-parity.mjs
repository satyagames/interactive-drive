#!/usr/bin/env node
/**
 * The two offline servers (scripts/launchers/serve.py and serve.mjs) must
 * behave the same: whichever one a recipient's computer happens to run, they
 * get the same answers. This runs each server's `--selftest --json` (both
 * start themselves on 127.0.0.1 against generated sample files and exit) and
 * fails if either self-test fails or if their result tables differ in any
 * way. It also checks the two MIME tables are identical in the source.
 *
 *   npm run test:serve
 *
 * Python is tried as `python`, `py -3`, then `python3` (on Windows `python`
 * may be the Microsoft Store stub, which runs nothing).
 */
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const LAUNCHERS = join(ROOT, 'scripts', 'launchers')
const PY = join(LAUNCHERS, 'serve.py')
const NODE = join(LAUNCHERS, 'serve.mjs')

function run(cmd, args) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', timeout: 60000, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } })
  return r.error ? null : r
}

function selftest(label, cmd, args) {
  const r = run(cmd, args)
  if (!r) return null
  const line = r.stdout.trim().split('\n').pop()
  try {
    return { exit: r.status, ...JSON.parse(line) }
  } catch {
    console.error(`${label}: unreadable self-test output (exit ${r.status})\n${r.stdout}\n${r.stderr}`)
    process.exit(1)
  }
}

let failures = 0
const fail = (message) => { failures++; console.log(`FAIL ${message}`) }

// 1. The MIME tables, as written in each file.
const tableLines = (text, start, end) => {
  const body = text.slice(text.indexOf(start), text.indexOf(end, text.indexOf(start)))
  return [...body.matchAll(/'(\.[a-z0-9]+)':\s*'([^']+)'/g)].map((m) => `${m[1]} ${m[2]}`)
}
const pyTypes = tableLines(readFileSync(PY, 'utf8'), 'TYPES = {', '}')
const nodeTypes = tableLines(readFileSync(NODE, 'utf8'), 'const TYPES = {', '}')
if (pyTypes.length === 0 || pyTypes.join('\n') !== nodeTypes.join('\n')) {
  fail('MIME tables differ between serve.py and serve.mjs')
  const all = new Set([...pyTypes, ...nodeTypes])
  for (const line of all) if (!pyTypes.includes(line) || !nodeTypes.includes(line)) console.log(`  ${pyTypes.includes(line) ? 'py only  ' : 'node only'} ${line}`)
} else console.log(`ok   MIME tables identical (${pyTypes.length} types)`)

// 2. Each self-test.
const node = selftest('serve.mjs', process.execPath, [NODE, '--selftest', '--json'])
let py = null
for (const [cmd, pre] of [['python', []], ['py', ['-3']], ['python3', []]]) {
  const probe = run(cmd, [...pre, '-c', 'import sys; sys.exit(0 if sys.version_info >= (3, 7) else 1)'])
  if (probe && probe.status === 0) { py = selftest(`serve.py (${cmd})`, cmd, [...pre, '-I', PY, '--selftest', '--json']); py.runtime = [cmd, ...pre].join(' '); break }
}
if (!py) fail('no Python 3.7+ found (tried python, py -3, python3)')
for (const [label, result] of [['serve.mjs', node], ['serve.py', py]]) {
  if (!result) continue
  const bad = result.rows.filter((r) => !r.ok)
  if (result.exit !== 0 || bad.length) fail(`${label} self-test: ${bad.map((r) => `${r.name} (${r.problems.join(', ')})`).join('; ') || `exit ${result.exit}`}`)
  else console.log(`ok   ${label} self-test ${result.rows.length}/${result.rows.length}${result.runtime ? ` (${result.runtime})` : ''}`)
}

// 3. Same answers, row by row.
if (node && py) {
  const key = (r) => JSON.stringify([r.name, r.status, r.type, r.range, r.body])
  const n = node.rows.map(key)
  const p = py.rows.map(key)
  const diffs = []
  for (let i = 0; i < Math.max(n.length, p.length); i++) if (n[i] !== p[i]) diffs.push(`  node ${n[i] ?? '(missing)'}\n  py   ${p[i] ?? '(missing)'}`)
  if (diffs.length) { fail(`${diffs.length} row(s) differ`); console.log(diffs.join('\n')) }
  else console.log(`ok   both servers give identical answers (${n.length} cases)`)

  console.log('\n| ext | serve.py | serve.mjs |\n|---|---|---|')
  for (let i = 0; i < node.rows.length; i++) {
    if (!node.rows[i].name.startsWith('type ')) continue
    console.log(`| ${node.rows[i].name.slice(5)} | ${py.rows[i].status} ${py.rows[i].type} | ${node.rows[i].status} ${node.rows[i].type} |`)
  }
}

console.log(failures ? `\nserve parity: ${failures} failure(s)` : '\nserve parity: OK')
process.exit(failures ? 1 : 0)
