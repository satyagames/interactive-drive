"""
Layout rules (doc 16 V4; docs/blender-conventions.md "Layout rules"), run by
validate.py on every district file. Game space throughout (Blender Z is up,
game Z is -Blender Y).

  grid      every static visual's centre and every dyn_ root, area_ and
            trigger_ sits on a GRID m grid in its district frame
            (scene["layout_frame"] = (x, z, yaw)); world yaw on 15 deg steps;
            no tilt
  contact   a static's underside within CONTACT of the floor or of the top of
            a static under it; a prop's root resting likewise
  overlap   two static visuals of different groups interpenetrate by more than
            OVERLAP (oriented boxes)
  spacing   station areas overlap nothing (each other, statics); the gateway
            opening is clear GATE_CLEAR m either side; exhibit clusters
            (obj["group"] or the object itself) and the playground keep
            CLUSTER_GAP m apart
  rows      props of one kind in one row are evenly spaced (largest gap /
            smallest <= ROW_RATIO)
  palette   at most PALETTE colour families: the district family
            (scene["layout_family"], its colour and lighter steps), white,
            grey and one accent; untinted matcaps count by name

Exemptions are custom properties on the object, saying what and why:
  layout = "organic"   no grid, no yaw (trees, blobs)
  layout = "radial"    no grid (placed on a ring or a fan; yaw still on 15)
  layout = "camera"    yaw faces the camera azimuth (the HQ monument)
  layout = "sunk"      intentionally below the floor (dome, portal, berm)
  layout = "span"      rests on supports beside it, not under its centre
  layout = "mounted"   fixed to another object's face (sign text): no grid or
                       contact test
  layout = "ring"      its box is meaningless (the hedge round the arena): no
                       grid, overlap or spacing test
  layout = "figure"    props laid out as a shape (the cone "10", a brick bond):
                       no row test
  palette = "exempt"   its colours are its subject (Studio swatches, pencil)
  group = "<name>"     one assembly: its parts may touch and overlap. Without
                       it, `group_of()` groups by name: a district's landmark
                       parts, the gateway (posts + lintel), each pod with its
                       roof, each Decade arch
"""

import math

from mathutils import Vector

GRID = 0.5
SNAP = 0.011
YAW_STEP = 15.0
YAW_TOL = 0.5
CONTACT = 0.011
OVERLAP = 0.05
GATE_CLEAR = 2.0
CLUSTER_GAP = 1.5
ROW_RATIO = 1.15
PALETTE = 4
WHITE, GREY = '#F4F2EC', '#DADFE3'
#: Flat floor paint and ground pieces: no contact, grid or spacing rules.
FLOOR = ('plaza_', 'decal_', 'ground', 'roads', 'road_kerbs')


def tags(obj):
    """An object's layout tags (comma-separated, e.g. "camera,span")."""
    return {t.strip() for t in str(obj.get('layout', '')).split(',') if t.strip()}


def group_of(obj):
    """The assembly an object belongs to (see the module docstring)."""
    if obj.get('group'):
        return str(obj['group'])
    n = obj.name
    if '_gatepost_' in n or n.endswith('_lintel'):
        return 'gateway'
    if n.startswith('pod_'):
        for suffix in ('_roof', '_rail'):
            if n.endswith(suffix):
                return n[:-len(suffix)]
        return n
    parts = n.split('_')
    if n.startswith('landmark_decade_arch_'):
        return '_'.join(parts[:4])
    if n.startswith('landmark_hq_'):
        return '_'.join(parts[:3])
    if n.startswith('landmark_') or n.startswith('anim_'):
        return '_'.join(parts[:2])
    return n


def is_dynamic(obj):
    node = obj
    while node is not None:
        if node.name.startswith('dyn_'):
            return node
        node = node.parent
    return None


def world_box(obj):
    """World AABB in game space: (min x, min y(up), min z), (max ...)."""
    pts = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    gx = [p.x for p in pts]
    gy = [p.z for p in pts]
    gz = [-p.y for p in pts]
    return (min(gx), min(gy), min(gz)), (max(gx), max(gy), max(gz))


