import './styles.css'

import { preloadPhysics } from './core/rapierLoader.js'

/**
 * The page's entry: kept tiny so the start screen paints, and can be read,
 * before the multi-megabyte app has downloaded (Lighthouse mobile, doc 16 V8
 * open item). Its copy is already in index.html (the ui-strings-in-html plugin
 * in vite.config.js writes it in from content/ui.json at build time), and the
 * stylesheet is linked from <head>.
 *
 * The app (three, the world, the game) is fetched only after the start screen
 * has painted, so it never sits in front of first paint; Rapier's wasm (its own
 * chunk, see src/core/rapierLoader.js) starts downloading alongside it.
 */
function loadApp() {
  preloadPhysics()
  import('./main.js').catch(async (error) => {
    // A chunk that failed to load or run (main.js reports its own bootstrap errors).
    console.error(error)
    const { t } = await import('./content/ui.js')
    const status = document.querySelector('.start__status')
    if (status) status.textContent = t('loadFailed', { message: error.message })
  })
}

// Wait for the browser's own first-contentful-paint entry where it reports one (a frame
// callback can run before that paint), else for two frames.
let started = false
const startOnce = () => {
  if (started) return
  started = true
  setTimeout(loadApp, 0)
}
if (globalThis.PerformanceObserver?.supportedEntryTypes?.includes('paint')) {
  new PerformanceObserver((list, observer) => {
    if (list.getEntriesByName('first-contentful-paint').length) {
      observer.disconnect()
      startOnce()
    }
  }).observe({ type: 'paint', buffered: true })
  // A tab opened in the background never paints; don't wait on it forever.
  setTimeout(startOnce, 3000)
} else {
  requestAnimationFrame(() => requestAnimationFrame(startOnce))
}
