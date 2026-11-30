"""
Shared helpers for the Pursuit Arena generators (Blender 5.x, headless).

Everything here is authored in **game space** -- metres, +Y up, -Z north,
+X east (docs/pursuit-arena/02 §2) -- and converted to Blender's Z-up space at
object-creation time, so the coordinates in the generators read exactly like
the design doc. The glTF exporter's +Y-up conversion turns them back on export
(docs/blender-conventions.md "Axis conversion").

    game (x, y, z)  ->  Blender (x, -z, y)
    game yaw (about +Y) == Blender rotation about +Z, same sign
    game pitch (about +X) == Blender rotation about +X, same sign

Naming contract (docs/pursuit-arena/04 §2):

    collision_*[_cyl|_sph]   static collider proxy (never rendered)
    dyn_<type>_<n>           dynamic body root; children: one visual mesh +
                             collision_ primitives; custom props mass,
                             friction, restitution, sfx, type
    inst_<type>_<n>          empty: place a kit instance of <type> here
    area_<contentId>         cube empty: Enter area, half extents from scale
    trigger_<id>             cube empty: passive trigger (stamps)
    collect_<kind>_<n>       empty: collectible spawn (dot / golden / shuriken)
    spawn_<id>               empty: respawn point, car faces the empty's -Z
    sfx_<id>                 sphere empty: ambient emitter, radius from scale
    decal_<id>               flat plate: floor typography / board (visual)

Materials are named `mc_<matcap>` or `mc_<matcap>__<RRGGBB>` (a tint the
runtime multiplies into the matcap); see `material()`.
"""

import json
import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SEED_PATH = os.path.join(ROOT, 'content', 'arena.seed.json')

# Budgets from docs/pursuit-arena/04 §3, checked by validate.py.
BUDGETS = {
    'district': 25000,
    'landmark': 6000,
    # V2: HQ is the hero (doc 16 V2.4 allows a hero up to 50k); its tower,
    # bands and "10" carry the 32-segment rounds and 3-segment bevels.
    'landmark_hero': 9000,
    'pod': 1200,
    'prop': 300,
    # V2: blob canopies (doc 16 V2.3). Doc 04 said 250; doc 16 allows props
    # up to 5k. Trees are instanced, so this is per tree type, not per tree.
    'tree': 320,
    # V5: letters are extruded Inter glyphs with soft curve bevels (were 3x5 box stacks).
    'letter': 1600,
}

#: V5 (doc 16): the extruded titles' face, a static ExtraBold cut of Inter (SIL OFL 1.1) made by tools/make-fonts.py.
FONT_PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'blender', 'fonts', 'Inter-ExtraBold.ttf')
#: Measured once (`_cap_ratio()`): Blender's text size is not the font's em, so a capital height is calibrated on 'H'.
_CAP = None


# ---- CLI + scene -----------------------------------------------------------

def args():
    """`blender -b -P script.py -- --id audit --out path` -> {'id': 'audit', 'out': 'path'}."""
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    out = {}
    key = None
    for token in argv:
        if token.startswith('--'):
            key = token[2:]
            out[key] = True
        elif key:
            out[key] = token
            key = None
    return out


def require_blender_5():
    major = bpy.app.version[0]
    if major < 5:
        raise SystemExit(f'Pursuit Arena generators target Blender 5.x; this is {bpy.app.version_string}')


def fresh_scene(collection_name):
    """Empty the startup file and make one collection that everything goes into."""
    require_blender_5()
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for coll in list(bpy.data.collections):
        bpy.data.collections.remove(coll)
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.cameras, bpy.data.lights):
        for item in list(block):
            block.remove(item)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1.0
    coll = bpy.data.collections.new(collection_name)
    scene.collection.children.link(coll)
    return coll


def save(path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=path, check_existing=False, compress=True)


def load_seed():
    with open(SEED_PATH, encoding='utf-8') as handle:
        return json.load(handle)


def load_ui():
    """content/ui.json: interface copy, such as the title the intro letters spell (CLAUDE.md rule 3)."""
    with open(os.path.join(os.path.dirname(SEED_PATH), 'ui.json'), encoding='utf-8') as handle:
        return json.load(handle)


def sign_name(name):
    """A district's short sign name from its content name: 'Audit: Assurance Citadel' -> 'Audit', 'III. R&R Arena' -> 'R&R Arena'."""
    head = name.split(':')[0].split(' \u2014 ')[0].strip()
    parts = head.split(' ', 1)
    if len(parts) == 2 and parts[0].rstrip('.').upper() in ('I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'):
        head = parts[1]
    return head


# ---- space conversion --------------------------------------------------------

def g2b(x, y, z):
    return Vector((x, -z, y))


