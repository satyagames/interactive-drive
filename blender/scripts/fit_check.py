"""
Proxy-vs-visual fit (doc 16 V3), run by validate.py on every arena file.

Two directions, both in world space after polish.py (so bevels count):

  coverage   every static visual that reaches the car's height band
             (BAND, game Y) lies within TOLERANCE of some `collision_` proxy.
             Points are the mesh's vertices plus samples along every edge
             clipped to the band, so a tall post whose vertices are all at
             its foot and its top is still tested. Proxies are convex
             (box, cylinder, sphere, hull), so checking the points of each
             convex part is enough.
  oversize   the proxy's own surface (all faces but the downward ones, up to
             DRIVE_TOP) stays within TOLERANCE of a visual where it lies
             outside it: no invisible walls (a sample inside the visual,
             such as the end face between two ring pieces, counts as 0). A bevelled visual corner sits a few cm inside the sharp
             proxy corner, so a proxy fails only when more than OVER_SHARE of
             its samples are further out, or any sample exceeds OVER_MAX.

Dynamic props are checked in their own space against their own colliders,
over their whole height. A visual that must not collide carries a custom
property `nocollide = "<reason>"` (the hedge berm, whose wall stands behind it).
"""

import math

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

#: The car's collider spans 0.18-2.04 m above the floor (rebuild.arcade.chassis).
BAND = (0.15, 2.05)
#: Proxy surfaces the car can touch: sides in the band, and tops it can drive onto.
DRIVE_TOP = 3.0
TOLERANCE = 0.05
OVER_SHARE = 0.10
OVER_MAX = 0.20
STEP = 0.25

#: Static visuals that never get a proxy: flat floor paint, the hedge (its wall
#: is behind it) and the collectibles (the runtime treats them as sensors).
SKIP_VISUAL = ('ground', 'roads', 'road_kerbs', 'boundary_berm', 'kit_dot', 'kit_golden', 'kit_shuriken')
SKIP_VISUAL_PREFIX = ('plaza_', 'decal_', 'collision_', 'dyn_')
#: Proxies with no visual by design.
SKIP_PROXY_PREFIX = ('collision_ground', 'collision_boundary_wall_')


def _kind(name):
    for suffix in ('_hulls', '_hull', '_sph', '_cyl'):
        if name.endswith(suffix):
            return suffix[1:]
    return 'box'


def _world_mesh(obj, depsgraph):
    """World-space vertices, edges and polygons of the evaluated mesh."""
    ev = obj.evaluated_get(depsgraph)
    mesh = ev.to_mesh()
    mw = obj.matrix_world
    verts = [mw @ v.co for v in mesh.vertices]
    edges = [tuple(e.vertices) for e in mesh.edges]
    polys = [tuple(p.vertices) for p in mesh.polygons]
    ev.to_mesh_clear()
    return verts, edges, polys


class Proxy:
    def __init__(self, obj, depsgraph):
        self.name = obj.name
        self.kind = _kind(obj.name)
        self.inv = obj.matrix_world.inverted()
        local = [v.co.copy() for v in obj.data.vertices]
        lo = Vector((min(v.x for v in local), min(v.y for v in local), min(v.z for v in local)))
        hi = Vector((max(v.x for v in local), max(v.y for v in local), max(v.z for v in local)))
        self.lo, self.hi = lo, hi
        self.centre = (lo + hi) / 2
        size = hi - lo
        # Same reading as src/world/colliders.js (game X/Z = Blender X/Y; up = Blender Z).
        self.radius = max(size.x, size.y) / 2 if self.kind == 'cyl' else max(size) / 2
        self.half_height = size.z / 2
        self.world = _world_mesh(obj, depsgraph)
        if self.kind in ('hull', 'hulls'):
            # A `_hulls` proxy is several convex hulls in one mesh (its loose parts); a `_hull` is one.
            polys = list(obj.data.polygons)
            parent = list(range(len(local)))

            def find(i):
                while parent[i] != i:
                    parent[i] = parent[parent[i]]
                    i = parent[i]
                return i
            if self.kind == 'hulls':
                for p in polys:
                    a = find(p.vertices[0])
                    for v in p.vertices[1:]:
                        parent[find(v)] = a
            groups = {}
            for p in polys:
                groups.setdefault(find(p.vertices[0]) if self.kind == 'hulls' else 0, []).append(p)
            self.islands = []
            for ps in groups.values():
                planes = [(p.normal.copy(), local[p.vertices[0]].copy()) for p in ps]
                bvh = BVHTree.FromPolygons(local, [tuple(p.vertices) for p in ps])
                self.islands.append((planes, bvh))

    def distance(self, p):
        q = self.inv @ p
        if self.kind == 'box':
            d = Vector((max(self.lo[i] - q[i], 0.0, q[i] - self.hi[i]) for i in range(3)))
            return d.length
        if self.kind == 'cyl':
            dr = math.hypot(q.x - self.centre.x, q.y - self.centre.y) - self.radius
            dz = abs(q.z - self.centre.z) - self.half_height
            return math.hypot(max(dr, 0.0), max(dz, 0.0))
        if self.kind == 'sph':
            return max(0.0, (q - self.centre).length - self.radius)
        best = math.inf
        for planes, bvh in self.islands:
            if all(n.dot(q - v) <= 1e-4 for n, v in planes):
                return 0.0
            hit = bvh.find_nearest(q)
            if hit[0] is not None:
                best = min(best, hit[3])
        return best


