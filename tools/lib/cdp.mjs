/**
 * Minimal Chrome DevTools Protocol client for the headless probes (no
 * dependencies: Node's own fetch and WebSocket). Launches a throwaway
 * headless Chrome on 127.0.0.1 and returns helpers for one page.
 */
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { findChrome } from '../../scripts/share-smoke.mjs'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

export async function openPage(url, { width = 1280, height = 720, reducedMotion = false, extraArgs = [] } = {}) {
  const chrome = findChrome()
  if (!chrome) throw new Error('Chrome or Edge not found (set CHROME_BIN)')
  const port = 9400 + Math.floor(Math.random() * 400)
  const profile = mkdtempSync(join(tmpdir(), 'pa-probe-'))
  const proc = spawn(chrome, [
    '--headless=new', `--remote-debugging-port=${port}`, '--remote-debugging-address=127.0.0.1',
    `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check',
    '--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
    '--autoplay-policy=no-user-gesture-required', `--window-size=${width},${height}`,
    ...extraArgs, 'about:blank',
  ], { stdio: 'ignore' })

  let targets = []
  for (let i = 0; i < 75 && !targets.some((t) => t.type === 'page'); i++) {
    try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json() } catch { await sleep(200) }
  }
  const target = targets.find((t) => t.type === 'page')
  if (!target) { proc.kill(); throw new Error('headless browser did not start') }
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((resolve, reject) => { ws.addEventListener('open', resolve); ws.addEventListener('error', reject) })

  let id = 0
  const pending = new Map()
  const logs = []
  ws.addEventListener('message', (event) => {
    const msg = JSON.parse(event.data)
    if (msg.id && pending.has(msg.id)) {
      const p = pending.get(msg.id)
      pending.delete(msg.id)
      if (msg.error) p.reject(new Error(JSON.stringify(msg.error)))
      else p.resolve(msg.result)
    } else if (msg.method === 'Runtime.consoleAPICalled') {
      logs.push({ type: msg.params.type, text: msg.params.args.map((a) => a.value ?? a.description).join(' ') })
    } else if (msg.method === 'Runtime.exceptionThrown') {
      logs.push({ type: 'exception', text: msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text })
    }
  })
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const i = ++id
    pending.set(i, { resolve, reject })
    ws.send(JSON.stringify({ id: i, method, params }))
  })

  await send('Runtime.enable')
  await send('Page.enable')
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
  if (reducedMotion) await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  await send('Page.navigate', { url })

  const evaluate = async (expression, timeout = 120000) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, timeout })
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
    return r.result.value
  }
  const waitFor = async (expression, ms = 60000) => {
    const t0 = Date.now()
    while (Date.now() - t0 < ms) {
      try { if (await evaluate(expression)) return true } catch { /* page still loading */ }
      await sleep(250)
    }
    throw new Error(`timed out waiting for ${expression}`)
  }
  const close = () => {
    try { ws.close() } catch { /* already closed */ }
    proc.kill()
    setTimeout(() => { try { rmSync(profile, { recursive: true, force: true }) } catch { /* Chrome still holds it */ } }, 500)
  }
  return { send, evaluate, waitFor, close, logs }
}
