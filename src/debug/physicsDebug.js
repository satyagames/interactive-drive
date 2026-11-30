import * as THREE from 'three'

import { settings } from '../config.js'

/**
 * Wireframe overlay of every Rapier collider (#debug -> Physics -> Show
 * colliders, `settings.debug.showColliders`), in Rapier's own debug colours.
 * Use it to check that a visual and its collider agree (doc 16 V3).
 *
 * Off, it costs nothing: the lines are hidden (no draw) and Rapier's debug
 * buffers are never read. On, it reuses two growable buffers instead of
 * allocating new attributes every frame.
 */
export function createPhysicsDebug({ scene, world }) {
  const geometry = new THREE.BufferGeometry()
  const material = new THREE.LineBasicMaterial({ vertexColors: true, depthTest: false, transparent: true })
  const lines = new THREE.LineSegments(geometry, material)
  lines.name = 'debug:colliders'
  lines.frustumCulled = false
  lines.renderOrder = 999
  lines.visible = false
  scene.add(lines)

  let capacity = 0
  let positions = null
  let colors = null

  function ensure(vertexCount) {
    if (vertexCount <= capacity) return
    capacity = Math.ceil(vertexCount * 1.5)
    positions = new THREE.BufferAttribute(new Float32Array(capacity * 3), 3).setUsage(THREE.DynamicDrawUsage)
    colors = new THREE.BufferAttribute(new Float32Array(capacity * 4), 4).setUsage(THREE.DynamicDrawUsage)
    geometry.setAttribute('position', positions)
    geometry.setAttribute('color', colors)
  }

  function update() {
    lines.visible = settings.debug.showColliders
    if (!lines.visible) return

    const buffers = world.debugRender()
    const count = buffers.vertices.length / 3
    ensure(count)
    positions.array.set(buffers.vertices)
    colors.array.set(buffers.colors)
    positions.needsUpdate = true
    colors.needsUpdate = true
    geometry.setDrawRange(0, count)
  }

  return { lines, update }
}
