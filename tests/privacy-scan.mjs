#!/usr/bin/env node
/**
 * Checks tools/privacy-scan.mjs on synthetic fixtures (no real names or
 * addresses): an approved set passes, and each planted problem fails it.
 *
 *   npm run test:privacy
 *
 * Needs pdftotext (poppler) on PATH, like the scan itself.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deflateSync } from 'node:zlib'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const SCAN = join(ROOT, 'tools', 'privacy-scan.mjs')
const base = mkdtempSync(join(tmpdir(), 'pa-privacy-test-'))

/** A one-page PDF: `text` drawn in Helvetica (Flate content stream), plus an optional link annotation to `uri`. */
function pdf(text, uri) {
  const content = deflateSync(Buffer.from(`BT /F1 12 Tf 72 720 Td (${text}) Tj ET`))
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >>${uri ? ' /Annots [6 0 R]' : ''} >>`,
    null, // content stream
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    ...(uri ? [`<< /Type /Annot /Subtype /Link /Rect [72 700 300 730] /A << /S /URI /URI (${uri}) >> >>`] : []),
  ]
  const parts = [Buffer.from('%PDF-1.4\n')]
  const offsets = []
  let length = parts[0].length
  objects.forEach((body, i) => {
    offsets.push(length)
    const chunk = body === null
      ? Buffer.concat([Buffer.from(`${i + 1} 0 obj\n<< /Length ${content.length} /Filter /FlateDecode >>\nstream\n`), content, Buffer.from('\nendstream\nendobj\n')])
      : Buffer.from(`${i + 1} 0 obj\n${body}\nendobj\n`)
    parts.push(chunk)
    length += chunk.length
  })
  const xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`
  parts.push(Buffer.from(`${xref}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${length}\n%%EOF\n`))
  return Buffer.concat(parts)
}

const people = [{ name: 'Fixture Person', email: 'fixture.person@example.com' }, { name: 'Sample Colleague', email: 'sample.colleague@example.com' }]
const allowlist = {
  audience: 'internal',
  emails: { 'team.mailbox@example.com': { status: 'approved' }, 'pending.mailbox@example.com': { status: 'proposed' } },
  nameFiles: { 'assets/roster-*.js': { status: 'approved' } },
  documents: { 'docs/newsletter-*.pdf': { status: 'approved' } },
}

/** A clean, fully approved site; `plant` adds one problem file. */
function site(name, plant) {
  const dir = join(base, name)
  mkdirSync(join(dir, 'assets'), { recursive: true })
  mkdirSync(join(dir, 'docs'), { recursive: true })
  writeFileSync(join(dir, 'index.html'), '<!doctype html><p>Write to team.mailbox@example.com</p>')
  writeFileSync(join(dir, 'assets', 'roster-abc.js'), 'export const team=["Fixture Person","Sample Colleague"];const c=2147483647,f=0.9868;')
  writeFileSync(join(dir, 'assets', 'icon@2x.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47]))
  writeFileSync(join(dir, 'docs', 'newsletter-2025.pdf'), pdf('Edited by Fixture Person', 'mailto:fixture.person@example.com'))
  writeFileSync(join(dir, 'docs', 'guide.pdf'), pdf('A plain guide', 'mailto:team.mailbox@example.com'))
  if (plant) writeFileSync(join(dir, plant.file), plant.data)
  return dir
}

writeFileSync(join(base, 'allowlist.json'), JSON.stringify(allowlist))
writeFileSync(join(base, 'people.json'), JSON.stringify(people))
const scan = (dir, extra = []) => spawnSync(process.execPath, [SCAN, dir, '--allowlist', join(base, 'allowlist.json'), '--people', join(base, 'people.json'), '--json', ...extra], { encoding: 'utf8' })

const cases = [
  { name: 'approved set passes', expect: 0 },
  { name: 'planted email in JS fails', plant: { file: 'assets/app.js', data: 'const to="someone.new@example.com";' }, expect: 1 },
  { name: 'proposed (not approved) mailbox fails', plant: { file: 'about.html', data: '<a href="mailto:pending.mailbox@example.com">x</a>' }, expect: 1 },
  { name: 'email only in a PDF link fails', plant: { file: 'docs/other.pdf', data: pdf('Nothing personal here', 'mailto:hidden.contact@example.com') }, expect: 1 },
  { name: 'email in PDF text fails', plant: { file: 'docs/text.pdf', data: pdf('Mail stray.person@example.com today', null) }, expect: 1 },
  { name: 'listed name outside approved files fails', plant: { file: 'credits.md', data: 'Thanks to Sample Colleague.' }, expect: 1 },
  { name: 'listed name in an unapproved PDF fails', plant: { file: 'docs/memo.pdf', data: pdf('From Fixture Person', null) }, expect: 1 },
  { name: 'phone number in prose fails', plant: { file: 'contact.txt', data: 'Call +91 98765 43210 for help.' }, expect: 1 },
  { name: 'phone number in code fails', plant: { file: 'assets/tel.js', data: 'const tel="555-123-4567";' }, expect: 1 },
  { name: 'integer constants in code pass', plant: { file: 'assets/math.js', data: 'a=c+536870908|0;b=h&p+2147483647;x=9876543210;' }, expect: 0 },
]

let failures = 0
for (const c of cases) {
  const r = scan(site(c.name.replace(/\W+/g, '-'), c.plant))
  const ok = r.status === c.expect
  if (!ok) failures++
  let summary = ''
  try { const j = JSON.parse(r.stdout.trim().split('\n').pop()); summary = `${j.blocking} blocking of ${j.findings.length}` } catch { summary = (r.stderr || r.stdout).trim().slice(0, 200) }
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${c.name.padEnd(42)} exit ${r.status} (want ${c.expect}); ${summary}`)
}
// No people list: refuses unless --skip-names, which then says so.
const noPeople = spawnSync(process.execPath, [SCAN, site('no-people'), '--allowlist', join(base, 'allowlist.json'), '--people', join(base, 'missing.json')], { encoding: 'utf8' })
const skipped = spawnSync(process.execPath, [SCAN, site('skip'), '--allowlist', join(base, 'allowlist.json'), '--skip-names'], { encoding: 'utf8' })
const npOk = noPeople.status === 2 && /people list missing/.test(noPeople.stderr)
const skOk = skipped.status === 0 && /NAME CHECK SKIPPED/.test(skipped.stdout)
if (!npOk) failures++
if (!skOk) failures++
console.log(`${npOk ? 'ok  ' : 'FAIL'} ${'missing people list refuses (exit 2)'.padEnd(42)} exit ${noPeople.status}`)
console.log(`${skOk ? 'ok  ' : 'FAIL'} ${'--skip-names runs with a banner'.padEnd(42)} exit ${skipped.status}`)

if (!process.env.KEEP) rmSync(base, { recursive: true, force: true }); else console.log(base)
console.log(failures ? `\nprivacy-scan test: ${failures} failure(s)` : '\nprivacy-scan test: OK')
process.exit(failures ? 1 : 0)
