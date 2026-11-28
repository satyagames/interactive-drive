/**
 * The share package's smoke test (S3 of docs/pursuit-arena/14-share-handover-prompt.md),
 * run by scripts/package-share.mjs on an UNZIPPED copy, the way a recipient
 * gets it:
 *
 *   1. each bundled server's own `--selftest` (serve.py, serve.mjs);
 *   2. for each server: start it from the copy, then headless Chrome (or Edge)
 *      with every off-machine request blocked: boot to the Start button, press
 *      Start, drive 10 s, read the Credits build stamp, open five station panels
 *      (roster, PDF list, gallery, feed, metrics), open one PDF.
 *
 * Fails on any console error, uncaught exception, HTTP error, failed load,
 * off-machine request or Content-Type that differs from EXPECTED_TYPES below
 * (written out here on purpose, not read from the servers it checks).
 *
 * Standalone: node scripts/share-smoke.mjs <unzipped PursuitArena folder>
 */
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

/** What a browser must be told for each file type the build ships (Chrome reports the type without parameters). */
export const EXPECTED_TYPES = {
  html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json',
  wasm: 'application/wasm', glb: 'model/gltf-binary', gltf: 'model/gltf+json', bin: 'application/octet-stream',
  ktx2: 'image/ktx2', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp',
  svg: 'image/svg+xml', ico: 'image/x-icon', pdf: 'application/pdf', woff2: 'font/woff2',
  ogg: 'audio/ogg', mp3: 'audio/mpeg', wav: 'audio/wav', txt: 'text/plain', md: 'text/markdown',
}

/** The S0 panels: one of each kind of station. */
const PANELS = { roster: 'audit_managers', pdfList: 'innovation_2', gallery: 'culture_4', feed: 'culture_1', metrics: 'lnd_3' }
const WATCHDOG_MS = 180000
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

export function findChrome() {
  const env = process.env.CHROME_BIN
  if (env) return existsSync(env) ? env : null
  const local = process.env.LOCALAPPDATA || ''
  const candidates = {
    win32: [
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
      'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
      join(local, 'Google/Chrome/Application/chrome.exe'),
      'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
      'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    ],
    darwin: ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'],
  }[process.platform] ?? ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']
  return candidates.find((p) => p && existsSync(p)) ?? null
}

/** `python` / `py -3` / `python3`, whichever really runs Python 3.7+ (Windows' `python` may be the Store stub). */
export function findPython() {
  for (const [cmd, pre] of [['python', []], ['py', ['-3']], ['python3', []]]) {
    const r = spawnSync(cmd, [...pre, '-c', 'import sys; sys.exit(0 if sys.version_info >= (3, 7) else 1)'], { encoding: 'utf8' })
    if (!r.error && r.status === 0) return [cmd, ...pre]
  }
  return null
}

/**
 * Runs the whole smoke test on `root` (an unzipped PursuitArena folder).
 * `expect`: { commit, variant, excluded[] } from the stamp. Returns
 * { ok, rows: [{ name, ok, detail }] }.
 */
export async function smoke(root, { expect = {}, log = () => {} } = {}) {
  const rows = []
  const row = (name, ok, detail = '') => { rows.push({ name, ok, detail }); log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  ${detail}` : ''}`) }
  const python = findPython()
  const chrome = findChrome()
  if (!python) row('Python 3.7+ for serve.py', false, 'not found (tried python, py -3, python3)')
  if (!chrome) row('Chrome or Edge for the browser test', false, 'not found; set CHROME_BIN')
  if (!python || !chrome) return { ok: false, rows }

  const servers = [
    { name: 'serve.mjs', cmd: process.execPath, args: [join(root, 'serve.mjs')] },
    { name: 'serve.py', cmd: python[0], args: [...python.slice(1), '-I', join(root, 'serve.py')] },
  ]
  for (const s of servers) {
    const r = spawnSync(s.cmd, [...s.args, '--selftest'], { encoding: 'utf8', cwd: root })
    const tally = (r.stdout.match(/self-test: (\d+\/\d+) passed/) || [])[1] || r.stdout.trim().split('\n').pop()
    row(`${s.name} --selftest`, r.status === 0, tally)
  }
  for (const s of servers) {
    const server = await startServer(s, root)
    if (!server.url) { row(`${s.name} starts`, false, server.output.slice(0, 200)); continue }
    try {
      const r = await browserRun({ chrome, base: server.url, root, expect })
      for (const step of r.steps) row(`${s.name}: ${step.name}`, step.ok, step.detail)
      row(`${s.name}: no console errors or exceptions`, !r.consoleErrors.length && !r.exceptions.length, [...r.consoleErrors, ...r.exceptions].slice(0, 3).join(' | '))
      row(`${s.name}: no off-machine requests`, !r.offMachine.length, r.offMachine.slice(0, 3).join(' '))
      row(`${s.name}: no HTTP errors or failed loads`, !r.http4xx.length && !r.failed.length, [...r.http4xx, ...r.failed].slice(0, 3).join(' | '))
      const wrong = Object.entries(r.types).filter(([ext, types]) => types.some((t) => t !== (EXPECTED_TYPES[ext] ?? '(unexpected file type)')))
      row(`${s.name}: Content-Types (${Object.keys(r.types).sort().join(', ')})`, !wrong.length, wrong.map(([e, t]) => `.${e} sent as ${t.join(',')}, want ${EXPECTED_TYPES[e] ?? 'nothing'}`).join('; '))
    } finally {
      server.stop()
    }
  }
  return { ok: rows.every((r) => r.ok), rows }
}

