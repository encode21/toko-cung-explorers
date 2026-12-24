"""Splits the Sketchfab 4xe into a doorless rubicon.glb (body) and rubicon-wheel.glb,
and makes the light jeep, jeep-far and jeep-wheel for parked and touring jeeps.

Blender -b --python-exit-code 1 -P art/world/rubicon.py -- <source.glb> <output dir>
"""
import sys

import bmesh
import bpy
from mathutils import Matrix

source, out = sys.argv[-2:]
# The other cars are drawn slightly larger than life to fit the avatars. The shift
# puts both axles on the hubs of the rental jeep in definitions.ts.
SCALE, SHIFT = 1.1, (0, 0.022, 0.122)
# Both doors on each side, as (from, to) in source metres along the car. Passengers climb in through the gap.
DOORS = ((-0.24, 0.74), (-1.06, -0.25))
DROP = ("shadow", "Wrangler_texture", "Badge_texture", "texture", "blue__tinted", "blk_0", "Blk_part", "Blk_fram", "Dark_glass", "camera")
KEEP = ("interior_part", "rubicon_logo", "tyre")  # These keep their texture.
FLAT = {  # name: (colour, metal, rough, parts of the source)
    "paint": ((0.6, 0.03, 0.02), 0.14, 0.4, ("bodypaint",)),
    "badge": ((0.02, 0.02, 0.02), 0, 0.5, ("badge_",)),
    "chrome": ((0.55, 0.56, 0.58), 0.8, 0.3, ("crome", "crom", "disk", "bolt", "projector", "LED")),
    "rim": ((0.03, 0.03, 0.034), 0.52, 0.34, ("silver", "material_64")),
    "gloss": ((0.014, 0.014, 0.016), 0, 0.35, ("blk_gloss", "wipper", "crome_Key")),
    "headlamp": ((1, 0.93, 0.72), 0, 0.4, ("fog_lamps", "white_light", "Outer_white", "HL_inner", "gls_texture")),
    "amber": ((0.7, 0.2, 0.01), 0, 0.4, ("orange", "Outer_orange")),
    "stop": ((0.45, 0.01, 0.01), 0, 0.35, ("red_gls", "inner_gls", "red_ridges", "reflectors", "Side_red", "break_lights")),
    "hook": ((0.5, 0.02, 0.02), 0.1, 0.5, ("hooks",)),
    "glass": ((0.13, 0.15, 0.16), 0, 0.05, ("light_glass", "fl_glasses")),
    "trim": ((0.022, 0.022, 0.024), 0, 0.75, ("", "bolts")),
}

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=source)
finish = {}
for name, (color, metal, rough, _) in FLAT.items():
    m = finish[name] = bpy.data.materials.new(name)
    m.use_nodes = True
    shader = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Metallic"].default_value = metal
    shader.inputs["Roughness"].default_value = rough
    if name == "headlamp":
        shader.inputs["Emission Color"].default_value = (*color, 1)
        shader.inputs["Emission Strength"].default_value = 1
    if name == "glass":
        shader.inputs["Alpha"].default_value = 0.35
        m.surface_render_method = "BLENDED"


def group(name):
    longest = max((p for *_, parts in FLAT.values() for p in parts if name.startswith(p)), key=len)
    return next(k for k, v in FLAT.items() if longest in v[3])


def islands(mesh):
    left = set(mesh.verts)
    while left:
        island, queue = set(), [left.pop()]
        while queue:
            v = queue.pop()
            island.add(v)
            for e in v.link_edges:
                w = e.other_vert(v)
                if w in left:
                    left.discard(w)
                    queue.append(w)
        yield island


def limits(points):
    points = list(points)
    return [min(p[i] for p in points) for i in range(3)], [max(p[i] for p in points) for i in range(3)]


body, wheel = [], []
for o in [o for o in bpy.data.objects if o.type == "MESH"]:
    name = o.data.materials[0].name
    world = o.matrix_world.copy()
    o.parent = None
    o.data = o.data.copy()
    o.data.transform(world)
    o.matrix_world = Matrix()
    if name in ("material", "badge") or name.startswith(DROP):
        continue
    # Blender stores game (x, y, z) as (x, -z, y).
    rolling = name.startswith(("tyre", "disk", "bolt", "silver", "material_64")) and name != "bolts"
    rolling = rolling and min(v.co.y for v in o.data.vertices) < 2  # Not the spare.
    mesh = bmesh.new()
    mesh.from_mesh(o.data)
    gone = []
    for island in list(islands(mesh)):
        lo, hi = limits(v.co for v in island)
        near = min(abs(lo[0]), abs(hi[0])) if lo[0] * hi[0] > 0 else 0
        if rolling:
            if lo[0] < 0 or hi[1] > 0:
                gone += island
        elif near > (0.62 if hi[2] < 1.2 else 0.66) and lo[2] > 0.48 and any(-hi[1] > a and -lo[1] < b for a, b in DOORS):
            gone += island
    bmesh.ops.delete(mesh, geom=gone, context="VERTS")
    mesh.to_mesh(o.data)
    mesh.free()
    if not o.data.polygons:
        continue
    if not name.startswith(KEEP):
        o.data.materials[0] = finish[group(name)]
    o.data.transform(Matrix.Translation((SHIFT[0], -SHIFT[2], SHIFT[1])) @ Matrix.Scale(SCALE, 4))
    (wheel if rolling else body).append(o)

