import * as THREE from 'three'

import { rebuild, settings, world as worldConfig } from '../config.js'
import { colliderDescsFromProxy } from './colliders.js'

/**
 * Every `dyn_<type>_<n>` root in the arena becomes one Rapier dynamic body
 * with a compound of its `collision_` children, and its single visual child
 * is drawn through an InstancedMesh shared by all props of the same look in
 * that district (docs/pursuit-arena/04 §2).
 *
 *   - mass / friction / restitution / sfx / type come from the Blender
 *     custom properties (glTF extras -> userData);
 *   - optional behaviour, also from custom properties:
 *       hang + springK (+ springDamp)  hangs on a spring from a point `hang`
 *                                      metres above where it was authored
 *       buoyancy + tether              floats with `buoyancy` x its weight,
 *                                      tied by a rope to the floor below it
 *   - bodies start asleep -- props are authored resting -- and only awake
 *     bodies cost anything per frame (matrix + blob shadow update);
 *   - each district keeps at most `settings.props.awakeBudget` bodies awake
 *     (doc 06 Phase 5): past that, the slowest are put back to sleep.
 *
 * `dropIn()` plays a prop in from above as a kinematic tween (no tumbling,
 * so stacks and walls arrive intact) and hands it back to physics asleep --
 * used by the intro and the district reveals (`reveal.js`).
 *
 * Every prop collider reports hard contacts (Rapier contact-force events,
 * thresholded per prop by mass); `src/world/impacts.js` turns them into
 * `impact` events for the VFX and, in Phase 8, the SFX.
 */
