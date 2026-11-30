import * as THREE from 'three'

import { settings } from '../config.js'

/**
 * Collider probe (doc 16 V3), development builds only: `npm run probe:colliders`
 * drives it headless through `tools/collider-probe.mjs`, and it can be run from
 * the console as `await __proto.colliderProbe()`.
 *
 * It steps the real game loop at the fixed rate with rendering off and drives
 * the car with synthetic key events, the same inputs a player has:
 *   landmarks  every landmark x 4 headings x 3 speeds (8 m/s, 15 m/s, boost)
 *   roads      both ring roads along each kerb, and every spoke, at 3 speeds
 *   edge       24 bearings at boost, with and without hops
 *   props      one of each prop type dropped from 3 m onto open ground
 *   areas      each station area entered across all four edges, slowly
 *   fit        visual vs collider coverage in the car's height band (report)
 *
 * Gates (`settings.debug.colliderProbe`):
 *   penetration  depth over `penetration` m held for more than `sustainSteps`
 *                steps (0.25 s), or for more than `restSteps` steps while the
 *                car is nearly stopped (parked against it). A hard hit puts
 *                the car up to 0.5 m into a wall for up to ~14 steps before the
 *                solver pushes it out, whatever the collider (V0, V3), so the
 *                transient peak is reported, not gated.
 *   stuck        after a run the car can't move `stuckMove` m within
 *                `stuckSeconds` s, neither reversing nor going forward
 *   props        a prop's lowest point below `-floorTolerance`, or still awake
 *                after `settleSeconds` s
 *   edge         the car past the boundary wall's face
 *   areas        entry more than `areaTolerance` m from the drawn edge
 */
const HZ = 60
const DT = 1 / HZ
const QUERY_EXCLUDE_DYNAMIC = 4
const QUERY_EXCLUDE_SENSORS = 8
const WALL_FACE = 136.5
const RINGS = [
  { name: 'Deadline Loop', inner: 38, outer: 44 },
  { name: 'Outer Loop', inner: 82, outer: 88 },
]
const round = (v, d = 3) => Math.round(v * 10 ** d) / 10 ** d

