// V0 offline audit of the arena GLBs: statics vs collision proxies, dynamic prop fit,
// alignment (ground contact, 15° yaw steps, overlaps, row spacing), clutter counts.
// Bounds come from POSITION accessor min/max (required by glTF, kept under Draco).
// Usage: node glb-audit.mjs <repo> <out.json>
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const repo = process.argv[2]
const out = process.argv[3]
const manifest = JSON.parse(readFileSync(join(repo, 'public/models/arena.manifest.json'), 'utf8'))

function readGlb(path) {
  const b = readFileSync(path)
  const len = b.readUInt32LE(12)
  return JSON.parse(b.slice(20, 20 + len).toString('utf8'))
}

// --- tiny mat4 (column-major, like glTF) ---
const I = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
function mul(a, b) {
  const o = new Array(16).fill(0)
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]
  return o
}
function trs(n) {
  if (n.matrix) return n.matrix.slice()
  const [x, y, z, w] = n.rotation ?? [0, 0, 0, 1]
  const [sx, sy, sz] = n.scale ?? [1, 1, 1]
  const [tx, ty, tz] = n.translation ?? [0, 0, 0]
  return [
    (1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
    2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
    2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0,
    tx, ty, tz, 1,
  ]
}
function inv(m) {
  const [a, b, c, , d, e, f, , g, h, i] = m
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g
  const det = a * A + b * B + c * C
  const r = [A / det, (-(b * i - c * h)) / det, (b * f - c * e) / det, 0,
    B / det, (a * i - c * g) / det, (-(a * f - c * d)) / det, 0,
    C / det, (-(a * h - b * g)) / det, (a * e - b * d) / det, 0, 0, 0, 0, 1]
  const t = [m[12], m[13], m[14]]
  r[12] = -(r[0] * t[0] + r[4] * t[1] + r[8] * t[2]); r[13] = -(r[1] * t[0] + r[5] * t[1] + r[9] * t[2]); r[14] = -(r[2] * t[0] + r[6] * t[1] + r[10] * t[2])
  return r
}
const apply = (m, [x, y, z]) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]
function corners(min, max) {
  const o = []
  for (const x of [min[0], max[0]]) for (const y of [min[1], max[1]]) for (const z of [min[2], max[2]]) o.push([x, y, z])
  return o
}
function aabbOf(points) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]
  for (const p of points) for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], p[i]); max[i] = Math.max(max[i], p[i]) }
  return { min, max }
}
const vol = (b) => Math.max(0, b.max[0] - b.min[0]) * Math.max(0, b.max[1] - b.min[1]) * Math.max(0, b.max[2] - b.min[2])
const r3 = (v) => Math.round(v * 1000) / 1000
const fmtBox = (b) => ({ min: b.min.map(r3), max: b.max.map(r3) })
function yawDeg(m) {
  // yaw of the local -Z/+X frame about world Y (ignores tilt)
  return (Math.atan2(m[8], m[10]) * 180) / Math.PI
}
function tiltDeg(m) {
  const ly = Math.hypot(m[4], m[5], m[6])
  return (Math.acos(Math.min(1, Math.abs(m[5] / ly))) * 180) / Math.PI
}

// mesh-local bounds per mesh index (union of primitives)
function meshBounds(j, mi) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]
  let tris = 0
  const mats = new Set()
  for (const p of j.meshes[mi].primitives) {
    const a = j.accessors[p.attributes.POSITION]
    for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], a.min[i]); max[i] = Math.max(max[i], a.max[i]) }
    if (p.indices !== undefined) tris += j.accessors[p.indices].count / 3
    if (p.material !== undefined) mats.add(j.materials[p.material].name)
  }
  return { min, max, tris, mats: [...mats] }
}

