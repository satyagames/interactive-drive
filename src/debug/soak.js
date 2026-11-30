import * as THREE from 'three'

/**
 * Development only (`__proto.soak()`, `npm run verify`; doc 15 F3): ten game-minutes of play, stepped as fast as
 * the machine allows, to catch leaks. The real loop runs 36,000 frames at 60 Hz, drawing every one, while the car
 * goes round every district (so they stream in and reveal), drives a few seconds in each, opens and closes one of its
 * station panels, opens and closes the menu now and then, and takes one respawn.
 *
 * `renderer.info.memory` (geometries, textures) and the JS heap after a forced GC (`window.gc`, with Chrome's
 * `--js-flags=--expose-gc`; otherwise null) are read after a warm-up lap and at the end; the growth is what verify
 * gates. `leak: true` adds one undisposed geometry per stop (to prove the check catches a leak).
 *
 * Returns { frames, seconds, warm: {...}, end: {...}, growth: { geometries, textures, heapMB } }.
 */
export async function runSoak({ loop, vehicle, gameWorld, renderer, scene, stationPanel, content, menu, seed, frames = 36000, leak = false }) {
  const dt = 1 / 60
  loop.stop()
  await gameWorld.streamRest()
  const stops = [seed.rfpGate, seed.hq, ...seed.territories, ...seed.pillars].map((d) => ({
    id: d.id,
    x: d.position[0],
    z: d.position[2],
    station: d.stations?.[0]?.id ?? null,
  }))
  const perStop = 300   // five seconds in each place
  const lap = stops.length * perStop
  const home = { position: vehicle.position.clone().setY(0.6), quaternion: vehicle.quaternion.clone() }
  const leaked = []

  const read = () => {
    window.gc?.()
    const m = renderer.info.memory
    const heap = performance.memory ? performance.memory.usedJSHeapSize / 1048576 : null
    return { geometries: m.geometries, textures: m.textures, heapMB: heap === null ? null : Math.round(heap * 10) / 10 }
  }

  /** Put the car a little short of a place, pointing at it, moving at a steady speed. */
  function arrive(stop) {
    const yaw = Math.atan2(-stop.x, -stop.z)   // facing the place from the arena centre side
    const back = 22
    const len = Math.hypot(stop.x, stop.z) || 1
    const x = stop.x - (stop.x / len) * back
    const z = stop.z - (stop.z / len) * back
    vehicle.body.setTranslation({ x, y: 0.6, z }, true)
    vehicle.body.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, true)
    vehicle.body.setLinvel({ x: (stop.x / len) * 8, y: 0, z: (stop.z / len) * 8 }, true)
    vehicle.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
  }

  const t0 = performance.now()
  let warm = null
  let respawned = false
  for (let f = 0; f < frames; f++) {
    const k = f % lap
    const stop = stops[Math.floor(k / perStop)]
    const inStop = k % perStop
    if (inStop === 0) {
      arrive(stop)
      if (leak) {
        const g = new THREE.BoxGeometry(0.01, 0.01, 0.01)
        const mesh = new THREE.Mesh(g)
        mesh.position.set(stop.x, -5, stop.z)
        scene.add(mesh)
        leaked.push(mesh)
      }
    }
    if (inStop === 90 && stop.station) {
      const node = content.get(stop.station)
      if (node) stationPanel.show(node)
    }
    if (inStop === 200 && stationPanel.isOpen) stationPanel.hide()
    if (inStop === 240 && Math.floor(k / perStop) % 5 === 0) menu.show()
    if (inStop === 260 && menu.isOpen) menu.hide()
    if (!respawned && f === Math.floor(frames / 2)) {
      vehicle.respawn(home)
      respawned = true
    }
    loop.step(dt)
    if (f === lap - 1) warm = read()
    // Keep the page responsive (and the CDP connection alive) on long runs.
    if (f % 600 === 599) await new Promise((r) => setTimeout(r, 0))
  }
  const end = read()
  if (stationPanel.isOpen) stationPanel.hide()
  if (menu.isOpen) menu.hide()
  for (const mesh of leaked) {
    scene.remove(mesh)
    mesh.geometry.dispose()
  }
  vehicle.respawn(home)
  loop.start()
  warm ??= end
  return {
    frames,
    seconds: Math.round((performance.now() - t0) / 100) / 10,
    gameMinutes: Math.round((frames * dt) / 6) / 10,
    warm,
    end,
    growth: {
      geometries: end.geometries - warm.geometries,
      textures: end.textures - warm.textures,
      heapMB: end.heapMB === null || warm.heapMB === null ? null : Math.round((end.heapMB - warm.heapMB) * 10) / 10,
    },
  }
}
