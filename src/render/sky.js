import * as THREE from 'three'

import { rendering } from '../config.js'
import { SCREEN_FLOOR, shadingUniforms } from './shading/index.js'

/**
 * The scene's background: an inside-out sphere that rides along with the
 * camera and paints the floor's screen-space gradient (doc 16 V1.3).
 *
 * Since V1 the floor is the reference's screen-space four-corner gradient, so
 * the background is simply *the same colour for the same pixel*: wherever the
 * authored ground ends -- or the camera pitches up off a ramp -- the dome
 * shows exactly what the floor would have, and there is no horizon edge at
 * any zoom. (Before V1 this was a world-direction cream-to-rose sky.)
 *
 * It is drawn first (`renderOrder = -1`) with depth writes off, so every
 * opaque surface paints straight over it, and it is never frustum-culled.
 * `scene.fog` is created here; `shading/index.js` keeps its colour on the
 * floor's top edge for materials that still use three's flat fog, while
 * matcap materials fog toward the gradient itself.
 */

const VERTEX = /* glsl */ `
  void main() {
    gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
  }
`

const FRAGMENT = /* glsl */ `
  uniform vec3 uFloorTL;
  uniform vec3 uFloorTR;
  uniform vec3 uFloorBR;
  uniform vec3 uFloorBL;
  uniform vec2 uResolution;
  ${SCREEN_FLOOR}
  void main() {
    gl_FragColor = vec4( shFloorColor(), 1.0 );
    // No-ops while the composer is on (OutputPass tone-maps the whole
    // buffer); they keep settings.post.enabled = false looking the same.
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

/**
 * Inside the iso camera's far plane (240 m, V4) so it is never clipped. It is
 * drawn first with no depth test, so its size never hides anything.
 */
const RADIUS = 100

export function createSky(scene) {
  const config = rendering.sky

  const u = shadingUniforms
  const material = new THREE.ShaderMaterial({
    name: 'sky-floor',
    uniforms: { uFloorTL: u.uFloorTL, uFloorTR: u.uFloorTR, uFloorBR: u.uFloorBR, uFloorBL: u.uFloorBL, uResolution: u.uResolution },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false,
    toneMapped: true,
  })

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(RADIUS, 16, 8), material)
  mesh.name = 'sky'
  mesh.renderOrder = -1
  mesh.frustumCulled = false
  scene.add(mesh)

  // A flat background colour underneath would only ever show through as a
  // one-frame flash, but leaving one set is how a stale colour survives a
  // palette change unnoticed.
  scene.background = null
  scene.fog = new THREE.Fog(config.fog, config.fogNear, config.fogFar)

  return {
    mesh,
    /** Keeps the dome centred on the camera so it can never be driven out of. */
    update(camera) {
      mesh.position.copy(camera.position)
    },
  }
}