tyre = next(o for o in wheel if o.data.materials[0].name.startswith("tyre"))
lo, hi = limits(v.co for v in tyre.data.vertices)
hub = [(a + b) / 2 for a, b in zip(lo, hi)]
print("HUB game x, y, z", round(hub[0], 4), round(hub[2], 4), round(-hub[1], 4), "radius", round((hi[2] - lo[2]) / 2, 4))
for o in wheel:
    o.data.transform(Matrix.Translation([-v for v in hub]))

# Fine normal maps cost megabytes and only read on the tyre tread.
for m in bpy.data.materials:
    if not m.node_tree or m.name in FLAT:
        continue
    tread = m.name.startswith("tyre")
    for link in [l for l in m.node_tree.links if l.to_node.type == "BSDF_PRINCIPLED" and l.to_socket.name not in ("Base Color", "Alpha", *(("Normal",) if tread else ()))]:
        m.node_tree.links.remove(link)
    shader = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    shader.inputs["Metallic"].default_value = 0
    shader.inputs["Roughness"].default_value = 0.8

for name, parts in (("rubicon", body), ("rubicon-wheel", wheel)):
    bpy.ops.object.select_all(action="DESELECT")
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    parts[0].name = parts[0].data.name = name
    bpy.ops.export_scene.gltf(filepath=f"{out}/{name}.glb", export_format="GLB", use_selection=True, export_yup=True)
    print(name, [round(v, 3) for v in parts[0].dimensions], [m.name for m in parts[0].data.materials])

# Tour and parked jeeps: one mesh per file with flat vertex colours, cheap enough for dozens.
# The paint takes PAINT, which JeepFleet.tsx swaps for the colour of each jeep.
PAINT = (0.738, 0.091, 0.019)
COLORS = {name: v[0] for name, v in FLAT.items()} | {"paint": PAINT, "rim": (0.085, 0.082, 0.078)}


def fleet(source, name, shares, crumbs=0.0):
    """shares: material prefix -> kept share of its triangles. The rest and loose bits under `crumbs` metres go."""
    pieces = []
    for slot, material in enumerate(source.data.materials):
        keep = next((v for k, v in shares.items() if material.name.startswith(k)), 0)
        if not keep:
            continue
        piece = source.copy()
        piece.data = source.data.copy()
        bpy.context.collection.objects.link(piece)
        mesh = bmesh.new()
        mesh.from_mesh(piece.data)
        bmesh.ops.delete(mesh, geom=[f for f in mesh.faces if f.material_index != slot], context="FACES")
        bmesh.ops.remove_doubles(mesh, verts=mesh.verts, dist=0.002)
        for island in list(islands(mesh)):
            lo, hi = limits(v.co for v in island)
            if max(b - a for a, b in zip(lo, hi)) < crumbs:
                bmesh.ops.delete(mesh, geom=list(island), context="VERTS")
        mesh.to_mesh(piece.data)
        mesh.free()
        if not piece.data.polygons:
            bpy.data.objects.remove(piece)
            continue
        mod = piece.modifiers.new("cut", "DECIMATE")
        mod.ratio = keep
        bpy.ops.object.select_all(action="DESELECT")
        piece.select_set(True)
        bpy.context.view_layer.objects.active = piece
        bpy.ops.object.modifier_apply(modifier=mod.name)
        for attribute in list(piece.data.color_attributes):
            piece.data.color_attributes.remove(attribute)
        layer = piece.data.color_attributes.new("Col", "FLOAT_COLOR", "CORNER")
        for c in layer.data:
            c.color = (*COLORS.get(material.name, (0.022, 0.022, 0.024)), 1)
        pieces.append(piece)
    bpy.ops.object.select_all(action="DESELECT")
    for piece in pieces:
        piece.data.materials.clear()
        piece.data.materials.append(plain)
        piece.select_set(True)
    bpy.context.view_layer.objects.active = pieces[0]
    bpy.ops.object.join()
    merged = pieces[0]
    for uv in list(merged.data.uv_layers):
        merged.data.uv_layers.remove(uv)
    bpy.ops.object.shade_smooth_by_angle(angle=0.7)
    bpy.ops.export_scene.gltf(filepath=f"{out}/{name}.glb", export_format="GLB", use_selection=True,
                              export_yup=True, export_vertex_color="ACTIVE", export_all_vertex_colors=False)
    print(name, sum(len(p.vertices) - 2 for p in merged.data.polygons), "triangles")


plain = bpy.data.materials.new("fleet")
fleet(body[0], "jeep", {"paint": 0.22, "interior_part": 0.05, "trim": 0.06, "gloss": 0.05, "headlamp": 0.4, "stop": 0.1, "tyre": 0.1, "rim": 0.1}, 0.08)
fleet(body[0], "jeep-far", {"paint": 0.12, "interior_part": 0.03, "trim": 0.04, "headlamp": 0.2, "tyre": 0.06}, 0.19)
fleet(wheel[0], "jeep-wheel", {"tyre": 0.08, "rim": 0.06})
