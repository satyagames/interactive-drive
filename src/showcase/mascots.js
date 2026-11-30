import * as THREE from 'three'

import { settings } from '../config.js'
import { t } from '../content/ui.js'
import { loadGLTF } from '../core/gltf.js'
import { applyMatcapMaterials, createMatcapMaterial } from '../render/materials.js'
import { signName } from './labels.js'

/**
 * Percy and the blob family (doc 10 §2.1): the 2D community's own mascots as
 * 3D guides, from `public/models/mascots.glb` (`npm run art:mascots`).
 *
 *   - Percy greets you at the RFP Gate; a buddy stands at each pillar's
 *     gateway, holding its section prop, and tells you where your next
 *     passport stamp is (the nearest district you haven't stamped).
 *   - Each one idles with a soft squash-and-stretch, turns to watch the car
 *     inside `mascotLookRadius`, waves inside `mascotWaveRadius`, and speaks
 *     inside `mascotTalkRadius` -- a speech bubble overlay (HTML, a polite
 *     live region, so screen readers hear it once per approach).
 *   - The Konami code: everyone does a celebration hop. The Decade Finale:
 *     they all leap to HQ and stay there round the tower.
 *
 * Each has a kinematic capsule so the car bumps into it rather than through
 * it, and a blob shadow. Reduced motion: no squash, no hops, the finale
 * gathering is a cut.
 *
 * Draw calls: the characters keep their scene graph (that's what animates),
 * but their meshes are drawn through instanced batches -- one per shared
 * part (body, face, each arm; tinted per character by instance colour) and
 * one per unique prop -- so the whole family costs ~10 draw calls wherever
 * they stand, instead of 5 each (30 when they gather at HQ).
 */
