// node title-occlusion.mjs [label]  -> ../data/title-occlusion-<label>.json
// V8 finding: how much of each district's floor title a fixed collider (a pod, the landmark) hides from the camera.
// 21 x 5 points over each title's plate (9 m wide, centred where blender/scripts/gen_district.py puts it, turned to
// the camera azimuth); from each, a Rapier ray towards the camera (default pitch); hidden = it hits a fixed collider.
// The fixed camera never orbits, so this does not depend on where the car is.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { open } from './cdp.mjs'
const SCR = fileURLToPath(new URL('.', import.meta.url))
const label = process.argv[2] ?? 'run'
const page = await open(`${process.env.BASE ?? 'http://localhost:5174'}/?opening=short`)
await page.waitFor(`!!document.querySelector('.start__button') && !document.querySelector('.start__button').hidden`, 120000)
await page.evaluate(`document.querySelector('.start__button').click(), true`)
await page.waitFor(`window.__proto?.opening?.live === true`, 30000)
await page.evaluate(`window.__proto.gameWorld.streamRest().then(() => true)`, 120000)
await new Promise((r) => setTimeout(r, 1500))
const seed = JSON.parse(readFileSync(`${SCR}/../../../../../content/arena.seed.json`, 'utf8'))
const titles = [...seed.territories.map((d) => [d.id, d.position, 15]), ...seed.pillars.map((d) => [d.id, d.position, 18])]
const out = await page.evaluate(`(() => {
  const P = window.__proto, R = P.RAPIER, s = P.settings.isoCamera
  const az = s.azimuth * Math.PI / 180, pitch = s.pitch * Math.PI / 180
  const dir = { x: Math.cos(pitch) * Math.sin(az), y: Math.sin(pitch), z: Math.cos(pitch) * Math.cos(az) }
  const right = { x: Math.cos(az), z: -Math.sin(az) }, toCam = { x: Math.sin(az), z: Math.cos(az) }
  const ray = new R.Ray({ x: 0, y: 0, z: 0 }, dir)
  const flags = R.QueryFilterFlags.EXCLUDE_DYNAMIC | R.QueryFilterFlags.EXCLUDE_KINEMATIC | R.QueryFilterFlags.EXCLUDE_SENSORS
  const res = {}
  for (const [id, pos, radius] of ${JSON.stringify(titles)}) {
    const [x, , z] = pos
    const yaw = Math.atan2(x, z), c = Math.cos(yaw), sn = Math.sin(yaw)
    const lz = -radius + 5
    const cx = x + lz * sn, cz = z + lz * c   // frame.toWorld(0, lz)
    let hidden = 0, total = 0
    for (let i = 0; i <= 20; i++) for (let j = 0; j <= 4; j++) {
      const u = -4.5 + 9 * i / 20, v = -1.4 + 2.8 * j / 4
      ray.origin = { x: cx + right.x * u + toCam.x * v, y: 0.12, z: cz + right.z * u + toCam.z * v }
      total++
      const hit = P.world.castRay(ray, 60, true, flags)
      if (hit) hidden++
    }
    res[id] = Math.round(hidden / total * 100) / 100
  }
  return res
})()`)
writeFileSync(`${SCR}/../data/title-occlusion-${label}.json`, JSON.stringify(out, null, 1))
console.log(JSON.stringify(out))
page.close()
process.exit(0)