def _edge_points(verts, edges, lo, hi):
    """Vertices in the [lo, hi] height slab, plus samples along every edge clipped to it."""
    out = [v for v in verts if lo <= v.z <= hi]
    for a, b in edges:
        va, vb = verts[a], verts[b]
        za, zb = va.z, vb.z
        if (za < lo and zb < lo) or (za > hi and zb > hi):
            continue
        t0, t1 = 0.0, 1.0
        if abs(zb - za) > 1e-9:
            ta, tb = (lo - za) / (zb - za), (hi - za) / (zb - za)
            t0, t1 = max(0.0, min(ta, tb)), min(1.0, max(ta, tb))
        if t1 < t0:
            continue
        length = (vb - va).length * (t1 - t0)
        n = max(1, math.ceil(length / STEP))
        for k in range(n + 1):
            t = t0 + (t1 - t0) * k / n
            out.append(va.lerp(vb, t))
    return out


def _surface_points(proxy, top):
    """Samples on a proxy's faces (not the downward ones), between BAND[0] and `top`."""
    verts, _, polys = proxy.world
    out = []
    for poly in polys:
        pts = [verts[i] for i in poly]
        normal = (pts[1] - pts[0]).cross(pts[2] - pts[0])
        if normal.length < 1e-9:
            continue
        normal.normalize()
        if normal.z < -0.7:
            continue
        for i in range(1, len(pts) - 1):   # fan triangles
            a, b, c = pts[0], pts[i], pts[i + 1]
            n = max(1, math.ceil(max((b - a).length, (c - a).length) / STEP))
            for u in range(n + 1):
                for v in range(n + 1 - u):
                    p = a + (b - a) * (u / n) + (c - a) * (v / n)
                    if BAND[0] <= p.z <= top:
                        out.append(p)
    return out


def _skip_visual(obj):
    name = obj.name
    if obj.get('nocollide'):
        return True
    if name in SKIP_VISUAL or name.startswith(SKIP_VISUAL_PREFIX) or name.endswith('_LOD1'):
        return True
    node = obj.parent
    while node is not None:
        if node.name.startswith('dyn_'):
            return True
        node = node.parent
    return False


