import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { defineConfig } from 'vite'

/**
 * three's DRACOLoader.js computes its own bundled-decoder URLs via
 * `new URL('../libs/draco/...', import.meta.url)` at module scope, so Vite's
 * static analysis copies those files into the build regardless of whether
 * they're ever reached at runtime. `src/core/gltf.js` always calls
 * `setDecoderPath('draco/')`, which fully overrides those defaults before
 * any decoder is loaded -- so the copies are dead weight (~1.3 MB). This
 * drops them from the emitted bundle rather than shipping unused decoder
 * duplicates alongside the real ones in `public/draco/`.
 */
function dropUnusedDracoBundleAssets() {
  return {
    name: 'drop-unused-draco-bundle-assets',
    generateBundle(_, bundle) {
      for (const fileName of Object.keys(bundle)) {
        if (/^assets\/draco_(decoder|wasm_wrapper)-/.test(fileName)) delete bundle[fileName]
      }
    },
  }
}

/**
 * `build-info.json` next to index.html: which commit and date this build is
 * (read by src/content/buildInfo.js for the Credits stamp). Every build gets
 * one, so the app never asks for a file that isn't there; the share packager
 * (scripts/package-share.mjs) overwrites it with the package's own stamp.
 */
function buildInfoFile() {
  const stamp = (variant) => {
    let commit = null
    let dirty = false
    try {
      commit = execSync('git rev-parse --short HEAD', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
      dirty = execSync('git status --porcelain', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() !== ''
    } catch {
      // Not a git checkout: date only.
    }
    const now = new Date()
    const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
    return JSON.stringify({ commit, date, dirty, variant, excluded: [] }, null, 2) + '\n'
  }
  return {
    name: 'build-info-file',
    configureServer(server) {
      server.middlewares.use('/build-info.json', (_, res) => {
        res.setHeader('Content-Type', 'application/json')
        res.end(stamp('dev'))
      })
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'build-info.json', source: stamp('web') })
    },
  }
}

/**
 * Interface copy written into index.html at build (and dev) time, from
 * content/ui.json -- the same strings `applyUiStrings()` sets at start-up
 * (src/content/ui.js), so the start screen paints with its words before the
 * multi-megabyte bundle has downloaded (Lighthouse mobile FCP/LCP). The copy
 * still lives only in content JSON: index.html keeps its empty `data-ui*`
 * hooks, and an unknown key fails the build. The runtime pass stays as the
 * fallback and is a no-op when the text is already there.
 *
 *   <p data-ui="start.sound"></p>       -> <p data-ui="start.sound">Starting turns…</p>
 *   <div data-ui-aria-label="k">         -> <div data-ui-aria-label="k" aria-label="…">
 *   <title>…</title>                     -> <title>{documentTitle}</title>
 */
function uiStringsInHtml() {
  const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
  return {
    name: 'ui-strings-in-html',
    transformIndexHtml(html) {
      const strings = JSON.parse(readFileSync(resolve(import.meta.dirname, 'content/ui.json'), 'utf8'))
      const t = (key) => {
        const value = key.split('.').reduce((node, part) => node?.[part], strings)
        if (typeof value !== 'string') throw new Error(`index.html: content/ui.json has no string "${key}"`)
        return escapeHtml(value)
      }
      return html
        .replace(/<title>[^<]*<\/title>/, () => `<title>${t('documentTitle')}</title>`)
        // An empty element carrying data-ui="key": fill its text.
        .replace(/(<([a-z][a-z0-9]*)\b[^>]*\sdata-ui="([^"]+)"[^>]*>)(<\/\2>)/g, (_, open, _tag, key, close) => `${open}${t(key)}${close}`)
        .replace(/\sdata-ui-(aria-label|title)="([^"]+)"/g, (match, attr, key) => `${match} ${attr}="${t(key)}"`)
    },
  }
}

/**
 * File watching for the dev server.
 *
 * On Windows the native watcher sometimes misses an edit -- typically the
 * second of two writes in quick succession -- and Vite then keeps serving the
 * half-edited module until something else touches the file (this bit Phases
 * 2, 5 and 6: a "not defined" error for code that was plainly on disk).
 * Polling compares file stats on a timer instead, so every change is seen;
 * `awaitWriteFinish` waits until a file stops changing before reloading, so a
 * module is never picked up mid-write.
 *
 * On by default on Windows, off elsewhere; force it either way with
 * VITE_WATCH_POLL=1 / VITE_WATCH_POLL=0. Generated and binary folders are
 * ignored so polling stays cheap.
 */
const pollEnv = process.env.VITE_WATCH_POLL
const usePolling = pollEnv === undefined ? process.platform === 'win32' : pollEnv === '1'

const watch = {
  usePolling,
  interval: 100,
  binaryInterval: 500,
  awaitWriteFinish: usePolling ? { stabilityThreshold: 80, pollInterval: 20 } : false,
  ignored: ['**/dist/**', '**/share/**', '**/blender/**', '**/.git/**'],
}

export default defineConfig({
  // Relative base so the built dist/ can be served from any sub-path.
  base: './',
  plugins: [uiStringsInHtml(), dropUnusedDracoBundleAssets(), buildInfoFile()],
  server: {
    host: true,
    open: true,
    // Respect an externally-assigned port (e.g. from a preview harness)
    // instead of always falling back to 5173/5174/....
    port: Number(process.env.PORT) || 5173,
    watch,
  },
  preview: {
    host: true,
    open: true,
    port: Number(process.env.PORT) || 4173,
  },
  build: {
    outDir: 'dist',
    target: 'es2022',
    // Rapier's compat build inlines a ~2 MB base64 wasm blob; that is expected.
    chunkSizeWarningLimit: 4000,
    sourcemap: false,
    rollupOptions: {
      output: {
        // The page's 3 kB entry (src/boot.js) is `boot-*.js`; the app chunk it loads (src/main.js, which carries the
        // content seed's rosters) keeps the bundle's old name `index-*.js`, the file the privacy allow-list
        // (tools/privacy/allowlist.json, nameFiles) approves to carry names. Rapier is `rapier-*.js`.
        entryFileNames: 'assets/boot-[hash].js',
        chunkFileNames: (chunk) => (chunk.name === 'main' ? 'assets/index-[hash].js' : 'assets/[name]-[hash].js'),
      },
    },
  },
})