export function createDynamicProps({ world, RAPIER, blobs }) {
  const props = []
  const batches = []
  const floaters = []
  const dropping = []
  /** Collider handle -> prop, for the impact events. */
  const byCollider = new Map()
  /** One fixed body all spring / rope anchors hang from. */
  const anchorBody = world.createRigidBody(RAPIER.RigidBodyDesc.fixed())
  const gravity = Math.abs(world.gravity.y)

  const position = new THREE.Vector3()
  const quaternion = new THREE.Quaternion()
  const scale = new THREE.Vector3()
  const bodyMatrix = new THREE.Matrix4()
  const instanceMatrix = new THREE.Matrix4()
  const rootInverse = new THREE.Matrix4()
  const local = new THREE.Matrix4()
  const one = new THREE.Vector3(1, 1, 1)

  /** Turn a district's dyn_ roots into bodies and instanced visuals under `group`. */
  function addDistrict({ roots, group, name }) {
    const byLook = new Map()
    for (const root of roots) {
      const prop = createProp(root, name)
      if (!prop) continue
      props.push(prop)
      // Geometry too: since V2 a tint lives in the mesh's vertex colours, so
      // two looks of one type can share a material but not a mesh.
      const key = `${prop.type}|${prop.visual.geometry.uuid}|${prop.visual.material.uuid}`
      if (!byLook.has(key)) byLook.set(key, [])
      byLook.get(key).push(prop)
    }

    const meshes = []
    for (const members of byLook.values()) {
      const { geometry, material } = members[0].visual
      const mesh = new THREE.InstancedMesh(geometry, material, members.length)
      mesh.name = `${name}:dyn:${members[0].type}`
      mesh.userData.dynamic = true
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      // Props move, so the batch's bounding sphere is refreshed whenever a
      // member's matrix is written (`update()`); with it the batch is
      // frustum-culled like any mesh (V2: every batch in the arena was drawn
      // in every view, about 70 draw calls).
      group.add(mesh)
      const batch = { mesh, members }
      members.forEach((prop, index) => {
        prop.batch = batch
        prop.index = index
        writeInstance(prop)
      })
      mesh.instanceMatrix.needsUpdate = true
      refreshBounds(mesh)
      batches.push(batch)
      meshes.push(mesh)
    }
    return meshes
  }

  function createProp(root, district) {
    const data = root.userData ?? {}
    const children = []
    root.traverse((child) => {
      if (child !== root && child.isMesh) children.push(child)
    })
    const proxies = children.filter((c) => c.name.startsWith(worldConfig.collisionPrefix))
    const visual = children.find((c) => !c.name.startsWith(worldConfig.collisionPrefix))
    if (!visual || proxies.length === 0) {
      console.warn(`[world] ${root.name}: dyn_ prop needs a visual and collision_ children`)
      return null
    }

    root.matrixWorld.decompose(position, quaternion, scale)
    const home = { position: position.clone(), quaternion: quaternion.clone() }
    const body = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(position.x, position.y, position.z)
        .setRotation({ x: quaternion.x, y: quaternion.y, z: quaternion.z, w: quaternion.w })
        // A stand-in for rolling resistance, which Rapier doesn't model: a
        // coin or tyre knocked onto its edge would otherwise roll in circles
        // for minutes and keep its whole district awake.
        // A prop may ask for more (`angularDamping` in its extras): round
        // ones that tip onto their side (pins, trophies) otherwise roll in
        // circles for minutes and keep the district awake (V3 probe).
        .setAngularDamping(Number(data.angularDamping ?? settings.props.angularDamping))
        .setSleeping(true),
    )

    // Spread the authored mass over the compound by volume.
    rootInverse.copy(root.matrixWorld).invert()
    const descs = proxies.flatMap((proxy) => colliderDescsFromProxy(RAPIER, proxy, local.multiplyMatrices(rootInverse, proxy.matrixWorld)))
    const totalVolume = descs.reduce((sum, d) => sum + d.volume, 0) || 1
    const mass = Number(data.mass) || 1
    // A contact counts as an impact once its impulse could change this
    // prop's speed by `minDeltaV` within one step.
    const impactForce = (mass * settings.impacts.minDeltaV) / rebuild.physics.timestep
    const colliders = []
    for (const { desc } of descs) {
      desc
        .setDensity(mass / totalVolume)
        .setFriction(Number(data.friction ?? 0.5))
        .setRestitution(Number(data.restitution ?? 0.2))
        .setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS)
        .setContactForceEventThreshold(impactForce)
      colliders.push(world.createCollider(desc, body))
    }

    const prop = {
      name: root.name,
      district,
      type: data.type ?? root.name.split('_')[1],
      sfx: data.sfx ?? null,
      mass,
      body,
      home,
      visual: { geometry: visual.geometry, material: visual.material },
      visualLocal: new THREE.Matrix4().multiplyMatrices(rootInverse, visual.matrixWorld),
      blob: null,
      batch: null,
      index: 0,
      awake: true, // forces one sync before the first sleep check
      buoyancy: 0,
    }
    for (const collider of colliders) byCollider.set(collider.handle, prop)

    // Spring-hung (Idea Spark bulbs): rest length chosen so the weight
    // stretches the spring to exactly where the prop was authored.
    if (data.hang && data.springK) {
      const k = Number(data.springK)
      const hang = Number(data.hang)
      const rest = Math.max(hang - (mass * gravity) / k, 0.1)
      const anchor = { x: home.position.x, y: home.position.y + hang, z: home.position.z }
      const joint = RAPIER.JointData.spring(rest, k, Number(data.springDamp ?? 1), anchor, { x: 0, y: 0, z: 0 })
      world.createImpulseJoint(joint, anchorBody, body, false)
      // The spring only damps along its own length; air drag settles the
      // pendulum swing too, so a knocked bulb comes to rest (and sleeps).
      body.setLinearDamping(0.6)
      body.setAngularDamping(0.8)
    }
    // Floating on a tether (Culture balloons).
    if (data.buoyancy && data.tether) {
      prop.buoyancy = Number(data.buoyancy)
      const tether = Number(data.tether)
      const anchor = { x: home.position.x, y: home.position.y - tether, z: home.position.z }
      world.createImpulseJoint(RAPIER.JointData.rope(tether, anchor, { x: 0, y: 0, z: 0 }), anchorBody, body, false)
      body.setLinearDamping(0.6)
      body.setAngularDamping(0.8)
      floaters.push(prop)
    }

    const footprint = new THREE.Box3().setFromBufferAttribute(visual.geometry.attributes.position)
    const size = footprint.getSize(new THREE.Vector3())
    prop.blob = blobs.add({
      sizeX: Math.max(size.x, 0.4) * 1.5,
      sizeZ: Math.max(size.z, 0.4) * 1.5,
      offsetY: -size.y / 2,
    })
    return prop
  }

  /** Remember the pose before a physics step (render interpolation). */
  function snapshot(prop) {
    const t = prop.body.translation()
    const r = prop.body.rotation()
    if (!prop.prevPos) {
      prop.prevPos = new THREE.Vector3()
      prop.prevQuat = new THREE.Quaternion()
    }
    prop.prevPos.set(t.x, t.y, t.z)
    prop.prevQuat.set(r.x, r.y, r.z, r.w)
    prop.hasPrev = true
  }

  /**
   * The union of the batch's instance spheres, padded a little: the reveal
   * (src/render/shading) moves vertices in the shader, outside these bounds.
   * O(members), no allocation after the first call.
   */
  function refreshBounds(mesh) {
    mesh.computeBoundingSphere()
    mesh.boundingSphere.radius += BOUNDS_PAD
  }

  function writeInstance(prop, alpha = 1) {
    const t = prop.body.translation()
    const r = prop.body.rotation()
    position.set(t.x, t.y, t.z)
    quaternion.set(r.x, r.y, r.z, r.w)
    // Blend from the pre-step pose; never across a teleport (a reset, the
    // start or end of a drop-in, anything that set the body's position).
    const limit = settings.render.teleportDistance
    if (alpha < 1 && prop.hasPrev && settings.render.interpolate && prop.prevPos.distanceToSquared(position) < limit * limit) {
      position.lerpVectors(prop.prevPos, position, alpha)
      quaternion.slerpQuaternions(prop.prevQuat, quaternion, alpha)
    }
    bodyMatrix.compose(position, quaternion, one)
    prop.batch.mesh.setMatrixAt(prop.index, instanceMatrix.multiplyMatrices(bodyMatrix, prop.visualLocal))
    blobs.set(prop.blob, position, quaternion)
  }

  /**
   * Kinematic drop-in from `height` above home, starting after `delay` s and
   * lasting `duration` s with a bounce; then dynamic again, asleep.
   *
   * With a `group` (any object shared by several drops) each prop waits at
   * home, still kinematic, until the whole group has landed, and they all go
   * dynamic and asleep in the same step. A stack rebuilt one prop at a time
   * otherwise wakes its early arrivals as the later ones come down beside
   * them, and they settle or topple before the set is complete.
   */
  /**
   * Bring a prop in from `height` above home on a kinematic path, then make it dynamic and put it to sleep exactly
   * at home. `ease`: 'bounce' (the reveal's) or 'fall' (gravity-like, lands hard: the opening's "10").
   * `onLand(prop)` runs once when it reaches home.
   */
  function dropIn(prop, { height, delay, duration, group = null, ease = 'bounce', onLand = null }) {
    prop.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true)
    const p = prop.home.position
    prop.body.setTranslation({ x: p.x, y: p.y + height, z: p.z }, true)
    prop.body.setRotation(prop.home.quaternion, true)
    prop.hasPrev = false
    dropping.push({ prop, height, delay, duration, time: 0, group, landed: false, ease: ease === 'fall' ? easeInQuad : easeOutBounce, onLand })
  }

  /** Every drop still in flight lands now, at home and asleep (the opening's skip). `filter(prop)` limits it. */
  function finishDrops(filter = () => true) {
    for (let i = dropping.length - 1; i >= 0; i--) {
      const drop = dropping[i]
      if (!filter(drop.prop)) continue
      settle(drop)
      dropping.splice(i, 1)
    }
  }

  /** Put a prop back where it was authored, asleep (mini-game resets). Never blended. */
  function resetProp(prop) {
    const h = prop.home.position
    prop.body.setTranslation({ x: h.x, y: h.y, z: h.z }, true)
    prop.body.setRotation(prop.home.quaternion, true)
    prop.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
    prop.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
    prop.body.sleep()
    prop.hasPrev = false
    prop.awake = true // one sync at the resting pose
  }

  /** Hide a not-yet-revealed district's blob shadows (its batches are hidden by the caller). */
  function hideDistrict(district) {
    for (const prop of props) if (prop.district === district) blobs.hide(prop.blob)
  }

  /** Called once per fixed physics step, before `world.step()`. */
  function fixedUpdate(dt) {
    for (const prop of props) if (!prop.body.isSleeping()) snapshot(prop)
    for (const prop of floaters) {
      // Only while awake: a floater asleep at the end of its tether just hangs there.
      if (prop.body.isSleeping()) continue
      prop.body.addForce({ x: 0, y: prop.buoyancy * prop.mass * gravity, z: 0 }, false)
    }
    for (let i = dropping.length - 1; i >= 0; i--) {
      const drop = dropping[i]
      drop.time += dt
      const t = Math.min(Math.max((drop.time - drop.delay) / drop.duration, 0), 1)
      const p = drop.prop.home.position
      drop.prop.body.setNextKinematicTranslation({ x: p.x, y: p.y + drop.height * (1 - drop.ease(t)), z: p.z })
      if (t < 1) continue
      if (!drop.landed) drop.onLand?.(drop.prop)
      drop.landed = true
      // In a group: wait at home until every member has landed.
      if (drop.group && dropping.some((other) => other.group === drop.group && !other.landed)) continue
      settle(drop)
      dropping.splice(i, 1)
    }
    // The last member of a group landing releases the ones that were waiting.
    for (let i = dropping.length - 1; i >= 0; i--) {
      const drop = dropping[i]
      if (!drop.landed || dropping.some((other) => other.group === drop.group && !other.landed)) continue
      settle(drop)
      dropping.splice(i, 1)
    }
  }

  /** A finished drop: dynamic again, exactly at home, asleep. */
  function settle(drop) {
    const p = drop.prop.home.position
    const body = drop.prop.body
    body.setBodyType(RAPIER.RigidBodyType.Dynamic, true)
    body.setTranslation({ x: p.x, y: p.y, z: p.z }, true)
    body.setRotation(drop.prop.home.quaternion, true)
    body.setLinvel({ x: 0, y: 0, z: 0 }, true)
    body.setAngvel({ x: 0, y: 0, z: 0 }, true)
    body.sleep()
    drop.prop.hasPrev = false
    drop.prop.awake = true // one last sync at the resting pose
  }

  /**
   * Per frame: sync awake bodies to their instances, put idle ones to sleep
   * and enforce the awake budget.
   */
  function update(dt = 1 / 60, alpha = 1) {
    const awakeByDistrict = new Map()
    for (const batch of batches) {
      let dirty = false
      for (const prop of batch.members) {
        const sleeping = prop.body.isSleeping()
        if (!sleeping || prop.awake) {
          writeInstance(prop, sleeping ? 1 : alpha)
          dirty = true
        }
        prop.awake = !sleeping
        if (!sleeping && !prop.body.isKinematic()) {
          prop.idle = isStill(prop.body) ? (prop.idle ?? 0) + dt : 0
          if (!awakeByDistrict.has(prop.district)) awakeByDistrict.set(prop.district, [])
          awakeByDistrict.get(prop.district).push(prop)
        }
      }
      if (dirty) {
        batch.mesh.instanceMatrix.needsUpdate = true
        refreshBounds(batch.mesh)
      }
    }

    // Rapier's own sleep misses bodies held by a joint (bulbs, balloons hover
    // just above its threshold) and coins balanced on edge. Once *every*
    // awake prop in a district has been still for IDLE_SLEEP they all sleep
    // together. Never one at a time: force-sleeping one body of a stack while
    // the rest of its island is awake leaves it integrating under gravity
    // with its contacts frozen, and it sinks through the floor (the Toolkit
    // brick wall and the PACE tyres did, found in Phase 7).
    for (const list of awakeByDistrict.values()) {
      if (!list.every((prop) => prop.idle >= IDLE_SLEEP)) continue
      for (const prop of list) {
        prop.body.sleep()
        prop.idle = 0
      }
      list.length = 0
    }

    const budget = settings.props.awakeBudget
    let awake = 0
    for (const list of awakeByDistrict.values()) {
      awake += list.length
      if (list.length <= budget) continue
      // Over budget: put the slowest back to sleep (they're the least visible).
      list.sort((a, b) => speedSq(a.body) - speedSq(b.body))
      for (const prop of list.slice(0, list.length - budget)) prop.body.sleep()
    }
    return awake
  }

  return {
    props,
    addDistrict,
    dropIn,
    finishDrops,
    resetProp,
    hideDistrict,
    fixedUpdate,
    update,
    /** The prop a collider belongs to, or undefined (static, car, ...). */
    propForCollider: (handle) => byCollider.get(handle),
    get dropping() {
      return dropping.length
    },
    get awakeCount() {
      return props.reduce((n, p) => n + (p.body.isSleeping() ? 0 : 1), 0)
    },
  }
}

/** Seconds a prop must stay nearly still before it is put to sleep. */
const IDLE_SLEEP = 1.0
/** m added to a prop batch's bounding sphere (see `refreshBounds`). */
const BOUNDS_PAD = 0.5

function isStill(body) {
  const w = body.angvel()
  return speedSq(body) < 0.04 * 0.04 && w.x * w.x + w.y * w.y + w.z * w.z < 0.1 * 0.1
}

function speedSq(body) {
  const v = body.linvel()
  return v.x * v.x + v.y * v.y + v.z * v.z
}

function easeInQuad(t) {
  return t * t
}

function easeOutBounce(t) {
  const n = 7.5625
  const d = 2.75
  if (t < 1 / d) return n * t * t
  if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75
  if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375
  return n * (t -= 2.625 / d) * t + 0.984375
}
