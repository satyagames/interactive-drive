// Pursuit Arena's offline server (Node.js, built-in modules only).
//
// Serves this folder on 127.0.0.1 -- this computer only, nothing is exposed
// to the network -- on a free port, then opens the default browser. Started
// by the "Start Pursuit Arena" launchers when Python isn't available; close
// the window to stop it.
//
// serve.py does exactly the same job; keep the two in step (the MIME table,
// the URL rules and the self-test cases are identical, and
// tests/serve-parity.mjs diffs their self-test results):
//   - fixed MIME types (JavaScript modules refuse to load as text/plain), with
//     `X-Content-Type-Options: nosniff` and `Cache-Control: no-cache` so a
//     reload never shows an old build
//   - GET and HEAD only; single byte ranges (206) for audio, PDFs and models
//   - malformed URLs get 400, anything that tries to leave the folder 403,
//     folders without an index.html 404 (never a listing)
//
//   node serve.mjs              serve this folder and open the browser
//   node serve.mjs --no-open    serve without opening the browser
//   node serve.mjs --selftest   check the server against sample files, exit 0/1
//                               (add --json for the machine-readable table)
import { createServer, request } from 'node:http'
import { createReadStream, mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { extname, join, resolve, sep } from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

// ---- Shared with serve.py: keep identical ------------------------------------
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.map': 'application/json',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.bin': 'application/octet-stream',
  '.ktx2': 'image/ktx2',
  '.basis': 'application/octet-stream',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ogg': 'audio/ogg',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.webm': 'video/webm',
  '.mp4': 'video/mp4',
}
const FALLBACK_TYPE = 'application/octet-stream'
const COMMON_HEADERS = { 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-cache' }
// -------------------------------------------------------------------------------

const HERE = fileURLToPath(new URL('.', import.meta.url))

/**
 * Turns a raw request target into a file path under `root`, or an error status.
 * Decodes once, strictly (UTF-8), then splits on "/", so an encoded %2F or %5C
 * can't smuggle a separator past the checks.
 */
function resolveTarget(root, rawTarget) {
  if (!rawTarget.startsWith('/')) return { status: 400 }
  const rawPath = rawTarget.split(/[?#]/, 1)[0]
  if (/%(?![0-9A-Fa-f]{2})/.test(rawPath)) return { status: 400 }
  let path
  try {
    path = decodeURIComponent(rawPath)
  } catch {
    return { status: 400 } // invalid UTF-8
  }
  if (/[\x00-\x1f\x7f]/.test(path)) return { status: 400 }
  if (path.includes('\\')) return { status: 403 }
  const segments = path.split('/').filter(Boolean)
  // ".", "..", "..." and ".. " all mean "up" to some Windows API; ":" names a drive or an NTFS stream.
  if (segments.some((s) => /^[. ]+$/.test(s) || s.includes(':'))) return { status: 403 }
  const file = resolve(root, ...segments)
  if (file !== root && !file.startsWith(root.endsWith(sep) ? root : root + sep)) return { status: 403 }
  return { file, rawPath }
}

/** One `bytes=` range against a file of `size` bytes: {start, end}, 'unsatisfiable', or null (send it all). */
function parseRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec((header || '').trim())
  if (!match || (match[1] === '' && match[2] === '')) return null // absent, malformed or multi-range: ignore
  let start, end
  if (match[1] === '') {
    const suffix = Number(match[2])
    if (suffix === 0) return 'unsatisfiable'
    start = Math.max(0, size - suffix)
    end = size - 1
  } else {
    start = Number(match[1])
    end = match[2] === '' ? size - 1 : Math.min(Number(match[2]), size - 1)
    if (match[2] !== '' && Number(match[2]) < start) return null
  }
  if (start >= size) return 'unsatisfiable'
  return { start, end }
}

function makeHandler(root) {
  return (req, res) => {
    const plain = (status, extra = {}) => {
      const body = `${status} ${{ 400: 'Bad request', 403: 'Forbidden', 404: 'Not found', 405: 'Method not allowed', 416: 'Range not satisfiable' }[status] || ''}\n`
      res.writeHead(status, { ...COMMON_HEADERS, 'Content-Type': 'text/plain; charset=utf-8', 'Content-Length': Buffer.byteLength(body), ...extra })
      res.end(req.method === 'HEAD' ? undefined : body)
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return plain(405, { Allow: 'GET, HEAD' })
    const target = resolveTarget(root, req.url)
    if (target.status) return plain(target.status)
    let { file } = target
    let stats
    try {
      stats = statSync(file)
      if (stats.isDirectory()) {
        if (!target.rawPath.endsWith('/')) {
          res.writeHead(301, { ...COMMON_HEADERS, Location: `${target.rawPath}/`, 'Content-Length': 0 })
          return res.end()
        }
        file = join(file, 'index.html')
        stats = statSync(file)
      }
      if (!stats.isFile()) return plain(404)
    } catch {
      return plain(404)
    }
    const size = stats.size
    const headers = { ...COMMON_HEADERS, 'Content-Type': TYPES[extname(file).toLowerCase()] ?? FALLBACK_TYPE, 'Accept-Ranges': 'bytes' }
    const range = parseRange(req.headers.range, size)
    if (range === 'unsatisfiable') return plain(416, { 'Content-Range': `bytes */${size}` })
    let status = 200
    let start = 0
    let end = size - 1
    if (range) {
      ;({ start, end } = range)
      status = 206
      headers['Content-Range'] = `bytes ${start}-${end}/${size}`
    }
    headers['Content-Length'] = size === 0 ? 0 : end - start + 1
    res.writeHead(status, headers)
    if (req.method === 'HEAD' || size === 0) return res.end()
    const stream = createReadStream(file, { start, end })
    stream.on('error', () => res.destroy())
    res.on('close', () => stream.destroy())
    stream.pipe(res)
  }
}

function startServer(root) {
  const server = createServer(makeHandler(root))
  // Garbage on the wire: answer 400 and hang up, never crash.
  server.on('clientError', (_err, socket) => {
    if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\nContent-Length: 0\r\nConnection: close\r\n\r\n')
    else socket.destroy()
  })
  return new Promise((done, fail) => {
    server.once('error', fail)
    server.listen(0, '127.0.0.1', () => done(server))
  })
}

function openBrowser(url) {
  const failed = () => console.log(`\nCouldn't open the browser by itself. Open this address in your browser:\n\n    ${url}\n`)
  const [cmd, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]]
    : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]]
  try {
    const child = spawn(cmd, args, { stdio: 'ignore', detached: true })
    child.on('error', failed)
    child.on('exit', (code) => { if (code) failed() })
    child.unref()
  } catch {
    failed()
  }
}

