#!/usr/bin/env node
/**
 * Packages Pursuit Arena into a zip someone can run on their own computer with
 * one double-click: no hosting, no internet, no terminal. A package is only
 * written if every gate passes and the unzipped copy has been seen to run.
 *
 *   npm run package:share            full package (every document)
 *   npm run package:share:lite       lite package (no PDF documents)
 *   npm run package:share -- --allow-dirty   package uncommitted work, stamped DIRTY
 *   npm run package:clean            removes share/ and every pursuit-arena-share*.zip
 *
 * Order (each step prints one line, and the first failure stops it with the reason):
 *   1. Preflight: clean git tree (or --allow-dirty), content:check, probe:feel,
 *      allow-list audience, then a fresh build.
 *   2. Assemble share/<variant>/PursuitArena/: dist/ without .DS_Store / Thumbs.db /
 *      desktop.ini, minus the lite exclusions, plus the launchers and servers
 *      (LF for the Mac launcher and servers, CRLF for the .bat).
 *   3. Stamp: build-info.json (read by the app's Credits screen), READ ME FIRST.txt,
 *      MANIFEST.sha256 (every file) and BUILD-INFO.txt.
 *   4. Privacy scan of the assembled folder (tools/privacy-scan.mjs).
 *   5. Zip with one top-level folder (PursuitArena/), then read it back with Python's
 *      zipfile: every entry's CRC, size, mode and name.
 *   6. Smoke test on a copy unzipped (by Python) into a temp folder whose path has
 *      a space: both servers' self-tests, then headless Chrome through each server
 *      (scripts/share-smoke.mjs).
 *   7. Report: sizes, the zip's SHA-256, every gate and smoke row (also written to
 *      share/<variant>/package-report.txt). Nothing is uploaded or sent.
 *
 * `dist/` alone isn't enough: the page loads ES modules and fetches its 3D files,
 * and browsers refuse both from a bare `file://` page, so the recipient needs a
 * local server: serve.py / serve.mjs (no packages) on 127.0.0.1, started by
 * "Start Pursuit Arena" .bat / .command (scripts/launchers/).
 *
 * The zip is written here in plain Node (Windows has no `zip`) and records the
 * macOS launcher as executable so Finder runs it on a double-click. One zip per
 * variant is kept: older ones are removed when a run starts, so the newest file
 * is always the one to hand over, and a failed run leaves none.
 */

import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { crc32, deflateRawSync } from 'node:zlib'

import { findPython, smoke } from './share-smoke.mjs'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const DIST_DIR = join(ROOT, 'dist')
const SHARE_ROOT = join(ROOT, 'share')
const LAUNCHERS_DIR = join(ROOT, 'scripts', 'launchers')
const ALLOWLIST = join(ROOT, 'tools', 'privacy', 'allowlist.json')
const ZIP_PREFIX = 'pursuit-arena-share'
const TOP = 'PursuitArena'

const MAC_LAUNCHER = 'Start Pursuit Arena.command'
const WIN_LAUNCHER = 'Start Pursuit Arena.bat'
const SERVERS = ['serve.py', 'serve.mjs']
const README = 'READ ME FIRST.txt'
const JUNK = new Set(['.DS_Store', 'Thumbs.db', 'desktop.ini'])

/**
 * What a lite package leaves out, relative to dist/: every PDF. Release owner,
 * 2026-11-28 (docs/memory/privacy-status.md, decision B and its follow-up): the
 * 13 Intelligence Update issues for privacy (every personal address in the PDFs),
 * the six guides and templates for size (doc 14's 8 MB aim). Their panel links
 * become "not included in this copy" (build-info.json `excluded`,
 * src/content/buildInfo.js).
 */
const LITE_EXCLUDE = [/^content\/docs\/[^/]*\.pdf$/]

const args = process.argv.slice(2)
const VARIANT = args.includes('--lite') ? 'lite' : 'full'
const ALLOW_DIRTY = args.includes('--allow-dirty')
const SHARE_DIR = join(SHARE_ROOT, VARIANT)
const STAGE = join(SHARE_DIR, TOP)

