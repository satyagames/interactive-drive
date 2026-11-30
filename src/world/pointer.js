import * as THREE from 'three'

import { pointerBlocked, pointerBlockerRects } from '../camera/isoFollowCamera.js'
import { settings } from '../config.js'
import { t } from '../content/ui.js'
import { shadingUniforms } from '../render/shading/index.js'

/**
 * Mouse, tap and keyboard interaction with things in the world (doc 16 V7).
 *
 *   hover  the pointer over a target: cursor, a soft brighten of what is inside its box (one shared shading
 *          uniform: no pass, no draw), a tick (`pointer` event, type 'hover') and an HTML tooltip
 *   click  a press and release under `pan.dragThreshold` px and `pointer.clickMs` ms (the camera owns the
 *          drag/tap split and offers each tap here first): the target's `activate()`, the same thing driving in
 *          and pressing Enter does
 *   touch  tap = click; a still press of `pointer.longPressMs` shows the tooltip and never activates
 *   keys   `ui/pointables.js` lists the targets in view as buttons; focusing one shows it like a hover
 *
 * A target is registered by the system that owns the object (areas, exhibit hotspots, floor arrows, mascots):
 *
 *   { kind: 'open' | 'act' | 'go' | 'greet', name() -> string, activate(), hover?(on), enabled?() -> boolean, glow?,
 *     box: { x, y, z, hx, hy, hz, yaw } | () -> that }      (centre, half extents, yaw about +Y, game space)
 *
 * `glow` scales the brighten for that target (default 1): a box lying on the road lifts the asphalt too.
 *
 * Boxes are tested analytically (ray vs yawed box), so no mesh is raycast. The nearest box along the ray wins,
 * unless a fixed collider stands in front of it (one Rapier ray cast per pick): a pod behind a tower does not
 * light through it. Picking runs at most once a frame, and only when the pointer or the camera moved (or every
 * `REPICK` s, for targets that move by themselves).
 */
const REPICK = 0.1
/** How long the HUD's rectangles are trusted before they are read again, s. */
const BLOCK_AGE = 0.25