export async function runColliderProbe({ loop, vehicle, world, RAPIER, gameWorld, post, areas, sections, quick = false, integration = null, only = null, log = () => {} }) {
  const cfg = settings.debug.colliderProbe
  const wanted = new Set(sections ?? ['landmarks', 'roads', 'edge', 'props', 'areas', 'fit'])
  const up = new THREE.Vector3()
  const fwd = new THREE.Vector3()
  const quat = new THREE.Quaternion()
  const held = new Set()

  const key = (type, code) => {
    if (type === 'keydown') held.add(code)
    else held.delete(code)
    window.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true, cancelable: true }))
  }
  const release = () => { for (const code of [...held]) key('keyup', code) }
  const press = (code, on) => { if (on && !held.has(code)) key('keydown', code); if (!on && held.has(code)) key('keyup', code) }
  const step = (n = 1) => { for (let i = 0; i < n; i++) loop.step(DT) }

  const body = vehicle.body
  const carColliders = () => Array.from({ length: body.numColliders() }, (_, i) => body.collider(i))
  const isGround = (col) => { const t = col.translation(); return Math.abs(t.x) < 1e-3 && Math.abs(t.z) < 1e-3 && t.y < 0 }

  function place(x, z, yaw, speed = 0, y = 0.5) {
    body.setTranslation({ x, y, z }, true)
    body.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, true)
    body.setLinvel({ x: -Math.sin(yaw) * speed, y: 0, z: -Math.cos(yaw) * speed }, true)
    body.setAngvel({ x: 0, y: 0, z: 0 }, true)
  }
  function clearPose(x, z, yaw) {
    const rot = { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }
    return !world.intersectionWithShape({ x, y: 0.9, z }, rot, body.collider(0).shape, QUERY_EXCLUDE_SENSORS,
      undefined, undefined, body, (c) => !isGround(c))
  }
  function owner(handle) {
    const col = world.getCollider(handle)
    if (!col) return null
    const prop = gameWorld.props.propForCollider(handle)
    if (prop) return `prop:${prop.name}`
    const name = gameWorld.colliderNames.get(handle) ?? col.parent()?.userData?.showcase ?? 'unnamed'
    const t = col.translation()
    return `${name}@${t.x.toFixed(1)},${t.y.toFixed(1)},${t.z.toFixed(1)}`
  }
  /** Deepest contact between the car and any fixed, non-ground collider this step. */
  function depth() {
    let worst = 0
    let who = null
    for (const c of carColliders()) {
      world.contactPairsWith(c, (other) => {
        const ob = other.parent()
        if (!ob || !ob.isFixed() || isGround(other)) return
        world.contactPair(c, other, (manifold) => {
          for (let k = 0; k < manifold.numContacts(); k++) {
            const d = -manifold.contactDist(k)
            if (d > worst) { worst = d; who = other.handle }
          }
        })
      })
    }
    return { worst, who }
  }
  function carUp() {
    const r = body.rotation()
    return up.set(0, 1, 0).applyQuaternion(quat.set(r.x, r.y, r.z, r.w)).y
  }
  function carYaw() {
    const r = body.rotation()
    fwd.set(0, 0, -1).applyQuaternion(quat.set(r.x, r.y, r.z, r.w))
    return Math.atan2(-fwd.x, -fwd.z)
  }
  const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

  /** Tracks sustained penetration over a run. */
  function tracker() {
    const t = { peak: 0, peakBy: null, run: 0, worstRun: 0, runBy: null, rest: 0, worstRest: 0, restBy: null, flipped: false }
    t.sample = () => {
      const d = depth()
      if (d.worst > t.peak) { t.peak = d.worst; t.peakBy = d.who }
      if (d.worst > cfg.penetration) {
        t.run++
        if (t.run > t.worstRun) { t.worstRun = t.run; t.runBy = d.who }
      } else t.run = 0
      // At rest (nearly stopped): what the car shows when parked against something.
      const v = body.linvel()
      if (d.worst > cfg.penetration && Math.hypot(v.x, v.y, v.z) < cfg.restSpeed) {
        t.rest++
        if (t.rest > t.worstRest) { t.worstRest = t.rest; t.restBy = d.who }
      } else t.rest = 0
      if (carUp() < 0.3) t.flipped = true
    }
    t.result = () => ({
      peak: round(t.peak, 3),
      peakBy: t.peakBy === null ? null : owner(t.peakBy),
      sustainedSteps: t.worstRun,
      sustainedBy: t.runBy === null ? null : owner(t.runBy),
      restSteps: t.worstRest,
      restBy: t.restBy === null ? null : owner(t.restBy),
      flipped: t.flipped,
    })
    return t
  }

  /**
   * After a run: can the car get away within `stuckSeconds`, as a player
   * would try it: reverse, forward, then reversing and going forward on
   * full lock each way. Stuck only if every try moves it less than `stuckMove`.
   */
  function escape(track) {
    release()
    const n = Math.round(cfg.stuckSeconds * HZ)
    // On its roof or side: the auto-flip (doc 07 V17) rights it after 1 s.
    for (let f = 0; f < 6 * HZ && carUp() < 0.5; f++) step()
    let moved = 0
    const tries = [['KeyS'], ['KeyW'], ['KeyS', 'KeyA'], ['KeyW', 'KeyD'], ['KeyS', 'KeyD'], ['KeyW', 'KeyA'], ['KeyW', 'KeyH'], ['KeyS', 'KeyH']]
    for (const keys of [...tries, ...tries.slice(2, 6)]) {
      const start = body.translation()
      for (const k of keys) key('keydown', k)
      for (let f = 0; f < n; f++) { step(); track?.sample() }
      release()
      moved = Math.max(moved, flat(body.translation(), start))
      if (moved >= cfg.stuckMove) return { moved: round(moved, 2), stuck: false }
    }
    return { moved: round(moved, 2), stuck: true }
  }

  const speeds = (top) => [
    { label: '8', speed: 8, boost: false },
    { label: '15', speed: 15, boost: false },
    { label: 'boost', speed: top, boost: true },
  ]

  // ------------------------------------------------------------- landmarks
  function landmarks() {
    const targets = []
    for (const [name, c] of gameWorld.landmarks) {
      if (/_LOD1$/.test(name)) continue
      if (!targets.some((t) => Math.hypot(t.c.x - c.x, t.c.z - c.z) < 3)) targets.push({ name, c })
    }
    const runs = []
    let skipped = 0
    const top = vehicle.topSpeed
    const pick = only ? targets.filter((t) => new RegExp(only).test(t.name)) : quick ? targets.filter((_, i) => i % 4 === 0) : targets
    for (const { name, c } of pick) {
      for (let dir = 0; dir < 4; dir++) {
        const yaw = (dir * Math.PI) / 2
        const fx = -Math.sin(yaw)
        const fz = -Math.cos(yaw)
        let start = null
        for (const back of [14, 11, 17, 8, 20, 6]) {
          const sx = c.x - fx * back
          const sz = c.z - fz * back
          if (clearPose(sx, sz, yaw)) { start = { sx, sz, back }; break }
        }
        if (!start) { skipped++; continue }
        for (const s of speeds(top)) {
          place(start.sx, start.sz, yaw, s.speed)
          key('keydown', 'KeyW'); if (s.boost) key('keydown', 'ShiftLeft')
          const track = tracker()
          for (let f = 0; f < cfg.runSeconds * HZ; f++) { step(); if (f >= 2) track.sample() }
          const end = body.translation()
          const esc = escape(track)
          runs.push({ target: name, dir: dir * 90, back: start.back, speed: s.label, ...track.result(), ...esc, end: [round(end.x, 1), round(end.z, 1)] })
        }
      }
      log(`landmarks ${runs.length} runs`)
    }
    return { targets: targets.length, skippedApproaches: skipped, runs }
  }

  // ------------------------------------------------------------- roads
  /** Steer towards a heading: hold left/right while the error is over 2°. */
  function steerTo(yaw) {
    let e = yaw - carYaw()
    e = Math.atan2(Math.sin(e), Math.cos(e))
    press('KeyA', e > 0.035)
    press('KeyD', e < -0.035)
  }
  function roads() {
    const runs = []
    const top = vehicle.topSpeed
    const margin = 0.9 // the car's half width: run its side along the kerb
    const ringRuns = []
    for (const ring of RINGS) {
      for (const [side, r] of [['inner', ring.inner + margin], ['outer', ring.outer - margin]]) {
        for (const bearing of quick ? [0] : [0, 90, 180, 270]) ringRuns.push({ ring, side, r, bearing })
      }
    }
    for (const { ring, side, r, bearing } of ringRuns) {
      for (const s of speeds(top)) {
        const a0 = (bearing * Math.PI) / 180
        // anticlockwise from above: tangent (cos a, -sin a) for position (sin a, cos a)
        const yaw0 = Math.atan2(-Math.cos(a0), Math.sin(a0))
        place(Math.sin(a0) * r, Math.cos(a0) * r, yaw0, Math.min(s.speed, 8))
        key('keydown', 'KeyW'); if (s.boost) key('keydown', 'ShiftLeft')
        const track = tracker()
        let slow = 0
        let worstSlow = 0
        let worstR = 0
        for (let f = 0; f < cfg.roadSeconds * HZ; f++) {
          const p = body.translation()
          const a = Math.atan2(p.x, p.z)
          const radial = Math.hypot(p.x, p.z) - r
          worstR = Math.max(worstR, Math.abs(radial))
          // tangent heading plus a pull back onto the target radius
          const tangent = Math.atan2(-Math.cos(a), Math.sin(a))
          steerTo(tangent + THREE.MathUtils.clamp(radial * 0.25, -0.6, 0.6))
          // hold the test speed (no boost run: let it go)
          const v = body.linvel()
          const sp = Math.hypot(v.x, v.z)
          press('KeyW', s.boost || sp < s.speed)
          step(); if (f >= 2) track.sample()
          if (f > HZ && sp < 0.5) slow++; else slow = 0
          worstSlow = Math.max(worstSlow, slow)
        }
        const esc = escape(track)
        runs.push({ road: ring.name, side, r, bearing, speed: s.label, ...track.result(), blockedSteps: worstSlow, drift: round(worstR, 2), ...esc })
      }
    }
    // Spokes: straight runs along both kerbs of every spoke.
    const spokes = []
    for (let ang = 0; ang < 360; ang += 30) spokes.push({ ang, from: 23, to: 37 })
    for (let ang = 0; ang < 360; ang += 60) spokes.push({ ang, from: 45, to: 81 })
    for (const sp of quick ? spokes.filter((_, i) => i % 3 === 0) : spokes) {
      const a = (sp.ang * Math.PI) / 180
      const yaw = Math.atan2(-Math.sin(a), -Math.cos(a)) // pointing outwards along the bearing
      for (const off of [-3 + margin, 3 - margin]) {
        const ox = Math.cos(a) * off
        const oz = -Math.sin(a) * off
        const sx = Math.sin(a) * sp.from + ox
        const sz = Math.cos(a) * sp.from + oz
        if (!clearPose(sx, sz, yaw)) { runs.push({ road: `spoke ${sp.ang}`, offset: off, skipped: true }); continue }
        for (const s of speeds(top)) {
          place(sx, sz, yaw, Math.min(s.speed, 8))
          key('keydown', 'KeyW'); if (s.boost) key('keydown', 'ShiftLeft')
          const track = tracker()
          let slow = 0
          let worstSlow = 0
          const length = sp.to - sp.from
          for (let f = 0; f < 6 * HZ; f++) {
            const p = body.translation()
            const along = (p.x - sx) * Math.sin(a) + (p.z - sz) * Math.cos(a)
            if (along > length) break
            steerTo(yaw)
            const v = body.linvel()
            const spd = Math.hypot(v.x, v.z)
            press('KeyW', s.boost || spd < s.speed)
            step(); if (f >= 2) track.sample()
            if (f > HZ && spd < 0.5) slow++; else slow = 0
            worstSlow = Math.max(worstSlow, slow)
          }
          const esc = escape(track)
          runs.push({ road: `spoke ${sp.ang}`, offset: round(off, 2), speed: s.label, ...track.result(), blockedSteps: worstSlow, ...esc })
        }
      }
    }
    release()
    return { runs }
  }

  // ------------------------------------------------------------- edge
  function edge() {
    const out = []
    const n = quick ? 8 : 24
    for (const hop of [false, true]) {
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2
        place(Math.sin(a) * 112, Math.cos(a) * 112, a + Math.PI, vehicle.topSpeed)
        key('keydown', 'KeyW'); key('keydown', 'ShiftLeft')
        let maxR = 0
        for (let f = 0; f < 7 * HZ; f++) {
          if (hop && f % 45 === 10) key('keydown', 'KeyH')
          if (hop && f % 45 === 14) key('keyup', 'KeyH')
          step()
          const p = body.translation()
          maxR = Math.max(maxR, Math.hypot(p.x, p.z))
        }
        release()
        out.push({ bearing: Math.round((a * 180) / Math.PI), hop, maxR: round(maxR, 2), breach: maxR >= WALL_FACE })
      }
    }
    return out
  }

  // ------------------------------------------------------------- props
  function lowestPoint(rb) {
    let low = Infinity
    for (let i = 0; i < rb.numColliders(); i++) {
      const col = rb.collider(i)
      const t = col.translation()
      const r = col.rotation()
      quat.set(r.x, r.y, r.z, r.w)
      const ay = (x, y, z) => Math.abs(up.set(x, y, z).applyQuaternion(quat).y)
      const type = col.shapeType()
      let extent = 0
      if (type === RAPIER.ShapeType.Ball) extent = col.radius()
      else if (type === RAPIER.ShapeType.Cuboid) {
        const he = col.halfExtents()
        extent = ay(1, 0, 0) * he.x + ay(0, 1, 0) * he.y + ay(0, 0, 1) * he.z
      } else if (type === RAPIER.ShapeType.Cylinder) {
        const c = ay(0, 1, 0)
        extent = c * col.halfHeight() + Math.sqrt(Math.max(0, 1 - c * c)) * col.radius()
      } else if (type === RAPIER.ShapeType.ConvexPolyhedron) {
        const v = col.vertices()
        for (let k = 0; k < v.length; k += 3) {
          low = Math.min(low, t.y + up.set(v[k], v[k + 1], v[k + 2]).applyQuaternion(quat).y)
        }
        continue
      } else extent = 0.5
      low = Math.min(low, t.y - extent)
    }
    return low
  }
  /** Who a body is resting against (for a prop that won't sleep). */
  function touching(rb) {
    const names = new Set()
    for (let i = 0; i < rb.numColliders(); i++) {
      world.contactPairsWith(rb.collider(i), (other) => { if (!isGround(other)) names.add(owner(other.handle)) })
    }
    return [...names]
  }
  function hasJoint(rb) {
    let found = false
    world.impulseJoints.forEachJointHandleAttachedToRigidBody(rb.handle, () => { found = true })
    return found
  }
  function props() {
    const out = []
    // park the car out of the way
    place(0, -125, 0, 0)
    step(2)
    const byType = new Map()
    for (const prop of gameWorld.props.props) {
      if (hasJoint(prop.body)) continue // hung and tethered props float by design
      if (!byType.has(prop.type)) byType.set(prop.type, prop)
    }
    // Open ground between the districts: the band just outside the Deadline
    // Loop and the one just inside the Outer Loop, on bearings between spokes.
    const spots = []
    for (let k = 0; k < 24; k++) {
      const a = ((k + 0.5) / 24) * Math.PI * 2
      for (const r of [46.5, 79]) spots.push({ x: Math.sin(a) * r, z: Math.cos(a) * r })
    }
    const probeShape = new RAPIER.Ball(3)
    const clearSpot = () => spots.find((s) => !world.intersectionWithShape({ x: s.x, y: 2.6, z: s.z }, { x: 0, y: 0, z: 0, w: 1 }, probeShape, 0, undefined, undefined, undefined, (c) => !isGround(c)))
    for (const [type, prop] of byType) {
      const spot = clearSpot()
      if (!spot) { out.push({ type, skipped: 'no clear spot' }); continue }
      const rb = prop.body
      const homeLow = lowestPoint(rb) - rb.translation().y
      rb.setTranslation({ x: spot.x, y: 3 - homeLow, z: spot.z }, true)
      rb.setLinvel({ x: 0, y: 0, z: 0 }, true)
      rb.setAngvel({ x: 0, y: 0, z: 0 }, true)
      rb.wakeUp()
      let minLow = Infinity
      let asleepAt = null
      for (let f = 0; f < cfg.settleSeconds * HZ; f++) {
        step()
        minLow = Math.min(minLow, lowestPoint(rb))
        if (asleepAt === null && rb.isSleeping()) asleepAt = f / HZ
      }
      // The landing itself dips a few cm into the floor for a step (contact
      // depth, like the car's); what fails is resting below it or falling through.
      const restLow = lowestPoint(rb)
      const below = restLow < -cfg.floorTolerance || minLow < -cfg.tunnelDepth
      const lv = rb.linvel()
      const av = rb.angvel()
      out.push({
        type, prop: prop.name, mass: prop.mass, minLow: round(minLow, 3), restLow: round(restLow, 3), below,
        asleepAt: asleepAt === null ? null : round(asleepAt, 2), awake: !rb.isSleeping(),
        endSpeed: round(Math.hypot(lv.x, lv.y, lv.z), 3), endSpin: round(Math.hypot(av.x, av.y, av.z), 3),
        at: [round(spot.x, 1), round(spot.z, 1)], touching: touching(rb),
      })
      gameWorld.props.resetProp(prop)
      step()
    }
    return out
  }

  // ------------------------------------------------------------- areas
  function areaEdges() {
    const out = []
    const inv = new THREE.Quaternion()
    const local = new THREE.Vector3()
    // Slow, because the areas read the car's drawn position, which trails
    // the physics body by up to 3 steps (about 3 cm at this speed).
    const speed = 0.6
    for (const area of gameWorld.areas) {
      for (const [axis, sign] of [['x', 1], ['x', -1], ['z', 1], ['z', -1]]) {
        const he = area.halfExtents[axis]
        // start 0.6 m outside this edge, drive straight in along the axis
        const dir = new THREE.Vector3(axis === 'x' ? -sign : 0, 0, axis === 'z' ? -sign : 0).applyQuaternion(area.quaternion)
        const startLocal = new THREE.Vector3(axis === 'x' ? sign * (he + 0.6) : 0, 0, axis === 'z' ? sign * (he + 0.6) : 0).applyQuaternion(area.quaternion)
        const sx = area.position.x + startLocal.x
        const sz = area.position.z + startLocal.z
        const yaw = Math.atan2(-dir.x, -dir.z)
        if (!clearPose(sx, sz, yaw)) { out.push({ area: area.id, edge: `${sign > 0 ? '+' : '-'}${axis}`, skipped: true }); continue }
        place(sx, sz, yaw, speed)
        let enteredAt = null
        for (let f = 0; f < 3 * HZ; f++) {
          body.setLinvel({ x: dir.x * speed, y: body.linvel().y, z: dir.z * speed }, true)
          step()
          if (areas.active?.id === area.id) {
            const p = body.translation()
            inv.copy(area.quaternion).invert()
            local.set(p.x - area.position.x, 0, p.z - area.position.z).applyQuaternion(inv)
            enteredAt = Math.abs(local[axis])
            break
          }
        }
        const error = enteredAt === null ? null : round(he - enteredAt, 3)
        // Just inside this edge, is the car already in another station area?
        // Then that one is active first (areas.js takes the first match):
        // overlapping areas are a layout defect, reported on their own.
        const edgeLocal = new THREE.Vector3(axis === 'x' ? sign * (he - 0.05) : 0, 0, axis === 'z' ? sign * (he - 0.05) : 0).applyQuaternion(area.quaternion)
        const edgePoint = new THREE.Vector3(area.position.x + edgeLocal.x, area.position.y, area.position.z + edgeLocal.z)
        const overlap = gameWorld.areas.find((other) => other !== area && insideArea(other, edgePoint))?.id ?? null
        out.push({
          area: area.id, edge: `${sign > 0 ? '+' : '-'}${axis}`, halfExtent: round(he, 2),
          enteredAt: enteredAt === null ? null : round(enteredAt, 3), error, overlap,
          fail: !overlap && (error === null || Math.abs(error) > cfg.areaTolerance),
        })
        // leave the area so the next edge starts clean
        place(0, -125, 0, 0)
        step(3)
      }
    }
    return out
  }

  function insideArea(area, p) {
    const local = new THREE.Vector3().copy(p).sub(area.position).applyQuaternion(area.quaternion.clone().invert())
    return Math.abs(local.x) <= area.halfExtents.x && Math.abs(local.z) <= area.halfExtents.z
  }

  // ------------------------------------------------------------- fit (report)
  function fit() {
    const band = cfg.band
    const v = new THREE.Vector3()
    const m = new THREE.Matrix4()
    const propMeshes = new Set(gameWorld.districts.flatMap((d) => d.propMeshes ?? []))
    const skip = /area-labels|area-fence|blob|shadow|sky|floor|glow|vfx|marker|collect|reveal|trail|spark|dust|ground|:lod1/i
    const groups = new Map()
    let tested = 0
    const roots = gameWorld.districts.map((d) => d.staticGroup)
    for (const root of roots) {
      root.traverse((o) => {
        if (!o.isMesh || propMeshes.has(o) || o.geometry.attributes.aRect || o.material?.transparent) return
        for (let p = o; p; p = p.parent) if (skip.test(p.name)) return
        const pos = o.geometry.attributes.position
        o.updateWorldMatrix(true, false)
        const n = o.isInstancedMesh ? o.count : 1
        const seen = new Set()
        for (let i = 0; i < n; i++) {
          if (o.isInstancedMesh) { o.getMatrixAt(i, m); m.premultiply(o.matrixWorld) } else m.copy(o.matrixWorld)
          for (let k = 0; k < pos.count; k++) {
            v.fromBufferAttribute(pos, k).applyMatrix4(m)
            if (v.y < band[0] || v.y > band[1]) continue
            const key = `${Math.round(v.x * 20)},${Math.round(v.y * 20)},${Math.round(v.z * 20)}`
            if (seen.has(key)) continue
            seen.add(key)
            tested++
            const hit = world.projectPoint({ x: v.x, y: v.y, z: v.z }, true, QUERY_EXCLUDE_DYNAMIC | QUERY_EXCLUDE_SENSORS)
            if (!hit) continue
            const d = hit.isInside ? 0 : Math.hypot(hit.point.x - v.x, hit.point.y - v.y, hit.point.z - v.z)
            if (d <= cfg.fitTolerance) continue
            const cell = `${o.name}|${Math.round(v.x / 2) * 2},${Math.round(v.z / 2) * 2}`
            const g = groups.get(cell) ?? { mesh: o.name, x: Math.round(v.x / 2) * 2, z: Math.round(v.z / 2) * 2, n: 0, max: 0 }
            g.n++
            g.max = Math.max(g.max, round(d, 2))
            groups.set(cell, g)
          }
        }
      })
    }
    return { tested, uncovered: [...groups.values()].sort((a, b) => b.max - a.max) }
  }

  // ------------------------------------------------------------- run
  const saveRender = post.render
  post.render = () => {}
  loop.stop()
  // Experiments only: try solver settings for this run (`{ contact_natural_frequency, numSolverIterations }`).
  const params = world.integrationParameters
  const restore = { numSolverIterations: params.numSolverIterations, maxCcdSubsteps: params.maxCcdSubsteps }
  if (integration) for (const [k, v] of Object.entries(integration)) params[k] = v
  const report = { config: { ...cfg }, integration, sections: {} }
  try {
    if (wanted.has('fit')) report.sections.fit = fit()
    if (wanted.has('areas')) report.sections.areas = areaEdges()
    if (wanted.has('props')) report.sections.props = props()
    if (wanted.has('edge')) report.sections.edge = edge()
    if (wanted.has('roads')) report.sections.roads = roads()
    if (wanted.has('landmarks')) report.sections.landmarks = landmarks()
  } finally {
    release()
    if (integration) {
      for (const [k, v] of Object.entries(restore)) params[k] = v
      if ('contact_natural_frequency' in integration) params.contact_natural_frequency = 30 // Rapier's default
    }
    post.render = saveRender
    loop.start()
  }

  // ------------------------------------------------------------- verdict
  const fails = []
  const driveFail = (r, where) => {
    if (r.skipped) return
    if (r.sustainedSteps > cfg.sustainSteps) fails.push(`${where}: ${r.sustainedSteps} steps over ${cfg.penetration} m into ${r.sustainedBy}`)
    if (r.restSteps > cfg.restSteps) fails.push(`${where}: at rest ${r.restSteps} steps over ${cfg.penetration} m into ${r.restBy}`)
    if (r.stuck) fails.push(`${where}: stuck (moved ${r.moved} m)`)
  }
  for (const r of report.sections.landmarks?.runs ?? []) driveFail(r, `landmark ${r.target} ${r.dir}° ${r.speed}`)
  for (const r of report.sections.roads?.runs ?? []) driveFail(r, `${r.road} ${r.side ?? r.offset} ${r.bearing ?? ''} ${r.speed}`)
  for (const r of report.sections.edge ?? []) if (r.breach) fails.push(`edge ${r.bearing}° hop=${r.hop}: ${r.maxR} m`)
  for (const r of report.sections.props ?? []) {
    if (r.skipped) { fails.push(`prop ${r.type}: not tested (${r.skipped})`); continue }
    if (r.below) fails.push(`prop ${r.type}: below the floor (rest ${r.restLow} m, lowest ${r.minLow} m)`)
    // Awake but motionless is fine (the district rule sleeps it within 1 s,
    // and a neighbour it rests on can wake it); never sleeping, or still
    // moving, is not.
    if (r.asleepAt === null || (r.awake && (r.endSpeed > 0.05 || r.endSpin > 0.1))) fails.push(`prop ${r.type}: never comes to rest (${r.endSpeed} m/s after ${cfg.settleSeconds} s)`)
  }
  for (const r of report.sections.areas ?? []) if (r.fail) fails.push(`area ${r.area} ${r.edge}: entered at ${r.enteredAt} (half ${r.halfExtent})`)
  report.fails = fails
  report.passed = fails.length === 0
  return report
}