const log = (message) => console.log(`[package:share] ${message}`)
const gates = []

function formatSize(bytes) {
  const mb = bytes / (1024 * 1024)
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${(bytes / 1024).toFixed(1)} KB`
}

function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name)
    return entry.isDirectory() ? files(full) : [full]
  })
}
const rel = (dir, full) => relative(dir, full).split(sep).join('/')
const sha256 = (data) => createHash('sha256').update(data).digest('hex')

/** Records a passed gate; on failure prints the one-line reason (plus detail) and stops. */
function gate(name, ok, detail = '', more = '') {
  gates.push({ name, ok, detail })
  if (ok) {
    log(`ok    ${name}${detail ? `  (${detail})` : ''}`)
    return
  }
  if (more) console.error(more.trimEnd())
  console.error(`\n[package:share] FAILED at "${name}": ${detail}\n[package:share] No package was written.`)
  process.exit(1)
}

/** A step that takes longer than this is stuck (a full run is about 70 s): fail it rather than wait forever. */
const STEP_TIMEOUT_MS = 5 * 60 * 1000

/** Runs a command, capturing its output; returns { ok, out, ms }. */
function run(cmd, cmdArgs, { shell = false } = {}) {
  const t = Date.now()
  const r = spawnSync(cmd, cmdArgs, { cwd: ROOT, encoding: 'utf8', shell, maxBuffer: 64 * 1024 * 1024, timeout: STEP_TIMEOUT_MS })
  const timedOut = r.error?.code === 'ETIMEDOUT' || r.signal === 'SIGTERM'
  const note = timedOut ? `\nstopped: no result after ${STEP_TIMEOUT_MS / 1000} s` : r.error ? r.error.message : ''
  return { ok: !r.error && r.status === 0, out: `${r.stdout ?? ''}${r.stderr ?? ''}${note}`, ms: Date.now() - t }
}
const tail = (text, n = 25) => text.trimEnd().split('\n').slice(-n).join('\n')

/** Every generated zip of this variant (or all of them), in the repo root. */
function shareZips(variant) {
  const pattern = {
    full: /^pursuit-arena-share(-\d{8}-.*)?\.zip$/,
    lite: /^pursuit-arena-share-lite-.*\.zip$/,
    all: /^pursuit-arena-share.*\.zip$/,
  }[variant]
  return readdirSync(ROOT).filter((name) => pattern.test(name)).map((name) => join(ROOT, name))
}

if (args.includes('--clean')) {
  rmSync(SHARE_ROOT, { recursive: true, force: true })
  for (const path of shareZips('all')) rmSync(path, { force: true })
  log('removed share/ and every pursuit-arena-share*.zip')
  process.exit(0)
}

const started = Date.now()
log(`${VARIANT} package${ALLOW_DIRTY ? ' (--allow-dirty)' : ''}`)
for (const path of shareZips(VARIANT)) rmSync(path, { force: true })
rmSync(SHARE_DIR, { recursive: true, force: true })

// ---- 1. Preflight --------------------------------------------------------------
let commit = 'nogit'
let dirty = false
let dirtyFiles = []
try {
  commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim()
  dirtyFiles = execFileSync('git', ['status', '--porcelain'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean)
  dirty = dirtyFiles.length > 0
} catch {
  gate('git work tree', false, 'not a git checkout, so the package could not say which commit it is')
}
if (dirty && !ALLOW_DIRTY) {
  gate('git work tree is clean', false,
    `${dirtyFiles.length} uncommitted change(s): commit them, or pass --allow-dirty to package them stamped DIRTY`,
    dirtyFiles.slice(0, 10).join('\n'))
}
if (dirty) {
  console.log(`\n${'!'.repeat(72)}\n!!  DIRTY BUILD: ${dirtyFiles.length} uncommitted change(s) go into this package.\n!!  It is stamped DIRTY (zip name, BUILD-INFO.txt, Credits screen). Don't hand it over.\n${'!'.repeat(72)}\n`)
}
gate('git work tree is clean', true, dirty ? `DIRTY, ${dirtyFiles.length} change(s), --allow-dirty` : `commit ${commit}`)

