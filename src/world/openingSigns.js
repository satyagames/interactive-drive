import * as THREE from 'three'

import { settings } from '../config.js'
import { t } from '../content/ui.js'
import { FONT, floorMatrix, viewYaw } from '../showcase/labels.js'

/**
 * The opening's floor signs (doc 16 V6, lookdev/V6/storyboard.md):
 *
 *   label     at the gate while loading: "Loading…" over a thin progress line, then
 *             "Press Enter / Tap to start", pulsing gently. Faded out at Start, then removed.
 *   controls  painted beside the car once control is live: key caps for W A S D and the
 *             arrows (or a joystick on touch devices) and "Drag to look". Faded out once the car
 *             has driven away, then removed.
 *
 * Each is one flat quad over its own small canvas, alive only while it shows, so nothing is
 * left to draw after the opening. The HTML progress bar, status line and HUD hint are the
 * accessible mirror; these are never the only place a word appears.
 */
const INK = '#1A1A1A'
const BRAND = '#86BC25'
const TRACK = 'rgba(26, 26, 26, 0.22)'
/** Canvas pixels per metre. */
const PXM = 96
/** Inter's capital height as a share of the font size. */
const CAP = 0.727

export function createOpeningSigns({ scene, reducedMotion = () => false }) {
  let label = null
  let controls = null
  let clock = 0

  function makeSign(widthM, heightM, name) {
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(widthM * PXM)
    canvas.height = Math.round(heightM * PXM)
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 8
    const material = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      opacity: 0,
      // Read at the camera's distance: no fog wash.
      fog: false,
      // Flat on the floor: never z-fight the road paint.
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
    })
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material)
    mesh.name = name
    mesh.matrixAutoUpdate = false
    mesh.renderOrder = 3
    mesh.frustumCulled = false
    scene.add(mesh)
    return { canvas, ctx: canvas.getContext('2d'), texture, material, mesh, w: widthM, h: heightM, opacity: 0, target: 1, fade: 0.3, onGone: null }
  }

  function place(sign, x, z) {
    sign.mesh.matrix.copy(floorMatrix(x, z, viewYaw(), sign.w, sign.h, 0.05))
    sign.mesh.matrixWorldNeedsUpdate = true
  }

  function dispose(sign) {
    scene.remove(sign.mesh)
    sign.mesh.geometry.dispose()
    sign.material.dispose()
    sign.texture.dispose()
  }

  function font(ctx, capM, weight = 800) {
    ctx.font = `${weight} ${Math.round((capM * PXM) / CAP)}px ${FONT}`
  }

  // ---- the gate label ----------------------------------------------------------------

  let labelText = ''
  let labelProgress = -1

  function drawLabel() {
    const { ctx, canvas } = label
    const cap = settings.opening.labelCap
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = INK
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    font(ctx, cap)
    const base = (0.3 + cap) * PXM
    ctx.fillText(labelText, canvas.width / 2, base, canvas.width - 0.4 * PXM)
    if (labelProgress >= 0) {
      const w = canvas.width * 0.6
      const x = (canvas.width - w) / 2
      const y = base + 0.55 * PXM
      const h = 0.18 * PXM
      ctx.fillStyle = TRACK
      ctx.fillRect(x, y, w, h)
      ctx.fillStyle = BRAND
      ctx.fillRect(x, y, w * labelProgress, h)
    }
    label.texture.needsUpdate = true
  }

  /** While loading: "Loading…" and a progress line at (x, z). */
  function showLoading(x, z) {
    if (!label) label = makeSign(26, 3.4, 'opening-label')
    labelText = t('start.loadingFloor')
    labelProgress = 0
    label.target = 1
    place(label, x, z)
    drawLabel()
  }

  function moveLabel(x, z) {
    if (label) place(label, x, z)
  }

  function setProgress(fraction) {
    if (!label || labelProgress < 0) return
    const next = Math.round(Math.min(Math.max(fraction, 0), 1) * 50) / 50
    if (next === labelProgress) return
    labelProgress = next
    drawLabel()
  }

  /** Loading done: the invitation to start. */
  function ready({ touch = false } = {}) {
    if (!label) return
    labelText = t(touch ? 'start.pressStartTouch' : 'start.pressStart')
    labelProgress = -1
    drawLabel()
  }

  function hideLabel() {
    if (!label) return
    label.target = 0
    label.onGone = () => {
      dispose(label)
      label = null
    }
  }

  // ---- painted controls ------------------------------------------------------------------

  function keyCap(ctx, x, y, size, text) {
    const r = size * 0.18
    ctx.lineWidth = Math.max(3, size * 0.09)
    ctx.strokeStyle = INK
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)'
    ctx.beginPath()
    ctx.roundRect(x, y, size, size, r)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = INK
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = `800 ${Math.round(size * 0.52)}px ${FONT}`
    ctx.fillText(text, x + size / 2, y + size / 2 + size * 0.03)
  }

  /** A W/A/S/D-shaped cluster with the four labels, top-left at (x, y). Returns its width. */
  function cluster(ctx, x, y, size, gap, keys) {
    keyCap(ctx, x + size + gap, y, size, keys[0])
    keys.slice(1).forEach((k, i) => keyCap(ctx, x + i * (size + gap), y + size + gap, size, k))
    return size * 3 + gap * 2
  }

  function drawControls(touch) {
    const { ctx, canvas } = controls
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    const cap = settings.signs.floorTitleCap * 0.8   // secondary on the floor: >= 14 px at default zoom
    const size = 1.5 * PXM
    const gap = 0.2 * PXM
    const top = 0.25 * PXM
    if (touch) {
      // A joystick: ring and knob.
      const cx = canvas.width / 2
      const cy = top + size + gap / 2
      ctx.lineWidth = 0.12 * PXM
      ctx.strokeStyle = INK
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)'
      ctx.beginPath()
      ctx.arc(cx, cy, size, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = INK
      ctx.beginPath()
      ctx.arc(cx, cy, size * 0.42, 0, Math.PI * 2)
      ctx.fill()
    } else {
      const w = size * 3 + gap * 2
      const between = 1.2 * PXM
      const x0 = (canvas.width - (w * 2 + between)) / 2
      cluster(ctx, x0, top, size, gap, ['W', 'A', 'S', 'D'])
      cluster(ctx, x0 + w + between, top, size, gap, ['↑', '←', '↓', '→'])
    }
    ctx.fillStyle = INK
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    font(ctx, cap, 700)
    const line1 = top + size * 2 + gap + (0.5 + cap) * PXM
    ctx.fillText(t(touch ? 'start.controlsTouch' : 'start.controlsKeys'), canvas.width / 2, line1, canvas.width - 0.4 * PXM)
    ctx.fillText(t('start.controlsLook'), canvas.width / 2, line1 + (cap + 0.6) * PXM, canvas.width - 0.4 * PXM)
    controls.texture.needsUpdate = true
  }

  /** Paint the controls at (x, z), fading in. */
  function showControls(x, z, { touch = false } = {}) {
    if (controls) return
    controls = makeSign(15, 8, 'opening-controls')
    controls.fade = settings.opening.controlsFade
    drawControls(touch)
    place(controls, x, z)
  }

  function hideControls() {
    if (!controls || controls.target === 0) return
    controls.target = 0
    controls.onGone = () => {
      dispose(controls)
      controls = null
    }
  }

  // ---- per frame -------------------------------------------------------------------------

  function step(sign, dt, pulse) {
    if (!sign) return
    const instant = reducedMotion()
    const rate = dt / Math.max(sign.fade, 1e-3)
    sign.opacity = instant ? sign.target : sign.opacity + Math.sign(sign.target - sign.opacity) * Math.min(rate, Math.abs(sign.target - sign.opacity))
    sign.material.opacity = sign.opacity * pulse
    if (sign.target === 0 && sign.opacity <= 0) sign.onGone?.()
  }

  function update(dt) {
    clock += dt
    // The invitation pulses gently (static under reduced motion).
    const pulse = label && labelProgress < 0 && !reducedMotion()
      ? 0.9 + 0.1 * Math.cos(clock * Math.PI * 2 * settings.opening.pulseHz)
      : 1
    step(label, dt, pulse)
    step(controls, dt, 1)
  }

  return {
    showLoading,
    moveLabel,
    setProgress,
    ready,
    hideLabel,
    showControls,
    hideControls,
    update,
    /** How many sign quads exist (0 once the opening is over). */
    get live() {
      return (label ? 1 : 0) + (controls ? 1 : 0)
    },
  }
}
