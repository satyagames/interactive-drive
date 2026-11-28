#!/usr/bin/env node
/**
 * Privacy gate for anything that leaves this machine (the share package, a
 * hosted build). Scans every file in a built folder and fails on:
 *
 *   - any email address not approved in tools/privacy/allowlist.json
 *   - any phone-number pattern
 *   - any name from the local people list (docs/content-backup/data/people.json,
 *     git-ignored) in a file that isn't approved to carry names
 *
 * PDFs are read three ways, because each misses something: pdftotext (body
 * text), the decompressed content/object streams, and the raw bytes (link
 * annotations such as `mailto:` live in the last two; pdftotext never shows
 * them). pdftotext (poppler) must be on PATH.
 *
 *   npm run privacy:scan                    scan dist/
 *   node tools/privacy-scan.mjs <dir>       scan another folder (e.g. share/)
 *     --allowlist <file>   another allow-list (tests)
 *     --people <file>      another people list (tests)
 *     --skip-names         no people list on this machine: skip the name check (loud banner, still exits 1 if
 *                          anything else is found)
 *     --json               machine-readable result on the last line
 *
 * The allow-list has three parts: `emails` (addresses allowed anywhere), `nameFiles` (files allowed to carry names
 * from the people list) and `documents` (files approved to ship as published: any address or name inside counts). Keys of
 * the last two are paths relative to the scanned folder, `*` matching within one folder level.
 *
 * Only entries with "status": "approved" count. "proposed" entries are shown
 * but still fail the scan: approving them is the data owner's decision
 * (docs/memory/privacy-status.md). Personal addresses are printed as their
 * first three characters only.
 */
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, extname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { inflateSync } from 'node:zlib'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const args = process.argv.slice(2)
const option = (name, fallback) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : fallback }
const optionValues = new Set(['--allowlist', '--people'].map((n) => option(n)).filter(Boolean))
const DIR = resolve(args.find((a) => !a.startsWith('--') && !optionValues.has(a)) ?? join(ROOT, 'dist'))
const ALLOWLIST = resolve(option('--allowlist', join(ROOT, 'tools', 'privacy', 'allowlist.json')))
const PEOPLE = resolve(option('--people', join(ROOT, 'docs', 'content-backup', 'data', 'people.json')))
const SKIP_NAMES = args.includes('--skip-names')
const JSON_OUT = args.includes('--json')

const TEXT_EXT = new Set(['.html', '.htm', '.js', '.mjs', '.cjs', '.css', '.json', '.map', '.md', '.txt', '.svg', '.xml', '.csv', '.py', '.bat', '.command', '.sh'])
const EMAIL_TEXT = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g
// In binary (images, fonts, PDF streams) random bytes look like addresses, so only plausible domains count there.
const EMAIL_BINARY = /[A-Za-z0-9._%+-]{2,}@(?:[A-Za-z-]+\.)+(?:com|org|net|edu|gov|in|co|uk|io|us|ca|au|de|fr|info|biz)\b/gi
// International (+91 98765 43210), 10-digit Indian mobiles, NANP (555) 123-4567 / 555-123-4567. Never touching a
// letter, digit or decimal point, so identifiers and float constants don't count. In code (minified JS) a number
// counts only with separators: integer constants like 2147483647 are everywhere there.
const PHONE_PROSE = /(?<![\w.])(?:\+\d{1,3}[\s-]?\d{2,5}[\s-]?\d{3,5}[\s-]?\d{3,5}|[6-9]\d{4}[\s-]?\d{5}|\(\d{3}\)\s?\d{3}[\s-]\d{4}|\d{3}-\d{3}-\d{4})(?![\w.])/g
const PHONE_CODE = /(?<![\w.])(?:\+\d{1,3}[\s-]\d{2,5}[\s-]\d{3,5}(?:[\s-]\d{3,5})?|[6-9]\d{4}[\s-]\d{5}|\(\d{3}\)\s?\d{3}[\s-]\d{4}|\d{3}-\d{3}-\d{4})(?![\w.])/g
const CODE_EXT = new Set(['.js', '.mjs', '.cjs', '.css', '.map', '.json', '.py', '.bat', '.command', '.sh'])