def polar(radius, angle_deg):
    """Doc 02 placement: theta clockwise from north. Returns game (x, z)."""
    t = math.radians(angle_deg)
    return radius * math.sin(t), -radius * math.cos(t)


class Frame:
    """
    A local layout frame: origin at a district centre, local -Z pointing at
    the arena centre (the district's front door). `to_world(lx, lz)` gives
    game (x, z); `yaw(local_yaw)` gives a world yaw for objects in the frame.
    """

    def __init__(self, x, z, yaw):
        self.x, self.z, self.yaw_rad = x, z, yaw

    @classmethod
    def facing_centre(cls, x, z):
        if abs(x) < 1e-6 and abs(z) < 1e-6:
            return cls(0.0, 0.0, 0.0)
        # Local forward (0, -1) must point from (x, z) towards the origin.
        # V4: snapped to the nearest 15 deg step when within 0.1 deg: the seed
        # rounds pillar centres (90.9, 52.5 for 90.933, 52.5), which turned
        # every pillar by 0.01 deg off the layout grid.
        yaw = math.atan2(x, z)
        step = math.radians(15)
        snapped = round(yaw / step) * step
        return cls(x, z, snapped if abs(snapped - yaw) < math.radians(0.1) else yaw)

    def to_world(self, lx, lz):
        c, s = math.cos(self.yaw_rad), math.sin(self.yaw_rad)
        return self.x + lx * c + lz * s, self.z - lx * s + lz * c

    def yaw(self, local_yaw=0.0):
        return self.yaw_rad + local_yaw


# ---- materials ---------------------------------------------------------------

def material(matcap, tint=None):
    """`mc_<matcap>` or `mc_<matcap>__<RRGGBB>`; viewport colour for readability only."""
    name = f'mc_{matcap}' + (f'__{tint.lstrip("#").upper()}' if tint else '')
    mat = bpy.data.materials.get(name)
    if mat:
        return mat
    mat = bpy.data.materials.new(name)
    hexcode = (tint or '#B8B2A7').lstrip('#')
    r, g, b = (int(hexcode[i:i + 2], 16) / 255 for i in (0, 2, 4))
    mat.diffuse_color = (r, g, b, 1.0)
    return mat


# ---- mesh building -----------------------------------------------------------

#: V2 (doc 16 V2.2): round things get at least one segment per this many
#: metres of circumference (0.6 m: a 6 m tower at 28 sides bulges 4 cm, under a
#: pixel at default zoom), at least SEG_MIN and (unless asked) at most SEG_MAX,
#: so no cylinder or sphere shows polygons at default zoom.
SEG_LENGTH = 0.6
SEG_MIN = 8
SEG_MAX = 28


def round_segments(radius, segments, facets=False):
    if facets:
        return segments
    want = math.ceil(math.tau * radius / SEG_LENGTH)
    return max(segments, SEG_MIN, min(want, SEG_MAX))


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_linear(hexcode):
    h = hexcode.lstrip('#')
    return tuple(srgb_to_linear(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4))


#: Name of the colour attribute the exporter writes as COLOR_0 (V2: tints).
COLOR_ATTR = 'Col'