export function createPointer({ camera, canvas, world, RAPIER, events, tip, isEnabled = () => true, isDragging = () => false, isTouch = () => false, reducedMotion = () => false, props = null }) {
  const targets = []
  const raycaster = new THREE.Raycaster()
  const ndc = new THREE.Vector2()
  const origin = new THREE.Vector3()
  const dir = new THREE.Vector3()
  const centre = new THREE.Vector3()
  const lastCamera = new THREE.Matrix4()
  const rapierRay = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 })
  const solidOnly = RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC | RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC | RAPIER.QueryFilterFlags.EXCLUDE_SENSORS

  const mouse = { x: 0, y: 0, over: false, moved: false }
  const blockers = []
  let blockAge = Infinity
  const overHud = (x, y) => blockers.some((r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom)
  // Layout is read as little as possible (a read after the HUD wrote text forces a layout): the canvas rect on
  // resize, the HUD blockers when the mouse moves or every BLOCK_AGE s.
  let canvasRect = canvas.getBoundingClientRect()
  const onResize = () => {
    canvasRect = canvas.getBoundingClientRect()
    blockAge = Infinity
  }
  window.addEventListener('resize', onResize)
  let pointing = false
  let tipFor = null
  let tipKey = 0
  let tipLine = ''
  /** A touch press being watched for a long press: { id, x, y, time, target, shown }. */
  let press = null
  let hovered = null
  let focused = null
  let shown = null
  let amount = 0
  let glowNow = 1
  let sincePick = 0
  let enabledNow = false
  const stats = { picks: 0, lastPickMs: 0, maxPickMs: 0, hoverAt: 0, activations: 0, last: null }

  const boxOf = (target) => (typeof target.box === 'function' ? target.box() : target.box)

  // ---- picking ------------------------------------------------------------------------------

  /** Ray (origin, dir: unit) vs a yawed box: the entry distance, or Infinity. */
  function hitBox(box) {
    const c = Math.cos(box.yaw ?? 0)
    const s = Math.sin(box.yaw ?? 0)
    const dx = origin.x - box.x
    const dy = origin.y - box.y
    const dz = origin.z - box.z
    // Into the box's frame (the inverse of its yaw), as the shader does.
    const o = [c * dx - s * dz, dy, s * dx + c * dz]
    const d = [c * dir.x - s * dir.z, dir.y, s * dir.x + c * dir.z]
    const h = [box.hx, box.hy, box.hz]
    let near = -Infinity
    let far = Infinity
    for (let i = 0; i < 3; i++) {
      if (Math.abs(d[i]) < 1e-9) {
        if (Math.abs(o[i]) > h[i]) return Infinity
        continue
      }
      let t1 = (-h[i] - o[i]) / d[i]
      let t2 = (h[i] - o[i]) / d[i]
      if (t1 > t2) [t1, t2] = [t2, t1]
      if (t1 > near) near = t1
      if (t2 < far) far = t2
      if (near > far) return Infinity
    }
    return far < 0 ? Infinity : Math.max(near, 0)
  }

  function rayAt(clientX, clientY) {
    const rect = canvasRect
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1)
    camera.updateMatrixWorld()
    raycaster.setFromCamera(ndc, camera)
    origin.copy(raycaster.ray.origin)
    dir.copy(raycaster.ray.direction)
  }

  /** True when a fixed collider stands between the camera and `distance` along the current ray. */
  function occluded(distance) {
    if (!world || distance <= 0.1) return false
    rapierRay.origin.x = origin.x
    rapierRay.origin.y = origin.y
    rapierRay.origin.z = origin.z
    rapierRay.dir.x = dir.x
    rapierRay.dir.y = dir.y
    rapierRay.dir.z = dir.z
    const hit = world.castRay(rapierRay, distance - 0.05, true, solidOnly)
    return Boolean(hit)
  }

  function live(target) {
    return !target.enabled || target.enabled()
  }

  /** The target under client point x, y, or null. */
  function pick(clientX, clientY) {
    const start = performance.now()
    rayAt(clientX, clientY)
    const max = settings.pointer.maxDistance
    let best = null
    let bestT = Infinity
    for (const target of targets) {
      if (!live(target)) continue
      const box = boxOf(target)
      if (!box) continue
      if (camera.position.distanceToSquared(centre.set(box.x, box.y, box.z)) > max * max) continue
      const tHit = hitBox(box)
      if (tHit < bestT) {
        bestT = tHit
        best = target
      }
    }
    if (best && occluded(bestT)) best = null
    const ms = performance.now() - start
    stats.picks++
    stats.lastPickMs = ms
    stats.maxPickMs = Math.max(stats.maxPickMs, ms)
    return best
  }

  // ---- what each kind says ------------------------------------------------------------------------

  const KEYS = {
    open: ['pointer.open', 'pointer.tapOpen', 'label'],
    act: ['pointer.act', 'pointer.tapAct', 'action'],
    go: ['pointer.go', 'pointer.tapGo', 'place'],
    greet: ['pointer.greet', 'pointer.tapGreet', 'name'],
  }

  /** The tooltip line: "Click to open Pursuit Wins" (or "Tap to ..." for a touch press). */
  function tipText(target, touch) {
    const [click, tap, field] = KEYS[target.kind] ?? KEYS.open
    return t(touch ? tap : click, { [field]: target.name() })
  }

  // ---- events -------------------------------------------------------------------------------------

  const onMove = (event) => {
    if (event.pointerType === 'touch') {
      if (press && event.pointerId === press.id &&
          Math.hypot(event.clientX - press.x, event.clientY - press.y) > settings.isoCamera.pan.dragThreshold) press = null
      return
    }
    mouse.x = event.clientX
    mouse.y = event.clientY
    mouse.over = true
    mouse.moved = true
  }
  const onLeave = (event) => {
    if (event.pointerType !== 'touch') mouse.over = false
    blockAge = Infinity
  }
  const touches = new Set()
  const onDown = (event) => {
    if (event.pointerType !== 'touch') return
    touches.add(event.pointerId)
    // A second finger is a pinch, never a long press.
    if (touches.size > 1 || pointerBlocked(event.clientX, event.clientY)) {
      press = null
      return
    }
    press = { id: event.pointerId, x: event.clientX, y: event.clientY, time: performance.now(), target: null, shown: false }
  }
  const onUp = (event) => {
    if (event.pointerType !== 'touch') return
    touches.delete(event.pointerId)
    if (press && event.pointerId === press.id) press = null
  }
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerleave', onLeave)
  canvas.addEventListener('pointerdown', onDown)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onUp)

  // ---- acting -------------------------------------------------------------------------------------

  function activate(target) {
    if (!target || !live(target)) return false
    events?.emit('pointer', { type: 'click', kind: target.kind })
    stats.activations++
    stats.last = target
    target.activate()
    return true
  }

  /** Optional (`pointer.nudge`): a small impulse to a light dynamic prop under the click. */
  function nudge(clientX, clientY) {
    const n = settings.pointer.nudge
    if (!n.enabled || !world || !props) return false
    rayAt(clientX, clientY)
    rapierRay.origin.x = origin.x
    rapierRay.origin.y = origin.y
    rapierRay.origin.z = origin.z
    rapierRay.dir.x = dir.x
    rapierRay.dir.y = dir.y
    rapierRay.dir.z = dir.z
    const hit = world.castRay(rapierRay, settings.pointer.maxDistance, true, RAPIER.QueryFilterFlags.ONLY_DYNAMIC)
    const body = hit?.collider.parent()
    if (!body || !props.props.some((p) => p.body === body) || body.mass() > n.maxMass) return false
    const k = n.impulse * Math.max(body.mass(), 1)
    body.applyImpulse({ x: dir.x * k, y: Math.max(dir.y * k, 0) + k * 0.35, z: dir.z * k }, true)
    events?.emit('pointer', { type: 'nudge' })
    return true
  }

  /** The camera offers each click or tap here (cameraRig.onTap); true = it hit something. */
  function tap(event, heldMs) {
    if (!settings.pointer.enabled || !enabledNow || heldMs > settings.pointer.clickMs) return false
    const target = pick(event.clientX, event.clientY)
    if (target) return activate(target)
    return nudge(event.clientX, event.clientY)
  }

  // ---- per frame ----------------------------------------------------------------------------------

  const tipAt = new THREE.Vector3()
  /** A target's tooltip point on screen (its box's top centre), or null when off screen. */
  function screenOf(target, out = {}) {
    const box = boxOf(target)
    if (!box) return null
    tipAt.set(box.x, box.y + box.hy, box.z).project(camera)
    if (tipAt.z > 1 || Math.abs(tipAt.x) > 1 || Math.abs(tipAt.y) > 1) return null
    const rect = canvasRect
    out.x = rect.left + (tipAt.x * 0.5 + 0.5) * rect.width
    out.y = rect.top + (-tipAt.y * 0.5 + 0.5) * rect.height
    return out
  }

  function setShown(next) {
    if (next === shown) return
    shown?.hover?.(false)
    shown = next
    shown?.hover?.(true)
    if (shown) {
      stats.hoverAt = performance.now()
      events?.emit('pointer', { type: 'hover', kind: shown.kind })
    }
  }

  const where = {}
  function update(dt) {
    enabledNow = settings.pointer.enabled && isEnabled()
    sincePick += dt
    blockAge += dt
    if (!enabledNow) {
      hovered = null
      press = null
    } else {
      // The mouse: picked when it or the camera moved, or now and then for moving targets.
      const cameraMoved = !lastCamera.equals(camera.matrixWorld)
      if (mouse.over && !isDragging()) {
        // The HUD's rectangles, re-read a few times a second (it moves rarely), not on every mouse move.
        if (blockAge >= BLOCK_AGE) {
          pointerBlockerRects(blockers)
          blockAge = 0
        }
        if (mouse.moved || cameraMoved || sincePick >= REPICK) {
          hovered = overHud(mouse.x, mouse.y) ? null : pick(mouse.x, mouse.y)
          mouse.moved = false
          sincePick = 0
        }
      } else {
        hovered = null
      }
      lastCamera.copy(camera.matrixWorld)
      // A touch held still: the tooltip, once.
      if (press && !press.shown && performance.now() - press.time >= settings.pointer.longPressMs) {
        press.shown = true
        press.target = pick(press.x, press.y)
      }
    }
    const pressed = press?.shown ? press.target : null
    setShown(enabledNow ? (focused ?? pressed ?? hovered) : null)

    const nowPointing = Boolean(hovered) && !isDragging()
    if (nowPointing !== pointing) {
      pointing = nowPointing
      canvas.classList.toggle('is-pointing', pointing)
    }

    // The brighten: eased in and out (instant under reduced motion).
    const goal = shown ? settings.pointer.brighten : 0
    const fade = settings.pointer.fade
    amount = reducedMotion() || fade <= 0 ? goal : amount + Math.sign(goal - amount) * Math.min(Math.abs(goal - amount), (dt / fade) * settings.pointer.brighten)
    const u = shadingUniforms
    if (shown) {
      const box = boxOf(shown)
      if (box) {
        u.uHoverBox.value.set(box.x, box.y, box.z, box.yaw ?? 0)
        glowNow = shown.glow ?? 1
        u.uHoverSize.value.set(box.hx, box.hy, box.hz, amount * glowNow)
      }
    } else {
      // Fading out where the last one was.
      u.uHoverSize.value.w = amount * glowNow
    }

    // The tooltip: by the cursor for the mouse, above the object for a touch press or keyboard focus.
    if (!tip) return
    if (!shown) {
      tip.hide()
      return
    }
    const touch = shown === pressed
    const byCursor = shown === hovered && !focused && !touch
    const tapWords = !byCursor && (touch || isTouch())
    // The line is formatted when the target (or the wording) changes, not every frame.
    const key = tapWords ? 1 : 0
    if (tipFor !== shown || tipKey !== key) {
      tipFor = shown
      tipKey = key
      tipLine = tipText(shown, tapWords)
    }
    if (byCursor) tip.show(tipLine, mouse.x, mouse.y, { cursor: true })
    else if (screenOf(shown, where)) tip.show(tipLine, where.x, where.y, { cursor: false })
    else tip.hide()
  }

  return {
    add(target) {
      targets.push(target)
      return target
    },
    remove(target) {
      const i = targets.indexOf(target)
      if (i >= 0) targets.splice(i, 1)
      if (shown === target) setShown(null)
    },
    update,
    tap,
    activate,
    pick,
    tipText,
    /** Something over the canvas opened, closed or moved (a panel): re-read the HUD's rectangles next frame. */
    invalidateLayout() {
      blockAge = Infinity
    },
    /** Keyboard focus (the pointables list): shown like a hover while set. */
    focus(target) {
      focused = target
    },
    /**
     * The targets in view now, nearest-first capped at `max`, then left to right: [{ target, x, y }]. Each is
     * on screen, within `maxDistance` and not behind a fixed collider (`ui/pointables.js`, the nav test).
     */
    inView(max = settings.pointer.listMax) {
      if (!enabledNow) return []
      const out = []
      const maxD = settings.pointer.maxDistance
      for (const target of targets) {
        if (!live(target)) continue
        const box = boxOf(target)
        if (!box) continue
        const d = camera.position.distanceTo(centre.set(box.x, box.y, box.z))
        if (d > maxD) continue
        const at = screenOf(target, {})
        if (!at) continue
        out.push({ target, x: at.x, y: at.y, d })
      }
      out.sort((a, b) => a.d - b.d)
      const kept = []
      for (const entry of out) {
        if (kept.length >= max) break
        // Seen from the camera: nothing fixed in front of the box's centre.
        origin.copy(camera.position)
        const box = boxOf(entry.target)
        dir.set(box.x - origin.x, box.y - origin.y, box.z - origin.z)
        const length = dir.length()
        dir.divideScalar(length)
        const enter = hitBox(box)
        if (occluded(Math.min(enter, length))) continue
        kept.push(entry)
      }
      return kept.sort((a, b) => a.x - b.x)
    },
    screenOf,
    get hovered() {
      return shown
    },
    get count() {
      return targets.length
    },
    /** Every registered target (the nav test). */
    get targets() {
      return targets
    },
    /** The tooltip's text now ('' when hidden). */
    get tipShown() {
      return tip?.text ?? ''
    },
    get enabled() {
      return enabledNow
    },
    stats,
    dispose() {
      window.removeEventListener('resize', onResize)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerleave', onLeave)
      canvas.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    },
  }
}