function fail(message) {
  console.error(`privacy-scan: ${message}`)
  process.exit(2)
}

const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]))
const globToRegExp = (glob) => new RegExp(`^${glob.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*')}$`)
const mask = (email) => `${email.slice(0, 3)}…@${email.split('@')[1]}`

// ---- Inputs ---------------------------------------------------------------------
if (!existsSync(DIR)) fail(`nothing to scan: ${DIR} doesn't exist (run npm run build first)`)
if (!existsSync(ALLOWLIST)) fail(`allow-list missing: ${ALLOWLIST}`)
const allow = JSON.parse(readFileSync(ALLOWLIST, 'utf8'))
const approved = (entries) => Object.entries(entries || {}).filter(([, v]) => v.status === 'approved').map(([k]) => k)
const approvedEmails = new Set(approved(allow.emails).map((e) => e.toLowerCase()))
const proposedEmails = new Set(Object.keys(allow.emails || {}).map((e) => e.toLowerCase()).filter((e) => !approvedEmails.has(e)))
const nameFiles = approved(allow.nameFiles).map(globToRegExp)
const proposedNameFiles = Object.entries(allow.nameFiles || {}).filter(([, v]) => v.status !== 'approved').map(([k]) => globToRegExp(k))
// Documents approved to ship as published: every address and name inside them counts as approved (so personal contacts in
// a newsletter never have to be copied into this committed list).
const documents = approved(allow.documents).map(globToRegExp)
const proposedDocuments = Object.entries(allow.documents || {}).filter(([, v]) => v.status !== 'approved').map(([k]) => globToRegExp(k))

let names = []
let personalEmails = new Set()
if (!SKIP_NAMES) {
  if (!existsSync(PEOPLE)) fail(`people list missing: ${relative(ROOT, PEOPLE)} (git-ignored, local only). Re-run the site import, or pass --skip-names to scan without the name check.`)
  const people = JSON.parse(readFileSync(PEOPLE, 'utf8'))
  // Two words or more: a lone first name matches ordinary text.
  names = [...new Set(people.map((p) => (p.name || '').trim()).filter((n) => n.split(/\s+/).length >= 2))]
  personalEmails = new Set(people.map((p) => (p.email || '').toLowerCase()).filter(Boolean))
}

let pdfTmp = null
function pdfText(file) {
  // MSYS/poppler builds can't open non-ASCII paths: hand pdftotext an ASCII-named copy.
  pdfTmp ??= mkdtempSync(join(tmpdir(), 'pa-privacy-'))
  const copy = join(pdfTmp, 'scan.pdf')
  copyFileSync(file, copy)
  try {
    return execFileSync('pdftotext', ['-q', '-enc', 'UTF-8', copy, '-'], { maxBuffer: 1 << 28 }).toString('utf8')
  } catch (err) {
    if (err.code === 'ENOENT') fail('pdftotext not found. Install poppler (Windows: Git for Windows / MSYS2 mingw-w64-poppler; macOS: brew install poppler).')
    fail(`pdftotext could not read ${relative(DIR, file)} (exit ${err.status})`)
  }
}

function pdfStreams(bytes) {
  const out = []
  const raw = bytes.toString('latin1')
  const re = /stream\r?\n/g
  let m
  while ((m = re.exec(raw))) {
    const start = m.index + m[0].length
    const end = raw.indexOf('endstream', start)
    if (end < 0) break
    try { out.push(inflateSync(bytes.subarray(start, end)).toString('latin1')) } catch { /* not Flate, or images */ }
    re.lastIndex = end
  }
  return out.join('\n')
}

