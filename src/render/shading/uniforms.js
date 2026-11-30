import * as THREE from 'three'

import { settings } from '../../config.js'

/**
 * One set of uniform objects shared by every material that uses the shading
 * chunks (`chunks.js`). Materials hold references, so `syncShadingUniforms()`
 * once a frame reaches all of them.
 */
export const shadingUniforms = {
  uFloorTL: { value: new THREE.Color() },
  uFloorTR: { value: new THREE.Color() },
  uFloorBR: { value: new THREE.Color() },
  uFloorBL: { value: new THREE.Color() },
  uResolution: { value: new THREE.Vector2(1, 1) },
  uShadowColor: { value: new THREE.Color() },
  /** 0..1: baked and blob shadows fade in after the reveal. */
  uShadowAlpha: { value: 1 },
  uBounceColor: { value: new THREE.Color() },
  uBounceStrength: { value: 0 },
  uBounceDistance: { value: 1 },
  uBouncePower: { value: 1 },
  uBounceAngleStrength: { value: 1 },
  uBounceAngleOffset: { value: 0 },
  /** 0..1 reveal front; 1 = everything in place (and the discard is skipped). */
  uReveal: { value: 1 },
  uRevealOrigin: { value: new THREE.Vector2() },
  uRevealRadius: { value: 1 },
  uRevealWidth: { value: 1 },
  uRevealAmplitude: { value: 0 },
  uRevealFloor: { value: -0.05 },
  /** The hovered object's box (doc 16 V7): centre xyz + yaw, then half extents xyz + amount (0 = nothing hovered). */
  uHoverBox: { value: new THREE.Vector4() },
  uHoverSize: { value: new THREE.Vector4() },
}

const hexCache = new Map()
function setHex(uniform, hex) {
  if (hexCache.get(uniform) === hex) return
  hexCache.set(uniform, hex)
  uniform.value.setHex(hex)
}

/** Copy `settings.floor` / `settings.shading` into the uniforms (cheap; run every frame). */
export function syncShadingUniforms() {
  const u = shadingUniforms
  const f = settings.floor
  setHex(u.uFloorTL, f.topLeft)
  setHex(u.uFloorTR, f.topRight)
  setHex(u.uFloorBR, f.bottomRight)
  setHex(u.uFloorBL, f.bottomLeft)

  const s = settings.shading
  setHex(u.uShadowColor, s.shadowColor)
  const b = s.bounce
  setHex(u.uBounceColor, b.color)
  u.uBounceStrength.value = b.enabled ? b.strength : 0
  u.uBounceDistance.value = b.distance
  u.uBouncePower.value = b.power
  u.uBounceAngleStrength.value = b.angleStrength
  u.uBounceAngleOffset.value = b.angleOffset

  const r = s.reveal
  u.uRevealRadius.value = r.radius
  u.uRevealWidth.value = Math.max(r.width, 1e-3)
  u.uRevealAmplitude.value = r.amplitude
}
