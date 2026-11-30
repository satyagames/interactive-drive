import { rebuild, settings } from '../config.js'
import { t } from '../content/ui.js'

/**
 * Exhibit hotspots: "drive up to it, press Enter". The station areas own the
 * Enter key while you stand in one; anywhere else, the hotspot nearest the
 * car (within its own reach) is active, the HUD hint reads "Enter: open
 * <label>", screen readers hear it once, and Enter (or the touch ↵ button)
 * opens it.
 *
 * A hotspot is `{ test(car) -> { score, item } | null, label(item), open(item), highlight?(item | null),
 * anchor?(item) -> { x, z, size?, yaw? } }`: one test covers a whole gallery
 * (Memory Lane picks its nearest frame, the newsstand the cover facing you),
 * so `item` says which. `anchor` is where the active hotspot's fence and
 * ENTER label go (`world/areaMarkers.js`); a `near()` test supplies its own.
 * A hotspot that does something other than open a card gives `action(item)`:
 * the words after "Press Enter to" (the reset pads: "rebuild the wall").
 *
 * Reach is the drawn fence (doc 16 V3): a hotspot is live while the car's
 * footprint touches its anchor square, the same square `areaMarkers` draws.
 * A test only names the candidate (`score`, `item`) within
 * `settings.showcase.hotspotSearch`; `inReach()` decides.
 *
 * `near(position, size)` is the test for a single point, with a fence `size`
 * m square (default `settings.areas.fence.hotspotSize`).
 *
 * Mouse and keyboard (doc 16 V7, `world/pointer.js`): a spot that can be clicked gives
 * `targets() -> [{ item, box }]` (one per board, frame, cover or arm; `box` as in pointer.js) or a single
 * `box` for the whole exhibit. A click calls `open(item)`, as Enter does; hover lights the item through
 * `highlight`, which then shows the hovered item, else the one the car is at.
 */
const MARKER = 'hotspot'

export function createHotspots({ announce, markers = null, pointer = null, isShown = () => true }) {
  const spots = []
  let active = null
  let pressed = false
  /** The item under the mouse or keyboard focus: { spot, item }. */
  let hovered = null

  function light(spot) {
    if (!spot?.highlight) return
    const item = hovered?.spot === spot ? hovered.item : active?.spot === spot ? active.item : null
    spot.highlight(item)
  }

  function register(spot) {
    if (!pointer) return
    const list = spot.targets?.() ?? (spot.box ? [{ item: 0, box: spot.box }] : [])
    const district = spot.district ?? null
    list.forEach(({ item, box }, index) => {
      const target = { spot, item }
      pointer.add({
        kind: spot.action ? 'act' : 'open',
        id: `hotspot:${spots.length - 1}:${index}`,
        tag: spot.tag ?? null,
        name: () => (spot.action ? spot.action(item) : spot.label(item)),
        box,
        enabled: () => !district || isShown(district),
        activate: () => spot.open(item),
        hover(on) {
          const before = hovered?.spot
          hovered = on ? target : hovered === target ? null : hovered
          light(spot)
          if (before && before !== spot) light(before)
        },
      })
    })
  }

  function mark(spot, item) {
    if (!markers) return
    const at = spot ? (spot.anchor?.(item) ?? spot.test.anchor ?? null) : null
    if (!at) {
      markers.clear(MARKER)
      return
    }
    const size = at.size ?? settings.areas.fence.hotspotSize
    markers.set(MARKER, { x: at.x, z: at.z, yaw: at.yaw ?? 0, sizeX: size, sizeZ: size, color: at.color })
    markers.key(MARKER, true)
  }

  function setActive(spot, item) {
    if (active && active.spot === spot && active.item === item) return
    mark(spot, item)
    const before = active?.spot
    active = spot ? { spot, item } : null
    if (before && before !== spot) light(before)
    if (active) {
      light(spot)
      const action = active.spot.action?.(item)
      announce(action ? t('showcase.actionAnnounce', { action }) : t('showcase.hotspotAnnounce', { label: active.spot.label(item) }))
    }
  }

  return {
    add(spot) {
      spots.push(spot)
      register(spot)
      return spot
    },
    /**
     * Per frame. `blocked`: a station area is active (it has Enter).
     * `interact()` consumes a pending Enter press, if any.
     */
    update(car, { interact, blocked }) {
      let best = null
      let bestItem = null
      let bestScore = Infinity
      if (!blocked) {
        for (const spot of spots) {
          const hit = spot.test(car)
          if (hit && hit.score < bestScore && inReach(car, spot.anchor?.(hit.item) ?? spot.test.anchor)) {
            best = spot
            bestItem = hit.item
            bestScore = hit.score
          }
        }
      }
      setActive(best, bestItem)
      const press = active && (pressed || interact())
      pressed = false
      if (press) active.spot.open(active.item)
    },
    /** Debug (the badge test): act as if Enter were pressed on the next update. */
    press() {
      pressed = true
    },
    /** `{ label, action }` of the hotspot in reach, or null. `action` is null for one that opens a card. */
    get active() {
      return active ? { label: active.spot.label(active.item), action: active.spot.action?.(active.item) ?? null } : null
    },
    get count() {
      return spots.length
    },
  }
}

/** Hotspot test for one point on the floor, with a fence `size` m square. */
export function near(position, size = settings.areas.fence.hotspotSize) {
  const test = (car) => {
    const d = Math.hypot(car.position.x - position.x, car.position.z - position.z)
    return d <= settings.showcase.hotspotSearch ? { score: d, item: 0 } : null
  }
  test.anchor = { x: position.x, z: position.z, size }
  return test
}

/**
 * Does the car's footprint (its chassis box seen from above) touch the
 * anchor's square? A separating-axis test of two rectangles on the floor.
 */
export function inReach(car, anchor) {
  if (!anchor) return false
  const s = rebuild.worldScale
  const hw = (rebuild.arcade.chassis.width * s) / 2
  const hl = (rebuild.arcade.chassis.depth * s) / 2
  const half = (anchor.size ?? settings.areas.fence.hotspotSize) / 2
  const q = car.quaternion
  // The car's heading on the floor (local -Z forward), then its right.
  const fx = -2 * (q.x * q.z + q.w * q.y)
  const fz = -(1 - 2 * (q.x * q.x + q.y * q.y))
  const fl = Math.hypot(fx, fz) || 1
  const car2 = { c: [car.position.x, car.position.z], u: [[fx / fl, fz / fl], [-fz / fl, fx / fl]], h: [hl, hw] }
  const yaw = anchor.yaw ?? 0
  const sq = { c: [anchor.x, anchor.z], u: [[Math.cos(yaw), -Math.sin(yaw)], [Math.sin(yaw), Math.cos(yaw)]], h: [half, half] }
  const d = [car2.c[0] - sq.c[0], car2.c[1] - sq.c[1]]
  for (const axis of [...car2.u, ...sq.u]) {
    const ra = car2.h[0] * Math.abs(dot(car2.u[0], axis)) + car2.h[1] * Math.abs(dot(car2.u[1], axis))
    const rb = sq.h[0] * Math.abs(dot(sq.u[0], axis)) + sq.h[1] * Math.abs(dot(sq.u[1], axis))
    if (Math.abs(dot(d, axis)) > ra + rb) return false
  }
  return true
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1]