// Walk a GLB: every node with world matrix; for a node, world AABB of its subtree meshes.
function walk(j) {
  const nodes = []
  const visit = (idx, parentM, parentIdx, depth) => {
    const n = j.nodes[idx]
    const m = mul(parentM, trs(n))
    const rec = { idx, name: n.name ?? `#${idx}`, m, parent: parentIdx, depth, children: n.children ?? [], mesh: n.mesh, extras: n.extras }
    nodes[idx] = rec
    for (const c of rec.children) visit(c, m, idx, depth + 1)
  }
  for (const r of j.scenes[j.scene ?? 0].nodes) visit(r, I(), null, 0)
  return nodes
}
function subtreeBox(j, nodes, idx, filter = () => true) {
  const pts = []
  const mats = new Set()
  let tris = 0
  const go = (i) => {
    const n = nodes[i]
    if (!filter(n)) return
    if (n.mesh !== undefined) {
      const b = meshBounds(j, n.mesh)
      for (const c of corners(b.min, b.max)) pts.push(apply(n.m, c))
      tris += b.tris
      b.mats.forEach((x) => mats.add(x))
    }
    for (const c of n.children) go(c)
  }
  go(idx)
  return pts.length ? { ...aabbOf(pts), tris, mats: [...mats] } : null
}
// oriented box of a single mesh node: centre, axes (unit), half sizes
function obbOf(j, n) {
  const b = meshBounds(j, n.mesh)
  const lc = [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2]
  const c = apply(n.m, lc)
  const axes = [], half = []
  for (let k = 0; k < 3; k++) {
    const v = [n.m[k * 4], n.m[k * 4 + 1], n.m[k * 4 + 2]]
    const l = Math.hypot(...v) || 1
    axes.push(v.map((x) => x / l))
    half.push(((b.max[k] - b.min[k]) / 2) * l)
  }
  return { c, axes, half }
}
// SAT penetration depth (min overlap over 15 axes); <=0 means separated
function obbOverlap(a, b) {
  const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
  const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2]
  const axes = [...a.axes, ...b.axes]
  for (const u of a.axes) for (const v of b.axes) { const c = cross(u, v); const l = Math.hypot(...c); if (l > 1e-6) axes.push(c.map((x) => x / l)) }
  const d = [b.c[0] - a.c[0], b.c[1] - a.c[1], b.c[2] - a.c[2]]
  let minO = Infinity
  for (const ax of axes) {
    const ra = a.half.reduce((s, h, k) => s + h * Math.abs(dot(a.axes[k], ax)), 0)
    const rb = b.half.reduce((s, h, k) => s + h * Math.abs(dot(b.axes[k], ax)), 0)
    const o = ra + rb - Math.abs(dot(d, ax))
    if (o < minO) minO = o
    if (minO <= 0) return minO
  }
  return minO
}

// ---------- kit ----------
const kitJ = readGlb(join(repo, 'public', manifest.kit))
const kitNodes = walk(kitJ)
const kit = {}
for (const n of kitNodes) {
  if (!n || n.parent !== null) continue
  const visual = subtreeBox(kitJ, kitNodes, n.idx, (x) => !x.name.startsWith('collision_'))
  const proxies = []
  const goP = (i) => { const x = kitNodes[i]; if (x.name.startsWith('collision_') && x.mesh !== undefined) proxies.push(x); x.children.forEach(goP) }
  goP(n.idx)
  kit[n.name] = { m: n.m, visual, proxies: proxies.map((p) => ({ name: p.name, box: subtreeBox(kitJ, kitNodes, p.idx) })) }
}
// kit piece naming: find piece by type
const kitPiece = (type) => kit[type] ?? kit[`kit_${type}`] ?? Object.entries(kit).find(([k]) => k.endsWith(type) || k.includes(type))?.[1]

const report = { kitPieces: Object.keys(kit), districts: {} }
const ORGANIC = /tree|bush|rock|flower|grass|hedge|plant|shrub|stone_|boulder|canopy|leaf/i