const contentCheck = run(process.execPath, [join(ROOT, 'tools', 'content-check.mjs')])
gate('content:check', contentCheck.ok, contentCheck.ok ? (contentCheck.out.match(/\d+ content nodes.*placeholder/) || [''])[0] : 'content/*.json has problems (above)', contentCheck.ok ? '' : tail(contentCheck.out))

const feel = run(process.execPath, [join(ROOT, 'tools', 'feel-probe.mjs')])
gate('probe:feel', feel.ok, feel.ok ? 'all feel targets within tolerance' : 'driving feel is out of tolerance (above)', feel.ok ? '' : tail(feel.out, 40))

let allowlist
try { allowlist = JSON.parse(readFileSync(ALLOWLIST, 'utf8')) } catch (e) { gate('privacy allow-list', false, `can't read ${rel(ROOT, ALLOWLIST)}: ${e.message}`) }
gate('cleared audience is internal', allowlist.audience === 'internal',
  allowlist.audience === 'internal' ? 'INTERNAL stamp' : `allow-list audience is "${allowlist.audience}"; only internal review packages are cleared (docs/memory/privacy-status.md)`)

// Through the shell: npm is npm.cmd on Windows, which Node won't spawn directly.
const build = run('npm run build', [], { shell: true })
gate('build', build.ok && existsSync(join(DIST_DIR, 'index.html')), build.ok ? `${(build.ms / 1000).toFixed(1)} s` : 'vite build failed (above)', build.ok ? '' : tail(build.out, 40))

// ---- 2. Assemble ----------------------------------------------------------------
mkdirSync(STAGE, { recursive: true })
cpSync(DIST_DIR, STAGE, { recursive: true })
const stripped = []
const excluded = []
for (const full of files(STAGE)) {
  const path = rel(STAGE, full)
  if (JUNK.has(basename(full))) { rmSync(full); stripped.push(path) } else if (VARIANT === 'lite' && LITE_EXCLUDE.some((re) => re.test(path))) { rmSync(full); excluded.push(path) }
}
if (VARIANT === 'lite') gate('lite exclusions', excluded.length > 0, excluded.length ? `${excluded.length} files left out` : 'no file matched LITE_EXCLUDE; the build changed, so check the list')
// Unix line endings for the Mac launcher and the servers whatever the checkout did
// (a CRLF .command won't run on macOS); batch files want CRLF (cmd.exe mis-reads
// goto labels with bare LF).
for (const name of [MAC_LAUNCHER, ...SERVERS]) writeFileSync(join(STAGE, name), readFileSync(join(LAUNCHERS_DIR, name), 'utf8').replace(/\r\n/g, '\n'))
writeFileSync(join(STAGE, WIN_LAUNCHER), readFileSync(join(LAUNCHERS_DIR, WIN_LAUNCHER), 'utf8').replace(/\r?\n/g, '\r\n'))
chmodSync(join(STAGE, MAC_LAUNCHER), 0o755)
gate('assemble', true, `${files(STAGE).length} files${stripped.length ? `, stripped ${stripped.join(', ')}` : ''}`)

// ---- 3. Stamp ----------------------------------------------------------------------
const now = new Date()
const pad = (n) => String(n).padStart(2, '0')
const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
const time = `${pad(now.getHours())}:${pad(now.getMinutes())}`
const version = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version
const zipName = `${ZIP_PREFIX}${VARIANT === 'lite' ? '-lite' : ''}-${date.replace(/-/g, '')}-${commit}${dirty ? '-dirty' : ''}.zip`

writeFileSync(join(STAGE, 'build-info.json'), JSON.stringify({ commit, date, dirty, variant: VARIANT, version, excluded }, null, 2) + '\n')

