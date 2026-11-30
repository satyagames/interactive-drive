"""
Builds one district greybox: blender/districts/<id>.blend.

    blender -b --factory-startup -P blender/scripts/gen_district.py -- --id audit --out blender/districts/audit.blend

Every district follows doc 02 §3 at the coordinates in content/arena.seed.json:
a plaza, a gateway on the HQ side with the passport stamp trigger, one
landmark, one pod + `area_<station id>` per content station, a themed
playground of dynamic props, trees, a spawn point and an ambience emitter.
HQ, the RFP Gate and the Decade Drive have their own layouts.

Shapes are simple and rounded by polish.py (V2: bevel by size, weighted
normals); what matters here is names, positions, colliders and budgets.
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import arena_layout as L  # noqa: E402
from _common import (  # noqa: E402
    ROOT, Frame, MeshBuilder, area, args, collect, collider_box, collider_cylinder, collider_hull, collider_ring,
    collider_sphere, dyn, empty, glyph_pieces, ink, layout_context, load_ui, mark_bevelled, record_sign, sign_name, tag,
    DARK_STEPS, darken,
    fresh_scene, g2b, inst, load_seed, material, rng, save, sfx, solid_box, solid_cylinder, spawn, trigger, visual,
)

BRAND = '#86BC25'
#: V4: each district's one accent beyond its family, white and grey (doc 16 V4 palette rule).
ACCENT = {'audit': 'glass', 'tax': 'gold', 'consulting': 'dark', 'pace': 'dark', 'studio': 'dark', 'catalyst': 'gold',
          'innovation': 'glass', 'rnr': 'gold', 'lnd': 'dark', 'toolkit': 'red-tape', 'culture': 'dark'}
WHITE = '#F4F2EC'
GREY = '#DADFE3'


def family(tint):
    """A district's colour family (doc 16 V4): its colour and the lighter steps the generators use."""
    return [tint] + [lighten(tint, a) for a in (0.2, 0.25, 0.45, 0.7)] + [darken(tint, k) for k in DARK_STEPS]


def lighten(hexcode, amount=0.55):
    h = hexcode.lstrip('#')
    r, g, b = (int(h[i:i + 2], 16) for i in (0, 2, 4))
    mix = lambda c: round(c + (255 - c) * amount)  # noqa: E731
    return f'#{mix(r):02X}{mix(g):02X}{mix(b):02X}'


# ---- prop recipes (visual builder, colliders ~10% inside, mass, sfx) ---------------

def prop(coll, kind, index, frame, lx, lz, mat, y=None, yaw=0.0, suffix='', extra_props=None):
    spec = PROPS[kind]
    x, z = frame.to_world(lx, lz)
    height = spec['y'] if y is None else y
    return dyn(kind, index, coll, (x, height, z), frame.yaw(yaw), mat, spec['visual'], spec['colliders'],
               spec['mass'], spec['sfx'], spec.get('friction', 0.5), spec.get('restitution', 0.2), suffix,
               {**spec.get('extra', {}), **(extra_props or {})} or None)


#: V3: colliders follow the visual. A 1 cm inset per side stays inside the
#: bevel; the height is kept, so a prop rests on its own base instead of
#: sinking 5 % of its height into the floor (the old 10 % rule).
INSET = 0.01


def _box_prop(w, h, d, mass, sfx_class, **extra):
    inner = (w - 2 * INSET, h, d - 2 * INSET)
    return dict(y=h / 2, visual=lambda mb: mb.box((0, 0, 0), (w, h, d)), colliders=[('box', (0, 0, 0), inner)],
                mass=mass, sfx=sfx_class, foot=max(w, d), **extra)


def _cyl_prop(r, h, mass, sfx_class, segments=10, **extra):
    # V3: the hull of the drawn prism, not a round cylinder: full-height round
    # cylinders stacked on each other (Tax coins, PACE tyres) never settled
    # (Rapier's curved contacts jitter), firing impacts and dust every frame.
    return dict(y=h / 2, visual=lambda mb: mb.cylinder((0, 0, 0), r, h, segments),
                # ...and 3 cm in, 1 cm off each face: stacked edge to edge at full
                # size they wedged into each other and never settled.
                colliders=[('hull', lambda mb: mb.cylinder((0, 0, 0), r - 0.03, h - 0.02, segments))], mass=mass, sfx=sfx_class,
                foot=2 * r, **extra)


def _ball_prop(r, mass, sfx_class, **extra):
    return dict(y=r, visual=lambda mb: mb.sphere((0, 0, 0), r, segments=12, rings=8, cap=18),
                colliders=[('sph', (0, 0, 0), r - INSET)], mass=mass, sfx=sfx_class, foot=2 * r, **extra)


PROPS = {
    'cone': dict(y=0.45, visual=lambda mb: (mb.box((0, -0.4, 0), (0.7, 0.1, 0.7)), mb.cylinder((0, 0.05, 0), 0.32, 0.8, 8, top_radius=0.06)),
                 colliders=[('box', (0, -0.4, 0), (0.68, 0.1, 0.68)),
                            ('hull', lambda mb: mb.cylinder((0, 0.05, 0), 0.32, 0.8, 8, top_radius=0.06))],
                 mass=0.4, sfx='plastic', foot=0.7),
    'barblock': _box_prop(1.2, 1.2, 1.2, 1.0, 'wood'),
    'binder': _box_prop(0.4, 1.0, 0.8, 0.5, 'paper'),
    'coin': _cyl_prop(0.6, 0.25, 0.6, 'metal', 14, extra={'angularDamping': 1.5}),
    'percent': _box_prop(0.9, 1.4, 0.3, 0.6, 'plastic'),
    'plane': dict(y=0.3, visual=lambda mb: mb.wedge((0, -0.3, 0), 1.4, 1.0, 0.5),
                  colliders=[('hull', lambda mb: mb.wedge((0, -0.3, 0), 1.4, 1.0, 0.5))], mass=0.3, sfx='paper', foot=1.4),
    'bulb': _ball_prop(0.45, 0.6, 'plastic', restitution=0.5),
    'gear': dict(y=0.9, visual=lambda mb: mb.cylinder((0, 0, 0), 0.9, 0.35, 12, pitch=1.5708),
                 colliders=[('cyl', (0, 0, 0), 0.89, 0.35, (0.0, 1.5708))], mass=1.5, sfx='metal', foot=1.8),
    'sticky': _box_prop(0.8, 0.8, 0.8, 0.4, 'paper'),
    'tyre': _cyl_prop(0.7, 0.45, 0.8, 'rubber', 12, restitution=0.5),
    'flag': dict(y=1.6, visual=lambda mb: (mb.cylinder((0, 0, 0), 0.07, 3.2, 6), mb.box((0.5, 1.2, 0), (0.9, 0.6, 0.05))),
                 colliders=[('cyl', (0, 0, 0), 0.07, 3.2), ('box', (0.5, 1.2, 0), (0.88, 0.58, 0.05))], mass=0.6, sfx='metal', foot=1.0),
    'paintcan': _cyl_prop(0.4, 0.7, 0.6, 'metal', 10),
    # V3: hexagonal like a real crayon (it was round and rolled for minutes),
    # lying along local Z with its hull following the facets.
    'crayon': dict(y=0.3, visual=lambda mb: mb.cylinder((0, 0, 0), 0.3, 2.4, 6, pitch=1.5708, facets=True),
                   colliders=[('hull', lambda mb: mb.cylinder((0, 0, 0), 0.3, 2.4, 6, pitch=1.5708, facets=True))],
                   mass=0.8, sfx='wood', foot=2.4),
    'frame': _box_prop(1.6, 1.2, 0.15, 0.6, 'wood'),
    'globe': _ball_prop(1.6, 3.0, 'rubber', restitution=0.45),
    'luggage': _box_prop(1.0, 0.8, 0.5, 0.9, 'plastic'),
    'eventcube': _box_prop(1.0, 1.0, 1.0, 0.7, 'plastic'),
    'pin': dict(y=0.9, visual=lambda mb: (mb.cylinder((0, -0.3, 0), 0.32, 1.2, 8, top_radius=0.2), mb.sphere((0, 0.5, 0), 0.3, 8, 6)),
                colliders=[('hull', lambda mb: mb.cylinder((0, -0.3, 0), 0.32, 1.2, 8, top_radius=0.2)), ('sph', (0, 0.5, 0), 0.29)],
                mass=0.1, sfx='wood', restitution=0.3, foot=0.7, extra={'angularDamping': 1.5}),
    'bowlingball': _ball_prop(0.9, 1.0, 'rubber'),
    'jenga': _box_prop(2.4, 0.5, 0.8, 0.6, 'wood'),
    'soccer': _ball_prop(0.8, 0.5, 'rubber', restitution=0.6),
    'brick': _box_prop(1.2, 0.6, 0.6, 0.5, 'brick'),
    'toolbox': _box_prop(1.2, 0.6, 0.6, 1.0, 'metal'),
    'spanner': _box_prop(1.6, 0.15, 0.3, 0.4, 'metal'),
    'beachball': _ball_prop(0.7, 0.2, 'rubber', restitution=0.7),
    'balloon': _ball_prop(0.6, 0.1, 'rubber', restitution=0.7),
    'crate': _box_prop(1.0, 0.7, 0.7, 0.7, 'wood'),
    'chair': _box_prop(0.6, 0.9, 0.6, 0.4, 'metal'),
    'planter': _cyl_prop(0.6, 0.8, 1.5, 'brick', 10),
    'finalbox': _box_prop(1.0, 0.8, 0.8, 0.5, 'paper'),
}