def check(objects, is_dynamic):
    """Returns (errors, stats) for one file's objects."""
    depsgraph = bpy.context.evaluated_depsgraph_get()
    errors = []
    stats = dict(visualsTested=0, pointsTested=0, proxiesTested=0, worstCoverage=0.0, worstOversize=0.0)

    meshes = [o for o in objects if o.type == 'MESH']
    static_proxies = [Proxy(o, depsgraph) for o in meshes if o.name.startswith('collision_') and is_dynamic(o) is None]
    static_visuals = [o for o in meshes if not _skip_visual(o) and is_dynamic(o) is None]

    # ---- statics: coverage
    for obj in static_visuals:
        verts, edges, _ = _world_mesh(obj, depsgraph)
        points = _edge_points(verts, edges, *BAND)
        if not points:
            continue
        stats['visualsTested'] += 1
        stats['pointsTested'] += len(points)
        worst, at = 0.0, None
        for p in points:
            d = min((px.distance(p) for px in static_proxies), default=math.inf)
            if d > worst:
                worst, at = d, p
        stats['worstCoverage'] = max(stats['worstCoverage'], min(worst, 99.0))
        if worst > TOLERANCE:
            where = f'({at.x:.1f}, {at.z:.2f}, {-at.y:.1f})' if at is not None else ''
            errors.append(f'fit: {obj.name} sticks out {worst:.2f} m past every collider at {where}' if worst < math.inf
                          else f'fit: {obj.name} has no collider')

    # ---- statics: oversize
    tree = None
    parts = []   # one tree per visual, for points inside one part but nearest another's surface
    if static_visuals:
        all_v, all_p = [], []
        for obj in static_visuals + [o for o in meshes if o.name.startswith('anim_')]:
            verts, _, polys = _world_mesh(obj, depsgraph)
            if polys:
                parts.append(BVHTree.FromPolygons(verts, polys))
            base = len(all_v)
            all_v.extend(verts)
            all_p.extend(tuple(base + i for i in p) for p in polys)
        tree = BVHTree.FromPolygons(all_v, all_p) if all_p else None
    for proxy in static_proxies:
        if proxy.name.startswith(SKIP_PROXY_PREFIX) or '_invisible_' in proxy.name:
            continue
        samples = _surface_points(proxy, DRIVE_TOP)
        if not samples:
            continue
        stats['proxiesTested'] += 1
        dists = [_outside(tree, p) for p in samples]
        # Overlapping visuals (the interlocking gears): a point inside one
        # part can be nearest the other's surface. Inside any part is inside.
        dists = [0.0 if d > TOLERANCE and any(_outside(t, p) == 0.0 for t in parts) else d for d, p in zip(dists, samples)]
        far = sum(1 for d in dists if d > TOLERANCE)
        worst = max(dists)
        stats['worstOversize'] = max(stats['worstOversize'], min(worst, 99.0))
        if far / len(dists) > OVER_SHARE or worst > OVER_MAX:
            errors.append(f'fit: {proxy.name} stands {worst:.2f} m clear of any visual ({far}/{len(dists)} samples over {TOLERANCE} m)')

    # ---- dynamic props: their visual vs their own colliders, whole height
    roots = {}
    for o in meshes:
        root = is_dynamic(o)
        if root is not None:
            roots.setdefault(root.name, []).append(o)
    seen_types = set()
    for root_name, parts in roots.items():
        root = bpy.data.objects[root_name]
        kind = root.get('type', root_name)
        if kind in seen_types:
            continue   # every instance of a type shares one mesh and one recipe
        seen_types.add(kind)
        proxies = [Proxy(o, depsgraph) for o in parts if o.name.startswith('collision_')]
        vis = [o for o in parts if not o.name.startswith('collision_')]
        if not proxies or not vis:
            continue
        verts, edges, polys = _world_mesh(vis[0], depsgraph)
        points = _edge_points(verts, edges, -1e9, 1e9)
        worst = max((min(px.distance(p) for px in proxies) for p in points), default=0.0)
        if worst > TOLERANCE:
            errors.append(f'fit: prop {kind} visual sticks out {worst:.2f} m past its colliders')
        tree_p = BVHTree.FromPolygons(verts, polys)
        for proxy in proxies:
            samples = _all_surface(proxy)
            dists = [_outside(tree_p, p) for p in samples]
            if dists and (sum(1 for d in dists if d > TOLERANCE) / len(dists) > OVER_SHARE or max(dists) > OVER_MAX):
                errors.append(f'fit: prop {kind} collider {proxy.name} stands {max(dists):.2f} m clear of its visual')
    return errors, stats


def _outside(tree, p):
    """
    How far `p` is outside the visual surface: 0 inside it (the end faces of
    ring pieces, or a box face buried in a merged part, are not walls).
    """
    if tree is None:
        return math.inf
    loc, normal, _, dist = tree.find_nearest(p)
    if loc is None:
        return math.inf
    return 0.0 if normal.dot(p - loc) < 0 else dist


def _all_surface(proxy):
    """Every face of a prop collider (a prop can land on any side)."""
    verts, _, polys = proxy.world
    out = []
    for poly in polys:
        pts = [verts[i] for i in poly]
        for i in range(1, len(pts) - 1):
            a, b, c = pts[0], pts[i], pts[i + 1]
            n = max(1, math.ceil(max((b - a).length, (c - a).length) / STEP))
            for u in range(n + 1):
                for v in range(n + 1 - u):
                    out.append(a + (b - a) * (u / n) + (c - a) * (v / n))
    return out
