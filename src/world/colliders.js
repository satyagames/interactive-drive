import * as THREE from 'three'

/**
 * `collision_` proxy -> Rapier collider description. Shared by static world
 * geometry, kit instances and dynamic props so the three agree exactly.
 *
 * The proxy's *geometry* bounding box gives the size, its transform the
 * pose; the suffix picks the shape (docs/blender-conventions.md):
 *   collision_*       box
 *   collision_*_cyl   cylinder (upright in the proxy's own frame)
 *   collision_*_sph   sphere
 *   collision_*_hull  convex hull of the proxy's own vertices (odd shapes
 *                     only, such as the wedge under a ramp)
 *   collision_*_hulls one convex hull per loose part of the mesh (V5: a
 *                     letter's glyph pieces in one node; see
 *                     `colliderDescsFromProxy`)
 *
 * `matrix` is the proxy's transform in whatever space the caller is building
 * in (world for statics, the prop root's local space for compounds).
 */
const box3 = new THREE.Box3()
const centre = new THREE.Vector3()
const size = new THREE.Vector3()
const position = new THREE.Vector3()
const quaternion = new THREE.Quaternion()
const scale = new THREE.Vector3()
const vertex = new THREE.Vector3()

/**
 * Collider handle -> the proxy name it came from (`collision_...`, or
 * `kit:<type>/collision_...`). Debug views and `npm run probe:colliders` use
 * it to say which object a contact belongs to; nothing at runtime reads it.
 */
export const colliderNames = new Map()

/** Record where a collider came from (see `colliderNames`). */
export function nameCollider(collider, name) {
  colliderNames.set(collider.handle, name)
  return collider
}

/**
 * Volume of a closed convex mesh (the hull proxy itself): tetrahedra from its
 * centroid to every triangle. Rapier gives a body mass from its true shape,
 * so the density that spreads a prop's authored mass must use it too.
 */
function hullVolume(points, index) {
  const n = points.length / 3
  let cx = 0
  let cy = 0
  let cz = 0
  for (let i = 0; i < n; i++) {
    cx += points[i * 3] / n
    cy += points[i * 3 + 1] / n
    cz += points[i * 3 + 2] / n
  }
  const tri = index ? index.count / 3 : n / 3
  let v = 0
  for (let t = 0; t < tri; t++) {
    const [a, b, c] = [0, 1, 2].map((k) => (index ? index.getX(t * 3 + k) : t * 3 + k) * 3)
    const ax = points[a] - cx
    const ay = points[a + 1] - cy
    const az = points[a + 2] - cz
    const bx = points[b] - cx
    const by = points[b + 1] - cy
    const bz = points[b + 2] - cz
    const qx = points[c] - cx
    const qy = points[c + 1] - cy
    const qz = points[c + 2] - cz
    v += Math.abs(ax * (by * qz - bz * qy) - ay * (bx * qz - bz * qx) + az * (bx * qy - by * qx)) / 6
  }
  return v
}

/**
 * Every collider a proxy makes: one, or for a `_hulls` proxy one convex hull per loose part (each glyph piece of
 * a letter; one node instead of twenty keeps the GLB small). Same `{ desc, volume }` shape as below.
 */
export function colliderDescsFromProxy(RAPIER, node, matrix) {
  if (!node.name.endsWith('_hulls')) return [colliderDescFromProxy(RAPIER, node, matrix)]
  const geometry = node.geometry
  const pos = geometry.attributes.position
  const index = geometry.index
  // Union-find over the triangles' vertices -> loose parts.
  const parent = Array.from({ length: pos.count }, (_, i) => i)
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])))
  const tri = index ? index.count : pos.count
  for (let t = 0; t < tri; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => find(index ? index.getX(t + k) : t + k))
    parent[b] = a
    parent[find(c)] = a
  }
  const parts = new Map()
  for (let i = 0; i < pos.count; i++) {
    const root = find(i)
    if (!parts.has(root)) parts.set(root, [])
    parts.get(root).push(i)
  }
  matrix.decompose(position, quaternion, scale)
  const origin = new THREE.Vector3().setFromMatrixPosition(matrix)
  const inverse = quaternion.clone().invert()
  const out = []
  for (const verts of parts.values()) {
    const points = new Float32Array(verts.length * 3)
    verts.forEach((i, k) => {
      vertex.fromBufferAttribute(pos, i).applyMatrix4(matrix).sub(origin).applyQuaternion(inverse)
      points.set([vertex.x, vertex.y, vertex.z], k * 3)
    })
    const desc = RAPIER.ColliderDesc.convexHull(points)
    if (!desc) continue
    box3.setFromArray(points)
    box3.getSize(size)
    out.push({
      desc: desc.setTranslation(origin.x, origin.y, origin.z).setRotation({ x: quaternion.x, y: quaternion.y, z: quaternion.z, w: quaternion.w }),
      volume: size.x * size.y * size.z,   // prisms: their box volume (a glyph piece is a convex prism)
    })
  }
  return out
}

export function colliderDescFromProxy(RAPIER, node, matrix) {
  matrix.decompose(position, quaternion, scale)
  const geometry = node.geometry
  if (!geometry.boundingBox) geometry.computeBoundingBox()
  box3.copy(geometry.boundingBox)
  box3.getCenter(centre)
  box3.getSize(size)

  // Fold in the local bounding-box centre in case the proxy isn't authored
  // symmetric about its own origin.
  centre.multiply(scale).applyQuaternion(quaternion)
  position.add(centre)
  size.multiply(scale)

  let desc
  let volume
  if (node.name.endsWith('_hull')) {
    // Vertices in the caller's space minus the pose's translation, so the
    // hull keeps the same pose convention as the primitives below.
    const pos = geometry.attributes.position
    const points = new Float32Array(pos.count * 3)
    const rotation = quaternion.clone()
    const inverse = rotation.clone().invert()
    const origin = new THREE.Vector3().setFromMatrixPosition(matrix)
    for (let i = 0; i < pos.count; i++) {
      vertex.fromBufferAttribute(pos, i).applyMatrix4(matrix).sub(origin).applyQuaternion(inverse)
      points.set([vertex.x, vertex.y, vertex.z], i * 3)
    }
    desc = RAPIER.ColliderDesc.convexHull(points)
    volume = hullVolume(points, geometry.index)
    return {
      desc: desc
        .setTranslation(origin.x, origin.y, origin.z)
        .setRotation({ x: rotation.x, y: rotation.y, z: rotation.z, w: rotation.w }),
      volume,
    }
  }
  if (node.name.endsWith('_sph')) {
    const r = Math.max(size.x, size.y, size.z) / 2
    desc = RAPIER.ColliderDesc.ball(r)
    volume = (4 / 3) * Math.PI * r ** 3
  } else if (node.name.endsWith('_cyl')) {
    const r = Math.max(size.x, size.z) / 2
    desc = RAPIER.ColliderDesc.cylinder(size.y / 2, r)
    volume = Math.PI * r * r * size.y
  } else {
    desc = RAPIER.ColliderDesc.cuboid(size.x / 2, size.y / 2, size.z / 2)
    volume = size.x * size.y * size.z
  }
  desc
    .setTranslation(position.x, position.y, position.z)
    .setRotation({ x: quaternion.x, y: quaternion.y, z: quaternion.z, w: quaternion.w })
  return { desc, volume }
}
