#!/usr/bin/env node
// npm run docs:check  (doc 15 F2)
//
// Keeps the docs honest. Fails, with file:line and the reason, when:
//   - a relative markdown link [text](path) or [text](path#anchor) in a tracked .md file points at a file that is not
//     there, or at a heading that is not in that markdown file (GitHub's anchor rules);
//   - a numbered prompt doc docs/pursuit-arena/NN-*.md has an H1 that does not start "# NN —";
//   - the docs index (docs/pursuit-arena/README.md) misses a numbered doc or links one that is not there;
//   - CLAUDE.md and GEMINI.md differ (both are AGENTS.md plus the same project brief);
//   - AGENTS.md reaches 150 lines (it must stay short enough to read first).
// Skips external links, code (fenced and inline), and generated lookdev data. No dependencies.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, normalize, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = normalize(join(dirname(fileURLToPath(import.meta.url)), '..'))
const problems = []
const fail = (file, line, why) => problems.push(`${file}${line ? `:${line}` : ''}  ${why}`)

const tracked = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '*.md'], { cwd: ROOT, encoding: 'utf8' })
  .split('\0').filter(Boolean)
  .filter((f) => !f.startsWith('.claude/') && !/\/lookdev\/[^/]+\/data\//.test(f) && !f.startsWith('node_modules/'))

// ---- headings and anchors (GitHub's slug rules, good enough for our docs) --------------------------------------
const anchorCache = new Map()
function slug(text) {
  return text.trim().toLowerCase()
    .replace(/`/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s/g, '-')
}
function anchorsOf(file) {
  if (anchorCache.has(file)) return anchorCache.get(file)
  const seen = new Map()
  const set = new Set()
  let fenced = false
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced
    if (fenced) continue
    const m = line.match(/^#{1,6}\s+(.*?)\s*#*\s*$/)
    if (!m) continue
    const base = slug(m[1])
    const n = seen.get(base) ?? 0
    seen.set(base, n + 1)
    set.add(n ? `${base}-${n}` : base)
  }
  anchorCache.set(file, set)
  return set
}

// ---- links ------------------------------------------------------------------------------------------------------
const LINK = /!?\[(?:[^\]\\]|\\.)*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g
for (const rel of tracked) {
  const file = join(ROOT, rel)
  if (!existsSync(file)) continue
  let fenced = false
  readFileSync(file, 'utf8').split(/\r?\n/).forEach((raw, i) => {
    if (/^\s*(```|~~~)/.test(raw)) {
      fenced = !fenced
      return
    }
    if (fenced) return
    const line = raw.replace(/`[^`]*`/g, '``')   // inline code is not a link
    for (const [, target] of line.matchAll(LINK)) {
      if (/^[a-z][a-z0-9+.-]*:/i.test(target)) continue   // http:, https:, mailto:, data:
      const [pathPart, anchor] = target.split('#')
      let path = decodeURI(pathPart)
      let dest = path ? normalize(join(dirname(file), path)) : file
      // Editor-style "file.js:42" links: the line suffix is not part of the path.
      if (path && !existsSync(dest) && /:\d+(-\d+)?$/.test(path)) {
        path = path.replace(/:\d+(-\d+)?$/, '')
        dest = normalize(join(dirname(file), path))
      }
      if (!dest.startsWith(ROOT)) {
        fail(rel, i + 1, `link leaves the repo: ${target}`)
        continue
      }
      if (!existsSync(dest)) {
        fail(rel, i + 1, `broken link: ${target}`)
        continue
      }
      if (anchor && dest.endsWith('.md') && statSync(dest).isFile() && !anchorsOf(dest).has(anchor.toLowerCase())) {
        fail(rel, i + 1, `no heading #${anchor} in ${relative(ROOT, dest).replace(/\\/g, '/')}`)
      }
    }
  })
}

// ---- numbered docs and the index ----------------------------------------------------------------------------------
const DOCS = 'docs/pursuit-arena'
const numbered = tracked.filter((f) => new RegExp(`^${DOCS}/\\d\\d-[^/]+\\.md$`).test(f))
for (const rel of numbered) {
  const nn = rel.slice(DOCS.length + 1, DOCS.length + 3)
  const h1 = readFileSync(join(ROOT, rel), 'utf8').split(/\r?\n/).find((l) => /^#\s/.test(l)) ?? ''
  if (!h1.startsWith(`# ${nn} — `)) fail(rel, 1, `H1 should start "# ${nn} — " (is "${h1.slice(0, 60)}")`)
}
const indexFile = join(ROOT, DOCS, 'README.md')
if (!existsSync(indexFile)) fail(`${DOCS}/README.md`, 0, 'docs index missing')
else {
  const index = readFileSync(indexFile, 'utf8')
  for (const rel of numbered) {
    const name = rel.slice(DOCS.length + 1)
    if (!index.includes(`](${name})`) && !index.includes(`](./${name})`)) fail(`${DOCS}/README.md`, 0, `index does not link ${name}`)
  }
}

// ---- agent instruction files ---------------------------------------------------------------------------------------
const read = (f) => (existsSync(join(ROOT, f)) ? readFileSync(join(ROOT, f), 'utf8').replace(/\r\n/g, '\n') : null)
const claude = read('CLAUDE.md')
const gemini = read('GEMINI.md')
if (gemini === null) fail('GEMINI.md', 0, 'missing (it mirrors CLAUDE.md)')
else if (claude !== gemini) fail('GEMINI.md', 0, 'differs from CLAUDE.md (keep them identical)')
const agents = read('AGENTS.md') ?? ''
const agentLines = agents.trimEnd().split('\n').length
if (agentLines >= 150) fail('AGENTS.md', 0, `${agentLines} lines (keep it under 150)`)

// ---- report -------------------------------------------------------------------------------------------------------
if (problems.length) {
  console.error(problems.join('\n'))
  console.error(`\ndocs:check FAILED: ${problems.length} problem(s) in ${tracked.length} markdown files.`)
  process.exit(1)
}
console.log(`docs:check OK: ${tracked.length} markdown files, ${numbered.length} numbered docs, AGENTS.md ${agentLines} lines, CLAUDE.md = GEMINI.md.`)
