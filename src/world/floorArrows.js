import { rebuild } from '../config.js'
import { t } from '../content/ui.js'
import { signName } from '../showcase/labels.js'

/**
 * The V5 floor arrows at the Deadline Loop as click targets (doc 16 V7): each points down a spoke at a pillar or
 * the RFP Gate, so a click looks there (the view glides over and the Back to car chip appears), as a click on the
 * minimap does. The arrows themselves are baked into the base (blender/scripts/gen_base.py); their places follow
 * from the content seed the same way the generator finds them: one per district on a 60 deg spoke.
 */
export function addFloorArrowTargets({ pointer, seed, cameraRig, announce }) {
  const a = rebuild.floorArrows
  const mid = (a.from + a.to) / 2
  const added = []
  for (const d of [...seed.pillars, seed.rfpGate]) {
    const [x, , z] = d.position
    const angle = ((Math.round((Math.atan2(x, -z) * 180) / Math.PI) % 360) + 360) % 360
    if (angle % 60 !== 0) continue
    const rad = (angle * Math.PI) / 180
    const place = signName(d.name)
    added.push(pointer.add({
      kind: 'go',
      id: `arrow:${d.id}`,
      // The box lies on the road: a softer lift, so the asphalt under the paint does not turn into a grey slab.
      glow: 0.45,
      name: () => place,
      // Local +Z runs along the spoke (yaw = pi - angle), from the chevron out past the name.
      box: { x: mid * Math.sin(rad), y: a.height / 2, z: -mid * Math.cos(rad), hx: a.halfAcross, hy: a.height / 2, hz: (a.to - a.from) / 2, yaw: Math.PI - rad },
      activate() {
        cameraRig.panTo(x, z)
        announce(t('pointer.lookAt', { place }))
      },
    }))
  }
  return added
}
