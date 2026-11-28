/**
 * Which build this is, from `build-info.json` next to index.html.
 *
 * Every `npm run build` writes one (vite.config.js, `variant: "web"`); the
 * share packager (scripts/package-share.mjs) overwrites it in the package with
 * the commit, date, dirty flag, variant ("full" / "lite") and the files a
 * lite copy leaves out (`excluded`, paths relative to index.html). The menu's
 * Credits screen shows the stamp, and the station panel turns a link to an
 * excluded file into "ask the team" text instead of a dead link.
 *
 * Missing or unreadable (the dev server without the plugin, an old build):
 * no stamp, nothing excluded.
 */
let info = null
let excluded = new Set()

export async function loadBuildInfo() {
  try {
    const response = await fetch('./build-info.json', { cache: 'no-store' })
    if (response.ok) {
      info = await response.json()
      excluded = new Set(Array.isArray(info.excluded) ? info.excluded : [])
    }
  } catch {
    // No stamp; the app works the same without it.
  }
  return info
}

export const buildInfo = () => info

/** True when `url` (as written in the content) is a file this copy leaves out. */
export function isExcluded(url) {
  return excluded.has(String(url).replace(/^\.\//, ''))
}