// Recipients' instructions: scripts/launchers/READ ME FIRST.txt, with "[full] " / "[lite] " lines kept for that variant only.
const readme = readFileSync(join(LAUNCHERS_DIR, README), 'utf8')
  .replace(/\r\n/g, '\n')
  .split('\n')
  .flatMap((line) => {
    const m = line.match(/^\[(full|lite)\] (.*)$/)
    return m ? (m[1] === VARIANT ? [m[2]] : []) : [line]
  })
  .join('\n')
  .replaceAll('{{commit}}', commit)
  .replaceAll('{{date}}', date)
  .replaceAll('{{dirty}}', dirty ? ' - DIRTY (uncommitted changes, not for hand-over)' : '')
writeFileSync(join(STAGE, README), readme.replace(/\n/g, '\r\n'))

const payload = files(STAGE).map((full) => ({ path: rel(STAGE, full), full })).sort((a, b) => (a.path < b.path ? -1 : 1))
const manifest = payload.map(({ path, full }) => `${sha256(readFileSync(full))}  ${path}`).join('\n') + '\n'
writeFileSync(join(STAGE, 'MANIFEST.sha256'), manifest)
const payloadBytes = payload.reduce((n, f) => n + statSync(f.full).size, 0)
const buildInfoText = [
  'Pursuit Arena - share package',
  'INTERNAL: for Deloitte USI Pursuits COE reviewers only. Please do not forward.',
  '',
  `Version          ${version}`,
  `Variant          ${VARIANT}${VARIANT === 'lite' ? ' (PDF documents left out)' : ''}`,
  `Built            ${date} ${time} (local time)`,
  `Commit           ${commit}`,
  `Dirty            ${dirty ? `YES: ${dirtyFiles.length} uncommitted change(s). Not for hand-over.` : 'no'}`,
  `Files            ${payload.length} (plus MANIFEST.sha256 and this file)`,
  `Size             ${payloadBytes} bytes (${formatSize(payloadBytes)})`,
  `MANIFEST.sha256  SHA-256 of every file; check with "sha256sum -c MANIFEST.sha256"`,
  `                 (Mac: "shasum -a 256 -c MANIFEST.sha256")`,
  `Manifest SHA-256 ${sha256(manifest)}`,
  ...(excluded.length ? ['', `Left out (${excluded.length}):`, ...excluded.map((p) => `  ${p}`)] : []),
  '',
  `Gates passed     ${gates.filter((g) => g.ok).map((g) => g.name).join('; ')}; privacy:scan (next)`,
  '',
].join('\r\n')
writeFileSync(join(STAGE, 'BUILD-INFO.txt'), buildInfoText)
gate('stamp', true, `build-info.json, ${README}, MANIFEST.sha256 (${payload.length} files), BUILD-INFO.txt`)

// ---- 4. Privacy scan of exactly what ships -------------------------------------
const privacy = run(process.execPath, [join(ROOT, 'tools', 'privacy-scan.mjs'), STAGE])
const privacySummary = (privacy.out.match(/^(OK|FAIL): .*$/m) || [''])[0]
gate('privacy:scan', privacy.ok, privacy.ok ? privacySummary.replace(/^OK: /, '') : 'personal data not on the approved list (above); see docs/memory/privacy-status.md', privacy.ok ? '' : tail(privacy.out, 40))

// ---- 5. Zip, then read it back with an independent reader -----------------------
const entries = files(STAGE).map((full) => ({ path: rel(STAGE, full), full })).sort((a, b) => (a.path < b.path ? -1 : 1)).map(({ path, full }) => {
  const data = readFileSync(full)
  return { name: `${TOP}/${path}`, data, crc: crc32(data), mode: path === MAC_LAUNCHER ? 0o100755 : 0o100644 }
})
const zipTemp = join(SHARE_DIR, `${zipName}.partial`)
writeFileSync(zipTemp, zip(entries, now))

