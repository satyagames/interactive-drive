import { settings } from '../../config.js'
import { shadingUniforms, syncShadingUniforms } from './uniforms.js'

export { shadingUniforms } from './uniforms.js'
export * from './chunks.js'

/**
 * The 2019-style shading model's runtime (doc 16 V1): keeps the shared
 * uniforms in step with `settings`, the screen size and the reveal.
 *
 * Reveal (the reference's mechanic, reimplemented): a front expands from
 * `origin` over `settings.shading.reveal.duration`; geometry behind the
 * front rises out of the floor, anything still below it is discarded. Once
 * it is done, baked and blob shadows fade in after a short delay. Under
 * prefers-reduced-motion it jumps straight to the end state.
 */
export function createShading({ renderer, scene }) {
  const motionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)')
  const reducedMotion = () => (settings.vfx.reducedMotion === 'auto' ? Boolean(motionQuery?.matches) : Boolean(settings.vfx.reducedMotion))

  const u = shadingUniforms
  /** null when idle; otherwise seconds since the reveal began. */
  let revealTime = null
  /** Playback speed of the current reveal (the opening's short version runs it at 2x). */
  let revealSpeed = 1

  function play({ origin = { x: 0, z: 0 }, speed = 1 } = {}) {
    revealSpeed = speed
    u.uRevealOrigin.value.set(origin.x, origin.z)
    if (reducedMotion()) {
      finish()
      return
    }
    revealTime = 0
    u.uReveal.value = 0
    u.uShadowAlpha.value = 0
  }

  function finish() {
    revealTime = null
    u.uReveal.value = 1
    u.uShadowAlpha.value = 1
  }

  /**
   * Hide everything until `play()` (the boot state before Start). Under reduced motion too: the opening fades
   * from this floor to the finished world instead of raising it (doc 16 V6).
   */
  function hide(origin) {
    if (origin) u.uRevealOrigin.value.set(origin.x, origin.z)
    u.uReveal.value = 0
    u.uShadowAlpha.value = 0
  }

  const size = { x: 0, y: 0 }
  function update(dt) {
    syncShadingUniforms()
    // Pixels of the buffer the scene is drawn into (canvas or the composer's
    // full-size target), which is what gl_FragCoord counts.
    const pr = renderer.getPixelRatio()
    const el = renderer.domElement
    size.x = Math.max(Math.floor(el.clientWidth * pr), 1)
    size.y = Math.max(Math.floor(el.clientHeight * pr), 1)
    u.uResolution.value.set(size.x, size.y)

    // Fog colour for materials that keep three's flat fog (labels, VFX):
    // the top edge of the floor, where distant things sit on screen.
    if (scene.fog) scene.fog.color.copy(u.uFloorTL.value).lerp(u.uFloorTR.value, 0.5)

    if (revealTime === null) return
    const r = settings.shading.reveal
    revealTime += dt * revealSpeed
    const t = Math.min(revealTime / Math.max(r.duration, 1e-3), 1)
    u.uReveal.value = t ** r.curve
    const shadowT = (revealTime - r.duration - r.shadowDelay) / Math.max(r.shadowFade, 1e-3)
    u.uShadowAlpha.value = Math.min(Math.max(shadowT, 0), 1)
    if (t >= 1 && shadowT >= 1) finish()
  }

  return {
    update,
    reveal: {
      play,
      hide,
      finish,
      get progress() {
        return u.uReveal.value
      },
      get playing() {
        return revealTime !== null
      },
    },
  }
}
