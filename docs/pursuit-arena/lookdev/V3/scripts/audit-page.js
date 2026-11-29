// V0 runtime audit, evaluated in the dev page after Start. Defines window.__v0.
(() => {
  const P = window.__proto
  const threeUrl = performance.getEntriesByType('resource').map((e) => e.name).find((n) => /\/deps\/three\.js/.test(n))
  const round = (v, d = 3) => Math.round(v * 10 ** d) / 10 ** d

  async function T() { return import(threeUrl) }

  // ---------- colour helpers ----------
  function parseColor(s) {
    if (!s) return null
    const c = document.createElement('canvas').getContext('2d')
    c.fillStyle = '#000'; c.fillStyle = s
    const v = c.fillStyle
    if (v.startsWith('#')) return [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16))
    const m = v.match(/rgba?\(([^)]+)\)/)
    return m ? m[1].split(',').slice(0, 3).map(Number) : null
  }
  const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
  const lum = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }

  // ---------- default camera offset ----------
  async function cameraOffset() {
    const { vehicle, camera, cameraRig, loop } = P
    loop.step(1 / 60)
    const off = camera.position.clone().sub(vehicle.object3D?.position ?? vehicle.position)
    return { off: off.toArray().map((v) => round(v)), fov: camera.fov, near: camera.near, far: camera.far }
  }

  // ---------- label readability ----------
  async function labels({ offset, width = 1280, height = 720 }) {
    const THREE = await T()
    const { scene, settings } = P
    const cam = new THREE.PerspectiveCamera(P.camera.fov, width / height, P.camera.near, P.camera.far)
    const off = new THREE.Vector3(...offset)
    const log = window.__textLog.filter((e) => !e.dead)
    const byCanvas = new Map()
    for (const e of log) { if (!byCanvas.has(e.canvas)) byCanvas.set(e.canvas, []); byCanvas.get(e.canvas).push(e) }
    const pixelCache = new Map()
    const pixels = (canvas) => {
      if (!pixelCache.has(canvas)) { try { pixelCache.set(canvas, canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data) } catch { pixelCache.set(canvas, null) } }
      return pixelCache.get(canvas)
    }
    const az = (settings.isoCamera.azimuth * Math.PI) / 180
    const out = []
    const meshes = []
    scene.traverse((o) => { if (o.isInstancedMesh && o.geometry.attributes.aRect) meshes.push(o) })
    const im = new THREE.Matrix4(), mw = new THREE.Matrix4()
    const p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), yv = new THREE.Vector3()
    const q = new THREE.Quaternion(), s = new THREE.Vector3(), pos = new THREE.Vector3()
    for (const mesh of meshes) {
      const mat = mesh.material
      let tex = mat.map ?? null
      if (!tex && mat.uniforms) for (const u of Object.values(mat.uniforms)) if (u?.value?.isTexture) { tex = u.value; break }
      const canvas = tex?.image
      if (!canvas || !(canvas instanceof HTMLCanvasElement)) continue
      const texts = byCanvas.get(canvas) ?? []
      const W = canvas.width, H = canvas.height
      const rects = mesh.geometry.attributes.aRect
      const tint = mat.color ? [mat.color.r, mat.color.g, mat.color.b].map((v) => Math.min(1, v)) : [1, 1, 1]
      mesh.updateWorldMatrix(true, false)
      let visible = true
      for (let o = mesh; o; o = o.parent) if (!o.visible) visible = false
      const count = mesh.count
      for (let i = 0; i < count; i++) {
        mesh.getMatrixAt(i, im)
        mw.multiplyMatrices(mesh.matrixWorld, im)
        mw.decompose(pos, q, s)
        if (Math.abs(s.x * s.y) < 1e-6) continue
        const u0 = rects.getX(i), v0 = rects.getY(i), du = rects.getZ(i), dv = rects.getW(i)
        const x0 = u0 * W, x1 = (u0 + du) * W, yTop = (1 - (v0 + dv)) * H, yBot = (1 - v0) * H
        const cellTexts = texts.filter((e) => {
          const cx = e.align === 'center' ? e.x : (e.align === 'right' || e.align === 'end') ? e.x - e.width * e.sx / 2 : e.x + e.width * e.sx / 2
          const cy = e.y - (e.asc - e.desc) * e.sy / 2
          return cx >= x0 && cx <= x1 && cy >= yTop && cy <= yBot
        })
        if (!cellTexts.length) continue
        // quad facing
        n.set(0, 0, 1).applyQuaternion(q)
        yv.set(0, 1, 0).applyQuaternion(q)
        const floor = Math.abs(n.y) > 0.7
        // reading direction: standing -> normal yaw vs azimuth; floor -> text-up yaw vs azimuth+180 (up points away from the camera)
        let facingErr
        if (floor) { const a = Math.atan2(yv.x, yv.z); facingErr = Math.abs(((a - (az + Math.PI)) * 180 / Math.PI + 540) % 360 - 180) }
        else { const a = Math.atan2(n.x, n.z); facingErr = Math.abs(((a - az) * 180 / Math.PI + 540) % 360 - 180) }
        const cellH = yBot - yTop, cellW = x1 - x0
        const data = pixels(canvas)
        for (const e of cellTexts) {
          const capPx = e.fontPx * 0.7 * e.sy
          const left = e.align === 'center' ? e.x - e.width * e.sx / 2 : (e.align === 'right' || e.align === 'end') ? e.x - e.width * e.sx : e.x
          const cx = left + e.width * e.sx / 2
          const cy = e.y - (e.asc - e.desc) * e.sy / 2
          const qx = (cx - x0) / cellW - 0.5
          const qy = 0.5 - (cy - yTop) / cellH
          const half = capPx / cellH / 2
          // world points
          c.set(qx, qy, 0).applyMatrix4(mw)
          p0.set(qx, qy - half, 0).applyMatrix4(mw)
          p1.set(qx, qy + half, 0).applyMatrix4(mw)
          cam.position.copy(c).setY(0).add(off)
          cam.lookAt(c.x, 0, c.z)
          // the rig looks at the car, so aim at the label's ground point plus the rig's own look offset
          cam.updateMatrixWorld()
          const a = p0.clone().project(cam), b = p1.clone().project(cam)
          const screenCap = Math.hypot((a.x - b.x) * width / 2, (a.y - b.y) * height / 2)
          // background: ring around the text bbox
          let bg = null, transparentBg = false
          if (data) {
            const bx0 = Math.max(Math.floor(x0), Math.floor(left) - 6), bx1 = Math.min(Math.ceil(x1) - 1, Math.ceil(left + e.width * e.sx) + 6)
            const by0 = Math.max(Math.floor(yTop), Math.floor(e.y - e.asc * e.sy) - 6), by1 = Math.min(Math.ceil(yBot) - 1, Math.ceil(e.y + e.desc * e.sy) + 6)
            const samples = []
            for (let yy = by0; yy <= by1; yy += 1) for (let xx = bx0; xx <= bx1; xx += 1) {
              const inner = xx > left - 2 && xx < left + e.width * e.sx + 2 && yy > e.y - e.asc * e.sy - 2 && yy < e.y + e.desc * e.sy + 2
              if (inner) continue
              const k = (yy * W + xx) * 4
              samples.push([data[k], data[k + 1], data[k + 2], data[k + 3]])
            }
            if (samples.length) {
              const opaque = samples.filter((p) => p[3] > 128)
              if (opaque.length < samples.length / 2) transparentBg = true
              else { const mid = (k) => opaque.map((p) => p[k]).sort((x, y) => x - y)[Math.floor(opaque.length / 2)]; bg = [mid(0), mid(1), mid(2)] }
            }
          }
          const fg = parseColor(e.fill)
          let cr = null
          const tinted = (rgb) => rgb.map((v, k) => v * tint[k])
          if (fg && bg) cr = contrast(tinted(fg), tinted(bg))
          out.push({
            mesh: mesh.name, i, text: e.text.slice(0, 60), floor, visible,
            pos: [round(c.x, 1), round(c.y, 2), round(c.z, 1)],
            fontPx: round(e.fontPx * e.sy, 1), cellPx: [Math.round(cellW), Math.round(cellH)], quadM: [round(s.x, 2), round(s.y, 2)],
            capScreenPx: round(screenCap, 1), capWorld: round(p0.distanceTo(p1), 3), camDist: round(cam.position.distanceTo(c), 1), capCanvasPx: round(capPx, 1), capAsc: e.capAsc, contrast: cr === null ? null : round(cr, 2), transparentBg,
            fg: fg?.join(','), bg: bg?.join(','), facingErrDeg: round(facingErr, 1), texW: W, aniso: tex.anisotropy, mips: tex.generateMipmaps, minFilter: tex.minFilter,
          })
        }
      }
    }
    return out
  }

  // ---------- collider coverage of visuals (vertex -> nearest fixed collider) ----------
  function staticVisualMeshes() {
    const { gameWorld, scene } = P
    const propMeshes = new Set(gameWorld.districts.flatMap((d) => d.propMeshes))
    const list = []
    const skip = (o) => /area-labels|area-fence|blob|shadow|sky|floor|glow|vfx|marker|collect|reveal|trail|spark|dust/i.test(o.name)
    const roots = [...gameWorld.districts.map((d) => d.staticGroup)]
    scene.traverse((o) => { if (o.name === 'showcase') roots.push(o) })
    const seen = new Set()
    for (const r of roots) r.traverse((o) => {
      if (!o.isMesh || seen.has(o)) return
      seen.add(o)
      if (propMeshes.has(o) || o.geometry.attributes.aRect || skip(o) || o.material?.transparent) return
      if (o.name === 'ground') return
      // hidden LOD1 sets: use LOD0 only
      for (let p = o; p; p = p.parent) if (/:lod1$/.test(p.name)) return
      list.push(o)
    })
    return list
  }
  function* worldVertices(mesh, v, m) {
    const pos = mesh.geometry.attributes.position
    mesh.updateWorldMatrix(true, false)
    const n = mesh.isInstancedMesh ? mesh.count : 1
    for (let i = 0; i < n; i++) {
      if (mesh.isInstancedMesh) { mesh.getMatrixAt(i, m); m.premultiply(mesh.matrixWorld) } else m.copy(mesh.matrixWorld)
      for (let k = 0; k < pos.count; k++) { v.fromBufferAttribute(pos, k).applyMatrix4(m); yield [v.x, v.y, v.z, i] }
    }
  }
  async function coverage({ band = [0.15, 1.4], tol = 0.10 } = {}) {
    const THREE = await T()
    const { world } = P
    const v = new THREE.Vector3(), m = new THREE.Matrix4()
    const FLAGS = 4 | 8 // exclude dynamic + sensors
    const groups = new Map()
    let tested = 0
    for (const mesh of staticVisualMeshes()) {
      const seen = new Set()
      for (const [x, y, z, inst] of worldVertices(mesh, v, m)) {
        if (y < band[0] || y > band[1]) continue
        const key = `${Math.round(x * 20)},${Math.round(y * 20)},${Math.round(z * 20)}`
        if (seen.has(key)) continue
        seen.add(key)
        tested++
        const hit = world.projectPoint({ x, y, z }, true, FLAGS)
        if (!hit) continue
        const d = hit.isInside ? 0 : Math.hypot(hit.point.x - x, hit.point.y - y, hit.point.z - z)
        if (d <= tol) continue
        const cell = `${mesh.name}|${Math.round(x / 2) * 2},${Math.round(z / 2) * 2}`
        const g = groups.get(cell) ?? { mesh: mesh.name, x: Math.round(x / 2) * 2, z: Math.round(z / 2) * 2, n: 0, max: 0, minY: 9, maxY: -9, inst }
        g.n++; g.max = Math.max(g.max, d); g.minY = Math.min(g.minY, y); g.maxY = Math.max(g.maxY, y)
        groups.set(cell, g)
      }
    }
    return { tested, uncovered: [...groups.values()].map((g) => ({ ...g, max: round(g.max, 2), minY: round(g.minY, 2), maxY: round(g.maxY, 2) })).sort((a, b) => b.max - a.max) }
  }

  // ---------- oversized proxies: collider surface samples far from any visual triangle ----------
  async function oversized({ band = [0.15, 1.4], tol = 0.10, step = 0.25 } = {}) {
    const THREE = await T()
    const { world } = P
    const v = new THREE.Vector3(), m = new THREE.Matrix4()
    // triangle hash (2 m cells, XZ)
    const tris = new Map()
    const cellKey = (x, z) => `${Math.floor(x / 2)},${Math.floor(z / 2)}`
    const allMeshes = staticVisualMeshes()
    // dynamic props too? no: fixed colliders only belong to statics/showcase/kit
    for (const mesh of allMeshes) {
      const pos = mesh.geometry.attributes.position
      const idx = mesh.geometry.index
      mesh.updateWorldMatrix(true, false)
      const n = mesh.isInstancedMesh ? mesh.count : 1
      const triCount = idx ? idx.count / 3 : pos.count / 3
      for (let i = 0; i < n; i++) {
        if (mesh.isInstancedMesh) { mesh.getMatrixAt(i, m); m.premultiply(mesh.matrixWorld) } else m.copy(mesh.matrixWorld)
        for (let t = 0; t < triCount; t++) {
          const tri = [0, 1, 2].map((k) => { const vi = idx ? idx.getX(t * 3 + k) : t * 3 + k; return v.fromBufferAttribute(pos, vi).applyMatrix4(m).toArray() })
          const minX = Math.min(tri[0][0], tri[1][0], tri[2][0]), maxX = Math.max(tri[0][0], tri[1][0], tri[2][0])
          const minZ = Math.min(tri[0][2], tri[1][2], tri[2][2]), maxZ = Math.max(tri[0][2], tri[1][2], tri[2][2])
          if (Math.max(tri[0][1], tri[1][1], tri[2][1]) < band[0] - 0.3) continue
          for (let cx = Math.floor(minX / 2); cx <= Math.floor(maxX / 2); cx++) for (let cz = Math.floor(minZ / 2); cz <= Math.floor(maxZ / 2); cz++) {
            const k = `${cx},${cz}`; if (!tris.has(k)) tris.set(k, []); tris.get(k).push(tri)
          }
        }
      }
    }
    window.__v0tris = tris; window.__v0near = (p) => near(p)
    const near = (p) => {
      let best = Infinity
      const cx = Math.floor(p[0] / 2), cz = Math.floor(p[2] / 2)
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const t of tris.get(`${cx + a},${cz + b}`) ?? []) best = Math.min(best, pointTri(p, t))
      return best
    }
    const out = []
    world.forEachCollider((col) => {
      if (col.isSensor()) return
      const body = col.parent()
      if (!body || !body.isFixed()) return
      const t = col.translation(), r = col.rotation()
      const quat = new THREE.Quaternion(r.x, r.y, r.z, r.w)
      const type = col.shapeType()
      let samples = []
      let he = null
      if (type === 1) { // cuboid
        he = col.halfExtents()
        if (he.x > 50 || he.z > 50) return // ground / big floors
        const faces = [[0, 1], [0, -1], [2, 1], [2, -1]] // side faces only (car hits sides)
        for (const [ax, sg] of faces) {
          const other = ax === 0 ? 2 : 0
          const hOther = other === 0 ? he.x : he.z
          for (let a = -hOther; a <= hOther + 1e-6; a += step) for (let y = -he.y; y <= he.y + 1e-6; y += step) {
            const local = new THREE.Vector3()
            local.setComponent(ax, sg * (ax === 0 ? he.x : he.z)); local.setComponent(other, a); local.y = y
            local.applyQuaternion(quat).add(t)
            if (local.y >= band[0] && local.y <= band[1]) samples.push(local.toArray())
          }
        }
      } else if (type === 10 || type === 0) { // cylinder / ball
        const rad = col.radius(); const hh = type === 10 ? col.halfHeight() : rad
        he = { r: rad, h: hh }
        for (let k = 0; k < 24; k++) for (let y = -hh; y <= hh + 1e-6; y += step) {
          const a = (k / 24) * Math.PI * 2
          const rr = type === 0 ? Math.sqrt(Math.max(0, rad * rad - y * y)) : rad
          const local = new THREE.Vector3(Math.cos(a) * rr, y, Math.sin(a) * rr).applyQuaternion(quat).add(t)
          if (local.y >= band[0] && local.y <= band[1]) samples.push(local.toArray())
        }
      } else return
      if (!samples.length) return
      let far = 0, max = 0
      for (const p of samples) { const d = near(p); if (d > tol) far++; if (d > max && d < Infinity) max = d; if (d === Infinity) { max = Infinity } }
      if (far / samples.length > 0.1) out.push({ type: type === 1 ? 'box' : type === 10 ? 'cyl' : 'ball', at: [round(t.x, 1), round(t.y, 2), round(t.z, 1)], he: he.x !== undefined ? [round(he.x, 2), round(he.y, 2), round(he.z, 2)] : [round(he.r, 2), round(he.h, 2)], farFrac: round(far / samples.length, 2), max: max === Infinity ? 'no visual nearby' : round(max, 2), owner: body.userData?.showcase ?? null })
    })
    return out
  }
  function pointTri(p, [a, b, c]) {
    // distance from point p to triangle abc (Ericson)
    const sub = (u, w) => [u[0] - w[0], u[1] - w[1], u[2] - w[2]]
    const dot = (u, w) => u[0] * w[0] + u[1] * w[1] + u[2] * w[2]
    const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a)
    const d1 = dot(ab, ap), d2 = dot(ac, ap)
    const dist = (q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])
    if (d1 <= 0 && d2 <= 0) return dist(a)
    const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp)
    if (d3 >= 0 && d4 <= d3) return dist(b)
    const vc = d1 * d4 - d3 * d2
    if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return dist([a[0] + v * ab[0], a[1] + v * ab[1], a[2] + v * ab[2]]) }
    const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp)
    if (d6 >= 0 && d5 <= d6) return dist(c)
    const vb = d5 * d2 - d1 * d6
    if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return dist([a[0] + w * ac[0], a[1] + w * ac[1], a[2] + w * ac[2]]) }
    const va = d3 * d6 - d5 * d4
    if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); return dist([b[0] + w * (c[0] - b[0]), b[1] + w * (c[1] - b[1]), b[2] + w * (c[2] - b[2])]) }
    const den = 1 / (va + vb + vc), v = vb * den, w = vc * den
    return dist([a[0] + ab[0] * v + ac[0] * w, a[1] + ab[1] * v + ac[1] * w, a[2] + ab[2] * v + ac[2] * w])
  }

  // ---------- scripted drive ----------
  function key(type, code) { window.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true, cancelable: true })) }
  function place(x, z, yaw, speed = 0) {
    const { vehicle } = P
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw)
    vehicle.body.setTranslation({ x, y: 0.5, z }, true)
    vehicle.body.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, true)
    vehicle.body.setLinvel({ x: fx * speed, y: 0, z: fz * speed }, true)
    vehicle.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
  }
  function carColliders() { const b = P.vehicle.body; const out = []; for (let i = 0; i < b.numColliders(); i++) out.push(b.collider(i)); return out }
  function penetration() {
    const { world } = P
    let worst = 0, who = null
    for (const c of carColliders()) {
      world.contactPairsWith(c, (other) => {
        const ob = other.parent()
        if (!ob || !ob.isFixed()) return
        world.contactPair(c, other, (manifold) => {
          for (let k = 0; k < manifold.numContacts(); k++) { const d = -manifold.contactDist(k); if (d > worst) { worst = d; who = other.handle } }
        })
      })
    }
    return { worst, who }
  }
  const isGround = (col) => { const t = col.translation(); return Math.abs(t.x) < 1e-3 && Math.abs(t.z) < 1e-3 && t.y < 0 }
  function clearPose(x, z, yaw) {
    const { world, vehicle } = P
    const col = vehicle.body.collider(0)
    const rot = { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }
    const hit = world.intersectionWithShape({ x, y: 0.9, z }, rot, col.shape, 8, undefined, undefined, vehicle.body, (c) => !isGround(c))
    return !hit
  }
  function penetration2() {
    const { world } = P
    let worst = 0, who = null
    for (const c of carColliders()) {
      world.contactPairsWith(c, (other) => {
        const ob = other.parent()
        if (!ob || !ob.isFixed() || isGround(other)) return
        world.contactPair(c, other, (manifold) => {
          for (let k = 0; k < manifold.numContacts(); k++) { const d = -manifold.contactDist(k); if (d > worst) { worst = d; who = other.handle } }
        })
      })
    }
    return { worst, who }
  }
  async function reverseControl() {
    const { loop, vehicle } = P
    const out = []
    for (const [x, z] of [[60, 0], [-60, 0], [0, -60]]) {
      place(x, z, 0, 0)
      for (let f = 0; f < 30; f++) loop.step(1 / 60)
      const b = vehicle.body.translation()
      key('keydown', 'KeyS'); for (let f = 0; f < 180; f++) loop.step(1 / 60); key('keyup', 'KeyS')
      const a = vehicle.body.translation()
      out.push(Math.hypot(a.x - b.x, a.z - b.z))
    }
    return out
  }
  async function drive({ speeds = [8, 15, null], seconds = 2.5 } = {}) {
    const { loop, vehicle, world, gameWorld, post } = P
    const saveRender = post.render
    post.render = () => {}
    const hz = 60
    const results = []
    const control = await reverseControl()
    const targets = [...gameWorld.landmarks.entries()].filter(([n]) => !/_LOD1$/.test(n))
    const uniq = []
    for (const [name, c] of targets) if (!uniq.some((u) => Math.hypot(u.c.x - c.x, u.c.z - c.z) < 3)) uniq.push({ name, c })
    const top = vehicle.topSpeed ?? 20
    let skipped = 0
    for (const { name, c } of uniq) {
      for (let dir = 0; dir < 4; dir++) {
        const yaw = (dir * Math.PI) / 2
        const fx = -Math.sin(yaw), fz = -Math.cos(yaw)
        let start = null
        for (const back of [14, 11, 17, 8, 20, 6]) { const sx = c.x - fx * back, sz = c.z - fz * back; if (clearPose(sx, sz, yaw)) { start = [sx, sz, back]; break } }
        if (!start) { skipped++; continue }
        const [sx, sz, back] = start
        for (const sp of speeds) {
          const speed = sp ?? top
          place(sx, sz, yaw, speed)
          key('keydown', 'KeyW'); if (sp === null) key('keydown', 'ShiftLeft')
          let worst = 0, who = null, maxY = 0, minY = 9
          for (let f = 0; f < seconds * hz; f++) {
            loop.step(1 / hz)
            if (f >= 3) { const pen = penetration2(); if (pen.worst > worst) { worst = pen.worst; who = pen.who } }
            const p = vehicle.body.translation(); maxY = Math.max(maxY, p.y); minY = Math.min(minY, p.y)
          }
          key('keyup', 'KeyW'); key('keyup', 'ShiftLeft')
          const before = vehicle.body.translation()
          key('keydown', 'KeyS'); for (let f = 0; f < 3 * hz; f++) loop.step(1 / hz); key('keyup', 'KeyS')
          const after = vehicle.body.translation()
          const moved = Math.hypot(after.x - before.x, after.z - before.z)
          const up = new (P.camera.position.constructor)(0, 1, 0).applyQuaternion(vehicle.body.rotation())
          let whoName = null
          if (who !== null) { const col = world.getCollider(who); const t = col.translation(); whoName = `${col.parent()?.userData?.showcase ?? 'arena'}@${t.x.toFixed(1)},${t.y.toFixed(1)},${t.z.toFixed(1)}` }
          results.push({ target: name, dir: dir * 90, back, speed: round(speed, 1), travelled: round(Math.hypot(before.x - sx, before.z - sz), 1), penetration: round(worst, 3), by: whoName, moved: round(moved, 2), maxY: round(maxY, 2), minY: round(minY, 2), upright: round(up.y, 2), end: [round(after.x, 1), round(after.z, 1)] })
        }
      }
    }
    post.render = saveRender
    return { targets: uniq.length, skippedApproaches: skipped, reverseControl: control.map((v) => round(v, 2)), topSpeed: top, results }
  }
  async function edge({ n = 24, seconds = 7 } = {}) {
    const { loop, vehicle, post } = P
    const saveRender = post.render
    post.render = () => {}
    const hz = 60
    const out = []
    for (const hop of [false, true]) for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2
      const x = Math.sin(a) * 112, z = Math.cos(a) * 112
      // facing outward: forward = (-sin yaw, -cos yaw) = (sin a, cos a) -> yaw = a + PI
      const yaw = a + Math.PI
      place(x, z, yaw, vehicle.topSpeed ?? 20)
      key('keydown', 'KeyW'); key('keydown', 'ShiftLeft')
      let maxR = 0
      for (let f = 0; f < seconds * hz; f++) {
        if (hop && f % 45 === 10) { key('keydown', 'KeyH'); }
        if (hop && f % 45 === 14) { key('keyup', 'KeyH'); }
        loop.step(1 / hz)
        const p = vehicle.body.translation()
        maxR = Math.max(maxR, Math.hypot(p.x, p.z))
      }
      key('keyup', 'KeyW'); key('keyup', 'ShiftLeft')
      const p = vehicle.body.translation()
      out.push({ bearing: Math.round((a * 180) / Math.PI), hop, maxR: round(maxR, 2), endR: round(Math.hypot(p.x, p.z), 2), y: round(p.y, 2) })
    }
    post.render = saveRender
    return out
  }
  // road clearance: any non-sensor collider (fixed or dynamic) within the road band
  function roads() {
    const { world } = P
    const out = []
    const seen = new Set()
    const check = (x, z, where) => {
      const hit = world.projectPoint({ x, y: 0.6, z }, true, 8)
      if (!hit) return
      const d = Math.hypot(hit.point.x - x, hit.point.y - 0.6, hit.point.z - z)
      if (d < 2.6 && hit.point.y > 0.05) {
        const col = world.getCollider(hit.collider)
        const t = col.translation()
        const key = `${t.x.toFixed(1)},${t.z.toFixed(1)}`
        if (seen.has(key)) return
        seen.add(key)
        const body = col.parent()
        out.push({ where, at: [round(x, 1), round(z, 1)], collider: [round(t.x, 1), round(t.y, 2), round(t.z, 1)], dynamic: body?.isDynamic() ?? false, owner: body?.userData?.showcase ?? null, dist: round(d, 2) })
      }
    }
    for (const [r, name] of [[41, 'Deadline Loop'], [85, 'Outer Loop']]) for (let k = 0; k < 720; k++) { const a = (k / 720) * Math.PI * 2; check(Math.sin(a) * r, Math.cos(a) * r, name) }
    for (let ang = 0; ang < 360; ang += 30) for (let r = 23; r <= 38; r += 0.5) { const a = (ang * Math.PI) / 180; check(Math.sin(a) * r, Math.cos(a) * r, `spoke ${ang}° inner`) }
    for (let ang = 0; ang < 360; ang += 60) for (let r = 44; r <= 82; r += 0.5) { const a = (ang * Math.PI) / 180; check(Math.sin(a) * r, Math.cos(a) * r, `spoke ${ang}° outer`) }
    return out
  }

  // ---------- clutter per district (runtime: merged meshes, instances, props, labels, showcase) ----------
  async function clutter(frames) {
    const THREE = await T()
    const { scene, gameWorld } = P
    const res = {}
    for (const [id, f] of Object.entries(frames)) res[id] = { drawObjects: 0, instances: 0, materials: new Set(), colours: new Set(), labels: 0, labelMeshes: new Set() }
    const where = (x, z) => { let best = null, bd = Infinity; for (const [id, f] of Object.entries(frames)) { const d = Math.hypot(x - f.x, z - f.z); if (d < f.r && d < bd) { bd = d; best = id } } return best }
    const v = new THREE.Vector3(), m = new THREE.Matrix4(), box = new THREE.Box3()
    scene.traverse((o) => {
      if (!o.isMesh) return
      let hidden = false
      for (let p = o; p; p = p.parent) if (!p.visible) hidden = true
      if (hidden) return
      const matName = o.material?.name ?? ''
      const isLabel = Boolean(o.geometry.attributes.aRect)
      const n = o.isInstancedMesh ? o.count : 1
      for (let i = 0; i < n; i++) {
        if (o.isInstancedMesh) { o.getMatrixAt(i, m); m.premultiply(o.matrixWorld); v.setFromMatrixPosition(m) }
        else { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); box.getCenter(v) }
        const id = where(v.x, v.z)
        if (!id) continue
        const r = res[id]
        if (isLabel) { r.labels++; r.labelMeshes.add(o.name); continue }
        r.instances++
        r.materials.add(matName)
        if (o.material?.color) r.colours.add(`${matName}`)
      }
      // merged statics count as one per mesh: also count draw objects
    })
    for (const r of Object.values(res)) { r.materials = [...r.materials].sort(); r.colours = r.materials.length; r.labelMeshes = [...r.labelMeshes] }
    return res
  }

  window.__v0 = { cameraOffset, labels, coverage, oversized, drive, edge, roads, clutter, place, key }
})()