def footprint(obj):
    """Oriented floor rectangle (centre x, z; half u, v; angle) of an object's local box."""
    lo, hi = Vector(obj.bound_box[0]), Vector(obj.bound_box[6])
    centre = obj.matrix_world @ ((lo + hi) / 2)
    m = obj.matrix_world.to_3x3()
    ax = m @ Vector((1, 0, 0))
    ay = m @ Vector((0, 1, 0))
    hu = (hi.x - lo.x) / 2 * Vector((ax.x, ax.y)).length
    hv = (hi.y - lo.y) / 2 * Vector((ay.x, ay.y)).length
    ang = math.atan2(ax.y, ax.x)
    return (centre.x, -centre.y), (hu, hv), ang


def rect_corners(rect):
    (cx, cz), (hu, hv), a = rect
    # Blender XY angle -> game (x, z): z = -y
    ux, uz = math.cos(a), -math.sin(a)
    vx, vz = -uz, ux
    return [(cx + su * hu * ux + sv * hv * vx, cz + su * hu * uz + sv * hv * vz) for su, sv in ((1, 1), (1, -1), (-1, -1), (-1, 1))]


def rect_gap(a, b):
    """Separation between two oriented rectangles (0 if they touch or overlap): SAT, largest gap over the 4 axes."""
    ca, cb = rect_corners(a), rect_corners(b)
    gap = -math.inf
    for poly in (ca, cb):
        for i in range(2):
            (x1, z1), (x2, z2) = poly[i], poly[i + 1]
            nx, nz = z2 - z1, x1 - x2
            n = math.hypot(nx, nz) or 1.0
            nx, nz = nx / n, nz / n
            pa = [x * nx + z * nz for x, z in ca]
            pb = [x * nx + z * nz for x, z in cb]
            gap = max(gap, max(min(pb) - max(pa), min(pa) - max(pb)))
    return gap


def obb_depth(a, b):
    """Penetration depth of two objects' oriented local boxes (0 when apart)."""
    def frame(obj):
        lo, hi = Vector(obj.bound_box[0]), Vector(obj.bound_box[6])
        m = obj.matrix_world.to_3x3()
        axes = [m @ Vector(v) for v in ((1, 0, 0), (0, 1, 0), (0, 0, 1))]
        half = [(hi[i] - lo[i]) / 2 * axes[i].length for i in range(3)]
        axes = [v.normalized() if v.length > 1e-9 else v for v in axes]
        return obj.matrix_world @ ((lo + hi) / 2), axes, half
    ca, aa, ha = frame(a)
    cb, ab, hb = frame(b)
    d = cb - ca
    depth = math.inf
    for axis in aa + ab + [x.cross(y) for x in aa for y in ab]:
        if axis.length < 1e-6:
            continue
        axis = axis.normalized()
        ra = sum(ha[i] * abs(aa[i].dot(axis)) for i in range(3))
        rb = sum(hb[i] * abs(ab[i].dot(axis)) for i in range(3))
        depth = min(depth, ra + rb - abs(d.dot(axis)))
        if depth <= 0:
            return 0.0
    return depth


def yaw_deg(obj):
    return math.degrees(obj.matrix_world.to_euler('XYZ').z)


def off_step(value, step, tol):
    r = value % step
    return min(r, step - r) > tol