async function startServer({ cmd, args }, root) {
  const child = spawn(cmd, [...args, '--no-open'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] })
  let output = ''
  const stop = () => { try { child.kill() } catch {} }
  const url = await new Promise((done) => {
    const timer = setTimeout(() => done(null), 15000)
    const read = (chunk) => {
      output += chunk
      const m = output.match(/running at (http:\/\/127\.0\.0\.1:\d+\/)/)
      if (m) { clearTimeout(timer); done(m[1]) }
    }
    child.stdout.on('data', read)
    child.stderr.on('data', read)
    child.on('exit', () => { clearTimeout(timer); done(null) })
  })
  return { url, output, stop }
}

/** One headless browser run against `base`; returns what it saw. */
async function browserRun({ chrome, base, root, expect }) {
  const port = 9300 + Math.floor(Math.random() * 500)
  const profile = mkdtempSync(join(tmpdir(), 'pa-smoke-profile-'))
  const proc = spawn(chrome, [
    '--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
    '--no-first-run', '--no-default-browser-check', '--window-size=1280,800',
    '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required',
    // Belt and braces with the request interception below: no name resolves except this machine.
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1', 'about:blank',
  ], { stdio: 'ignore' })
  const R = { consoleErrors: [], exceptions: [], offMachine: [], failed: [], http4xx: [], types: {}, steps: [] }
  const step = (name, ok, detail = '') => R.steps.push({ name, ok, detail })
  let ws
  const watchdog = setTimeout(() => { step('watchdog', false, `${WATCHDOG_MS / 1000} s`); try { ws?.close() } catch {} }, WATCHDOG_MS)
  try {
    let version
    for (let i = 0; i < 75 && !version; i++) { try { version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json() } catch { await sleep(200) } }
    if (!version) throw new Error('browser did not start')
    ws = new WebSocket(version.webSocketDebuggerUrl)
    await new Promise((r, j) => { ws.addEventListener('open', r); ws.addEventListener('error', j) })
    let id = 0
    const pending = new Map()
    const listeners = []
    ws.addEventListener('message', (e) => {
      const m = JSON.parse(e.data)
      if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result) } else listeners.forEach((l) => l(m))
    })
    ws.addEventListener('close', () => { for (const p of pending.values()) p.rej(new Error('browser connection closed')); pending.clear() })
    const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params, sessionId })) })
    const isLocal = (u) => /^(https?:\/\/127\.0\.0\.1[:/]|data:|blob:|about:|chrome|devtools)/.test(u)
    listeners.push((m) => {
      const p = m.params || {}
      switch (m.method) {
        case 'Fetch.requestPaused':
          if (isLocal(p.request.url)) send('Fetch.continueRequest', { requestId: p.requestId }, m.sessionId).catch(() => {})
          else { R.offMachine.push(p.request.url); send('Fetch.failRequest', { requestId: p.requestId, errorReason: 'BlockedByClient' }, m.sessionId).catch(() => {}) }
          break
        case 'Runtime.consoleAPICalled':
          if (p.type === 'error' || p.type === 'assert') R.consoleErrors.push(p.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300))
          break
        case 'Runtime.exceptionThrown': R.exceptions.push((p.exceptionDetails.exception?.description || p.exceptionDetails.text).slice(0, 300)); break
        case 'Log.entryAdded': if (p.entry.level === 'error') R.consoleErrors.push(`[${p.entry.source}] ${p.entry.text} ${p.entry.url || ''}`.slice(0, 300)); break
        // A lazy image the test scrolled past, or the PDF tab closing: the browser's own cancel, not a fault.
        case 'Network.loadingFailed': if (!p.canceled && p.errorText !== 'net::ERR_ABORTED') R.failed.push(`${p.errorText} ${p.type}`); break
        case 'Network.responseReceived': {
          const u = p.response.url
          if (!u.startsWith('http://127.0.0.1')) break
          // A folder address ("/") is its index.html.
          const path = new URL(u).pathname.replace(/\/$/, '/index.html')
          const ext = (path.match(/\.([a-z0-9]+)$/i) || [, '(none)'])[1].toLowerCase()
          ;(R.types[ext] ??= new Set()).add(p.response.mimeType)
          if (p.response.status >= 400) R.http4xx.push(`${p.response.status} ${u}`)
          break
        }
      }
    })
    const attach = async () => {
      const { targetId } = await send('Target.createTarget', { url: 'about:blank' })
      const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
      for (const d of ['Runtime', 'Log', 'Network', 'Page']) await send(`${d}.enable`, {}, sessionId)
      await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] }, sessionId)
      return sessionId
    }
    const S = await attach()
    const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }, S); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value }
    const waitFor = async (expr, ms) => { const t = Date.now(); while (Date.now() - t < ms) { if (await ev(expr).catch(() => false)) return; await sleep(100) } throw new Error(`timed out waiting for ${expr}`) }
    const key = (code, name, type) => send('Input.dispatchKeyEvent', { type, code, key: name, windowsVirtualKeyCode: { KeyW: 87, Escape: 27 }[code] || 0 }, S)
    const escape = async () => { await key('Escape', 'Escape', 'keyDown'); await key('Escape', 'Escape', 'keyUp'); await sleep(400) }

    const t0 = Date.now()
    await send('Page.navigate', { url: base }, S)
    await waitFor(`!document.querySelector('.start__button').hidden`, 90000)
    step('boot to the Start button', true, `${Date.now() - t0} ms`)
    await ev(`document.querySelector('.start__button').click()`)
    await sleep(1500)
    step('Start pressed, HUD shown', await ev(`!document.getElementById('hud-chrome').hidden`))
    await key('KeyW', 'w', 'keyDown')
    let maxSpeed = 0
    for (let i = 0; i < 20; i++) { await sleep(500); maxSpeed = Math.max(maxSpeed, Number(await ev(`document.getElementById('hud-speed').textContent`)) || 0) }
    await key('KeyW', 'w', 'keyUp')
    step('drive 10 s', maxSpeed > 0, `top HUD speed ${maxSpeed}`)

    // The Credits stamp says which build this is.
    const stamp = await ev(`(async () => {
      const sleep = (ms) => new Promise(r => setTimeout(r, ms))
      document.getElementById('menu-open').click(); await sleep(300)
      document.querySelector('#menu [data-view-open="credits"]').click(); await sleep(300)
      const text = document.querySelector('#menu .menu__build')?.textContent ?? null
      return text
    })()`)
    step('Credits build stamp', !!stamp && (!expect.commit || stamp.includes(expect.commit)) && (expect.variant !== 'lite' || /lite/i.test(stamp)), JSON.stringify(stamp))
    await escape(); await escape()

    let pdfHref = null
    const excluded = new Set(expect.excluded ?? [])
    for (const [kind, node] of Object.entries(PANELS)) {
      const res = await ev(`(async () => {
        const sleep = (ms) => new Promise(r => setTimeout(r, ms))
        const panel = document.getElementById('station-panel')
        if (document.getElementById('menu').hidden) document.getElementById('menu-open').click()
        await sleep(300)
        if (document.getElementById('explore').hidden) document.getElementById('explore-open').click()
        await sleep(300)
        let b = document.querySelector('#explore button[data-node="${node}"]')
        if (!b) for (const g of document.querySelectorAll('#explore .explore__group-button')) { g.click(); await sleep(200); b = document.querySelector('#explore button[data-node="${node}"]'); if (b) break; document.querySelector('#explore .explore__back, #explore button')?.click(); await sleep(100) }
        if (!b) return { ok: false, why: 'no Explore entry' }
        b.click()
        for (let i = 0; i < 60 && panel.hidden; i++) await sleep(100)
        await sleep(1200)
        const imgs = [...panel.querySelectorAll('img')]
        imgs.forEach(i => { i.loading = 'eager' })
        await Promise.race([Promise.all(imgs.map(i => i.complete ? 0 : new Promise(r => { i.addEventListener('load', r); i.addEventListener('error', r) }))), sleep(8000)])
        const links = [...panel.querySelectorAll('.station-panel__links a[href]')].map(a => a.getAttribute('href'))
        return { ok: !panel.hidden, text: panel.innerText.length, imgs: imgs.length, broken: imgs.filter(i => !i.naturalWidth).length, links, missing: panel.querySelectorAll('.station-panel__missing').length }
      })()`)
      const dead = (res.links ?? []).filter((h) => excluded.has(h.replace(/^\.\//, '')))
      pdfHref ??= (res.links ?? []).find((h) => /\.pdf$/i.test(h)) ?? null
      const ok = res.ok && !res.broken && !dead.length && (excluded.size ? true : res.missing === 0)
      step(`panel ${kind} (${node})`, ok, res.why ?? `${res.text} chars, ${res.imgs} images (${res.broken} broken), ${res.links.length} links, ${res.missing} "not in this copy"${dead.length ? `, links to left-out files: ${dead.join(' ')}` : ''}`)
      await escape()
      await ev(`document.getElementById('station-panel').hidden || document.querySelector('#station-panel .station-panel__close')?.click()`)
      await sleep(300)
    }

    // A lite copy's PDF panel may have no PDF left: open any document the copy still ships.
    if (!pdfHref) {
      const docs = existsSync(join(root, 'content', 'docs')) ? readdirSync(join(root, 'content', 'docs')).filter((f) => f.endsWith('.pdf')) : []
      if (docs.length) pdfHref = `content/docs/${docs[0]}`
    }
    if (pdfHref) {
      const url = new URL(pdfHref, base).href
      let download = false
      let mime = null
      await send('Browser.setDownloadBehavior', { behavior: 'deny', eventsEnabled: true })
      listeners.push((m) => {
        if (m.method === 'Browser.downloadWillBegin') download = true
        if (m.method === 'Network.responseReceived' && m.params.response.url === url) mime = m.params.response.mimeType
      })
      const S2 = await attach()
      await send('Page.navigate', { url }, S2)
      await sleep(4000)
      const doc = await send('Runtime.evaluate', { expression: `document.contentType + ' ' + (document.querySelector('embed')?.type || '')`, returnByValue: true }, S2).then((r) => r.result.value).catch(() => 'not readable')
      step('a PDF opens in the browser', !download && mime === 'application/pdf', `${pdfHref}: ${mime}, ${download ? 'downloaded instead' : 'shown'} (${doc})`)
    } else {
      step('a PDF opens in the browser', expect.variant === 'lite', 'this copy has no PDFs')
    }
  } catch (e) {
    step('browser run', false, e.message)
  } finally {
    clearTimeout(watchdog)
    try { ws?.close() } catch {}
    proc.kill()
    await sleep(500)
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  }
  R.types = Object.fromEntries(Object.entries(R.types).map(([k, v]) => [k, [...v]]))
  return R
}

// Standalone use.
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const root = resolve(process.argv[2] ?? '')
  if (!existsSync(join(root, 'index.html'))) { console.error('usage: node scripts/share-smoke.mjs <unzipped PursuitArena folder>'); process.exit(2) }
  let expect = {}
  try { const info = JSON.parse(readFileSync(join(root, 'build-info.json'), 'utf8')); expect = { commit: info.commit, variant: info.variant, excluded: info.excluded } } catch {}
  const r = await smoke(root, { expect, log: (l) => console.log(l) })
  console.log(r.ok ? '\nsmoke: OK' : '\nsmoke: FAILED')
  process.exit(r.ok ? 0 : 1)
}
