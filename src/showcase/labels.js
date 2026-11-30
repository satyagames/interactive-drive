import * as THREE from 'three'

import { settings } from '../config.js'

/**
 * Text and pictures for the exhibits, drawn once into canvas atlases.
 *
 * Every label in the showcase (name tiles, signpost arms, issue covers,
 * album frames, flap digits) is a cell of an atlas texture, and every quad
 * that shows one carries an `aRect` attribute (u0, v0, du, dv) -- per
 * instance on an InstancedMesh, per vertex on merged geometry -- that maps
 * its 0..1 UVs onto its cell. So a whole wall of names, or 32 signpost
 * arms, is one texture and one draw call.
 *
 * The font is the interface's own system stack (styles.css): no web fonts,
 * nothing fetched.
 */
/** Inter (src/styles.css @font-face), with the system stack only as a fallback. See `fontsReady()`. */
export const FONT = 'Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif'

/**
 * Resolves once the weights the signs use are loaded, so no canvas is painted in the fallback face.
 * Self-hosted: no network beyond the bundled file. Never rejects (a missing face falls back).
 */
export function fontsReady() {
  if (typeof document === 'undefined' || !document.fonts) return Promise.resolve()
  return Promise.all([500, 700, 800].map((w) => document.fonts.load(`${w} 64px Inter`))).then(() => {}, () => {})
}

export function createAtlas({ cols, rows, cellWidth, cellHeight, background = null }) {
  const canvas = document.createElement('canvas')
  canvas.width = cols * cellWidth
  canvas.height = rows * cellHeight
  const ctx = canvas.getContext('2d')
  if (background) {
    ctx.fillStyle = background
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  texture.name = 'showcase-atlas'

  function cell(index) {
    const c = index % cols
    const r = Math.floor(index / cols)
    return {
      x: c * cellWidth,
      y: r * cellHeight,
      w: cellWidth,
      h: cellHeight,
      // CanvasTexture flips Y: canvas row 0 is the top of the texture (v = 1).
      rect: [c / cols, 1 - (r + 1) / rows, 1 / cols, 1 / rows],
    }
  }

  return {
    canvas,
    texture,
    capacity: cols * rows,
    cell,
    /** Draw cell `index` with `paint(ctx, width, height)` (clipped, local coords); returns its rect. */
    draw(index, paint) {
      const c = cell(index)
      ctx.save()
      ctx.beginPath()
      ctx.rect(c.x, c.y, c.w, c.h)
      ctx.clip()
      ctx.translate(c.x, c.y)
      ctx.clearRect(0, 0, c.w, c.h)
      paint(ctx, c.w, c.h)
      ctx.restore()
      texture.needsUpdate = true
      return c.rect
    },
    /**
     * A sign across the whole of grid row `row` (V5: a board's title beside its picture cells). The text is
     * sized to the row; returns { rect, width, height } in metres for capitals of `cap` m.
     */
    drawStrip(row, text, { cap = settings.signs.titleCap, weight = 800, fg = '#1A1A1A', bg = '#FFFFFF', padX = 0.3, padY = 0.32 } = {}) {
      const rowH = cellHeight
      const lineGap = cap * 0.55
      // One line if it fits the row's width, else two (broken at the space nearest the middle).
      let lines = [text]
      let pxm = rowH / (cap + padY * 2)
      ctx.font = `${weight} ${Math.round((cap * pxm) / 0.727)}px ${FONT}`
      if (ctx.measureText(text).width + padX * 2 * pxm > canvas.width && text.includes(' ')) {
        const spaces = [...text.matchAll(/ /g)].map((m) => m.index)
        const cut = spaces.reduce((best, i) => (Math.abs(i - text.length / 2) < Math.abs(best - text.length / 2) ? i : best))
        lines = [text.slice(0, cut), text.slice(cut + 1)]
        pxm = rowH / (cap * 2 + lineGap + padY * 2)
      }
      const fontPx = Math.round((cap * pxm) / 0.727)
      ctx.font = `${weight} ${fontPx}px ${FONT}`
      const w = Math.min(canvas.width, Math.ceil(Math.max(...lines.map((l) => ctx.measureText(l).width)) + padX * 2 * pxm))
      const y = row * cellHeight
      ctx.save()
      ctx.clearRect(0, y, canvas.width, rowH)
      ctx.fillStyle = bg
      roundRect(ctx, 1, y + 1, w - 2, rowH - 2, 0.12 * pxm)
      ctx.fill()
      ctx.fillStyle = fg
      ctx.textAlign = 'center'
      ctx.textBaseline = 'alphabetic'
      lines.forEach((line, k) => ctx.fillText(line, w / 2, y + (padY + cap + k * (cap + lineGap)) * pxm))
      ctx.restore()
      texture.needsUpdate = true
      return { rect: [0, 1 - (row + 1) / rows, w / canvas.width, 1 / rows], width: w / pxm, height: rowH / pxm }
    },
    dispose() {
      texture.dispose()
    },
  }
}

/**
 * An atlas of mixed-size regions (a board's title strip, its row labels and
 * its flap glyphs in one texture), packed in shelves. `add(w, h, paint)`
 * returns the region's rect.
 */
export function createPackedAtlas({ width = 1024, height = 1024 } = {}) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  texture.name = 'showcase-packed-atlas'
  let x = 0
  let y = 0
  let shelf = 0
  const PAD = 8   // V5: room for mipmaps, so neighbouring regions never bleed
  return {
    canvas,
    texture,
    add(w, h, paint) {
      if (x + w > width) {
        x = 0
        y += shelf + PAD
        shelf = 0
      }
      if (y + h > height) throw new Error(`showcase atlas full (${width}x${height})`)
      ctx.save()
      ctx.beginPath()
      ctx.rect(x, y, w, h)
      ctx.clip()
      ctx.translate(x, y)
      paint(ctx, w, h)
      ctx.restore()
      const rect = [x / width, 1 - (y + h) / height, w / width, h / height]
      x += w + PAD
      shelf = Math.max(shelf, h)
      texture.needsUpdate = true
      return rect
    },
  }
}