class MeshBuilder:
    """
    Accumulates game-space primitives into one bmesh, so a whole compound
    shape (a landmark, a letter) becomes one object and one draw.
    Positions are relative to the object's origin, in game axes.

    `paint(hex)` colours the primitives that follow (a per-vertex colour that
    multiplies the mesh's material tint; export_arena.py), so one mesh and one
    draw can carry, say, a green canopy on a brown trunk.
    """

    def __init__(self):
        self.bm = bmesh.new()
        self._paint = None
        self._painted = []   # (first new vertex index, colour)
        self._any_paint = False

    def paint(self, hexcode=None):
        self.bm.verts.ensure_lookup_table()
        self._painted.append((len(self.bm.verts), hex_linear(hexcode) if hexcode else (1.0, 1.0, 1.0)))
        self._any_paint = self._any_paint or hexcode is not None
        return self

    def _matrix(self, centre, size, yaw=0.0, pitch=0.0):
        # Game (w, h, d) -> Blender (w, d, h); rotations as documented above.
        loc = g2b(*centre)
        rot = Matrix.Rotation(yaw, 4, 'Z') @ Matrix.Rotation(pitch, 4, 'X')
        scale = Matrix.Diagonal((size[0], size[2], size[1], 1.0))
        return Matrix.Translation(loc) @ rot @ scale

    def box(self, centre, size, yaw=0.0, pitch=0.0):
        bmesh.ops.create_cube(self.bm, size=1.0, matrix=self._matrix(centre, size, yaw, pitch))
        return self

    def cylinder(self, centre, radius, height, segments=12, top_radius=None, yaw=0.0, pitch=0.0, facets=False):
        segments = round_segments(max(radius, top_radius or 0.0), segments, facets)
        m = self._matrix(centre, (1, 1, 1), yaw, pitch)
        bmesh.ops.create_cone(
            self.bm, cap_ends=True, cap_tris=False, segments=segments,
            radius1=radius, radius2=radius if top_radius is None else top_radius,
            depth=height, matrix=m,
        )
        return self

    def sphere(self, centre, radius, segments=10, rings=6, cap=SEG_MAX):
        segments = min(round_segments(radius, segments), max(segments, cap))
        rings = max(rings, segments // 2)
        bmesh.ops.create_uvsphere(
            self.bm, u_segments=segments, v_segments=rings, radius=radius,
            matrix=self._matrix(centre, (1, 1, 1)),
        )
        return self

    def blob(self, centre, radius, squash=1.0, stretch=1.0, subdivisions=2, segments=None):
        """
        A soft organic lump (canopies, bushes), `squash` scales its height,
        `stretch` its width: an icosphere (80 tris at subdivisions 2), or with
        `segments` a UV sphere, whose rounder silhouette suits a lone canopy.
        """
        m = self._matrix(centre, (radius * stretch, radius * squash, radius * stretch))
        if segments:
            bmesh.ops.create_uvsphere(self.bm, u_segments=segments, v_segments=segments // 2, radius=1.0, matrix=m)
        else:
            bmesh.ops.create_icosphere(self.bm, subdivisions=subdivisions, radius=1.0, matrix=m)
        return self

    def wedge(self, centre, length, width, height, yaw=0.0):
        """A ramp: rises from 0 at local +Z (back) to `height` at local -Z (front)."""
        hw, hl = width / 2, length / 2
        pts = [(-hw, 0, hl), (hw, 0, hl), (hw, 0, -hl), (-hw, 0, -hl), (-hw, height, -hl), (hw, height, -hl)]
        m = Matrix.Translation(g2b(*centre)) @ Matrix.Rotation(yaw, 4, 'Z')
        verts = [self.bm.verts.new(m @ g2b(*p)) for p in pts]
        for face in ((0, 1, 2, 3), (3, 2, 5, 4), (0, 3, 4), (1, 5, 2), (0, 4, 5, 1)):
            self.bm.faces.new([verts[i] for i in face])
        return self

    def ring(self, centre, radius, tube, segments=16, thickness=None, vertical=True, yaw=0.0, skip=()):
        """
        A ring band (the "0", portals, arches, stadium walls): a rectangle
        `tube` wide (radially) and `thickness` deep, swept round a circle.
        Vertical rings stand in the local XY plane (yawed about +Y), angle 0 at
        local +X, counter-clockwise towards +Y; horizontal rings lie on the
        floor, angle 0 at +X towards +Z (no yaw: the caller's object yaw turns
        them). `segments` divides the circle for `skip` (openings: segment i
        spans i/segments to (i+1)/segments of a turn); each run is swept as one
        seamless band, subdivided finely enough to look round (V2: these were
        separate boxes, faceted and seamed).
        """
        depth = thickness or tube
        fine = max(round_segments(radius + tube / 2, segments), segments)
        per = max(1, math.ceil(fine / segments))
        c, s = math.cos(yaw), math.sin(yaw)
        inner, outer = radius - tube / 2, radius + tube / 2

        def point(r, a, d):
            if vertical:
                lx, ly, lz = r * math.cos(a), r * math.sin(a), d
                return g2b(centre[0] + lx * c + lz * s, centre[1] + ly, centre[2] - lx * s + lz * c)
            return g2b(centre[0] + r * math.cos(a), centre[1] + d, centre[2] + r * math.sin(a))

        # Runs of consecutive kept segments (wrapping round when the ring has an opening).
        kept = [i for i in range(segments) if i not in skip]
        if not kept:
            return self
        closed = len(kept) == segments
        runs = []
        if closed:
            runs = [(0, segments)]
        else:
            first = next(i for i in range(segments) if i not in skip and (i - 1) % segments in skip)
            i = first
            while True:
                length = 0
                while (i + length) % segments not in skip and length < segments:
                    length += 1
                runs.append((i, length))
                i = (i + length) % segments
                while i in skip:
                    i = (i + 1) % segments
                if i == first:
                    break
        hd = depth / 2
        for start, length in runs:
            steps = length * per
            rings = []
            for k in range(steps + (0 if closed else 1)):
                a = (start + k / per) / segments * math.tau
                rings.append([self.bm.verts.new(point(r, a, d)) for r, d in ((inner, -hd), (outer, -hd), (outer, hd), (inner, hd))])
            count = len(rings)
            for k in range(steps if closed else count - 1):
                p, q = rings[k], rings[(k + 1) % count]
                for j in range(4):
                    jn = (j + 1) % 4
                    self.bm.faces.new((p[j], p[jn], q[jn], q[j]))
            if not closed:
                self.bm.faces.new(rings[0])
                self.bm.faces.new(list(reversed(rings[-1])))
        return self

    def annulus(self, centre, inner, outer, y=0.0, segments=96):
        """A flat ring on the floor (ring roads), top face only."""
        verts_in, verts_out = [], []
        for i in range(segments):
            a = i / segments * math.tau
            verts_in.append(self.bm.verts.new(g2b(centre[0] + inner * math.cos(a), y, centre[2] + inner * math.sin(a))))
            verts_out.append(self.bm.verts.new(g2b(centre[0] + outer * math.cos(a), y, centre[2] + outer * math.sin(a))))
        for i in range(segments):
            j = (i + 1) % segments
            self.bm.faces.new((verts_out[i], verts_out[j], verts_in[j], verts_in[i]))
        return self

    def plate(self, centre, width, depth, yaw=0.0):
        """A flat rectangle on the floor (spokes, boards), top face only."""
        hw, hd = width / 2, depth / 2
        m = Matrix.Translation(g2b(*centre)) @ Matrix.Rotation(yaw, 4, 'Z')
        verts = [self.bm.verts.new(m @ g2b(x, 0, z)) for x, z in ((-hw, hd), (hw, hd), (hw, -hd), (-hw, -hd))]
        self.bm.faces.new(verts)
        return self

    def text(self, body, cap, depth, centre=(0, 0, 0), yaw=0.0, align='CENTER', resolution=2, bevel=None, flat=False):
        """
        Extruded text from FONT_PATH (V5): `cap` is the capital height in m, `depth` the full thickness; the glyphs
        stand in the local XY plane (x right, y up from the baseline at centre[1]) and face local +Z. A soft curve
        bevel (V2's size rule: ~6 % of the stroke) is built in, so polish.py leaves the mesh alone (tag it with
        `mark_bevelled`). With `flat`, the text lies on the floor: its thickness is up and its 'up' points along
        local -Z (away from the reader), so `yaw` = the camera azimuth reads it upright from the iso view.
        """
        mesh = _text_mesh(body, cap, depth, align, resolution, bevel)
        c, s_ = math.cos(yaw), math.sin(yaw)
        verts = []
        for v in mesh.vertices:
            x, y, z = v.co.x, v.co.y, v.co.z   # text space: x right, y up, z towards the reader
            if flat:
                x, y, z = x, z + depth / 2, -y
            gx, gz = x * c + z * s_, -x * s_ + z * c
            verts.append(self.bm.verts.new(g2b(centre[0] + gx, centre[1] + y, centre[2] + gz)))
        for poly in mesh.polygons:
            try:
                self.bm.faces.new([verts[i] for i in poly.vertices])
            except ValueError:
                pass   # a duplicate face from the curve fill: skip it
        bpy.data.meshes.remove(mesh)
        return self

    def slab(self, points, y0, y1, centre=(0, 0, 0), yaw=0.0):
        """A flat shape on the floor: a polygon of (x, z) points, y0..y1 thick, turned by `yaw` (floor arrows)."""
        c, s_ = math.cos(yaw), math.sin(yaw)
        def at(x, z, y):
            return g2b(centre[0] + x * c + z * s_, centre[1] + y, centre[2] - x * s_ + z * c)
        lo = [self.bm.verts.new(at(x, z, y0)) for x, z in points]
        hi = [self.bm.verts.new(at(x, z, y1)) for x, z in points]
        self.bm.faces.new(list(reversed(lo)))
        self.bm.faces.new(hi)
        n = len(points)
        for i in range(n):
            j = (i + 1) % n
            self.bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
        return self

    def prism(self, points, z0, z1, centre=(0, 0, 0)):
        """A straight prism from a 2D polygon (x, y) between depths z0 and z1 (for hull colliders)."""
        lo = [self.bm.verts.new(g2b(centre[0] + x, centre[1] + y, centre[2] + z0)) for x, y in points]
        hi = [self.bm.verts.new(g2b(centre[0] + x, centre[1] + y, centre[2] + z1)) for x, y in points]
        self.bm.faces.new(lo)
        self.bm.faces.new(list(reversed(hi)))
        n = len(points)
        for i in range(n):
            j = (i + 1) % n
            self.bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
        return self

    def to_object(self, name, coll, mat=None, location=(0, 0, 0), yaw=0.0, parent=None):
        mesh = bpy.data.meshes.new(name)
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        colours = None
        if self._any_paint:
            self.bm.verts.ensure_lookup_table()
            colours = [(1.0, 1.0, 1.0)] * len(self.bm.verts)
            marks = self._painted + [(len(self.bm.verts), None)]
            for (start, colour), (end, _) in zip(marks, marks[1:]):
                for i in range(start, end):
                    colours[i] = colour
        self.bm.to_mesh(mesh)
        self.bm.free()
        if colours is not None:
            attr = mesh.color_attributes.new(COLOR_ATTR, 'FLOAT_COLOR', 'POINT')
            for i, c in enumerate(colours):
                attr.data[i].color = (*c, 1.0)
        for poly in mesh.polygons:
            poly.use_smooth = False
        if mat is not None:
            mesh.materials.append(mat)
        obj = bpy.data.objects.new(name, mesh)
        obj.location = g2b(*location)
        obj.rotation_euler = (0.0, 0.0, yaw)
        coll.objects.link(obj)
        if parent is not None:
            obj.parent = parent
        return obj


def visual(name, coll, mat, build, location=(0, 0, 0), yaw=0.0, parent=None):
    """`build(MeshBuilder)` then make an object."""
    mb = MeshBuilder()
    build(mb)
    return mb.to_object(name, coll, mat, location, yaw, parent)


def _orient(obj, yaw=0.0, pitch=0.0, roll=0.0):
    """
    Game-space rotations on a proxy object: `pitch` about game X, then `roll`
    about game Z (Blender -Y, hence the sign), then `yaw` about game Y (up).
    """
    obj.rotation_euler = (pitch, -roll, yaw)


def collider_box(name, coll, centre, size, yaw=0.0, pitch=0.0, parent=None, roll=0.0):
    """A `collision_` box. Centre/size in game space; parented colliders are local to the parent."""
    obj = MeshBuilder().box((0, 0, 0), size).to_object(f'collision_{name}', coll, parent=parent)
    obj.location = g2b(*centre)
    _orient(obj, yaw, pitch, roll)
    obj.display_type = 'WIRE'
    return obj


def collider_cylinder(name, coll, centre, radius, height, parent=None, yaw=0.0, pitch=0.0, roll=0.0):
    """An upright `collision_*_cyl`, or tilted with pitch/roll (a wheel on its edge, a crayon on its side)."""
    obj = MeshBuilder().cylinder((0, 0, 0), radius, height, segments=12).to_object(
        f'collision_{name}_cyl', coll, parent=parent)
    obj.location = g2b(*centre)
    _orient(obj, yaw, pitch, roll)
    obj.display_type = 'WIRE'
    return obj


def collider_hull(name, coll, build, location=(0, 0, 0), yaw=0.0, parent=None):
    """
    A `collision_*_hull`: the convex hull of whatever `build(MeshBuilder)`
    makes, for the odd shapes a box can't follow (the wedge under a ramp, a
    hexagonal pencil). Keep it convex: the runtime hulls the vertices.
    """
    mb = MeshBuilder()
    build(mb)
    obj = mb.to_object(f'collision_{name}_hull', coll, location=location, yaw=yaw, parent=parent)
    obj.display_type = 'WIRE'
    return obj


def ring_pieces(radius, tube, segments, skip=(), sag=0.03):
    """
    The boxes that follow a `MeshBuilder.ring` band within `sag` m: yields
    (angle, chord length) per piece, at least one per ring segment and enough
    that the straight chord never sits more than `sag` inside the outer edge.
    """
    outer = radius + tube / 2
    # Enough pieces that the chord sags at most `sag` off the outer edge, and
    # the notch between two pieces at the outer edge, (tube / 2) sin(pi / n),
    # stays under `sag` too.
    per = max(1, math.ceil(math.pi / segments / math.acos(max(-1.0, 1 - sag / outer))),
              math.ceil(math.pi / segments / math.asin(min(1.0, sag / (tube / 2)))))
    n = segments * per
    # Measured at the band's middle: neighbours meet there, and a piece at an
    # opening ends within (tube / 2) sin(pi / n) of the band's own end.
    chord = 2 * radius * math.sin(math.pi / n)
    for i in range(segments):
        if i in skip:
            continue
        for k in range(per):
            yield (i * per + k + 0.5) / n * math.tau, chord


def collider_ring(name, coll, centre, radius, tube, thickness, segments=16, vertical=True, yaw=0.0, skip=(),
                  min_top=0.05):
    """
    Tangent `collision_` boxes along a `MeshBuilder.ring` band with the same
    arguments (V3: one box per old segment left gaps and corners 5-20 cm off
    the seamless V2 band). Pieces wholly below `min_top` (sunk into the
    floor) are left out.
    """
    c, s = math.cos(yaw), math.sin(yaw)
    made = 0
    for a, chord in ring_pieces(radius, tube, segments, skip):
        if vertical:
            lx, ly = radius * math.cos(a), radius * math.sin(a)
            x, y, z = centre[0] + lx * c, centre[1] + ly, centre[2] - lx * s
            if y + abs(math.sin(a)) * tube / 2 + abs(math.cos(a)) * chord / 2 < min_top:
                continue
            collider_box(f'{name}_{made:02d}', coll, (x, y, z), (chord, tube, thickness), yaw=yaw, roll=a + math.pi / 2)
        else:
            # horizontal: local (r cos a, r sin a), turned by the object's yaw
            lx, lz = radius * math.cos(a), radius * math.sin(a)
            x, z = centre[0] + lx * c + lz * s, centre[2] - lx * s + lz * c
            collider_box(f'{name}_{made:02d}', coll, (x, centre[1], z), (chord, thickness, tube), yaw=yaw - a - math.pi / 2)
        made += 1
    return made


def collider_sphere(name, coll, centre, radius, parent=None):
    obj = MeshBuilder().sphere((0, 0, 0), radius, segments=10, rings=6).to_object(
        f'collision_{name}_sph', coll, parent=parent)
    obj.location = g2b(*centre)
    obj.display_type = 'WIRE'
    return obj


def solid_box(name, coll, mat, centre, size, yaw=0.0):
    """Static box: visual + matching collider, both at the same transform."""
    visual(name, coll, mat, lambda mb: mb.box((0, size[1] / 2, 0), size), location=(centre[0], centre[1], centre[2]), yaw=yaw)
    collider_box(name, coll, (centre[0], centre[1] + size[1] / 2, centre[2]), size, yaw=yaw)


def solid_cylinder(name, coll, mat, centre, radius, height, segments=16):
    visual(name, coll, mat, lambda mb: mb.cylinder((0, height / 2, 0), radius, height, segments), location=centre)
    collider_cylinder(name, coll, (centre[0], centre[1] + height / 2, centre[2]), radius, height)


# ---- empties -----------------------------------------------------------------

def empty(name, coll, kind, location, yaw=0.0, scale=(1, 1, 1), props=None, parent=None):
    obj = bpy.data.objects.new(name, None)
    obj.empty_display_type = kind
    obj.empty_display_size = 1.0
    obj.location = g2b(*location)
    obj.rotation_euler = (0.0, 0.0, yaw)
    obj.scale = scale
    for key, value in (props or {}).items():
        obj[key] = value
    coll.objects.link(obj)
    if parent is not None:
        obj.parent = parent
    return obj


def box_volume(prefix, ident, coll, centre, half_extents, yaw=0.0):
    """area_/trigger_ empties: Blender scale = (hx, hz, hy) -- the documented Y/Z swap."""
    hx, hy, hz = half_extents
    return empty(f'{prefix}{ident}', coll, 'CUBE', (centre[0], centre[1] + hy, centre[2]), yaw, scale=(hx, hz, hy))


def area(content_id, coll, centre, half_extents=(2.4, 1.5, 2.4), yaw=0.0):
    return box_volume('area_', content_id, coll, centre, half_extents, yaw)


def trigger(ident, coll, centre, half_extents, yaw=0.0):
    return box_volume('trigger_', ident, coll, centre, half_extents, yaw)


def spawn(ident, coll, location, yaw):
    return empty(f'spawn_{ident}', coll, 'SINGLE_ARROW', location, yaw)


def sfx(ident, coll, location, radius):
    return empty(f'sfx_{ident}', coll, 'SPHERE', location, scale=(radius, radius, radius))


def collect(kind, index, coll, location):
    """Floats 0.9 m up unless an explicit height is given (e.g. on a ramp lip)."""
    y = location[1] if location[1] > 0 else 0.9
    return empty(f'collect_{kind}_{index}', coll, 'PLAIN_AXES', (location[0], y, location[2]))


def inst(kind, index, coll, location, yaw=0.0, scale=1.0, height=None):
    """A kit instance; `height` scales it vertically on its own (Blender Z is game up)."""
    return empty(f'inst_{kind}_{index}', coll, 'PLAIN_AXES', location, yaw,
                 (scale, scale, scale if height is None else height), props={'type': kind})


# ---- dynamic props -------------------------------------------------------------

SFX_CLASSES = ('paper', 'wood', 'metal', 'plastic', 'brick', 'rubber')

# One shared mesh per prop type per file, so the exporter writes it once.
_prop_meshes = {}


def dyn(kind, index, coll, location, yaw, mat, build_visual, colliders, mass, sfx_class,
        friction=0.5, restitution=0.2, suffix='', extra_props=None):
    """
    A dynamic prop: Empty root at the centre of mass (custom props), one
    visual child, `colliders` = [('box', centre, size) | ('cyl', centre, r, h)
    | ('sph', centre, r)] in the root's local game space. Colliders are kept
    about 10% inside the visual (doc 04 §3) by the caller.

    `extra_props` adds behaviour the runtime reads (src/world/dynamicProps.js):
      hang, springK, springDamp   hangs from a spring anchored `hang` m above
      buoyancy, tether            floats (x weight), tied `tether` m to the floor
    """
    assert sfx_class in SFX_CLASSES, sfx_class
    name = f'dyn_{kind}_{suffix}{index}'
    root = empty(name, coll, 'PLAIN_AXES', location, yaw, props={
        'type': kind, 'mass': float(mass), 'friction': float(friction),
        'restitution': float(restitution), 'sfx': sfx_class, **(extra_props or {}),
    })
    key = (kind, mat.name)
    if key not in _prop_meshes:
        mb = MeshBuilder()
        build_visual(mb)
        _prop_meshes[key] = mb.to_object(f'{kind}_mesh', coll, mat).data
        bpy.data.objects.remove(bpy.data.objects[f'{kind}_mesh'], do_unlink=True)
    vis = bpy.data.objects.new(f'{name}_vis', _prop_meshes[key])
    coll.objects.link(vis)
    vis.parent = root
    for i, spec in enumerate(colliders):
        shape = spec[0]
        if shape == 'box':
            # ('box', centre, size[, (yaw, pitch)])
            yaw_, pitch_ = spec[3] if len(spec) > 3 else (0.0, 0.0)
            collider_box(f'{name}_{i}', coll, spec[1], spec[2], yaw=yaw_, pitch=pitch_, parent=root)
        elif shape == 'cyl':
            # ('cyl', centre, r, h[, (yaw, pitch)])
            yaw_, pitch_ = spec[4] if len(spec) > 4 else (0.0, 0.0)
            collider_cylinder(f'{name}_{i}', coll, spec[1], spec[2], spec[3], yaw=yaw_, pitch=pitch_, parent=root)
        elif shape == 'sph':
            collider_sphere(f'{name}_{i}', coll, spec[1], spec[2], parent=root)
        elif shape == 'hull':
            # ('hull', build(MeshBuilder)) in the root's local space
            collider_hull(f'{name}_{i}', coll, spec[1], parent=root)
        elif shape == 'hulls':
            # ('hulls', [build(MeshBuilder), ...]): one node whose loose parts are each a convex hull (V5 letters;
            # the runtime splits it, src/world/colliders.js colliderDescsFromProxy)
            mb = MeshBuilder()
            for build in spec[1]:
                build(mb)
            mb.to_object(f'collision_{name}_{i}_hulls', coll, parent=root).display_type = 'WIRE'
    return root


def rng(seed_text):
    return random.Random(seed_text)


def tag(obj, layout=None, group=None, palette=None):
    """Layout exemptions and assemblies for layout_check.py (doc 16 V4), on an object or its name."""
    if isinstance(obj, str):
        obj = bpy.data.objects[obj]
    if layout:
        obj['layout'] = layout
    if group:
        obj['group'] = group
    if palette:
        obj['palette'] = palette
    return obj


def layout_context(frame, family, accent=''):
    """What layout_check.py needs from a district file: its frame and its colour family."""
    scene = bpy.context.scene
    scene['layout_frame'] = (frame.x, frame.z, frame.yaw_rad)
    scene['layout_family'] = [h.upper() for h in family]
    scene['layout_accent'] = accent


# ---- text (V5) -------------------------------------------------------------------

_FONT = None


def _cap_ratio():
    """Capital height of the font at text size 1, measured on an 'H' (cached)."""
    global _CAP
    if _CAP is None:
        curve = bpy.data.curves.new('tmp_cap', 'FONT')
        curve.body = 'H'
        curve.font = _font()
        curve.size = 1.0
        mesh = _evaluated_mesh(curve)
        ys = [v.co.y for v in mesh.vertices]
        _CAP = max(ys) - min(ys)
        bpy.data.meshes.remove(mesh)
    return _CAP


def _font():
    global _FONT
    if _FONT is None or _FONT.name not in bpy.data.fonts:
        _FONT = bpy.data.fonts.load(FONT_PATH, check_existing=True)
    return _FONT


def _text_curve(body, cap, align, resolution=2):
    curve = bpy.data.curves.new('tmp_text', 'FONT')
    curve.body = body
    curve.font = _font()
    curve.size = cap / _cap_ratio()
    curve.align_x = align
    curve.align_y = 'BOTTOM_BASELINE'
    curve.resolution_u = resolution
    curve.fill_mode = 'BOTH'
    return curve


def _evaluated_mesh(curve):
    obj = bpy.data.objects.new('tmp_text', curve)
    bpy.context.scene.collection.objects.link(obj)
    dg = bpy.context.evaluated_depsgraph_get()
    mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(dg), depsgraph=dg)
    bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.curves.remove(curve)
    return mesh


def _text_mesh(body, cap, depth, align, resolution, bevel):
    curve = _text_curve(body, cap, align, resolution)
    bevel = min(0.06 * cap, 0.3 * depth) if bevel is None else bevel
    curve.bevel_depth = bevel
    curve.bevel_resolution = 1 if bevel > 0 else 0
    curve.offset = -bevel          # keep the outline where the glyph is, the bevel rounds inwards
    curve.extrude = max(depth / 2 - bevel, 0.001)
    return _evaluated_mesh(curve)


def mark_bevelled(obj):
    """Tell polish.py the mesh already carries its bevel (extruded text)."""
    obj.data['bevel_applied'] = True
    return obj


def glyph_pieces(body, cap, align='CENTER', resolution=2):
    """
    Convex pieces covering a text's outline (V5 letter colliders): the flat filled glyphs, triangulated, then merged
    greedily into convex polygons (Hertel-Mehlhorn). Returns [[(x, y), ...], ...] in text space (x right, y up).
    """
    mesh = _evaluated_mesh(_text_curve(body, cap, align, resolution))
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    polys = [[(v.co.x, v.co.y) for v in f.verts] for f in bm.faces if f.calc_area() > 1e-6]
    bm.free()
    bpy.data.meshes.remove(mesh)
    return _merge_convex([_ccw(p) for p in polys])


def _ccw(poly):
    area = sum(x0 * y1 - x1 * y0 for (x0, y0), (x1, y1) in zip(poly, poly[1:] + poly[:1]))
    return poly if area > 0 else list(reversed(poly))


def _convex(poly):
    n = len(poly)
    for i in range(n):
        (ax, ay), (bx, by), (cx, cy) = poly[i], poly[(i + 1) % n], poly[(i + 2) % n]
        if (bx - ax) * (cy - by) - (by - ay) * (cx - bx) < -1e-9:
            return False
    return True


def _key(p):
    return (round(p[0], 5), round(p[1], 5))


def _merge_convex(polys):
    """Merge neighbours that share an edge while the union stays convex."""
    changed = True
    while changed:
        changed = False
        edges = {}
        for idx, poly in enumerate(polys):
            n = len(poly)
            for i in range(n):
                a, b = _key(poly[i]), _key(poly[(i + 1) % n])
                edges.setdefault((a, b), []).append((idx, i))
        for idx, poly in enumerate(polys):
            if poly is None:
                continue
            n = len(poly)
            for i in range(n):
                a, b = _key(poly[i]), _key(poly[(i + 1) % n])
                for jdx, j in edges.get((b, a), []):
                    other = polys[jdx]
                    if jdx == idx or other is None:
                        continue
                    m = len(other)
                    # poly: ... a b ...; other: ... b a ... -> splice other in between a and b
                    merged = poly[:i + 1] + [other[(j + 2 + k) % m] for k in range(m - 2)] + poly[i + 1:]
                    if _convex(merged):
                        polys[idx] = merged
                        polys[jdx] = None
                        changed = True
                        break
                if changed:
                    break
            if changed:
                break
        polys = [p for p in polys if p is not None]
    return polys


# ---- sign colours and the sign manifest (V5) ------------------------------------------

def _lin(c):
    c /= 255
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def luminance(hexcode):
    h = hexcode.lstrip('#')
    r, g, b = (int(h[i:i + 2], 16) for i in (0, 2, 4))
    return 0.2126 * _lin(r) + 0.7152 * _lin(g) + 0.0722 * _lin(b)


def contrast(a, b):
    la, lb = sorted((luminance(a), luminance(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


def darken(hexcode, amount):
    h = hexcode.lstrip('#')
    r, g, b = (int(h[i:i + 2], 16) for i in (0, 2, 4))
    return f'#{round(r * (1 - amount)):02X}{round(g * (1 - amount)):02X}{round(b * (1 - amount)):02X}'


#: Darker steps of a district colour the signs may use (they count as the district's own family).
DARK_STEPS = tuple(round(0.05 * k, 2) for k in range(1, 19))


def ink(background, tint, white='#F4F2EC'):
    """Text colour for a sign on `background`: white if it reaches 4.5:1, else the first darker step of `tint` that does."""
    if contrast(white, background) >= 4.5:
        return white
    for k in DARK_STEPS:
        colour = darken(tint, k)
        if contrast(colour, background) >= 4.5:
            return colour
    return darken(tint, 0.9)


def record_sign(name, text, cap, position, facing, role='title'):
    """
    Note a 3D sign for the readability report (lookdev/V5/scripts/readability.mjs): `facing` is 'floor' or the
    world yaw (radians) its face points along; `position` the centre of its capitals in game space.
    """
    scene = bpy.context.scene
    signs = json.loads(scene.get('layout_signs', '[]'))
    signs.append(dict(name=name, text=text, cap=cap, position=[round(v, 3) for v in position],
                      facing=facing if facing == 'floor' else round(facing, 4), role=role))
    scene['layout_signs'] = json.dumps(signs)