# ---- letters for the intro (V5: extruded Inter, blender/fonts/Inter-ExtraBold.ttf) ----------------

def letter(coll, char, index, location, yaw, cap, depth, mat, mass, gold=False):
    """
    A dynamic letter (V5): the Inter ExtraBold glyph, extruded `depth` m with a soft built-in bevel, `cap` m tall,
    standing on the floor. Its collider is a compound of convex prisms that cover the glyph's outline exactly
    (`glyph_pieces`), 1 cm in on each face so the bevelled edges stay inside them.
    """
    pieces = glyph_pieces(char, cap)
    key = f'letter-gold-{char}' if gold else f'letter-{char}'
    half = cap / 2
    root = dyn(key, index, coll, (location[0], half, location[2]), yaw, mat,
               lambda mb: mb.text(char, cap, depth, centre=(0, -half, 0)),
               [('hulls', [lambda mb, pts=pts: mb.prism([(x, y - half) for x, y in pts], -depth / 2 + INSET, depth / 2 - INSET)
                           for pts in pieces])],
               mass, 'wood', suffix='', extra_props={'angularDamping': 1.0})   # a U or O rocks on its curve otherwise
    for child in root.children:
        if not child.name.startswith('collision_'):
            mark_bevelled(child)
    return root


def text_width(text, cap):
    """The drawn width of a line of text at capital height `cap`."""
    pts = [p for poly in glyph_pieces(text, cap) for p in poly]
    return max(x for x, _ in pts) - min(x for x, _ in pts) if pts else 0.0


def glyph_widths(text, cap):
    """Each character's drawn width at capital height `cap` (to lay a word out from real glyphs)."""
    out = []
    for ch in text:
        pts = [p for poly in glyph_pieces(ch, cap) for p in poly]
        out.append(max(x for x, _ in pts) - min(x for x, _ in pts) if pts else cap * 0.4)
    return out


def word_positions(text, cap, gap):
    """Centres along x of each character of `text`, laid out with `gap` m between glyphs, centred on 0."""
    widths = glyph_widths(text, cap)
    total = sum(widths) + gap * (len(widths) - 1)
    x = -total / 2
    out = []
    for w in widths:
        out.append(x + w / 2)
        x += w + gap
    return out


def plate_text(name, coll, mat, body, cap, depth, centre, yaw, group=None):
    """A static extruded sign text (gateway names, the HQ title): one object, already bevelled, merged per material at runtime."""
    obj = visual(name, coll, mat, lambda mb: mb.text(body, cap, depth, bevel=0.0), location=centre, yaw=yaw)
    mark_bevelled(obj)
    return tag(obj, layout='mounted', group=group)


# ---- shared district skeleton --------------------------------------------------------

def plaza(coll, ident, frame, radius, tint):
    visual(f'plaza_{ident}', coll, material('ivory', lighten(tint, 0.7)),
           lambda mb: mb.cylinder((0, 0.02, 0), radius, 0.04, 40), location=(frame.x, 0, frame.z))


def gateway(coll, ident, frame, radius, tint, label_mat, name_text=None):
    """Two posts and a lintel on the HQ side; the stamp trigger fills the opening."""
    post = material('ivory', WHITE)
    for side in (-1, 1):
        x, z = frame.to_world(side * 4.5, -radius + 1)   # V4: on the 0.5 m grid (was 4.2)
        name = f'landmark_{ident}_gatepost_{"lr"[side > 0]}'
        # V2: a post with a plinth and a cap, not a bare box (doc 16 V2.3).
        visual(name, coll, post, lambda mb: (
            mb.box((0, 0.2, 0), (1.0, 0.4, 1.0)),
            mb.box((0, 2.3, 0), (0.8, 3.8, 0.8)),
            mb.box((0, 4.35, 0), (1.0, 0.3, 1.0)),
        ), location=(x, 0, z), yaw=frame.yaw())
        # V3: plinth, shaft and cap, as drawn (was one 0.8 m box inside the plinth).
        collider_box(f'{name}_plinth', coll, (x, 0.2, z), (1.0, 0.4, 1.0), yaw=frame.yaw())
        collider_box(name, coll, (x, 2.3, z), (0.8, 3.8, 0.8), yaw=frame.yaw())
        collider_box(f'{name}_cap', coll, (x, 4.35, z), (1.0, 0.3, 1.0), yaw=frame.yaw())
    x, z = frame.to_world(0, -radius + 1)
    # V4: rests on the caps (its underside was 5 cm inside them), and spans the wider posts.
    visual(f'landmark_{ident}_lintel', coll, label_mat, lambda mb: mb.box((0, 4.95, 0), (10.0, 0.9, 0.5)),
           location=(x, 0, z), yaw=frame.yaw())
    trigger(f'stamp_{ident}', coll, (x, 0, z), (3.6, 2.0, 1.6), yaw=frame.yaw())
    # V5 (doc 16 sign kit f): the district's name in extruded Inter on the lintel face the camera can see (the
    # one turned within 90 deg of its azimuth; the camera never orbits, so the other would never be seen).
    # In the lintel family's ivory: no new draw call.
    if name_text:
        letters = material('ivory', ink(tint, tint))   # white where it reads on the lintel, else a darker step
        az = math.radians(38)
        def off(turn):
            return abs((frame.yaw(turn) - az + math.pi) % (2 * math.pi) - math.pi)
        faces = [min((('out', math.pi), ('in', 0.0)), key=lambda f: off(f[1]))]
        for face, turn in faces:
            fx, fz = frame.to_world(0, -radius + 1 + (0.27 if turn == 0.0 else -0.27))
            plate_text(f'sign_{ident}_gatename_{face}', coll, letters, name_text, 0.62, 0.08, (fx, 4.65, fz),
                       frame.yaw(turn), group='gateway')
            # Decorative for the readability rule: a gate faces along its spoke, edge-on from the camera for
            # some districts; the floor title is the district's readable sign.
            record_sign(f'sign_{ident}_gatename_{face}', name_text, 0.62, (fx, 4.96, fz), frame.yaw(turn), role='decor')
    sx, sz = frame.to_world(0, -radius - 5)
    spawn(ident, coll, (sx, 0.6, sz), frame.yaw(math.pi))


#: The fixed camera (doc 07 §2): the floor title must be seen from here.
CAMERA_AZ = math.radians(38)
CAMERA_PITCH = math.radians(32)
#: Objects that are not something you see (rays pass through them).
SEE_THROUGH = ('collision_', 'area_', 'trigger_', 'spawn_', 'sfx_', 'collect_', 'decal_')


def hidden_share(cx, cz, width, depth):
    """
    Share of a floor plate centred at game (cx, cz), turned to the camera, that the scene hides from the camera: 21 x 5
    points, each a ray towards the camera against the visual meshes built so far (V8 finding: the PACE landmark tower
    and a Toolkit pod stood in front of their titles).
    """
    import bpy
    from mathutils import Vector
    bpy.context.view_layer.update()
    depsgraph = bpy.context.evaluated_depsgraph_get()
    scene = bpy.context.scene
    d = (math.cos(CAMERA_PITCH) * math.sin(CAMERA_AZ), math.sin(CAMERA_PITCH), math.cos(CAMERA_PITCH) * math.cos(CAMERA_AZ))
    direction = Vector((d[0], -d[2], d[1]))
    right = (math.cos(CAMERA_AZ), -math.sin(CAMERA_AZ))
    to_cam = (math.sin(CAMERA_AZ), math.cos(CAMERA_AZ))
    hidden = total = 0
    for i in range(21):
        for j in range(5):
            u = -width / 2 + width * i / 20
            v = -depth / 2 + depth * j / 4
            x = cx + right[0] * u + to_cam[0] * v
            z = cz + right[1] * u + to_cam[1] * v
            origin = g2b(x, 0.3, z)
            total += 1
            for _ in range(8):   # step through see-through objects
                hit, location, _n, _i, obj, _m = scene.ray_cast(depsgraph, origin, direction, distance=60.0)
                if not hit:
                    break
                if not obj.name.startswith(SEE_THROUGH):
                    hidden += 1
                    break
                origin = location + direction * 0.01
    return hidden / total