const python = findPython()
if (!python) gate('zip read-back (Python zipfile)', false, 'Python 3.7+ not found (tried python, py -3, python3); it checks the zip independently')
const readBack = spawnSync(python[0], [...python.slice(1), '-I', '-c', `
import json, sys, zipfile
z = zipfile.ZipFile(sys.argv[1])
bad = z.testzip()
print(json.dumps({'bad': bad, 'entries': [dict(name=i.filename, crc=i.CRC, size=i.file_size, mode=i.external_attr >> 16,
  system=i.create_system, method=i.compress_type, utf8=bool(i.flag_bits & 0x800)) for i in z.infolist()]}))
`, zipTemp], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
let back
try { back = JSON.parse(readBack.stdout) } catch { gate('zip read-back (Python zipfile)', false, `could not read the zip: ${tail(readBack.stderr || readBack.stdout, 5)}`) }
const problems = []
if (back.bad) problems.push(`CRC mismatch in ${back.bad}`)
if (back.entries.length !== entries.length) problems.push(`${back.entries.length} entries, expected ${entries.length}`)
const byName = new Map(back.entries.map((e) => [e.name, e]))
for (const e of entries) {
  const b = byName.get(e.name)
  if (!b) { problems.push(`missing ${e.name}`); continue }
  if (b.crc !== e.crc) problems.push(`${e.name}: CRC ${b.crc} != ${e.crc}`)
  if (b.size !== e.data.length) problems.push(`${e.name}: size ${b.size} != ${e.data.length}`)
  if (b.mode !== e.mode || b.system !== 3) problems.push(`${e.name}: mode ${b.mode.toString(8)} (system ${b.system}), want ${e.mode.toString(8)} (Unix)`)
  if (b.method !== 8 || !b.utf8) problems.push(`${e.name}: method ${b.method}, UTF-8 flag ${b.utf8}`)
}
for (const b of back.entries) if (!b.name.startsWith(`${TOP}/`) || b.name.includes('..') || b.name.includes('\\')) problems.push(`entry outside ${TOP}/: ${b.name}`)
gate('zip read-back (Python zipfile)', !problems.length, problems.length ? problems.slice(0, 5).join('; ') : `${back.entries.length} entries, CRCs and sizes match, one top folder ${TOP}/, launcher mode 755`)

// ---- 6. Smoke test from an unzipped copy -------------------------------------------
const unzipDir = mkdtempSync(join(tmpdir(), 'pa share smoke '))
const extract = spawnSync(python[0], [...python.slice(1), '-I', '-c', 'import sys, zipfile; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])', zipTemp, unzipDir], { encoding: 'utf8' })
gate('unzip to a fresh folder', extract.status === 0, extract.status === 0 ? unzipDir : tail(extract.stderr, 5))
const copy = join(unzipDir, TOP)
const mismatched = manifest.trim().split('\n').map((line) => [line.slice(0, 64), line.slice(66)]).filter(([hash, path]) => !existsSync(join(copy, path)) || sha256(readFileSync(join(copy, path))) !== hash).map(([, p]) => p)
gate('unzipped copy matches MANIFEST.sha256', !mismatched.length, mismatched.length ? mismatched.slice(0, 5).join(', ') : `${payload.length} files`)

log('smoke test (both servers, headless browser, off-machine requests blocked)...')
const smokeResult = await smoke(copy, { expect: { commit, variant: VARIANT, excluded }, log: (line) => console.log(`        ${line}`) })
rmSync(unzipDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 })
const failedRows = smokeResult.rows.filter((r) => !r.ok)
gate('smoke test from the unzipped copy', smokeResult.ok,
  smokeResult.ok ? `${smokeResult.rows.length}/${smokeResult.rows.length} checks` : failedRows.map((r) => `${r.name}${r.detail ? `: ${r.detail}` : ''}`).slice(0, 4).join(' | '))