for (const d of manifest.districts) {
  const j = readGlb(join(repo, 'public', d.url))
  const nodes = walk(j)
  const top = nodes.filter((n) => n && n.parent === null)
  const statics = [], proxies = [], dyn = [], inst = [], areas = [], decals = [], others = []
  for (const n of top) {
    const nm = n.name
    if (nm.startsWith('collision_')) proxies.push({ name: nm, box: subtreeBox(j, nodes, n.idx), obb: n.mesh !== undefined ? obbOf(j, n) : null })
    else if (nm.startsWith('dyn_')) dyn.push(n)
    else if (nm.startsWith('inst_') || nm.startsWith('collect_')) inst.push(n)
    else if (nm.startsWith('area_') || nm.startsWith('trigger_') || nm.startsWith('spawn_') || nm.startsWith('sfx_')) areas.push(n)
    else if (nm.endsWith('_LOD1')) continue
    else if (n.mesh !== undefined || n.children.length) {
      const box = subtreeBox(j, nodes, n.idx, (x) => !x.name.startsWith('collision_'))
      if (!box) continue
      const rec = { name: nm, box, yaw: yawDeg(n.m), tilt: tiltDeg(n.m), obb: n.mesh !== undefined ? obbOf(j, n) : null, mats: box.mats, tris: box.tris }
      if (/^decal_|^plaza_|^ground$|^road|^path|^floor/.test(nm) || box.max[1] - box.min[1] < 0.12) decals.push(rec)
      else statics.push(rec)
    }
  }
  // nested proxies (collision_ under a non-dyn parent)
  for (const n of nodes) if (n && n.parent !== null && n.name.startsWith('collision_') && !nodes[n.parent].name.startsWith('dyn_') && n.mesh !== undefined) {
    let p = n.parent; let underDyn = false
    while (p !== null) { if (nodes[p].name.startsWith('dyn_')) underDyn = true; p = nodes[p].parent }
    if (!underDyn) proxies.push({ name: n.name, box: subtreeBox(j, nodes, n.idx), obb: obbOf(j, n), nested: true })
  }

  // instances: kit piece bounds in world
  const instRecs = inst.map((n) => {
    const type = n.extras?.type ?? n.name.split('_')[1]
    const piece = kitPiece(type)
    let box = null, pboxes = []
    if (piece?.visual) {
      // kit piece local = its own root matrix inverse not needed if piece root at origin; use piece-root-relative bounds
      box = aabbOf(corners(piece.visual.min, piece.visual.max).map((c) => apply(n.m, c)))
      pboxes = piece.proxies.map((p) => aabbOf(corners(p.box.min, p.box.max).map((c) => apply(n.m, c))))
    }
    return { name: n.name, type, pos: [n.m[12], n.m[13], n.m[14]].map(r3), yaw: yawDeg(n.m), box, pboxes, kitFound: Boolean(piece) }
  })

  // ---- collider coverage for GLB statics (car band 0.15-1.4 m) ----
  const allProxyBoxes = [...proxies.map((p) => p.box), ...instRecs.flatMap((i) => i.pboxes)]
  const coverage = []
  for (const s of statics) {
    if (s.box.max[1] < 0.15) continue
    const band = { min: [s.box.min[0], Math.max(0.15, s.box.min[1]), s.box.min[2]], max: [s.box.max[0], Math.min(1.4, s.box.max[1]), s.box.max[2]] }
    if (band.max[1] <= band.min[1]) { coverage.push({ name: s.name, status: 'above car band', box: fmtBox(s.box) }); continue }
    const hits = allProxyBoxes.filter((p) => p.min[0] < band.max[0] && p.max[0] > band.min[0] && p.min[2] < band.max[2] && p.max[2] > band.min[2] && p.min[1] < band.max[1] && p.max[1] > band.min[1])
    if (!hits.length) { coverage.push({ name: s.name, status: 'NO PROXY', box: fmtBox(s.box), tris: s.tris }); continue }
    const u = aabbOf(hits.flatMap((h) => [h.min, h.max]))
    // differences in XZ footprint (proxy union vs visual, clipped to band)
    const dx0 = s.box.min[0] - u.min[0], dx1 = u.max[0] - s.box.max[0], dz0 = s.box.min[2] - u.min[2], dz1 = u.max[2] - s.box.max[2]
    const diffs = [dx0, dx1, dz0, dz1].map(r3)
    const worst = Math.max(...diffs.map(Math.abs))
    coverage.push({ name: s.name, status: worst > 0.10 ? 'MISFIT' : 'ok', proxyCount: hits.length, diffs, note: 'diffs = visual→proxy margin on -X,+X,-Z,+Z (positive = proxy larger)', box: fmtBox(s.box) })
  }
  // instance coverage
  const instCoverage = {}
  for (const i of instRecs) {
    const k = i.type
    instCoverage[k] ??= { count: 0, withProxy: 0, kitFound: i.kitFound, visual: null, proxy: null }
    instCoverage[k].count++
    if (i.pboxes.length) instCoverage[k].withProxy++
  }
  for (const [type, v] of Object.entries(instCoverage)) {
    const piece = kitPiece(type)
    if (piece?.visual) {
      v.visual = fmtBox(piece.visual)
      v.proxy = piece.proxies.length ? fmtBox(aabbOf(piece.proxies.flatMap((p) => [p.box.min, p.box.max]))) : null
    }
  }

  // ---- dynamic props fit ----
  const props = dyn.map((n) => {
    const vis = subtreeBox(j, nodes, n.idx, (x) => !x.name.startsWith('collision_'))
    const rootInv = inv(n.m)
    const localPts = []
    const goV = (i) => { const x = nodes[i]; if (x.name.startsWith('collision_')) return; if (x.mesh !== undefined) { const b = meshBounds(j, x.mesh); const lm = mul(rootInv, x.m); for (const c of corners(b.min, b.max)) localPts.push(apply(lm, c)) } x.children.forEach(goV) }
    goV(n.idx)
    const visL = localPts.length ? aabbOf(localPts) : null
    const ps = []
    const goP = (i) => { const x = nodes[i]; if (x.name.startsWith('collision_') && x.mesh !== undefined) ps.push(x); x.children.forEach(goP) }
    n.children.forEach(goP)
    let pvol = 0
    for (const p of ps) {
      const b = meshBounds(j, p.mesh)
      const o = obbOf(j, p)
      const [hx, hy, hz] = o.half
      if (p.name.endsWith('_sph')) { const r = Math.max(hx, hy, hz); pvol += (4 / 3) * Math.PI * r ** 3 }
      else if (p.name.endsWith('_cyl')) { const r = Math.max(hx, hz); pvol += Math.PI * r * r * 2 * hy }
      else pvol += 8 * hx * hy * hz
    }
    const pbox = ps.length ? aabbOf(ps.flatMap((p) => { const b = meshBounds(j, p.mesh); return corners(b.min, b.max).map((c) => apply(mul(rootInv, p.m), c)) })) : null
    const vvol = visL ? vol(visL) : 0
    const vis2 = visL
    const kind = n.name.replace(/^dyn_/, '').replace(/_[^_]*$/, '').replace(/_\d+$/, '')
    return {
      name: n.name, kind, proxies: ps.length, visVol: r3(vvol), proxyVol: r3(pvol), ratio: vvol ? r3(pvol / vvol) : null,
      boxDiff: vis2 && pbox ? [0, 1, 2].map((i) => r3(Math.max(Math.abs(vis2.min[i] - pbox.min[i]), Math.abs(vis2.max[i] - pbox.max[i])))) : null, localSize: vis2 ? [0, 1, 2].map((i) => r3(vis2.max[i] - vis2.min[i])) : null,
      minY: vis ? r3(vis.min[1]) : null, yaw: r3(yawDeg(n.m)), box: vis ? fmtBox(vis) : null,
    }
  })
  // prop starting inside a static (proxy) — AABB of prop vs static proxies, overlap > 2 cm
  for (const p of props) {
    if (!p.box) continue
    const hit = proxies.find((q) => ['min', 'max'] && q.box.min[0] < p.box.max[0] - 0.02 && q.box.max[0] > p.box.min[0] + 0.02 && q.box.min[2] < p.box.max[2] - 0.02 && q.box.max[2] > p.box.min[2] + 0.02 && q.box.min[1] < p.box.max[1] - 0.02 && q.box.max[1] > p.box.min[1] + 0.02)
    p.insideStatic = hit ? hit.name : null
  }

  // ---- alignment ----
  const surfaces = [...statics, ...decals].map((s) => s.box)
  const align = []
  const things = [
    ...statics.map((s) => ({ ...s, kind: 'static' })),
    ...instRecs.filter((i) => i.box && !i.name.startsWith('collect_')).map((i) => ({ name: i.name, box: i.box, yaw: i.yaw, tilt: 0, kind: 'inst' })),
    ...props.filter((p) => p.box).map((p) => ({ name: p.name, box: p.box, yaw: p.yaw, tilt: 0, kind: 'dyn' })),
  ]
  const supports = [...things.map((t) => t.box), ...decals.map((d) => d.box)]
  for (const t of things) {
    const minY = t.box.min[1]
    const cx = (t.box.min[0] + t.box.max[0]) / 2, cz = (t.box.min[2] + t.box.max[2]) / 2
    const organic = ORGANIC.test(t.name)
    const issues = []
    if (Math.abs(minY) > 0.01) {
      // best support under the centre: top surface nearest to minY
      let best = null
      for (const s of supports) {
        if (s === t.box) continue
        if (!(cx >= s.min[0] && cx <= s.max[0] && cz >= s.min[2] && cz <= s.max[2])) continue
        if (s.min[1] > minY + 0.01) continue // support must start below us
        const g = minY - s.max[1]
        if (best === null || Math.abs(g) < Math.abs(best)) best = g
      }
      const gGround = minY
      const gap = best === null || Math.abs(gGround) < Math.abs(best) ? gGround : best
      const on = best === null || Math.abs(gGround) < Math.abs(best) ? 'ground' : 'object below'
      if (gap > 0.01) issues.push(`floating ${r3(gap)} m above ${on}`)
      else if (gap < -0.01) issues.push(`sunk ${r3(-gap)} m into ${on}`)
    }
    const yawErr = Math.abs(((t.yaw % 15) + 15 + 7.5) % 15 - 7.5)
    if (!organic && yawErr > 0.5) issues.push(`yaw ${r3(t.yaw)}° (off 15° step by ${r3(yawErr)}°)`)
    if (t.tilt > 0.5 && !organic) issues.push(`tilted ${r3(t.tilt)}°`)
    if (issues.length) align.push({ name: t.name, kind: t.kind, organic, issues, minY: r3(minY), centre: [r3(cx), r3(cz)] })
  }
  // overlaps between statics (OBB SAT) — excluding stacked contact
  const overlaps = []
  const sObb = statics.filter((s) => s.obb)
  for (let a = 0; a < sObb.length; a++) for (let b = a + 1; b < sObb.length; b++) {
    const A = sObb[a], B = sObb[b]
    if (A.box.max[0] < B.box.min[0] || B.box.max[0] < A.box.min[0] || A.box.max[2] < B.box.min[2] || B.box.max[2] < A.box.min[2] || A.box.max[1] < B.box.min[1] || B.box.max[1] < A.box.min[1]) continue
    const depth = obbOverlap(A.obb, B.obb)
    if (depth > 0.05) overlaps.push({ a: A.name, b: B.name, depth: r3(depth) })
  }
  // row spacing among instances of one type
  const rows = []
  const byType = {}
  for (const i of instRecs) (byType[i.type] ??= []).push(i.pos)
  for (const [type, pts] of Object.entries(byType)) {
    if (pts.length < 3) continue
    const seen = new Set()
    for (let a = 0; a < pts.length; a++) for (let b = a + 1; b < pts.length; b++) {
      const [ax, , az] = pts[a], [bx, , bz] = pts[b]
      const L = Math.hypot(bx - ax, bz - az); if (L < 0.5) continue
      const ux = (bx - ax) / L, uz = (bz - az) / L
      const on = pts.map((p, k) => ({ k, t: (p[0] - ax) * ux + (p[2] - az) * uz, d: Math.abs((p[0] - ax) * -uz + (p[2] - az) * ux) })).filter((p) => p.d < 0.3)
      if (on.length < 4) continue
      const key = on.map((p) => p.k).sort((x, y) => x - y).join(',')
      if (seen.has(key)) continue
      seen.add(key)
      on.sort((x, y) => x.t - y.t)
      const gaps = on.slice(1).map((p, k) => p.t - on[k].t)
      const mn = Math.min(...gaps), mx = Math.max(...gaps)
      if (mx > 12) continue
      if (mn > 0 && mx / mn > 1.15) rows.push({ type, count: on.length, gaps: gaps.map(r3) })
    }
  }
  // clutter
  const colours = new Set()
  for (const s of [...statics, ...decals]) s.mats.forEach((m) => colours.add(m))
  for (const p of dyn) { const b = subtreeBox(j, nodes, p.idx, (x) => !x.name.startsWith('collision_')); b?.mats.forEach((m) => colours.add(m)) }
  const instTypes = new Set(instRecs.map((i) => i.type))
  for (const t of instTypes) { const piece = kitPiece(t); piece?.visual?.mats.forEach((m) => colours.add(`kit:${m}`)) }

  report.districts[d.id] = {
    counts: { statics: statics.length, decals: decals.length, instances: instRecs.length, instTypes: instTypes.size, props: dyn.length, proxies: proxies.length, areas: areas.filter((a) => a.name.startsWith('area_')).length },
    materials: [...colours].sort(),
    coverage, instCoverage, props, align, overlaps, rows,
  }
}
writeFileSync(out, JSON.stringify(report, null, 1))
console.log('kit pieces:', report.kitPieces.join(' '))
for (const [id, d] of Object.entries(report.districts)) {
  const noP = d.coverage.filter((c) => c.status === 'NO PROXY').length
  const mis = d.coverage.filter((c) => c.status === 'MISFIT').length
  const badProps = d.props.filter((p) => p.ratio !== null && (p.ratio < 0.6 || p.ratio > 1.4)).length
  console.log(id.padEnd(13), JSON.stringify(d.counts), `noProxy=${noP} misfit=${mis} badProps=${badProps}/${d.props.length} align=${d.align.length} overlaps=${d.overlaps.length} rows=${d.rows.length} mats=${d.materials.length}`)
}