def floor_title(coll, ident, frame, radius, tint, name_text):
    """
    V5 (sign kit a): the district's name painted on its floor plate, flat Inter text read upright from the camera, in a
    darker step of its colour on a pale plate (>= 4.5:1). Geometry, not an atlas: it merges into the district's ivory
    batch (no new draw) and rises with the district in the reveal. Painted straight onto the plaza, 5 m in from the
    gate, so the merged ivory batch doesn't reach into the neighbours' views (V5 measurement: +1 draw there).
    V8: built last, and moved (on a 1.5 m grid, never towards the gate) when the landmark or a pod hides more than
    15 % of it from the camera; the spot that hides least wins.
    """
    plate = lighten(tint, 0.7)
    cap, gap, margin = 1.25, 0.6, 0.8
    az = CAMERA_AZ
    # Longer names break over two lines (at the space nearest the middle) so the plate stays 9 m wide.
    lines = [name_text]
    if text_width(name_text, cap) + 2 * margin > 9.0 and ' ' in name_text:
        spaces = [i for i, ch in enumerate(name_text) if ch == ' ']
        cut = min(spaces, key=lambda i: abs(i - len(name_text) / 2))
        lines = [name_text[:cut], name_text[cut + 1:]]
    width = max(9.0, max(text_width(line, cap) for line in lines) + 2 * margin)
    depth = cap * len(lines) + gap * (len(lines) - 1) + 2 * margin
    up = (-math.sin(az), -math.cos(az))   # the text's 'up' on the floor: away from the camera
    block = cap * len(lines) + gap * (len(lines) - 1)

    dx, dz = frame.to_world(0, -radius + 5.0)
    share = hidden_share(dx, dz, width, depth)
    if share > 0.15:
        best = (share, 0.0, dx, dz)
        for lx in (0.0, -1.5, 1.5, -3.0, 3.0, -4.5, 4.5):
            for lz in (0.0, 1.5, 3.0, 4.5):
                x, z = frame.to_world(lx, -radius + 5.0 + lz)
                h = hidden_share(x, z, width, depth)
                key = (round(h, 2), math.hypot(lx, lz))
                if key < (round(best[0], 2), best[1]):
                    best = (h, math.hypot(lx, lz), x, z)
        print(f'[gen_district] {ident}: floor title {share:.0%} hidden at the gate axis -> {best[0]:.0%} at '
              f'({best[2]:.1f}, {best[3]:.1f})')
        dx, dz = best[2], best[3]

    def paint(mb):
        for k, line in enumerate(lines):
            off = block / 2 - cap - k * (cap + gap)   # this line's baseline from the block's centre
            mb.text(line, cap, 0.02, centre=(up[0] * off, 0.08, up[1] * off), flat=True, yaw=az, bevel=0.0)
    title = visual(f'decal_{ident}_title', coll, material('ivory', ink(plate, tint)), paint, location=(dx, 0, dz))
    mark_bevelled(title)
    for k, line in enumerate(lines):
        off = block / 2 - cap / 2 - k * (cap + gap)
        record_sign(f'decal_{ident}_title_{k}', line, cap, (dx + up[0] * off, 0.1, dz + up[1] * off), 'floor')


def pods(coll, ident, frame, stations, radius, tint, away=1):
    """
    One kiosk per station on a front arc, each facing the plaza centre with its
    Enter area on the inside -- so you drive in through the gateway and the
    stations ring you.

    V4 (doc 16, layout rules): angles on 15 deg steps and pods far enough apart
    that neither they nor their areas touch. Pillars: a 0.7 R ring at +-30 and
    +-60 deg. Territories: 0.6 R at +-30 and +-75 deg. Each 3.2 m square area
    sits 3 m in from its pod (it used to be 4.4 m square, 4.2 m in, and the
    areas of pods 30 deg apart overlapped).
    """
    body = material('ivory', WHITE)
    roof = material('ivory', tint)
    count = len(stations)
    pillar = radius >= L.PILLAR_RADIUS
    ring = radius * (0.7 if pillar else 0.6)
    steps = (30.0, 60.0) if pillar else (30.0, 75.0)
    # Pods alternate left / right of the gateway axis, so the straight run
    # from the gateway to the plaza centre stays clear. The side with more pods
    # (and the 60 / 75 deg one) is `away` from the playground.
    major = math.ceil(count / 2)
    minor = count - major

    def side_angles(n, sign):
        return [sign * a for a in steps[:n]]
    angles = side_angles(major, away) + side_angles(minor, -away)
    for i, station in enumerate(stations):
        a = math.radians(angles[i])
        lx, lz = ring * math.sin(a), -ring * math.cos(a)
        x, z = frame.to_world(lx, lz)
        yaw = frame.yaw(math.pi - a)   # local -Z towards the centre
        solid_box(f'pod_{station["id"]}', coll, body, (x, 0, z), (3.2, 2.6, 2.4), yaw=yaw)
        tag(f'pod_{station["id"]}', layout='radial')
        # V2: a stepped, soft roof (eave + raised cap), not a flat slab.
        visual(f'pod_{station["id"]}_roof', coll, roof, lambda mb: (
            mb.box((0, 2.75, 0), (3.8, 0.3, 3.0)),
            mb.box((0, 3.04, 0), (2.9, 0.28, 2.1)),
        ), location=(x, 0, z), yaw=yaw)
        tag(f'pod_{station["id"]}_roof', layout='radial')
        inner = ring - 3.0
        ax, az = frame.to_world(inner * math.sin(a), -inner * math.cos(a))
        tag(area(station['id'], coll, (ax, 0, az), (1.6, 1.5, 1.6), yaw=yaw), layout='radial')


#: V2 (doc 16 V2.3, doc 10's hero-silhouette idea): one tree silhouette per
#: district, so each reads as a place, and one instanced batch instead of three.
TREE_FAMILY = {'territory': 'tree-a', 'pillar': 'tree-b', 'rfp_gate': 'tree-c'}


def trees_around(coll, ident, frame, radius, count, skip_front=60.0, skip_back=0.0, family='tree-a'):
    """Trees on a band just outside the plaza; angle 0 = the gateway (front) side."""
    r = rng(f'trees-{ident}')
    placed = 0
    for i in range(count * 4):
        if placed >= count:
            break
        a = r.uniform(0, 360)
        off_front = abs(((a + 180) % 360) - 180)
        if off_front < skip_front or off_front > 180 - skip_back:
            continue
        rr = radius + r.uniform(1.5, 4.5)
        lx, lz = rr * math.sin(math.radians(a)), -rr * math.cos(math.radians(a))
        x, z = frame.to_world(lx, lz)
        r.choice(['tree-a', 'tree-b', 'tree-c'])   # kept: the layout's random stream stays as before
        yaw = r.uniform(0, math.tau)
        s = r.uniform(0.8, 1.2)
        # V3: trees vary in width as before but never come out shorter than
        # drawn, so every crown stays clear of the car's roof (gen_kit.py).
        inst(family, f'{ident}_{placed}', coll, (x, 0, z), yaw, s, height=max(s, 1.0))
        placed += 1