export async function createMascots(ctx) {
  const { layout, exhibits, frames, world, RAPIER, renderAssets, game, overlayRoot, camera, blobs, seed } = ctx
  const data = exhibits?.mascots
  if (!data) return null
  let gltf
  try {
    gltf = await loadGLTF(layout.mascotsUrl)
  } catch (error) {
    console.warn('[showcase] mascots.glb failed to load; no mascots this visit', error)
    return null
  }
  applyMatcapMaterials(gltf.scene, renderAssets)
  const motionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)')
  // Same rule as the VFX: 'auto' follows the OS setting, true/false override it.
  const reducedMotion = () => (settings.vfx.reducedMotion === 'auto' ? Boolean(motionQuery?.matches) : Boolean(settings.vfx.reducedMotion))

  const specs = [
    { ...data.percy, id: 'percy', role: 'percy' },
    ...data.buddies.map((b) => ({ ...b, role: 'buddy' })),
  ].filter((spec) => layout.mascots[spec.id])
  const characters = []
  const quat = new THREE.Quaternion()

  // --- instanced batches -------------------------------------------------
  const SHARED = ['body', 'face', 'arm_L', 'arm_R']
  const batches = new Map()
  const hiddenMatrix = new THREE.Matrix4().makeScale(0, 0, 0)
  function batchFor(key, mesh, capacity) {
    let batch = batches.get(key)
    if (batch) return batch
    // The cached material is `matcap:<matcap>|<bake>|<profile>|<tint>`; the
    // batch uses the untinted matcap and puts the tint in the instance colour.
    const matcap = mesh.material.name.split(':')[1]?.split('|')[0] ?? 'ivory'
    const im = new THREE.InstancedMesh(mesh.geometry, createMatcapMaterial(renderAssets, matcap), capacity)
    im.name = `mascots:${key}`
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    im.frustumCulled = false
    for (let i = 0; i < capacity; i++) {
      im.setMatrixAt(i, hiddenMatrix)
      im.setColorAt(i, WHITE)
    }
    ctx.group.add(im)
    batch = { mesh: im, next: 0 }
    batches.set(key, batch)
    return batch
  }
  function batchParts(c) {
    c.parts = []
    c.root.traverse((o) => {
      if (!o.isMesh) return
      const part = o.name.replace(`blob_${c.spec.id}_`, '')
      const shared = SHARED.includes(part)
      const batch = batchFor(shared ? part : o.name, o, shared ? specs.length : 1)
      const slot = batch.next++
      batch.mesh.setColorAt(slot, o.material.color)
      batch.mesh.instanceColor.needsUpdate = true
      o.visible = false
      c.parts.push({ object: o, batch, slot })
    })
  }
  function writeBatches(c, visible) {
    c.root.updateMatrixWorld(true)
    for (const part of c.parts) part.batch.mesh.setMatrixAt(part.slot, visible ? part.object.matrixWorld : hiddenMatrix)
  }
  const v = new THREE.Vector3()
  let clock = 0

  function make(spec, info) {
    const place = layout.mascots[spec.id]
    const source = gltf.scene.getObjectByName(`blob_${spec.id}`)
    const frame = frames.get(place.district)
    if (!source || !frame) return
    const root = source.clone(true)
    root.name = `mascot:${spec.id}`
    const p = frame.toWorld(place.lx, place.lz)
    const yaw = frame.yaw(place.yaw)
    root.position.set(p.x, 0, p.z)
    root.rotation.set(0, yaw, 0)
    info.staticGroup.add(root)
    const scale = source.scale.x
    const rb = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(p.x, 0, p.z))
    world.createCollider(bodyHull(RAPIER, root, root.getObjectByName(`blob_${spec.id}_body`), scale), rb)
    const shadow = blobs.add({ sizeX: 1.9 * scale, sizeZ: 1.9 * scale, alpha: 0.75 })
    blobs.set(shadow, root.position, quat.identity())
    characters.push({
      spec,
      info,
      root,
      body: root.getObjectByName(`blob_${spec.id}_body`),
      armL: root.getObjectByName(`blob_${spec.id}_arm_L`),
      armR: root.getObjectByName(`blob_${spec.id}_arm_R`),
      scale,
      yaw,
      homeYaw: yaw,
      home: root.position.clone(),
      rb,
      shadow,
      phase: characters.length * 1.7,
      wave: 0,
      hop: null,
      travel: null,
      greetUntil: -1,
    })
    const c = characters[characters.length - 1]
    batchParts(c)
    // Doc 16 V7: hover and click a character; it waves, hops and says its line.
    const box = { x: 0, y: 0, z: 0, hx: 0.85 * scale, hy: 1.15 * scale, hz: 0.85 * scale, yaw: 0 }
    const home = ctx.district(spec.district)
    ctx.pointer?.add({
      kind: 'greet',
      name: () => spec.name ?? t('pointer.buddyName', { place: home ? signName(home.name) : '' }),
      box() {
        box.x = c.root.position.x
        box.y = c.root.position.y + box.hy
        box.z = c.root.position.z
        box.yaw = c.yaw
        return box
      },
      enabled: () => c.root.parent === ctx.group || c.info.staticGroup.visible,
      activate: () => greet(c),
    })
  }

  // --- the Decade Finale: everyone gathers round the HQ tower -------------
  function hqSpot(index) {
    const a = ((30 + index * 60) * Math.PI) / 180
    return new THREE.Vector3(Math.sin(a) * layout.finaleRing, 0, Math.cos(a) * layout.finaleRing)
  }
  function gather({ animate }) {
    characters.forEach((c, i) => {
      const to = hqSpot(i)
      ctx.group.attach(c.root)
      const faceOut = Math.atan2(to.x, to.z)
      if (animate && !reducedMotion()) {
        c.travel = { from: c.root.position.clone(), to, time: -i * 0.18, duration: 1.8, height: 22 }
      } else {
        c.root.position.copy(to)
        c.rb.setNextKinematicTranslation(to)
      }
      c.home.copy(to)
      c.homeYaw = faceOut
    })
  }
  game.events.on('finale', () => gather({ animate: true }))

  /** A click (doc 16 V7): wave, hop (not under reduced motion) and speak for `pointer.greetTime` s. */
  function greet(c) {
    c.greetUntil = clock + settings.pointer.greetTime
    if (!c.hop && !c.travel) hop(c)
  }

  function hop(c, delay = 0) {
    if (reducedMotion()) return
    c.hop = { time: -delay, count: 3, duration: 0.42, height: 0.9 * c.scale }
  }
  game.events.on('easter-egg', ({ id }) => {
    if (id === 'konami') characters.forEach((c, i) => hop(c, i * 0.08))
  })

  // --- the speech bubble ----------------------------------------------------
  // Quiet through the opening (doc 16 V6): the title and the caption have the screen until it's done.
  let quiet = true
  game.events.on('opening', ({ beat }) => {
    if (beat === 'done') quiet = false
  })
  let speaking = null
  let spoken = ''
  const nameEl = document.createElement('strong')
  const textEl = document.createElement('span')
  if (overlayRoot) overlayRoot.replaceChildren(nameEl, textEl)

  function lineFor(c, car) {
    if (c.spec.role === 'percy') return c.spec.greeting
    let best = null
    let bestD = Infinity
    for (const s of game.progression.stamps) {
      if (s.stamped) continue
      const d = Math.hypot(s.district.position[0] - car.position.x, s.district.position[2] - car.position.z)
      if (d < bestD) {
        bestD = d
        best = s.district
      }
    }
    return best ? t('showcase.buddyHint', { place: best.name }) : t('showcase.buddyDone')
  }

  function bubble(c, car) {
    if (!overlayRoot) return
    if (!c) {
      if (speaking) {
        overlayRoot.hidden = true
        speaking = null
        spoken = ''
      }
      return
    }
    const line = lineFor(c, car)
    if (c !== speaking || line !== spoken) {
      speaking = c
      spoken = line
      nameEl.textContent = c.spec.name ?? ''
      nameEl.hidden = !c.spec.name
      textEl.textContent = line
      overlayRoot.style.setProperty('--speaker', c.spec.role === 'percy' ? seed.hq.color : ctx.colorOf(c.spec.district))
      overlayRoot.hidden = false
    }
    v.set(c.root.position.x, c.root.position.y + 2.35 * c.scale, c.root.position.z).project(camera)
    if (v.z > 1) {
      overlayRoot.style.visibility = 'hidden'
      return
    }
    overlayRoot.style.visibility = ''
    const x = (v.x * 0.5 + 0.5) * window.innerWidth
    const y = (-v.y * 0.5 + 0.5) * window.innerHeight
    overlayRoot.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`
  }

  return {
    name: 'mascots',
    districts: [...new Set(specs.map((s) => layout.mascots[s.id].district))],
    build(info) {
      for (const spec of specs) if (layout.mascots[spec.id].district === info.id) make(spec, info)
      // After a finished passport the family lives at HQ.
      if (game.store.state.finale) gather({ animate: false })
    },
    update(dt, car) {
      clock += dt
      const s = settings.showcase
      const calm = reducedMotion()
      let speaker = null
      let speakerD = Infinity
      for (const c of characters) {
        let y = 0
        let squash = calm ? 0 : Math.sin(clock * 2.4 + c.phase) * s.mascotSquash
        if (c.travel) {
          const tr = c.travel
          tr.time += dt
          const u = Math.min(Math.max(tr.time / tr.duration, 0), 1)
          c.root.position.lerpVectors(tr.from, tr.to, u)
          y = tr.height * 4 * u * (1 - u)
          if (u >= 1) c.travel = null
        } else if (c.hop) {
          const h = c.hop
          h.time += dt
          if (h.time >= 0) {
            const n = Math.floor(h.time / h.duration)
            if (n >= h.count) c.hop = null
            else {
              const u = (h.time % h.duration) / h.duration
              y = h.height * 4 * u * (1 - u)
              // Stretch in the air, squash on the landing.
              squash = u < 0.15 || u > 0.85 ? -0.12 : 0.1
            }
          }
        }
        c.root.position.y = y
        if (c.travel || c.hop || y > 0) c.rb.setNextKinematicTranslation(c.root.position)
        const visible = c.root.parent === ctx.group || c.info.staticGroup.visible
        if (visible) blobs.set(c.shadow, c.root.position, quat.identity())
        else blobs.hide(c.shadow)

        const dx = car.position.x - c.root.position.x
        const dz = car.position.z - c.root.position.z
        const d = Math.hypot(dx, dz)
        const target = d < s.mascotLookRadius ? Math.atan2(dx, dz) : c.homeYaw
        c.yaw = dampAngle(c.yaw, target, s.mascotTurnRate, dt)
        c.root.rotation.y = c.yaw
        if (c.body) c.body.scale.set(1 - squash / 2, 1 + squash, 1 - squash / 2)
        const greeting = c.greetUntil > clock
        const waving = d < s.mascotWaveRadius || greeting ? 1 : 0
        c.wave += (waving - c.wave) * (1 - Math.exp(-6 * dt))
        if (c.armR) c.armR.rotation.z = c.wave * (1.25 + (calm ? 0 : 0.45 * Math.sin(clock * 10 + c.phase)))
        if (c.armL) c.armL.rotation.z = calm ? 0 : -0.12 * Math.sin(clock * 2.4 + c.phase)

        writeBatches(c, visible)
        // A character just clicked speaks first, wherever the car is.
        const score = greeting ? -1 : d
        if (visible && (greeting || d < s.mascotTalkRadius) && score < speakerD) {
          speaker = c
          speakerD = score
        }
      }
      for (const batch of batches.values()) batch.mesh.instanceMatrix.needsUpdate = true
      bubble(quiet ? null : speaker, car)
    },
    get count() {
      return characters.length
    },
    greet,
    /** The character speaking now, by id (the nav test), or null. */
    get speaking() {
      return speaking?.spec.id ?? null
    },
    get characters() {
      return characters
    },
  }
}

const WHITE = new THREE.Color(1, 1, 1)

function dampAngle(from, to, rate, dt) {
  let delta = (to - from) % (Math.PI * 2)
  if (delta > Math.PI) delta -= Math.PI * 2
  if (delta < -Math.PI) delta += Math.PI * 2
  return from + delta * (1 - Math.exp(-rate * dt))
}


/**
 * The mascot's collider (V3): the convex hull of its gumdrop body as drawn,
 * in the body's own space (it was a capsule 0.3 m too wide and 0.3 m too
 * tall). Arms and held props stay out of it: they wave.
 */
function bodyHull(RAPIER, root, body, scale) {
  if (!body?.geometry) return RAPIER.ColliderDesc.capsule(0.4 * scale, 0.5 * scale).setTranslation(0, 0.9 * scale, 0)
  root.updateMatrixWorld(true)
  const local = new THREE.Matrix4().copy(root.matrixWorld).invert().multiply(body.matrixWorld)
  // Back into the rigid body's frame: the root's scale and turn, no translation.
  const toBody = new THREE.Matrix4().compose(new THREE.Vector3(), root.quaternion, root.scale).multiply(local)
  const pos = body.geometry.attributes.position
  const points = new Float32Array(pos.count * 3)
  const v = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(toBody)
    points.set([v.x, v.y, v.z], i * 3)
  }
  return RAPIER.ColliderDesc.convexHull(points) ?? RAPIER.ColliderDesc.capsule(0.4 * scale, 0.5 * scale).setTranslation(0, 0.9 * scale, 0)
}