def check(objects, scene, file_label):
    errors = []
    stats = dict(grid=0, yaw=0, tilt=0, contact=0, overlap=0, spacing=0, rows=0, palette=0, families=0)
    if file_label in ('arena_kit',):
        return errors, stats
    fx, fz, fyaw = tuple(scene.get('layout_frame', (0.0, 0.0, 0.0)))
    cy, sy = math.cos(fyaw), math.sin(fyaw)

    def local(x, z):
        dx, dz = x - fx, z - fz
        return dx * cy - dz * sy, dx * sy + dz * cy

    def fail(kind, text):
        stats[kind] += 1
        errors.append(f'layout {kind}: {text}')

    meshes = [o for o in objects if o.type == 'MESH']
    statics = [o for o in meshes if not o.name.startswith(('collision_',) + FLOOR) and is_dynamic(o) is None
               and not o.name.endswith('_LOD1') and not o.name.startswith('kit_')]
    roots = [o for o in objects if o.name.startswith('dyn_') and o.parent is None]
    volumes = [o for o in objects if o.name.startswith(('area_', 'trigger_'))]
    insts = [o for o in objects if o.name.startswith('inst_')]

    # ---- grid, yaw, tilt
    def grid_yaw(obj, centre, what):
        t = tags(obj)
        if 'organic' not in t:
            yaw = yaw_deg(obj)
            if 'camera' not in t and off_step(yaw, YAW_STEP, YAW_TOL):
                fail('yaw', f'{obj.name} {what} yaw {yaw:.1f} deg is off the 15 deg steps')
            e = obj.matrix_world.to_euler('XYZ')
            if 'camera' not in t and 'span' not in t and (abs(e.x) > math.radians(0.5) or abs(e.y) > math.radians(0.5)) and obj.type == 'MESH':
                fail('tilt', f'{obj.name} is tilted ({math.degrees(e.x):.1f}, {math.degrees(e.y):.1f} deg)')
        if t & {'organic', 'radial', 'camera', 'mounted'}:
            return
        lx, lz = local(*centre)
        if off_step(lx + 1000, GRID, SNAP) or off_step(lz + 1000, GRID, SNAP):
            fail('grid', f'{obj.name} {what} at ({lx:.2f}, {lz:.2f}) in the district frame is off the {GRID} m grid')

    statics = [o for o in statics if 'ring' not in tags(o)]
    for obj in statics:
        # The object's origin where it has one (a clock face on a clock's front
        # has its centre off the clock's grid point by design), else its centre.
        o = obj.matrix_world.translation
        grid_yaw(obj, (o.x, -o.y) if o.length > 1e-6 else footprint(obj)[0], 'origin')
    for obj in volumes + [i for i in insts if i.get('type') not in ('tree-a', 'tree-b', 'tree-c')]:
        p = obj.matrix_world.translation
        grid_yaw(obj, (p.x, -p.y), 'root')
    for obj in roots:   # props: yaw only (the grid rule is for statics)
        t = tags(obj)
        if not t & {'organic', 'camera'} and off_step(yaw_deg(obj), YAW_STEP, YAW_TOL):
            fail('yaw', f'{obj.name} yaw {yaw_deg(obj):.1f} deg is off the 15 deg steps')

    # ---- contact
    boxes = {o.name: world_box(o) for o in statics}
    for obj in statics:
        t = tags(obj)
        if t & {'sunk', 'span', 'organic', 'mounted'}:
            continue
        (x0, y0, z0), (x1, y1, z1) = boxes[obj.name]
        if abs(y0) <= CONTACT or (y1 - y0 < 0.12 and y1 < 0.2):
            continue   # on the floor, or floor paint (the PACE oval lies on the plaza)
        rest = False
        for other in statics:
            if other is obj:
                continue
            (a0, b0, c0), (a1, b1, c1) = boxes[other.name]
            if a0 < x1 and x0 < a1 and c0 < z1 and z0 < c1 and abs(b1 - y0) <= CONTACT:
                rest = True
                break
        if not rest:
            fail('contact', f'{obj.name} underside at {y0:.3f} m rests on nothing (floating or sunk)')

    # ---- overlap
    for i, a in enumerate(statics):
        for b in statics[i + 1:]:
            if group_of(a) == group_of(b):
                continue
            (ax0, ay0, az0), (ax1, ay1, az1) = boxes[a.name]
            (bx0, by0, bz0), (bx1, by1, bz1) = boxes[b.name]
            if ax1 < bx0 or bx1 < ax0 or ay1 < by0 or by1 < ay0 or az1 < bz0 or bz1 < az0:
                continue
            depth = obb_depth(a, b)
            if depth > OVERLAP:
                fail('overlap', f'{a.name} and {b.name} interpenetrate by {depth:.2f} m')

    # ---- spacing
    areas = [o for o in volumes if o.name.startswith('area_')]
    rects = {o.name: footprint(o) for o in statics}

    def volume_rect(o):
        p = o.matrix_world.translation
        s = o.matrix_world.to_scale()
        return (p.x, -p.y), (s.x, s.y), o.matrix_world.to_euler('XYZ').z

    for i, a in enumerate(areas):
        ra = volume_rect(a)
        for b in areas[i + 1:]:
            if rect_gap(ra, volume_rect(b)) < 0:
                fail('spacing', f'{a.name} overlaps {b.name}')
        for obj in statics:
            if 'span' in tags(obj) or boxes[obj.name][0][1] > 2.5:
                continue
            if rect_gap(ra, rects[obj.name]) < -0.01:
                fail('spacing', f'{a.name} overlaps {obj.name}')
    for gate in [o for o in volumes if o.name.startswith('trigger_stamp_')]:
        (cx, cz), (hu, hv), ang = volume_rect(gate)
        zone = ((cx, cz), (hu, hv + GATE_CLEAR), ang)
        for obj in statics:
            if group_of(obj) == 'gateway' or boxes[obj.name][0][1] > 2.5:
                continue
            if rect_gap(zone, rects[obj.name]) < 0:
                fail('spacing', f'{obj.name} stands in the {GATE_CLEAR} m clear zone of {gate.name}')
        for root in roots:
            p = root.matrix_world.translation
            if rect_gap(zone, ((p.x, -p.y), (0.3, 0.3), 0.0)) < 0:
                fail('spacing', f'{root.name} stands in the {GATE_CLEAR} m clear zone of {gate.name}')
    clusters = {}
    for obj in statics:
        if group_of(obj) == 'gateway':
            continue
        clusters.setdefault(group_of(obj), []).append(obj)
    names = sorted(clusters)
    for i, a in enumerate(names):
        for b in names[i + 1:]:
            gap = min(rect_gap(rects[x.name], rects[y.name]) for x in clusters[a] for y in clusters[b])
            if gap < CLUSTER_GAP - 0.01:
                fail('spacing', f'{a} and {b} are {max(gap, 0):.2f} m apart (< {CLUSTER_GAP} m)')

    # ---- rows (props of one kind, one level, one local row)
    lines = {}
    for root in roots:
        if 'figure' in tags(root):
            continue
        p = root.matrix_world.translation
        lx, lz = local(p.x, -p.y)
        lines.setdefault((root.get('type'), round(p.z, 1)), []).append((lz, lx))
    rows = {}
    for (kind, y), pts in lines.items():   # split into rows where lz jumps by more than 0.3 m
        pts.sort()
        start = 0
        for k in range(1, len(pts) + 1):
            if k == len(pts) or pts[k][0] - pts[k - 1][0] > 0.3:
                rows[(kind, round(pts[start][0], 2), y)] = [x for _, x in pts[start:k]]
                start = k
    for (kind, lz, y), xs in rows.items():
        if len(xs) < 3:
            continue
        xs.sort()
        gaps = [b - a for a, b in zip(xs, xs[1:])]
        if min(gaps) > 0 and max(gaps) / min(gaps) > ROW_RATIO:
            fail('rows', f'{kind} row at lz {lz} y {y}: gaps {min(gaps):.2f}-{max(gaps):.2f} m')

    # ---- palette
    family = set(h.upper() for h in scene.get('layout_family', []))
    accent = str(scene.get('layout_accent', ''))
    seen = set()
    for obj in statics + [c for r in roots for c in r.children if not c.name.startswith('collision_')]:
        if str(obj.get('palette', '')) == 'exempt' or str(getattr(obj.parent, 'get', lambda *_: '')('palette', '')) == 'exempt':
            continue
        for slot in obj.material_slots:
            mat = slot.material
            if mat is None or not mat.name.startswith('mc_'):
                continue
            body = mat.name[3:]
            if '__' in body:
                matcap, hexcode = body.split('__', 1)
                hexcode = '#' + hexcode.upper()
                if hexcode in family:
                    seen.add('family')
                elif hexcode == WHITE:
                    seen.add('white')
                elif hexcode == GREY:
                    seen.add('grey')
                else:
                    seen.add(hexcode)
            elif body in ('ivory', 'paper', 'neutral'):
                seen.add('white')
            elif body == 'brand-green':
                continue   # the Deloitte green is the brand, not a district colour
            elif body == accent:
                seen.add(f'accent:{body}')
            else:
                seen.add(body)
    stats['families'] = len(seen)
    stats['palette_used'] = sorted(seen)
    if len(seen) > PALETTE:
        fail('palette', f'{len(seen)} colour families (> {PALETTE}): {", ".join(sorted(seen))}')
    return errors, stats