def playground(coll, ident, frame, items, side, radius, mat_for, z0):
    """
    The district's dynamic props, packed into one block in a side band
    (|x| from 0.45 R outwards, 0.4 R wide), rows growing towards the back
    from `z0`. Each kind starts a new row; 'stack' piles its count into a
    small staggered stack instead of spreading it out.
    """
    index = 0
    inner = radius * 0.45
    band = radius * 0.4
    oz = z0
    for kind, count, layout in items:
        spec = PROPS[kind]
        step = spec.get('foot', 1.2) + 0.5
        cols = max(1, int(band // step))
        if layout == 'stack':
            cols = min(cols, max(2, math.ceil(math.sqrt(count))))
            for i in range(count):
                col, level = i % cols, i // cols
                stagger = step / 2 if level % 2 else 0.0
                x = side * (inner + step / 2 + col * step + stagger)
                prop(coll, kind, index, frame, x, oz + step / 2, mat_for(kind), y=spec['y'] + level * spec['y'] * 2 * 1.02,
                     suffix=f'{ident}_')
                index += 1
            oz += step + 0.8
            continue
        rows = math.ceil(count / cols)
        for i in range(count):
            col, row = i % cols, i // cols
            x = side * (inner + step / 2 + col * step)
            prop(coll, kind, index, frame, x, oz + step / 2 + row * step, mat_for(kind), suffix=f'{ident}_')
            index += 1
        oz += rows * step + 0.8
    return oz


# ---- landmarks (doc 02 §3.3 / §3.4) ----------------------------------------------------

def lw(x, z, yaw, lx, lz):
    """A point `(lx, lz)` in an object's local frame (at x, z, turned by yaw) -> game x, z."""
    c, s = math.cos(yaw), math.sin(yaw)
    return x + lx * c + lz * s, z - lx * s + lz * c


def landmark(coll, ident, frame, tint, radius):
    lx, lz = 0.0, round(radius * 0.45 * 2) / 2   # V4: on the 0.5 m grid
    x, z = frame.to_world(lx, lz)
    yaw = frame.yaw()
    main = material('ivory', tint)
    accent = material('ivory', lighten(tint, 0.45))
    white = material('ivory', WHITE)
    dark = material('dark')
    gold = material('gold')

    def at(dx, dz):
        # V4: every landmark piece lands on the 0.5 m grid of the district frame.
        return frame.to_world(round((lx + dx) * 2) / 2, round((lz + dz) * 2) / 2)

    if ident == 'audit':   # stacked-ledger towers + magnifying glass
        for i, (dx, h) in enumerate(((-4.5, 9.0), (0.0, 13.0), (4.5, 7.0))):
            px, pz = at(dx, 1.5)
            solid_box(f'landmark_audit_ledger_{i}', coll, main if i != 1 else accent, (px, 0, pz), (3.4, h, 3.0), yaw=yaw)
        px, pz = at(0, -3.5)
        visual('landmark_audit_glass', coll, white, lambda mb: (mb.ring((0, 4.2, 0), 2.0, 0.45, segments=16),
                                                              mb.cylinder((0, 1.1, 0), 0.25, 2.2, 8)),
               location=(px, 0, pz), yaw=yaw)
        collider_cylinder('landmark_audit_glass_handle', coll, (px, 1.1, pz), 0.25, 2.2)
        collider_ring('landmark_audit_glass', coll, (px, 4.2, pz), 2.0, 0.45, 0.45, segments=16, yaw=yaw)   # V3: dips to 1.98 m
    elif ident == 'tax':   # calculator-key buildings + coin tower
        for i in range(9):
            px, pz = at((i % 3 - 1) * 3.2, (i // 3) * 3.2 - 2)
            solid_box(f'landmark_tax_key_{i}', coll, main if i % 2 else accent, (px, 0, pz), (2.6, 2.0 + (i % 4), 2.6), yaw=yaw)
        px, pz = at(7.0, 1.0)
        # V4: the bottom coin stands on the floor (the stack hovered 5 cm up).
        visual('landmark_tax_coins', coll, gold, lambda mb: [mb.cylinder((0, 0.55 + k * 1.2, 0), 1.6 - k * 0.12, 1.1, 16) for k in range(6)],
               location=(px, 0, pz))
        for k in range(6):   # V3: one per coin (one 1.6 m cylinder was 0.6 m wide of the top coins)
            collider_cylinder(f'landmark_tax_coins_{k}', coll, (px, 0.55 + k * 1.2, pz), 1.6 - k * 0.12, 1.1)
    elif ident == 'consulting':   # interlocking gears + a flowchart bridge you drive over
        # V4: the second gear sits 0.5 m back. In one plane their overlapping
        # faces were coplanar and z-fought (nav test D, zoomed out).
        for i, (dx, dz) in enumerate(((-3.0, 3.5), (2.5, 4.0))):
            px, pz = at(dx, dz)
            visual(f'landmark_consulting_gear_{i}', coll, main if i else accent,
                   lambda mb, r=3.2 - i * 0.8: mb.ring((0, r + 0.45, 0), r, 0.9, segments=12, thickness=0.8), location=(px, 0, pz), yaw=yaw)
            r = 3.2 - i * 0.8   # V3: follow the band, hole left open (was one box over the hole)
            collider_ring(f'landmark_consulting_gear_{i}', coll, (px, r + 0.45, pz), r, 0.9, 0.8, segments=12, yaw=yaw)   # V4: on the floor
        # Along the back edge, so it never crosses the playground or pods.
        bridge(coll, 'landmark_consulting_bridge', frame, (0.0, radius + 2.5), white, deck=1.6, deck_len=6.0)
    elif ident == 'pace':   # mini oval track + pace-car tower + chequered flags
        px, pz = at(0, 0)
        # 5 cm above the plaza's top (y = 0.04): at exactly 0.04 the two were
        # coplanar and flickered from the overview camera (doc 11 R0, gap 3).
        visual('landmark_pace_oval', coll, dark, lambda mb: (mb.annulus((0, 0.09, 0), 5.0, 7.0, y=0.09, segments=40)),
               location=(px, 0, pz))
        tx, tz = at(0, 0)
        solid_box('landmark_pace_tower', coll, main, (tx, 0, tz), (2.4, 11.0, 2.4), yaw=yaw)
        visual('landmark_pace_tower_cab', coll, accent, lambda mb: mb.box((0, 11.8, 0), (4.0, 1.6, 4.0)), location=(tx, 0, tz), yaw=yaw)
    elif ident == 'studio':   # pencil obelisk + swatch fan wall + easel
        px, pz = at(-3.0, 1.0)
        visual('landmark_studio_pencil', coll, main, lambda mb: mb.cylinder((0, 6.8, 0), 1.3, 10.8, 6, facets=True), location=(px, 0, pz))
        visual('landmark_studio_pencil_eraser', coll, material('ivory', '#E86A5C'),
               lambda mb: mb.cylinder((0, 0.35, 0), 1.25, 0.7, 12), location=(px, 0, pz))
        visual('landmark_studio_pencil_ferrule', coll, material('stone', '#C9CED6'),
               lambda mb: mb.cylinder((0, 1.05, 0), 1.36, 0.7, 12), location=(px, 0, pz))
        visual('landmark_studio_pencil_wood', coll, material('ivory', '#E8C99A'),
               lambda mb: mb.cylinder((0, 13.2, 0), 1.3, 2.0, 6, top_radius=0.32, facets=True), location=(px, 0, pz))
        visual('landmark_studio_pencil_lead', coll, material('dark'),
               lambda mb: mb.cylinder((0, 14.55, 0), 0.32, 0.7, 6, top_radius=0.03, facets=True), location=(px, 0, pz))
        for part in ('', '_eraser', '_ferrule', '_wood', '_lead'):
            tag(f'landmark_studio_pencil{part}', palette='exempt')   # a pencil's colours are its subject
        # V3: eraser, ferrule, the hexagonal body and the sharpened tip, as drawn.
        collider_cylinder('landmark_studio_pencil_eraser', coll, (px, 0.35, pz), 1.25, 0.7)
        collider_cylinder('landmark_studio_pencil_ferrule', coll, (px, 1.05, pz), 1.36, 0.7)
        collider_hull('landmark_studio_pencil', coll, lambda mb: mb.cylinder((0, 6.8, 0), 1.3, 10.8, 6, facets=True), location=(px, 0, pz))
        collider_hull('landmark_studio_pencil_wood', coll, lambda mb: mb.cylinder((0, 13.2, 0), 1.3, 2.0, 6, top_radius=0.32, facets=True),
                      location=(px, 0, pz))
        sx, sz = at(4.0, 2.5)
        swatches = ('#E86A5C', '#E3B505', '#86BC25', '#00A3E0', '#7F5BA6')
        for i, colour in enumerate(swatches):
            visual(f'landmark_studio_swatch_{i}', coll, material('ivory', colour),
                   lambda mb, k=i: mb.box((0, 3.0, 0), (1.0, 6.0, 0.2), yaw=math.radians(-30 + 15 * k)), location=(sx, 0, sz), yaw=yaw)
            tag(f'landmark_studio_swatch_{i}', palette='exempt')
        for i in range(len(swatches)):   # V3: one per swatch (was one 3 x 1.4 m box round the fan)
            collider_box(f'landmark_studio_swatch_{i}', coll, (sx, 3.0, sz), (1.0, 6.0, 0.2), yaw=yaw + math.radians(-30 + 15 * i))
        ex, ez = at(0.5, -2.5)
        visual('landmark_studio_easel', coll, white, lambda mb: (mb.box((0, 1.15, 0), (2.4, 1.8, 0.15)), mb.box((0, 1.0, 0.4), (0.15, 2.0, 0.15))),   # V5: board from 0.25 m (the car wedged its roof under it at 1.1 m)
               location=(ex, 0, ez), yaw=yaw)
        collider_box('landmark_studio_easel', coll, (ex, 1.15, ez), (2.4, 1.8, 0.15), yaw=yaw)   # V3: had none
        lx_, lz_ = lw(ex, ez, yaw, 0, 0.4)
        collider_box('landmark_studio_easel_leg', coll, (lx_, 1.0, lz_), (0.15, 2.0, 0.15), yaw=yaw)
    elif ident == 'catalyst':   # arched bridge with a gap + globe + twin clocks
        bridge(coll, 'landmark_catalyst_bridge', frame, (0.0, radius + 2.5), white, deck=2.2, deck_len=6.0, gap=4.0, drop=0.7)
        gx, gz = at(-6.5, 3.5)
        # V4: the band stands on the floor and holds the globe (it hung 0.13 m up).
        visual('landmark_catalyst_globe', coll, main, lambda mb: (mb.sphere((0, 3.2, 0), 2.4, 14, 8),
                                                                   mb.ring((0, 3.2, 0), 3.125, 0.15, segments=16, thickness=0.15)),
               location=(gx, 0, gz), yaw=yaw)
        collider_sphere('landmark_catalyst_globe', coll, (gx, 3.2, gz), 2.4)   # V3: was a 2.4 m cylinder to the floor
        collider_ring('landmark_catalyst_globe_band', coll, (gx, 3.2, gz), 3.125, 0.15, 0.15, segments=16, yaw=yaw)
        for i, dx in enumerate((5.5, 8.0)):
            cx, cz = at(dx, 4.0)
            solid_box(f'landmark_catalyst_clock_{i}', coll, accent, (cx, 0, cz), (1.8, 4.2, 1.0), yaw=yaw)
            tag(visual(f'landmark_catalyst_clock_{i}_face', coll, white, lambda mb: mb.cylinder((0, 3.4, -0.55), 0.7, 0.1, 16, pitch=1.5708),
                       location=(cx, 0, cz), yaw=yaw), layout='span')   # mounted on the clock's face
    elif ident == 'innovation':   # glass dome with orbiting rings
        px, pz = at(0, 0)
        tag(visual('landmark_innovation_dome', coll, material('glass'),
                   lambda mb: mb.sphere((0, 0, 0), 7.0, 18, 10), location=(px, 0, pz)), layout='sunk')
        collider_sphere('landmark_innovation_dome', coll, (px, 0, pz), 7.0)   # V3: the dome itself (was a 6.3 m cylinder)
        for i in range(2):
            # anim_: kept out of the static merge and spun by the runtime.
            ring = visual(f'anim_innovation_ring_{i}', coll, white,
                          lambda mb, k=i: mb.ring((0, 0, 0), 9.0 - k * 1.5, 0.25, segments=24, thickness=0.2, vertical=False),
                          location=(px, 7.5 + i * 1.2, pz))
            ring['spin'] = 0.25 if i == 0 else -0.35
            tag(ring, layout='span', group='landmark_innovation')   # orbits above the dome
            ring['axis'] = 'y'
    elif ident == 'rnr':   # trophy stadium + giant trophy
        px, pz = at(0, 2.0)
        # Low stadium wall with an entrance on the gateway side (local -Z:
        # horizontal ring segments 16-19 sit there once yawed into the frame).
        entrance = {16, 17, 18, 19}
        visual('landmark_rnr_stadium', coll, accent,
               lambda mb: mb.ring((0, 1.0, 0), 6.0, 1.2, segments=24, thickness=2.0, vertical=False, skip=entrance),
               location=(px, 0, pz), yaw=yaw)
        collider_ring('landmark_rnr_stadium', coll, (px, 1.0, pz), 6.0, 1.2, 2.0, segments=24, vertical=False, yaw=yaw, skip=entrance)
        # V4: base 1.1 m (was 1.6): a car wedged in the 3.8 m ring between it and the stadium wall.
        visual('landmark_rnr_trophy', coll, gold, lambda mb: (mb.cylinder((0, 0.6, 0), 1.1, 1.2, 12),
                                                                mb.cylinder((0, 2.4, 0), 0.4, 2.4, 8),
                                                                mb.cylinder((0, 5.0, 0), 1.0, 2.8, 12, top_radius=2.2),
                                                                mb.ring((0, 5.2, 0), 1.0, 0.25, segments=10, yaw=0.0)),
               location=(px, 0, pz))
        # V3: base, stem and cup (one 1.6 m cylinder was a 1.2 m invisible wall round the stem).
        collider_cylinder('landmark_rnr_trophy_base', coll, (px, 0.6, pz), 1.1, 1.2)
        collider_cylinder('landmark_rnr_trophy_stem', coll, (px, 2.4, pz), 0.4, 2.4)
        collider_hull('landmark_rnr_trophy', coll, lambda mb: mb.cylinder((0, 5.0, 0), 1.0, 2.8, 12, top_radius=2.2), location=(px, 0, pz))
    elif ident == 'lnd':   # open-book amphitheatre + graduation-cap pavilion
        bx, bz = at(0, 1.0)
        visual('landmark_lnd_book', coll, white, lambda mb: (mb.box((-3.2, 1.6, 0), (6.2, 0.4, 8.0), yaw=0.0, pitch=0.0),
                                                              mb.box((3.2, 1.6, 0), (6.2, 0.4, 8.0))),
               location=(bx, 0, bz), yaw=yaw)
        visual('landmark_lnd_spine', coll, main, lambda mb: mb.box((0, 0.8, 0), (0.6, 1.6, 8.0)), location=(bx, 0, bz), yaw=yaw)
        tag('landmark_lnd_book', layout='span')   # the open pages are carried by the spine
        # V3: the two pages and the spine (one 12.8 x 1.8 m block filled the space under the pages).
        for k, dx in enumerate((-3.2, 3.2)):
            qx, qz = lw(bx, bz, yaw, dx, 0)
            collider_box(f'landmark_lnd_book_page_{k}', coll, (qx, 1.6, qz), (6.2, 0.4, 8.0), yaw=yaw)
        collider_box('landmark_lnd_spine', coll, (bx, 0.8, bz), (0.6, 1.6, 8.0), yaw=yaw)
        cx, cz = at(-8.0, -1.0)
        solid_box('landmark_lnd_pavilion', coll, accent, (cx, 0, cz), (3.0, 3.0, 3.0), yaw=yaw)
        # V4: rests on the pavilion (it floated 0.15 m above it).
        visual('landmark_lnd_cap', coll, material('dark'), lambda mb: mb.box((0, 3.15, 0), (4.6, 0.3, 4.6), yaw=0.785),
               location=(cx, 0, cz), yaw=yaw)
        collider_box('landmark_lnd_cap', coll, (cx, 3.15, cz), (4.6, 0.3, 4.6), yaw=yaw + 0.785)
    elif ident == 'toolkit':   # giant toolbox building, lid open
        px, pz = at(0, 1.0)
        solid_box('landmark_toolkit_box', coll, material('red-tape'), (px, 0, pz), (12.0, 5.0, 6.0), yaw=yaw)
        # V4: the lid is hinged on the box's back edge and the handle sits on the box (it floated 0.6 m up).
        tag(visual('landmark_toolkit_lid', coll, material('red-tape', GREY),
                   lambda mb: mb.box((0, 5.0 + 2.8 * math.sin(1.0), 3.0 + 2.8 * math.cos(1.0)), (12.0, 0.4, 5.6), pitch=1.0),
                   location=(px, 0, pz), yaw=yaw), layout='span')
        visual('landmark_toolkit_handle', coll, main, lambda mb: mb.box((0, 5.2, 0), (4.0, 0.4, 0.4)),   # V4: Toolkit's own grey, not a fifth colour
               location=(px, 0, pz), yaw=yaw)
    elif ident == 'culture':   # park + bandstand + string-light canopy
        px, pz = at(0, 0)
        visual('landmark_culture_bandstand', coll, white, lambda mb: (
            # V4: a sloped plinth, 7.2 m at the floor to 5 m on top (~20 deg). The sheer
            # 0.8 m base caught a boosting car high-centred on its lip (probe).
            mb.cylinder((0, 0.4, 0), 7.2, 0.8, 8, top_radius=5.0),
            *[mb.cylinder((4.2 * math.cos(k / 8 * math.tau), 2.6, 4.2 * math.sin(k / 8 * math.tau)), 0.18, 3.6, 6) for k in range(8)],
            mb.cylinder((0, 5.4, 0), 5.6, 2.2, 8, top_radius=0.2),
        ), location=(px, 0, pz))
        collider_hull('landmark_culture_bandstand', coll, lambda mb: mb.cylinder((0, 0.4, 0), 7.2, 0.8, 28, top_radius=5.0), location=(px, 0, pz))
        for k in range(8):
            a = k / 8 * math.tau
            collider_cylinder(f'landmark_culture_post_{k}', coll, (px + 4.2 * math.cos(a), 2.6, pz + 4.2 * math.sin(a)), 0.18, 3.6)
        for k in range(6):
            sx, sz = at(-10.0 + k * 4.0, 9.0)   # V4: clear of the roof, and more than a car's length from the base
            solid_cylinder(f'landmark_culture_lightpole_{k}', coll, material('dark'), (sx, 0, sz), 0.1, 4.2, 6)


def bridge(coll, name, frame, local_centre, mat, deck, deck_len, gap=0.0, drop=0.0):
    """
    A drivable bridge along the frame's local X: ramp up, deck, ramp down.
    With `gap`, the deck is split for a jump and the far half sits `drop`
    lower so a car leaving the near edge at speed lands on it (doc 02 §3.3
    "Bridge Run"); too slow and you drop into the gap and drive out.
    """
    lx, lz = local_centre
    width = 4.5
    slope = math.radians(14)
    near_h, far_h = deck, deck - drop
    if gap > 0:
        half = deck_len / 2
        pieces = [('deck_near', -(gap + half) / 2, half, near_h), ('deck_far', (gap + half) / 2, half, far_h)]
        ends = ((-(gap / 2 + half), near_h), (gap / 2 + half, far_h))
    else:
        pieces = [('deck', 0.0, deck_len, near_h)]
        ends = ((-deck_len / 2, near_h), (deck_len / 2, near_h))
    for label, dx, length, h in pieces:
        x, z = frame.to_world(lx + dx, lz)
        solid_box(f'{name}_{label}', coll, mat, (x, h - 0.4, z), (length, 0.4, width), yaw=frame.yaw())
        visual(f'{name}_{label}_pier', coll, material('stone'),
               lambda mb, hh=h: mb.box((0, (hh - 0.4) / 2, 0), (0.8, hh - 0.4, width * 0.8)), location=(x, 0, z), yaw=frame.yaw())
        collider_box(f'{name}_{label}_pier', coll, (x, (h - 0.4) / 2, z), (0.8, h - 0.4, width * 0.8), yaw=frame.yaw())   # V3: had none
    if gap > 0:
        # V3: an invisible ramp in the gap, from the floor at the near deck
        # up to the far deck. Too slow for the jump, the car used to drop
        # into a 4 m slot it could neither leave nor turn in (it is 3.25 m
        # long): the probe's stuck spot. Now it drives on up and out.
        x, z = frame.to_world(lx, lz)
        collider_hull(f'{name}_invisible_gap_ramp', coll, lambda mb: mb.wedge((0, 0, 0), gap, width, far_h),
                      location=(x, 0, z), yaw=frame.yaw(-math.pi / 2))
    for side, (end, h) in zip(('in', 'out'), ends):
        ramp_len = max(1.0, round(h / math.tan(slope)))   # V4: whole metres (the slope stays ~14 deg)
        direction = -1 if side == 'in' else 1
        x, z = frame.to_world(lx + end + direction * ramp_len / 2, lz)
        # The wedge rises towards its local -Z. 'in' climbs while driving +X
        # (yaw -90° in the frame), 'out' climbs while driving -X (+90°).
        ramp_yaw = frame.yaw(-math.pi / 2 if side == 'in' else math.pi / 2)
        visual(f'{name}_ramp_{side}', coll, mat, lambda mb, hh=h, ll=ramp_len: mb.wedge((0, 0, 0), ll, width, hh),
               location=(x, 0, z), yaw=ramp_yaw)
        # V3: the whole wedge (a thin tilted slab let the car wedge under its
        # high end and against its open sides: V0's stuck spots).
        collider_hull(f'{name}_ramp_{side}', coll, lambda mb, hh=h, ll=ramp_len: mb.wedge((0, 0, 0), ll, width, hh),
                      location=(x, 0, z), yaw=ramp_yaw)


# ---- per-district specs ------------------------------------------------------------------

PLAYGROUNDS = {
    'audit': [('barblock', 9, 'stack'), ('binder', 6, 'row'), ('cone', 4, 'row')],
    'tax': [('coin', 12, 'stack'), ('plane', 5, 'row'), ('percent', 3, 'row')],
    'consulting': [('gear', 3, 'row'), ('sticky', 8, 'grid')],   # + bulbs on the gantry
    'pace': [('tyre', 10, 'stack'), ('flag', 4, 'row'), ('cone', 6, 'row')],
    'studio': [('paintcan', 8, 'grid'), ('crayon', 5, 'row'), ('frame', 4, 'row')],
    'catalyst': [('globe', 1, 'row'), ('luggage', 8, 'grid')],
    'innovation': [('eventcube', 8, 'grid'), ('cone', 4, 'row')],
    'rnr': [('pin', 10, 'pins'), ('bowlingball', 1, 'lane')],
    'lnd': [('jenga', 12, 'jenga'), ('soccer', 1, 'row')],
    'toolkit': [('brick', 24, 'wall'), ('toolbox', 4, 'row'), ('spanner', 4, 'row')],
    'culture': [('beachball', 5, 'row'), ('crate', 6, 'grid')],   # + tethered balloons
}

PROP_COLOURS = {
    'barblock': None, 'coin': '#E3B505', 'bulb': '#FFF1C4', 'tyre': '#2B2B2B', 'brick': '#C8102E',
    'pin': WHITE, 'bowlingball': '#26890D', 'globe': '#00A3E0', 'beachball': '#E86A5C', 'balloon': '#E3B505',
    'cone': '#ED8B00', 'jenga': '#D9B88A', 'soccer': WHITE, 'paintcan': '#62B5E5',
}
# Props with a matcap of their own (Phase 10 palette) rather than a tinted ivory.
PROP_MATCAPS = {'coin': 'gold', 'brick': 'red-tape'}

SHURIKEN = {
    'consulting': ('bridge', (0.0, 0.0)),   # on the flowchart bridge deck
    'catalyst': ('under', (0.0, 0.0)),      # under the bridge gap
    'toolkit': ('behind', (0.0, 0.0)),      # behind the depot
}


def build_district(coll, ident, info, seed):
    tint = info['color']
    radius = L.PILLAR_RADIUS if info['kind'] == 'pillar' else L.TERRITORY_RADIUS
    frame = Frame.facing_centre(info['x'], info['z'])
    layout_context(frame, family(tint), ACCENT.get(ident, 'gold'))
    label = material('ivory', tint)

    plaza(coll, ident, frame, radius, tint)
    gateway(coll, ident, frame, radius, tint, label, name_text=sign_name(info['name']))
    landmark(coll, ident, frame, tint, radius)
    # Playground on the side away from the landmark's off-centre pieces.
    side = -1 if ident in ('audit', 'tax', 'pace', 'innovation', 'lnd') else 1
    pods(coll, ident, frame, info['stations'], radius, tint, away=-side)

    def mat_for(kind):
        if kind in PROP_MATCAPS:
            return material(PROP_MATCAPS[kind])
        colour = PROP_COLOURS.get(kind) or lighten(tint, 0.2)
        return material('ivory', colour)

    # The playground starts just behind the outermost pods.
    items = PLAYGROUNDS[ident]
    z0 = -0.3 * radius + 2.4
    if ident == 'rnr':
        # Strike a Win: the lane runs front-to-back along the outer edge.
        bowling(coll, frame, (side * radius * 0.78, -1.0), mat_for)
    elif ident == 'lnd':
        jenga(coll, frame, (side * radius * 0.55, 0.0), mat_for('jenga'))
        prop(coll, 'soccer', 0, frame, side * radius * 0.55, 3.0, mat_for('soccer'), suffix='lnd_')
    elif ident == 'toolkit':
        red_tape_wall(coll, frame, (side * radius * 0.5, -1.0), mat_for('brick'))
        playground(coll, ident, frame, items[1:], side, radius, mat_for, z0=1.5)
    elif ident == 'consulting':
        # Idea Spark: five bulbs hanging on springs from a gantry, then the rest.
        bulb_gantry(coll, frame, side, radius, z0 + 1.0, mat_for('bulb'))
        playground(coll, ident, frame, items, side, radius, mat_for, z0=z0 + 3.4)
    elif ident == 'culture':
        tethered_balloons(coll, frame, side, radius, z0 + 1.0, mat_for('balloon'))
        playground(coll, ident, frame, items, side, radius, mat_for, z0=z0 + 3.0)
    else:
        playground(coll, ident, frame, items, side, radius, mat_for, z0=z0)

    trees_around(coll, ident, frame, radius, 10 if info['kind'] == 'territory' else 14,
                 skip_back=70.0 if ident in ('consulting', 'catalyst') else 0.0, family=TREE_FAMILY[info['kind']])
    sfx(ident, coll, (frame.x, 2.0, frame.z), radius + 6)
    # Last, so it can see what stands in front of it.
    floor_title(coll, ident, frame, radius, tint, sign_name(info['name']))

    if ident in SHURIKEN:
        where, _ = SHURIKEN[ident]
        lx, lz = 0.0, radius * 0.45
        if where == 'bridge':
            x, z = frame.to_world(0.0, radius + 2.5)
            collect('shuriken', ident, coll, (x, 2.6, z))
        elif where == 'under':
            x, z = frame.to_world(0.0, radius + 2.5)
            collect('shuriken', ident, coll, (x, 0.9, z))
        else:
            x, z = frame.to_world(0, radius + 2.5)
            collect('shuriken', ident, coll, (x, 0.9, z))


def bulb_gantry(coll, frame, side, radius, z, mat):
    """
    Idea Spark (doc 02 §3.3): a gantry across the side band with five bulbs
    hanging on springs low enough for the car to hit. Each bulb records its
    spring (`hang` metres up to the bar, stiffness, damping); the runtime
    makes the joint and sets the rest length so it hangs where authored.
    """
    inner, outer = radius * 0.45, radius * 0.92
    bar_y, hang = 3.2, 1.6
    post = material('ivory', WHITE)
    inner, outer, z = (round(v * 2) / 2 for v in (inner, outer, z))   # V4: on the 0.5 m grid
    for k, lateral in enumerate((inner, outer)):
        x, zz = frame.to_world(side * lateral, z)
        solid_box(f'landmark_consulting_gantry_post_{k}', coll, post, (x, 0, zz), (0.35, bar_y, 0.35), yaw=frame.yaw())
    x, zz = frame.to_world(side * (inner + outer) / 2, z)
    solid_box('landmark_consulting_gantry_bar', coll, post, (x, bar_y, zz), (outer - inner + 0.35, 0.25, 0.25), yaw=frame.yaw())
    for i in range(5):
        lateral = inner + (outer - inner) * (i + 1) / 6
        prop(coll, 'bulb', i, frame, side * lateral, z, mat, y=bar_y - hang, suffix='consulting_',
             extra_props={'hang': hang, 'springK': 60.0, 'springDamp': 1.5})


def tethered_balloons(coll, frame, side, radius, z, mat):
    """Culture Commons balloons (doc 02 §3.4, "buoyant, K"): float on a short tether, knockable."""
    tether = 2.2
    for i in range(6):
        col, row = i % 3, i // 3
        lateral = radius * 0.5 + col * 1.6
        prop(coll, 'balloon', i, frame, side * lateral, z + row * 1.8, mat, y=tether, suffix='culture_',
             extra_props={'buoyancy': 1.3, 'tether': tether})


def bowling(coll, frame, origin, mat_for):
    """Strike a Win: ten pins in a triangle, the ball up the lane."""
    ox, oz = origin
    index = 0
    for row in range(4):
        for k in range(row + 1):
            prop(coll, 'pin', index, frame, ox + (k - row / 2) * 1.2, oz + row * 1.1, mat_for('pin'), suffix='rnr_')
            index += 1
    prop(coll, 'bowlingball', 0, frame, ox, oz - 9.0, mat_for('bowlingball'), suffix='rnr_')


def jenga(coll, frame, origin, mat):
    ox, oz = origin
    for level in range(4):
        for k in range(3):
            if level % 2 == 0:
                prop(coll, 'jenga', level * 3 + k, frame, ox, oz + (k - 1) * 0.82, mat, y=0.25 + level * 0.51, suffix='lnd_')
            else:
                prop(coll, 'jenga', level * 3 + k, frame, ox + (k - 1) * 0.82, oz, mat, y=0.25 + level * 0.51,
                     yaw=math.pi / 2, suffix='lnd_')


def red_tape_wall(coll, frame, origin, mat):
    """
    Red Tape Wall: four staggered courses across the approach. V3: each course
    rests on the one below (rows 0.6 m apart, the brick's height) and the
    stagger ends in a header brick turned across the wall, so no brick
    overhangs its support. The old layout (0.61 m rows, end bricks 6 cm past
    the brick below) slumped once woken and threw a brick off (nav test
    F7:toolkit).
    """
    ox, oz = origin
    index = 0
    for row in range(4):
        if row % 2 == 0:
            spots = [((k - 2.5) * 1.2, 0.0) for k in range(6)]
        else:
            spots = [((k - 2.0) * 1.2, 0.0) for k in range(5)] + [(-3.3, math.pi / 2), (3.3, math.pi / 2)]
        for dx, turn in spots:
            tag(prop(coll, 'brick', index, frame, ox + dx, oz, mat, y=0.3 + row * 0.6, yaw=turn, suffix='toolkit_'), layout='figure')
            index += 1


# ---- HQ, RFP Gate, Decade Drive ----------------------------------------------------------

def build_hq(coll, info):
    tint = info['color']
    frame = Frame(0.0, 0.0, 0.0)   # local -Z = north
    layout_context(frame, family(tint), 'glass')
    white = material('ivory', WHITE)
    glass = material('glass')
    green = material('brand-green')
    visual('plaza_hq', coll, material('ivory', '#E9ECEF'), lambda mb: mb.cylinder((0, 0.02, 0), L.HQ_PLAZA, 0.04, 48))

    # Command Tower: stepped, rounded, about 28 m, with the green "dot" beacon.
    # Phase 10 art pass: glass stages, white floor bands, eight white fins
    # round the base storey, a white crown and the beacon on a short mast.
    visual('landmark_hq_tower', coll, glass, lambda mb: (
        mb.cylinder((0, 5.0, 0), 6.0, 10.0, 24),
        mb.cylinder((0, 14.5, 0), 4.6, 9.0, 24),
        mb.cylinder((0, 22.5, 0), 3.2, 7.0, 24),
    ), location=(0, 0, -4.0))

    def tower_white(mb):
        mb.cylinder((0, 0.3, 0), 6.6, 0.6, 24)
        mb.cylinder((0, 10.1, 0), 6.3, 0.4, 24)
        mb.cylinder((0, 19.1, 0), 4.9, 0.4, 24)
        mb.cylinder((0, 26.3, 0), 3.5, 0.8, 24, top_radius=2.4)
        mb.cylinder((0, 26.95, 0), 0.3, 0.7, 8)   # V4: a short mast, so the beacon keeps its height
        for k in range(8):
            a = (k + 0.5) / 8 * math.tau
            mb.box((6.05 * math.cos(a), 5.2, 6.05 * math.sin(a)), (0.35, 9.4, 0.7), yaw=-a)
    visual('landmark_hq_tower_bands', coll, white, tower_white, location=(0, 0, -4.0))
    # V5: the HQ's name in extruded Inter, standing on the tower's first ledge (10.3 m) on the camera's side.
    az = math.radians(38)
    plate_text('sign_hq_title', coll, white, sign_name(info['name']), 0.7, 0.12,
               (5.6 * math.sin(az), 10.3, -4.0 + 5.6 * math.cos(az)), az, group='landmark_hq_tower')
    tag('sign_hq_title', layout='mounted,camera', group='landmark_hq_tower')
    record_sign('sign_hq_title', sign_name(info['name']), 0.7, (5.6 * math.sin(az), 10.65, -4.0 + 5.6 * math.cos(az)), az)
    # V4: on the mast top (it was 0.9 m into it); the mast is shorter instead, so the beacon keeps its height.
    tag(visual('landmark_hq_beacon', coll, green, lambda mb: mb.sphere((0, 28.6, 0), 1.3, 18, 10), location=(0, 0, -4.0)),
        group='landmark_hq_tower')
    collider_cylinder('landmark_hq_tower_base', coll, (0, 5.0, -4.0), 6.0, 10.0)
    collider_cylinder('landmark_hq_tower_mid', coll, (0, 14.5, -4.0), 4.6, 9.0)
    collider_cylinder('landmark_hq_tower_top', coll, (0, 22.5, -4.0), 3.2, 7.0)
    # V3: the white base band and the fins stand proud of the glass.
    collider_cylinder('landmark_hq_tower_bands', coll, (0, 0.3, -4.0), 6.6, 0.6)
    collider_cylinder('landmark_hq_tower_bands_1', coll, (0, 10.1, -4.0), 6.3, 0.4)
    for k in range(8):
        a = (k + 0.5) / 8 * math.tau
        collider_box(f'landmark_hq_tower_fin_{k}', coll, (6.05 * math.cos(a), 5.2, -4.0 + 6.05 * math.sin(a)), (0.35, 9.4, 0.7), yaw=-a)

    # Leadership Balcony (raised, off the tower) + "Our COE at a glance" kiosk.
    # V4: 1.5 m clear of the tower (+-10.5, was 9.6), and the rail rests on the balcony (it floated 5 cm up).
    solid_box('pod_hq_leadership', coll, white, (-10.5, 0, -4.0), (3.4, 3.2, 3.0))
    visual('pod_hq_leadership_rail', coll, green, lambda mb: mb.box((0, 3.35, 0), (3.8, 0.3, 3.4)), location=(-10.5, 0, -4.0))
    area('hq_leadership', coll, (-10.5, 0, 1.0), (2.4, 1.5, 2.2))
    solid_box('pod_hq_org', coll, white, (10.5, 0, -4.0), (3.4, 2.6, 3.0))
    visual('pod_hq_org_roof', coll, green, lambda mb: mb.box((0, 2.75, 0), (3.8, 0.3, 3.4)), location=(10.5, 0, -4.0))
    area('hq_org', coll, (10.5, 0, 1.0), (2.4, 1.5, 2.2))

    # Submission Portal: a green ring on the south approach (the Dash finish).
    # anim_: the portal's ring turns slowly about its own axis (doc 02 §3.2).
    # V3: set 0.7 m into the plaza so its lower band is under the floor and
    # the car drives through the ring on its colliders (it used to cross a
    # band with no collider, between two invisible side posts).
    portal_y = 2.9
    portal = visual('anim_hq_portal', coll, green, lambda mb: mb.ring((0, 0, 0), 3.4, 0.6, segments=16, thickness=0.8),
                    location=(0, portal_y, 13.0))
    portal['spin'] = 0.6
    portal['axis'] = 'z'
    tag(portal, layout='sunk,span')   # set into the plaza on purpose (V3); you drive through it
    # The ring spins about its own axis, so fixed pieces along the band stay true.
    collider_ring('landmark_hq_portal', coll, (0, portal_y, 13.0), 3.4, 0.6, 0.8, segments=16)
    area('hq_submission_portal', coll, (0, 0, 13.0), (2.6, 2.0, 1.6))

    # The "10" monument: a "1" and a "0" arch you drive through (ring with
    # its bottom left open). Doc 02 §3.2; a full loop-the-loop is a Phase 10
    # art + feel job.
    visual('landmark_hq_one', coll, green, lambda mb: (
        mb.box((0, 3.75, 0), (1.6, 6.5, 1.6)),
        # The flag starts at the stem's side (x = -0.8). It used to run through
        # the stem, so their front and back faces were coplanar and the two AO
        # bakes fought as a stipple (doc 11 R1 flicker sweep).
        mb.box((-1.35, 6.35, 0), (1.1, 0.9, 1.6)),
    ), location=(-14.0, 0, 6.0), yaw=math.radians(38))
    visual('landmark_hq_one_plinth', coll, white, lambda mb: mb.box((0, 0.25, 0), (3.4, 0.5, 2.4)),
           location=(-14.0, 0, 6.0), yaw=math.radians(38))
    # The "10" faces the camera azimuth (38 deg), not the grid.
    tag('landmark_hq_one', layout='camera')
    tag('landmark_hq_one_plinth', layout='camera')
    one_yaw = math.radians(38)
    collider_box('landmark_hq_one', coll, (-14.0, 3.75, 6.0), (1.6, 6.5, 1.6), yaw=one_yaw)
    collider_box('landmark_hq_one_plinth', coll, (-14.0, 0.25, 6.0), (3.4, 0.5, 2.4), yaw=one_yaw)   # V3: had none
    fx_, fz_ = lw(-14.0, 6.0, one_yaw, -1.35, 0)
    collider_box('landmark_hq_one_flag', coll, (fx_, 6.35, fz_), (1.1, 0.9, 1.6), yaw=one_yaw)
    zero_segments = 16
    zero_r = 3.4
    # Segment i sits at (i + 0.5) / 16 of a turn from +X; 11 and 12 are lowest.
    # V3: four open, not two. The ring stands at 38 deg, so a car crossing it
    # on the grid meets the opening at an angle and needs about 3 m of it; with
    # two it wedged between the legs (probe, 270 deg at 8 m/s).
    open_bottom = {10, 11, 12, 13}

    def zero(mb):
        mb.ring((0, zero_r + 0.4, 0), zero_r, 0.7, segments=zero_segments, thickness=1.2, skip=open_bottom)
    tag(visual('landmark_hq_zero', coll, green, zero, location=(-9.0, 0, 9.0), yaw=math.radians(38)), layout='camera,span')
    # V3: tangent pieces along the band down to the open legs (the old boxes
    # were never turned to the tangent and stopped 0.9 m up).
    collider_ring('landmark_hq_zero', coll, (-9.0, zero_r + 0.4, 9.0), zero_r, 0.7, 1.2, segments=zero_segments,
                  yaw=math.radians(38), skip=open_bottom)
    # V3: the two legs of the opening ended in mid-air (0.3-1.0 m up), and the
    # car wedged against their ends (probe). Each now stands on a foot.
    zc, zs = math.cos(math.radians(38)), math.sin(math.radians(38))
    for k, a in enumerate((min(open_bottom), max(open_bottom) + 1)):
        ang = a / zero_segments * math.tau
        lx = zero_r * math.cos(ang)
        top = zero_r + 0.4 + zero_r * math.sin(ang) + 0.2
        # Round, so a car meeting one at an angle slides off it rather than lodging.
        solid_cylinder(f'landmark_hq_zero_foot_{k}', coll, green, (-9.0 + lx * zc, 0, 9.0 - lx * zs), 0.45, top, 16)
        tag(f'landmark_hq_zero_foot_{k}', layout='camera')
    tag(trigger('loop_zero', coll, (-9.0, 0, 9.0), (1.0, 2.5, 1.2), yaw=math.radians(38)), layout='camera')
    collect('shuriken', 'hq_zero', coll, (-9.0, 4.2, 9.0))

    # Plaza props: café chairs, planters, a stack of "Final_v7" boxes.
    hq_frame = frame
    for i in range(6):
        a = i / 6 * math.tau
        prop(coll, 'chair', i, hq_frame, 12.0 + 1.6 * math.cos(a), -8.0 + 1.6 * math.sin(a), material('ivory', GREY), suffix='hq_')
    for i, (x, z) in enumerate(((-16, -2), (16, -2), (-5, 17), (5, 17))):
        prop(coll, 'planter', i, hq_frame, x, z, material('ivory', lighten(BRAND, 0.2)), suffix='hq_')   # V4: HQ's family
    for i in range(6):
        row = 0 if i < 3 else (1 if i < 5 else 2)
        col = i if i < 3 else (i - 3 if i < 5 else 0)
        prop(coll, 'finalbox', i, hq_frame, 15.0 + col * 1.05 + row * 0.5, 6.0, material('ivory', '#F4F2EC'),
             y=0.4 + row * 0.82, suffix='hq_')

    spawn('hq', coll, (0, 0.6, 19.0), 0.0)
    sfx('hq', coll, (0, 2, 0), L.HQ_PLAZA)


def build_gate(coll, info):
    """
    The RFP Gate (doc 02 §3.0), laid out in a frame whose local -Z points at
    HQ (north): the car spawns facing the intro letters, drives through them
    and out under the paper arch onto the Decade Drive.

      lz +7   spawn (boot spawn: content rfpGate.spawn), "How to drive" board
      lz -1   P U R S U I T
      lz -4.5 A R E N A            (V5: both words turned to the camera; the golden "10" on a row at lz -8)
      lz -12  the RFP arch over the exit
    """
    frame = Frame.facing_centre(info['x'], info['z'])
    layout_context(frame, family(info['color']), 'gold')
    white = material('ivory', WHITE)
    paper = material('paper')
    green = material('brand-green')
    gold = material('gold')
    plaza(coll, 'rfp_gate', frame, L.PILLAR_RADIUS, BRAND)

    ax, az = frame.to_world(0, -12.0)
    visual('landmark_rfp_gate_arch', coll, paper, lambda mb: (
        mb.box((-5.2, 3.5, 0), (0.6, 7.0, 3.0)),
        mb.box((5.2, 3.5, 0), (0.6, 7.0, 3.0)),
        mb.ring((0, 7.0, 0), 5.2, 0.6, segments=12, thickness=3.0, skip=set(range(6, 12))),
    ), location=(ax, 0, az), yaw=frame.yaw())
    # V4: the "printed lines" strips on the legs are gone (decoration only, 56 boxes).
    for k, dx in enumerate((-5.2, 5.2)):
        x, z = frame.to_world(dx, -12.0)
        collider_box(f'landmark_rfp_gate_leg_{k}', coll, (x, 3.5, z), (0.6, 7.0, 3.0), yaw=frame.yaw())
    px, pz = frame.to_world(-11.0, 4.0)
    solid_box('landmark_rfp_gate_podium', coll, white, (px, 0, pz), (4.0, 1.0, 3.0), yaw=frame.yaw())

    # Stations: the "how to drive" board beside the spawn, the Deadline Dash
    # start pad by the podium.
    hx, hz = frame.to_world(7.0, 7.0)
    visual('decal_gate_how_to_drive', coll, material('ivory', '#DADFE3'), lambda mb: mb.plate((0, 0.06, 0), 6.0, 4.0),
           location=(hx, 0, hz), yaw=frame.yaw())
    area('gate_how_to_drive', coll, (hx, 0, hz), (3.0, 1.5, 2.0), yaw=frame.yaw())
    dx, dz = frame.to_world(-11.0, 0.0)
    visual('decal_gate_deadline_dash', coll, green, lambda mb: mb.plate((0, 0.06, 0), 5.0, 3.0), location=(dx, 0, dz), yaw=frame.yaw())
    area('gate_deadline_dash', coll, (dx, 0, dz), (2.5, 1.5, 1.5), yaw=frame.yaw())

    # Intro letters (V5): the app's title from content/ui.json in extruded Inter, facing the camera.
    # Sleeping dynamic bodies, so the first thing you do is knock them over.
    # The words are laid out across the camera's reading direction (38 deg), so they read square-on (V5).
    words = load_ui()['start']['title'].upper().split()[:2]
    az = math.radians(38)
    ca, sa = math.cos(az), math.sin(az)
    def turned(lx, lz):
        return frame.to_world(lx * ca + lz * sa, -lx * sa + lz * ca)
    # The first word on the back row, the second in front with the golden "10" beside it, so it reads top to
    # bottom from the camera. Rows 6 m apart: measured in the frame, 5 m left the front row's capitals touching
    # the back row's feet (perspective steepens the near rows), 6 m leaves a clear line between them.
    def span(text, cap, gap):
        return sum(glyph_widths(text, cap)) + gap * (len(text) - 1)
    rows = [(words[0], -6.5, 0.0)]
    if len(words) > 1:
        w_word, w_ten = span(words[1], 2.5, 0.35), span('10', 3.0, 0.3)
        total = w_word + 1.4 + w_ten
        rows.append((words[1], -0.5, -total / 2 + w_word / 2))
        ten_at = (total / 2 - w_ten / 2, -0.5)
    else:
        ten_at = (span(words[0], 2.5, 0.35) / 2 + 2.6, -6.5)
    for row, (word, lz, shift) in enumerate(rows):
        for i, (char, lx) in enumerate(zip(word, word_positions(word, 2.5, 0.35))):
            if char == ' ':
                continue
            x, z = turned(lx + shift, lz)
            tag(letter(coll, char, f'{row}{i}', (x, 0, z), frame.yaw(az), 2.5, 0.8, white, 1.5), layout='camera')
        x0, z0 = turned(shift, lz)
        record_sign(f'letters_{row}', word, 2.5, (x0, 1.25, z0), frame.yaw(az))
    for i, (char, lx) in enumerate(zip('10', word_positions('10', 3.0, 0.3))):
        x, z = turned(ten_at[0] + lx, ten_at[1])
        tag(letter(coll, char, f'g{i}', (x, 0, z), frame.yaw(az), 3.0, 1.0, gold, 4.0, gold=True), layout='camera')

    sx, sz = frame.to_world(0, 7.0)
    spawn('rfp_gate', coll, (sx, 0.6, sz), frame.yaw())
    for i in range(4):
        prop(coll, 'cone', i, frame, -3.0 + i * 2.0, -15.0, material('ivory', '#ED8B00'), suffix='gate_')
    sfx('rfp_gate', coll, (frame.x, 2, frame.z), L.PILLAR_RADIUS + 6)
    trees_around(coll, 'rfp_gate', frame, L.PILLAR_RADIUS, 12, family=TREE_FAMILY['rfp_gate'])


def build_decade_drive(coll, seed):
    layout_context(Frame(0.0, 0.0, 0.0), family(seed['hq']['color']), 'gold')
    white = material('ivory', WHITE)
    gold = material('gold')
    green = material('brand-green')
    for i, (z, milestone) in enumerate(zip(L.DECADE_ARCHES_Z, seed['timeline'])):
        for side in (-1, 1):
            solid_box(f'landmark_decade_arch_{i}_{"lr"[side > 0]}', coll, white, (side * 5.5, 0, z), (0.8, 5.2, 0.8))
        # V4: posts on the grid (+-5.5), the top resting on them (it was 5 cm inside).
        visual(f'landmark_decade_arch_{i}_top', coll, green if i == 9 else gold,
               lambda mb: mb.box((0, 5.55, 0), (11.8, 0.7, 0.9)), location=(0, 0, z))
        # The milestone board on the floor under the arch, read from above.
        visual(f'decal_{milestone["id"]}', coll, material('ivory', '#FBF8F0'),
               lambda mb: mb.plate((0, 0.06, 0), 4.6, 3.0), location=(0, 0, z))
        area(milestone['id'], coll, (0, 0, z), (2.4, 1.5, 1.6))
        collect('golden', i + 1, coll, (0, 0, z - 2.4))
    # Year 10: traffic cones laid out as a "10".
    origin_z = L.DECADE_ARCHES_Z[-1] - 0.0
    spots = [(-4.6, dz) for dz in (-2.0, -0.8, 0.4, 1.6)] + [(-3.2, -2.0), (-3.2, 1.6)]
    spots += [(x, z) for x, z in ((7.0, -2.0), (8.4, -2.0), (7.0, 1.6), (8.4, 1.6), (6.4, -0.8), (6.4, 0.4), (9.0, -0.8), (9.0, 0.4))]
    frame = Frame(0.0, origin_z, 0.0)
    for i, (x, z) in enumerate(spots):
        tag(prop(coll, 'cone', i, frame, x, z, material('ivory', '#ED8B00'), suffix='decade_'), layout='figure')   # cones spelling "10"
    spawn('decade_drive', coll, (8.0, 0.6, 60.0), 0.0)
    sfx('decade_drive', coll, (0, 2, 55.0), 30.0)


def main():
    opts = args()
    ident = opts['id']
    out = opts.get('out') or os.path.join(ROOT, 'blender', 'districts', f'{ident}.blend')
    seed = load_seed()
    info = L.districts(seed)[ident]
    coll = fresh_scene('District')
    if ident == 'hq':
        build_hq(coll, info)
    elif ident == 'rfp_gate':
        build_gate(coll, info)
    elif ident == 'decade_drive':
        build_decade_drive(coll, seed)
    else:
        build_district(coll, ident, info, seed)
    save(out)
    print(f'[gen_district] {ident}: wrote {out}')


main()