// ---- Self-test (cases identical to serve.py) -----------------------------------
const RANGE_FILE_SIZE = 1000
const SELFTEST_CASES = [
  ...Object.keys(TYPES).map((ext) => ({ name: `type ${ext}`, path: `/sample${ext}`, status: 200, type: TYPES[ext] })),
  { name: 'unknown extension', path: '/sample.xyz', status: 200, type: FALLBACK_TYPE },
  { name: 'root index', path: '/', status: 200, type: TYPES['.html'] },
  { name: 'HEAD has length, no body', method: 'HEAD', path: '/sample.txt', status: 200, type: TYPES['.txt'], length: 'file', body: 0 },
  { name: 'non-ASCII file name', path: '/%C3%BC%20%E6%B5%8B%E8%AF%95.txt', status: 200, type: TYPES['.txt'] },
  { name: 'query string ignored', path: '/sample.txt?v=1', status: 200, type: TYPES['.txt'] },
  { name: 'range 0-99', path: '/range.bin', range: 'bytes=0-99', status: 206, contentRange: `bytes 0-99/${RANGE_FILE_SIZE}`, body: 100 },
  { name: 'range open end', path: '/range.bin', range: 'bytes=900-', status: 206, contentRange: `bytes 900-999/${RANGE_FILE_SIZE}`, body: 100 },
  { name: 'range suffix', path: '/range.bin', range: 'bytes=-10', status: 206, contentRange: `bytes 990-999/${RANGE_FILE_SIZE}`, body: 10 },
  { name: 'range past end clamps', path: '/range.bin', range: 'bytes=990-5000', status: 206, contentRange: `bytes 990-999/${RANGE_FILE_SIZE}`, body: 10 },
  { name: 'range unsatisfiable', path: '/range.bin', range: 'bytes=2000-3000', status: 416, contentRange: `bytes */${RANGE_FILE_SIZE}` },
  { name: 'multi-range ignored', path: '/range.bin', range: 'bytes=0-1,5-6', status: 200, body: RANGE_FILE_SIZE },
  { name: 'malformed range ignored', path: '/range.bin', range: 'bytes=abc', status: 200, body: RANGE_FILE_SIZE },
  { name: 'folder without index', path: '/empty/', status: 404 },
  { name: 'folder without slash redirects', path: '/withindex', status: 301, location: '/withindex/' },
  { name: 'folder index', path: '/withindex/', status: 200, type: TYPES['.html'] },
  { name: 'missing file', path: '/missing.txt', status: 404 },
  { name: 'malformed percent', path: '/%E0%A4%A', status: 400 },
  { name: 'invalid UTF-8', path: '/%FF.txt', status: 400 },
  { name: 'NUL byte', path: '/sample.txt%00', status: 400 },
  { name: 'dot-dot', path: '/../outside.txt', status: 403 },
  { name: 'encoded dot-dot', path: '/%2e%2e/outside.txt', status: 403 },
  { name: 'encoded slash dot-dot', path: '/empty/..%2f..%2foutside.txt', status: 403 },
  { name: 'backslash', path: '/..%5coutside.txt', status: 403 },
  { name: 'drive letter', path: '/C:%5cWindows%5cwin.ini', status: 403 },
  { name: 'dots and spaces', path: '/...%20/outside.txt', status: 403 },
  { name: 'POST refused', method: 'POST', path: '/', status: 405 },
  { name: 'absolute-form target', path: 'http://example.com/', status: 400 },
]

