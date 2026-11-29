"""
Exports one arena .blend (kit, base or a district) to a GLB the runtime
loads (src/world/arena.js):

    blender -b blender/districts/audit.blend -P blender/scripts/export_arena.py -- --out public/models/district_audit.glb

Same conventions as the prototype's blender/export.py (+Y up, transforms
applied, Draco, no cameras/lights) plus:
  - custom properties ON (`export_extras`): dyn_ mass/friction/restitution/
    sfx/type and inst_ type reach the runtime as `userData`
  - hierarchy kept: dyn_ roots keep their visual + collision_ children
  - quantised positions (Draco 14-bit)
  - tints as vertex colours (V2): an `mc_<matcap>__<RRGGBB>` material becomes
    `mc_<matcap>` and the tint moves into COLOR_0 (linear, multiplied into any
    colour the generator painted). The runtime then needs one material per
    matcap per district instead of one per tint, and its per-material merge
    (src/world/world.js) turns that into fewer draw calls.
"""

import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import re  # noqa: E402

from _common import COLOR_ATTR, args, hex_linear, require_blender_5  # noqa: E402

EXPORT_KWARGS = dict(
    export_format='GLB',
    use_selection=True,
    export_yup=True,
    export_apply=True,
    export_extras=True,
    export_materials='EXPORT',
    export_cameras=False,
    export_lights=False,
    export_texcoords=True,
    export_normals=True,
    export_vertex_color='ACTIVE',
    export_all_vertex_colors=False,
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=6,
    export_draco_position_quantization=14,
    # Tints are flat per mesh: 8 bits per channel is within 1 sRGB step.
    export_draco_color_quantization=8,
)


TINTED = re.compile(r'^mc_([a-z0-9-]+)__([0-9A-Fa-f]{6})$')


def tints_to_colours(objects):
    """
    Every rendered mesh gets a COLOR_0 (white when untinted), so all meshes
    that share a matcap material can be merged at runtime. Runs on the
    in-memory scene only; the .blend keeps its tinted materials.
    """
    done = set()
    moved = 0
    for obj in objects:
        if obj.type != 'MESH' or obj.name.startswith('collision_'):
            continue
        mesh = obj.data
        if mesh.name in done:
            continue
        done.add(mesh.name)
        tint = (1.0, 1.0, 1.0)
        for slot, mat in enumerate(mesh.materials):
            match = TINTED.match(mat.name) if mat else None
            if not match:
                continue
            base = bpy.data.materials.get(f'mc_{match[1]}') or bpy.data.materials.new(f'mc_{match[1]}')
            mesh.materials[slot] = base
            tint = hex_linear(match[2])
            moved += 1
        attr = mesh.color_attributes.get(COLOR_ATTR)
        if attr is None:
            attr = mesh.color_attributes.new(COLOR_ATTR, 'FLOAT_COLOR', 'POINT')
            for item in attr.data:
                item.color = (*tint, 1.0)
        else:
            for item in attr.data:
                c = item.color
                item.color = (c[0] * tint[0], c[1] * tint[1], c[2] * tint[2], 1.0)
        mesh.color_attributes.active_color = attr
        mesh.color_attributes.render_color_index = mesh.color_attributes.find(COLOR_ATTR)
    return moved


def main():
    require_blender_5()
    out = args()['out']
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    objects = [o for o in bpy.context.scene.objects]
    for obj in objects:
        obj.hide_set(False)
        obj.select_set(True)
    if objects:
        bpy.context.view_layer.objects.active = objects[0]
    moved = tints_to_colours(objects)
    print(f'[export] {moved} tinted materials folded into vertex colours')
    bpy.ops.export_scene.gltf(filepath=out, **EXPORT_KWARGS)
    print(f'[export] {os.path.basename(bpy.data.filepath)} -> {out} ({os.path.getsize(out)} bytes, {len(objects)} objects)')


main()