/** Set a font that makes `text` fit `maxWidth`, starting at `size` px; returns the size used. */
export function fitFont(ctx, text, maxWidth, size, weight = 600, min = 8) {
  let px = size
  for (; px > min; px -= 1) {
    ctx.font = `${weight} ${px}px ${FONT}`
    if (ctx.measureText(text).width <= maxWidth) break
  }
  ctx.font = `${weight} ${px}px ${FONT}`
  return px
}

/** Greedy word wrap into at most `maxLines` lines (the last one ellipsised). */
export function wrap(ctx, text, maxWidth, maxLines = 3) {
  const words = String(text).split(/\s+/)
  const lines = []
  let line = ''
  for (const word of words) {
    const next = line ? `${line} ${word}` : word
    if (ctx.measureText(next).width <= maxWidth || !line) line = next
    else {
      lines.push(line)
      line = word
    }
  }
  if (line) lines.push(line)
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines)
    let last = kept[maxLines - 1]
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1)
    kept[maxLines - 1] = `${last}…`
    return kept
  }
  return lines
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/**
 * A plate: rounded background, a title line and an optional smaller second
 * line, centred. Used by name tiles, signpost arms and captions.
 */
export function drawPlate(ctx, w, h, { title, sub = null, bg = '#FFFFFF', fg = '#1A1A1A', subFg = '#53565A', accent = null, radius = 10, align = 'center' }) {
  ctx.fillStyle = bg
  roundRect(ctx, 2, 2, w - 4, h - 4, radius)
  ctx.fill()
  if (accent) {
    ctx.fillStyle = accent
    ctx.fillRect(2 + radius, h - 10, w - 4 - radius * 2, 5)
  }
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  const x = align === 'center' ? w / 2 : 18
  const pad = 28
  if (sub) {
    ctx.fillStyle = fg
    fitFont(ctx, title, w - pad, Math.round(h * 0.36), 700)
    ctx.fillText(title, x, h * 0.38)
    ctx.fillStyle = subFg
    fitFont(ctx, sub, w - pad, Math.round(h * 0.22), 500)
    ctx.fillText(sub, x, h * 0.72)
  } else {
    ctx.fillStyle = fg
    fitFont(ctx, title, w - pad, Math.round(h * 0.46), 700)
    ctx.fillText(title, x, h * 0.52)
  }
}