// ---- Scan -------------------------------------------------------------------------
const findings = [] // { kind, file, value, shown, state }
const add = (kind, file, value, shown, state) => {
  if (!findings.some((f) => f.kind === kind && f.file === file && f.value === value)) findings.push({ kind, file, value, shown, state })
}
let scanned = 0
let pdfs = 0
for (const full of walk(DIR)) {
  const rel = relative(DIR, full).split('\\').join('/')
  const ext = extname(full).toLowerCase()
  const bytes = readFileSync(full)
  scanned++
  let text = null
  let binary = null
  if (TEXT_EXT.has(ext)) text = bytes.toString('utf8')
  else if (ext === '.pdf') { pdfs++; text = pdfText(full); binary = `${bytes.toString('latin1')}\n${pdfStreams(bytes)}` }
  else binary = bytes.toString('latin1')

  const emails = new Set()
  if (text) for (const m of text.matchAll(EMAIL_TEXT)) emails.add(m[0].toLowerCase())
  if (binary) for (const m of binary.matchAll(EMAIL_BINARY)) emails.add(m[0].toLowerCase())
  for (const e of emails) {
    if (/@\d+x\./.test(e) || /\.(png|jpe?g|webp|svg|gif|js|css|glb)$/.test(e)) continue // asset names like icon@2x.png
    const personal = personalEmails.has(e)
    const state = approvedEmails.has(e) || documents.some((r) => r.test(rel)) ? 'approved'
      : proposedEmails.has(e) || proposedDocuments.some((r) => r.test(rel)) ? 'proposed' : 'unknown'
    add(personal ? 'email (people list)' : 'email', rel, e, personal || state === 'unknown' ? mask(e) : e, state)
  }
  if (text) for (const m of text.matchAll(CODE_EXT.has(ext) ? PHONE_CODE : PHONE_PROSE)) add('phone', rel, m[0], m[0].replace(/\d(?=(?:\D*\d){3})/g, '•'), 'unknown')
  if (text && names.length) {
    const lower = text.toLowerCase()
    const hits = names.filter((n) => lower.includes(n.toLowerCase())).length
    if (hits) {
      const state = nameFiles.some((r) => r.test(rel)) || documents.some((r) => r.test(rel)) ? 'approved'
        : proposedNameFiles.some((r) => r.test(rel)) || proposedDocuments.some((r) => r.test(rel)) ? 'proposed' : 'unknown'
      add('names', rel, String(hits), `${hits} of ${names.length} listed names`, state)
    }
  }
}
if (pdfTmp) rmSync(pdfTmp, { recursive: true, force: true })

// ---- Report -----------------------------------------------------------------------
const blocking = findings.filter((f) => f.state !== 'approved')
if (JSON_OUT) {
  console.log(JSON.stringify({ dir: DIR, scanned, pdfs, namesChecked: !SKIP_NAMES, findings: findings.map(({ value, ...f }) => f), blocking: blocking.length }))
} else {
  console.log(`privacy-scan: ${relative(ROOT, DIR) || DIR} -- ${scanned} files (${pdfs} PDFs), ${SKIP_NAMES ? 'NAME CHECK SKIPPED' : `${names.length} names checked`}, audience: ${allow.audience || '(not set)'}`)
  if (SKIP_NAMES) console.log('\n  !!! --skip-names: names from the people list were NOT checked. Not a release scan. !!!\n')
  const order = { unknown: 0, proposed: 1, approved: 2 }
  for (const f of [...findings].sort((a, b) => order[a.state] - order[b.state] || a.kind.localeCompare(b.kind) || a.file.localeCompare(b.file))) {
    const label = { unknown: 'FAIL     ', proposed: 'PROPOSED ', approved: 'ok       ' }[f.state]
    console.log(`  ${label} ${f.kind.padEnd(20)} ${f.shown.padEnd(40)} ${f.file}`)
  }
  const count = (state) => findings.filter((f) => f.state === state).length
  console.log(`\n${blocking.length ? 'FAIL' : 'OK'}: ${count('approved')} approved, ${count('proposed')} proposed (awaiting approval), ${count('unknown')} not on the allow-list`)
  if (blocking.length) console.log('Approve or remove each one: tools/privacy/allowlist.json, docs/memory/privacy-status.md.')
}
process.exit(blocking.length ? 1 : 0)
