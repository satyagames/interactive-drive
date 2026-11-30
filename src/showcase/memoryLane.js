import * as THREE from 'three'

import { settings } from '../config.js'
import { t } from '../content/ui.js'
import { createBuilder } from './builder.js'
import { createBoardReveal } from './boardReveal.js'
import { createAtlas, createAtlasMaterial, createLabelQuads, quadMatrix, roundRect, viewYaw } from './labels.js'

/**
 * Culture Commons: Memory Lane (doc 10 §2.6). One photo frame per album in
 * `exhibits.memoryLane.albums` (27 from the 2D site), standing on a curved
 * gallery rail round the plaza, oldest... in the site's own order.
 *
 * Each frame starts as a title card (album, date, place, photo count)
 * painted on a canvas atlas; once the car comes within
 * `settings.showcase.streamRadius` of the lane, the albums that have a
 * highlight photo stream in and are painted over their cards -- nothing is
 * fetched before that. Drive along the lane: the frame nearest you lights
 * up and Enter opens its album card (title, when and where, the photo),
 * which counts towards "Memory Maker".
 *
 * Draw calls: the rail and frames (merged), the pictures (one instanced mesh).
 */
export function createMemoryLane(ctx) {
  const data = ctx.exhibits?.memoryLane
  if (!data?.albums?.length) return null
  const L = ctx.layout.memoryLane
  const albums = data.albums
  const colour = ctx.colorOf(data.district)

  let atlas = null
  let pictures = null
  let frames = []
  let streamed = false
  let lane = null
  let reveal = null
  const white = new THREE.Color(1, 1, 1)
  const glow = new THREE.Color(1.9, 1.9, 1.9)

  function card(index) {
    const album = albums[index]
    atlas.draw(index, (g, w, h) => {
      const grad = g.createLinearGradient(0, 0, w, h)
      grad.addColorStop(0, colour)
      grad.addColorStop(1, '#7F5BA6')
      g.fillStyle = grad
      g.fillRect(0, 0, w, h)
      g.fillStyle = 'rgba(255,255,255,0.92)'
      roundRect(g, 14, 14, w - 28, h - 28, 14)
      g.fill()
      // V5: no text on the card (its title would be ~2 px at default zoom; the album panel has it): a picture glyph.
      g.fillStyle = colour
      g.beginPath()
      g.moveTo(w * 0.22, h * 0.72)
      g.lineTo(w * 0.42, h * 0.44)
      g.lineTo(w * 0.56, h * 0.6)
      g.lineTo(w * 0.66, h * 0.5)
      g.lineTo(w * 0.8, h * 0.72)
      g.closePath()
      g.fill()
      g.beginPath()
      g.arc(w * 0.68, h * 0.3, w * 0.07, 0, Math.PI * 2)
      g.fill()
    })
  }

  function photo(index, image) {
    const album = albums[index]
    atlas.draw(index, (g, w, h) => {
      // Cover-fit the photo, then a caption strip.
      const s = Math.max(w / image.width, h / image.height)
      const iw = image.width * s
      const ih = image.height * s
      g.drawImage(image, (w - iw) / 2, (h - ih) / 2, iw, ih)   // V5: no caption (the album panel names it)
    })
  }

  /** Load the highlight photos (once, when the car first comes near). */
  function stream() {
    streamed = true
    albums.forEach((album, i) => {
      if (!album.image) return
      const image = new Image()
      image.decoding = 'async'
      image.onload = () => photo(i, image)
      image.onerror = () => console.warn(`[showcase] Memory Lane: ${album.image} failed to load`)
      image.src = album.image
    })
  }

  function build(info) {
    const frame = ctx.frames.get(data.district)
    const count = albums.length
    // One extra row for the lane's title (V5), so it shares the pictures' texture and draw.
    const pictureRows = Math.ceil(count / 6)
    atlas = createAtlas({ cols: 6, rows: pictureRows + 1, cellWidth: 256, cellHeight: 256 })
    for (let i = 0; i < count; i++) card(i)
    const title = atlas.drawStrip(pictureRows, data.title.split('·').pop().trim(), { bg: '#1A1A1A', fg: '#FFFFFF' })

    const b = createBuilder({ world: ctx.world, RAPIER: ctx.RAPIER, renderAssets: ctx.renderAssets, name: 'culture:memory-lane' })
    const items = []
    const size = L.frame
    const y = L.lift + size / 2
    const step = count > 1 ? (L.to - L.from) / (count - 1) : 0
    for (let i = 0; i < count; i++) {
      const a = ((L.from + step * i) * Math.PI) / 180
      const lx = L.radius * Math.sin(a)
      const lz = -L.radius * Math.cos(a)
      const p = frame.toWorld(lx, lz)
      // Facing the plaza centre.
      const yaw = frame.yaw((-a * 180) / Math.PI)
      // V3: the frame and its post collide (the car used to drive through them).
      b.box('ivory', '#FFFFFF', [p.x, y, p.z], [size + 0.14, size + 0.14, 0.1], yaw, { collide: true })
      b.box('ivory', colour, [p.x, L.lift / 2, p.z], [0.12, L.lift, 0.12], yaw, { collide: true })
      for (const face of [0, 1]) {
        const fy = yaw + face * Math.PI
        const n = { x: Math.sin(fy), z: Math.cos(fy) }
        items.push({
          matrix: new THREE.Matrix4().compose(
            new THREE.Vector3(p.x + n.x * 0.056, y, p.z + n.z * 0.056),
            new THREE.Quaternion().setFromAxisAngle(UP, fy),
            new THREE.Vector3(size, size, 1),
          ),
          rect: atlas.cell(i).rect,
          color: white,
        })
      }
      const top = y + size / 2 + 0.07
      frames.push({ position: new THREE.Vector3(p.x, 0, p.z), index: i, box: { x: p.x, y: top / 2, z: p.z, hx: (size + 0.14) / 2, hy: top / 2, hz: 0.2, yaw } })
    }
    // The lane's title: one standing sign above the middle frame, facing the camera (V5 sign kit c).
    {
      const mid = ((L.from + L.to) / 2) * (Math.PI / 180)
      const p = frame.toWorld((L.radius + 1.2) * Math.sin(mid), -(L.radius + 1.2) * Math.cos(mid))
      const bottom = L.lift + size + 0.4
      const vy = viewYaw()
      for (const side of [-1, 1]) {   // two posts carry it
        const u = side * (title.width / 2 - 0.3)
        b.box('ivory', '#FFFFFF', [p.x + Math.cos(vy) * u - Math.sin(vy) * 0.08, bottom / 2, p.z - Math.sin(vy) * u - Math.cos(vy) * 0.08], [0.12, bottom, 0.12], vy, { collide: true })
      }
      items.push({
        matrix: quadMatrix(p.x, bottom + title.height / 2, p.z, vy, title.width, title.height),
        rect: title.rect,
        color: white,
        role: 'title',
      })
    }
    // The gallery rail: a low curved kerb under the frames (one collider per segment).
    for (let i = 0; i < count - 1; i++) {
      const a0 = ((L.from + step * i) * Math.PI) / 180
      const a1 = ((L.from + step * (i + 1)) * Math.PI) / 180
      const am = (a0 + a1) / 2
      const r = L.radius
      const p = frame.toWorld(r * Math.sin(am), -r * Math.cos(am))
      const len = 2 * r * Math.sin(Math.abs(a1 - a0) / 2) + 0.02
      b.box('ivory', colour, [p.x, 0.15, p.z], [len, 0.3, 0.4], frame.yaw((-am * 180) / Math.PI), { collide: true })
    }
    for (const mesh of b.finish()) info.staticGroup.add(mesh)
    // The pictures fade in from blank cards as the car comes up the lane.
    const material = createAtlasMaterial(atlas.texture, { blank: '#E4DFD4' })
    pictures = createLabelQuads({ items, material, name: 'culture:memory-lane:pictures' })
    info.staticGroup.add(pictures)
    lane = frame.toWorld(L.radius * Math.sin((((L.from + L.to) / 2) * Math.PI) / 180), -L.radius * Math.cos((((L.from + L.to) / 2) * Math.PI) / 180))
    reveal = createBoardReveal(material, lane)

    ctx.hotspots.add({
      district: data.district,
      tag: 'album',
      targets: () => frames.map((f) => ({ item: f.index, box: f.box })),
      test(car) {
        let best = null
        let bestD = settings.showcase.galleryReach
        for (const f of frames) {
          const d = Math.hypot(car.position.x - f.position.x, car.position.z - f.position.z)
          if (d < bestD) {
            bestD = d
            best = f.index
          }
        }
        return best === null ? null : { score: bestD, item: best }
      },
      label: (i) => t('showcase.albumOpen', { title: albums[i].title }),
      anchor(i) {
        const f = frames.find((entry) => entry.index === i)
        return f ? { x: f.position.x, z: f.position.z, size: 2.6, color: colour } : null
      },
      highlight(i) {
        for (let k = 0; k < count; k++) {
          const c = k === i ? glow : white
          pictures.setColorAt(k * 2, c)
          pictures.setColorAt(k * 2 + 1, c)
        }
        pictures.instanceColor.needsUpdate = true
      },
      open(i) {
        const album = albums[i]
        const meta = [album.when, album.place, t('showcase.albumMeta', { photos: album.photos })].filter(Boolean).join(' · ')
        ctx.openCard({
          id: `album-${i}`,
          district: data.district,
          kicker: t('showcase.albumKicker'),
          title: album.title,
          body: album.image ? meta : `${meta}\n\n${t('showcase.albumNoPhoto')}`,
          images: album.image ? [album.image] : [],
          counter: 'albums',
          key: album.title,
        })
      },
    })
  }

  return {
    name: 'memoryLane',
    district: data.district,
    build,
    /** Debug / the badge test: where every frame stands. */
    get frames() {
      return frames
    },
    get reveal() {
      return reveal
    },
    update(dt, car) {
      reveal?.update(dt, car)
      if (streamed || !lane) return
      if (Math.hypot(car.position.x - lane.x, car.position.z - lane.z) < settings.showcase.streamRadius) stream()
    },
  }
}

const UP = new THREE.Vector3(0, 1, 0)