function makeSampleRoot() {
  const base = mkdtempSync(join(tmpdir(), 'pa-serve-selftest-'))
  const root = join(base, 'site')
  mkdirSync(join(root, 'empty'), { recursive: true })
  mkdirSync(join(root, 'withindex'))
  for (const ext of [...Object.keys(TYPES), '.xyz']) writeFileSync(join(root, `sample${ext}`), `PA-selftest-sample${ext}\n`)
  writeFileSync(join(root, 'index.html'), '<!doctype html><title>selftest</title>\n')
  writeFileSync(join(root, 'withindex', 'index.html'), '<!doctype html><title>selftest</title>\n')
  writeFileSync(join(root, 'ü 测试.txt'), 'non-ascii\n')
  writeFileSync(join(root, 'range.bin'), Buffer.alloc(RANGE_FILE_SIZE, 7))
  writeFileSync(join(base, 'outside.txt'), 'must never be served\n')
  return { base, root }
}

function fetchRaw(port, { method = 'GET', path, range }) {
  return new Promise((done) => {
    const req = request({ host: '127.0.0.1', port, method, path, headers: range ? { Range: range } : {} }, (res) => {
      let bytes = 0
      res.on('data', (chunk) => { bytes += chunk.length })
      res.on('end', () => done({ status: res.statusCode, headers: res.headers, body: bytes }))
    })
    req.on('error', (err) => done({ status: 0, headers: {}, body: 0, error: err.message }))
    req.end()
  })
}

async function selftest(json) {
  const { base, root } = makeSampleRoot()
  const server = await startServer(root)
  const { port } = server.address()
  const rows = []
  for (const c of SELFTEST_CASES) {
    const r = await fetchRaw(port, c)
    const h = r.headers
    const problems = []
    if (r.status !== c.status) problems.push(`status ${r.status}`)
    if (c.type && h['content-type'] !== c.type) problems.push(`type ${h['content-type']}`)
    if (h['x-content-type-options'] !== 'nosniff' && r.status !== 0) problems.push('no nosniff')
    if (h['cache-control'] !== 'no-cache' && r.status !== 0) problems.push('no no-cache')
    if (c.contentRange && h['content-range'] !== c.contentRange) problems.push(`range ${h['content-range']}`)
    if (c.location && h.location !== c.location) problems.push(`location ${h.location}`)
    if (c.body !== undefined && r.body !== c.body) problems.push(`body ${r.body}`)
    if (c.length === 'file' && Number(h['content-length']) <= 0) problems.push(`length ${h['content-length']}`)
    rows.push({ name: c.name, status: r.status, type: h['content-type'] ?? '', range: h['content-range'] ?? '', body: r.body, ok: problems.length === 0, problems })
  }
  // Still alive after all of that?
  const alive = (await fetchRaw(port, { path: '/sample.txt' })).status === 200
  rows.push({ name: 'still serving afterwards', status: alive ? 200 : 0, type: '', range: '', body: 0, ok: alive, problems: alive ? [] : ['server died'] })
  server.close()
  rmSync(base, { recursive: true, force: true })
  const failed = rows.filter((r) => !r.ok)
  if (json) console.log(JSON.stringify({ server: 'serve.mjs', rows }))
  else {
    for (const r of rows) console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${r.name.padEnd(32)} ${String(r.status).padEnd(4)} ${r.type}${r.problems.length ? `  <- ${r.problems.join(', ')}` : ''}`)
    console.log(`\nserve.mjs self-test: ${rows.length - failed.length}/${rows.length} passed`)
  }
  process.exit(failed.length ? 1 : 0)
}

// ---- Main -----------------------------------------------------------------------
if (process.argv.includes('--selftest')) {
  await selftest(process.argv.includes('--json'))
} else {
  const server = await startServer(resolve(HERE))
  const url = `http://127.0.0.1:${server.address().port}/`
  console.log(`Pursuit Arena is running at ${url}`)
  console.log('Your browser should open in a moment. Close this window to stop.')
  if (!process.argv.includes('--no-open')) openBrowser(url)
}