// ---- 7. Hand over: move the zip out, report ------------------------------------------
const zipPath = join(ROOT, zipName)
renameSync(zipTemp, zipPath)
const zipBytes = statSync(zipPath).size
const zipSha = sha256(readFileSync(zipPath))
const report = [
  `Pursuit Arena share package: ${VARIANT}${dirty ? ' (DIRTY)' : ''}, commit ${commit}, ${date} ${time}`,
  '',
  `  zip        ${zipName}`,
  `  zip size   ${formatSize(zipBytes)} (${zipBytes} bytes)${VARIANT === 'lite' ? `  [aim: under 8 MB, ${zipBytes < 8 * 1024 * 1024 ? 'met' : 'not met'}]` : ''}`,
  `  unzipped   ${formatSize(payloadBytes)} in ${payload.length} files (+ MANIFEST.sha256, BUILD-INFO.txt)`,
  `  SHA-256    ${zipSha}`,
  ...shareZips('all').filter((p) => p !== zipPath).map((p) => `  also here  ${basename(p)}  ${formatSize(statSync(p).size)}`),
  '',
  '  gates',
  ...gates.map((g) => `    ${g.ok ? 'ok  ' : 'FAIL'}  ${g.name.padEnd(40)} ${g.detail}`),
  '',
  '  smoke',
  ...smokeResult.rows.map((r) => `    ${r.ok ? 'ok  ' : 'FAIL'}  ${r.name.padEnd(60)} ${r.detail}`),
  '',
  `  ${((Date.now() - started) / 1000).toFixed(0)} s. Nothing was uploaded or sent.`,
].join('\n')
writeFileSync(join(SHARE_DIR, 'package-report.txt'), report + '\n')
console.log(`\n${report}\n`)
console.log(`  Hand over ${zipName}. After unzipping: open ${TOP}/, read "${README}",`)
console.log(`    Windows: double-click "${WIN_LAUNCHER}"   macOS: double-click "${MAC_LAUNCHER}"`)

/**
 * A minimal ZIP writer (deflate, UTF-8 names, no encryption). Each entry
 * records Unix permissions in its external attributes ("made by" Unix), which
 * is how the macOS launcher keeps its executable bit. No zip64: refuses
 * anything that would need it.
 */
function zip(list, when) {
  const locals = []
  const centrals = []
  let offset = 0
  const t = {
    time: (when.getHours() << 11) | (when.getMinutes() << 5) | (when.getSeconds() >> 1),
    date: ((when.getFullYear() - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate(),
  }
  if (list.length > 0xffff) throw new Error('too many files for a zip without zip64')
  for (const { name, data, crc, mode } of list) {
    const nameBytes = Buffer.from(name, 'utf8')
    const compressed = deflateRawSync(data, { level: 9 })
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(20, 4)          // version needed
    local.writeUInt16LE(0x0800, 6)      // UTF-8 names
    local.writeUInt16LE(8, 8)           // deflate
    local.writeUInt16LE(t.time, 10)
    local.writeUInt16LE(t.date, 12)
    local.writeUInt32LE(crc, 14)
    local.writeUInt32LE(compressed.length, 18)
    local.writeUInt32LE(data.length, 22)
    local.writeUInt16LE(nameBytes.length, 26)
    locals.push(local, nameBytes, compressed)

    const central = Buffer.alloc(46)
    central.writeUInt32LE(0x02014b50, 0)
    central.writeUInt16LE((3 << 8) | 20, 4)   // made by: Unix, spec 2.0
    central.writeUInt16LE(20, 6)
    central.writeUInt16LE(0x0800, 8)
    central.writeUInt16LE(8, 10)
    central.writeUInt16LE(t.time, 12)
    central.writeUInt16LE(t.date, 14)
    central.writeUInt32LE(crc, 16)
    central.writeUInt32LE(compressed.length, 20)
    central.writeUInt32LE(data.length, 24)
    central.writeUInt16LE(nameBytes.length, 28)
    central.writeUInt32LE((mode << 16) >>> 0, 38)
    central.writeUInt32LE(offset, 42)
    centrals.push(central, nameBytes)
    offset += local.length + nameBytes.length + compressed.length
    if (offset > 0xffffffff) throw new Error('package too large for a zip without zip64')
  }
  const centralSize = centrals.reduce((n, b) => n + b.length, 0)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(list.length, 8)
  end.writeUInt16LE(list.length, 10)
  end.writeUInt32LE(centralSize, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...locals, ...centrals, end])
}
