let rapierLoading = null

/**
 * Starts fetching Rapier: its own ~2 MB chunk (the `-compat` build inlines the
 * wasm as base64), split out of the first load so the start screen is up
 * sooner. src/boot.js calls this as early as it can and createPhysics()
 * awaits the same promise. The chunk is loaded from the same folder by a
 * relative URL, so `base: './'` and the offline share packages hold.
 * Safe to call more than once.
 */
export function preloadPhysics() {
  rapierLoading ??= import('@dimforge/rapier3d-compat').then((module) => module.default)
  return rapierLoading
}