/** WCAG contrast ratio of two '#RRGGBB' colours. */
export function contrastRatio(a, b) {
  const lum = (hex) => {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
  }
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** White or near-black text, whichever reads better on `bg` (V5: signs keep >= 4.5:1). */
export function inkOn(bg) {
  return contrastRatio('#FFFFFF', bg) >= contrastRatio('#1A1A1A', bg) ? '#FFFFFF' : '#1A1A1A'
}

/**
 * A sign (doc 16 V5): `text` drawn into `atlas` so its capitals are `cap` m tall on a quad of the returned
 * size, at `settings.signs.density` canvas px per metre. Inter, light or dark plate (contrast >= 4.5:1).
 * Returns { rect, width, height } in metres; place it with `quadMatrix` / `floorMatrix`.
 */
export function signText(atlas, text, { cap = settings.signs.titleCap, weight = 800, fg = '#1A1A1A', bg = '#FFFFFF', accent = null, padX = 0.3, padY = 0.32, radius = 0.12, maxWidth = Infinity } = {}) {
  const pxm = settings.signs.density
  const fontPx = Math.round((cap * pxm) / 0.727)   // Inter's capital height is 0.727 em
  const probe = document.createElement('canvas').getContext('2d')
  probe.font = `${weight} ${fontPx}px ${FONT}`
  // Too wide for `maxWidth` m: break at the space nearest the middle (capitals keep their size).
  let lines = [text]
  if (probe.measureText(text).width + padX * 2 * pxm > maxWidth * pxm && text.includes(' ')) {
    const spaces = [...text.matchAll(/ /g)].map((m) => m.index)
    const cut = spaces.reduce((best, i) => (Math.abs(i - text.length / 2) < Math.abs(best - text.length / 2) ? i : best))
    lines = [text.slice(0, cut), text.slice(cut + 1)]
  }
  const textW = Math.max(...lines.map((l) => probe.measureText(l).width))
  const lineGap = cap * 0.55
  const w = Math.ceil(textW + padX * 2 * pxm)
  const h = Math.ceil((cap * lines.length + lineGap * (lines.length - 1) + padY * 2) * pxm)
  const rect = atlas.add(w, h, (ctx) => {
    ctx.fillStyle = bg
    roundRect(ctx, 1, 1, w - 2, h - 2, radius * pxm)
    ctx.fill()
    if (accent) {
      ctx.fillStyle = accent
      ctx.fillRect(radius * pxm, h - 0.08 * pxm, w - radius * pxm * 2, 0.05 * pxm)
    }
    ctx.fillStyle = fg
    ctx.font = `${weight} ${fontPx}px ${FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    lines.forEach((line, k) => ctx.fillText(line, w / 2, (padY + cap + k * (cap + lineGap)) * pxm))
  })
  return { rect, width: w / pxm, height: h / pxm }
}

/**
 * MeshBasicMaterial whose map lookup goes through `aRect`: one atlas, many
 * labels. Unlit on purpose -- printed graphics, not shaded surfaces -- and
 * fogged like everything else. `hdr` scales the colour past the bloom
 * threshold for glowing signs.
 *
 * With `blank` (a colour) the material can fade between that colour and its
 * picture: `material.userData.reveal.value` 0 = blank, 1 = the picture
 * (`boardReveal.js` drives it as the car approaches).
 */
export function createAtlasMaterial(texture, { transparent = false, color = 0xffffff, hdr = 1, side = THREE.FrontSide, blank = null } = {}) {
  const material = new THREE.MeshBasicMaterial({
    map: texture, transparent, side, fog: true,
    // Label quads sit flush on plates, walls and the floor. A depth offset
    // pulls them towards the camera so they never z-fight (the flicker seen on
    // the R&R floor labels and the People of Pursuits wall headers).
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
  })
  material.color.set(color).multiplyScalar(hdr)
  material.name = 'showcase:atlas'
  if (blank !== null) material.userData.reveal = { value: 1, blank: new THREE.Color(blank) }
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aRect;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\n  vMapUv = aRect.xy + uv * aRect.zw;\n#endif')
    const reveal = material.userData.reveal
    if (reveal) {
      shader.uniforms.uReveal = reveal
      shader.uniforms.uBlank = { value: reveal.blank }
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uReveal;\nuniform vec3 uBlank;')
        .replace('#include <map_fragment>', '#include <map_fragment>\n  diffuseColor.rgb = mix( uBlank, diffuseColor.rgb, uReveal );')
    }
  }
  material.customProgramCacheKey = () => (blank !== null ? 'showcase-atlas-rect-reveal' : 'showcase-atlas-rect')
  return material
}

/**
 * An InstancedMesh of unit quads (PlaneGeometry 1x1, facing +Z) showing
 * atlas cells. `items`: [{ matrix, rect, color? }]. Returns the mesh; its
 * `setRect(i, rect)` swaps a cell later (split-flaps, highlights).
 */
export function createLabelQuads({ items, material, name, geometry = new THREE.PlaneGeometry(1, 1) }) {
  const count = items.length
  // V5: each quad's role for the readability rule ('title' >= 18 px, 'secondary' >= 14 px; lookdev/V5).
  const roles = items.map((item) => item.role ?? 'secondary')
  const rects = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4)
  const geo = geometry.clone()
  geo.setAttribute('aRect', rects)
  const mesh = new THREE.InstancedMesh(geo, material, count)
  mesh.name = name
  mesh.userData.roles = roles
  items.forEach((item, i) => {
    mesh.setMatrixAt(i, item.matrix)
    rects.setXYZW(i, ...item.rect)
    if (item.color) mesh.setColorAt(i, item.color)
  })
  mesh.instanceMatrix.needsUpdate = true
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  mesh.computeBoundingSphere()
  mesh.setRect = (i, rect) => {
    rects.setXYZW(i, ...rect)
    rects.needsUpdate = true
  }
  return mesh
}

/** A matrix for a quad of size (w, h) at (x, y, z) turned `yaw` about +Y (front = +Z). */
export function quadMatrix(x, y, z, yaw, w, h, out = new THREE.Matrix4()) {
  const q = new THREE.Quaternion().setFromAxisAngle(UP, yaw)
  return out.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(w, h, 1))
}

/**
 * The yaw that turns a sign towards the default (isometric) camera, which
 * looks on from a fixed bearing (`settings.isoCamera.azimuth`, degrees east
 * of due south). Floor text laid with `floorMatrix` at this yaw reads upright
 * on screen; a standing plate at it faces the viewer.
 */
const ROMAN = new Set(['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'])
/**
 * A district's short sign name from its content name, as blender/scripts/_common.py `sign_name` writes it on
 * gateways and floor arrows: 'Audit: Assurance Citadel' -> 'Audit', 'III. R&R Arena' -> 'R&R Arena'.
 */
export function signName(name) {
  let head = name.split(':')[0].split(' — ')[0].trim()
  const space = head.indexOf(' ')
  if (space > 0 && ROMAN.has(head.slice(0, space).replace(/\.+$/, '').toUpperCase())) head = head.slice(space + 1)
  return head
}

export function viewYaw() {
  return (settings.isoCamera.azimuth * Math.PI) / 180
}

/** A quad lying on the floor (y = lift), text upright when `yaw` is `viewYaw()`. */
export function floorMatrix(x, z, yaw, w, h, lift = 0.04) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, yaw, 0, 'YXZ'))
  return new THREE.Matrix4().compose(new THREE.Vector3(x, lift, z), q, new THREE.Vector3(w, h, 1))
}

const UP = new THREE.Vector3(0, 1, 0)
