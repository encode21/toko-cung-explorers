"""Splits the Sketchfab Rubicon into rubicon.glb (body) and rubicon-wheel.glb,
and makes the light jeep, jeep-far and jeep-wheel for parked and touring jeeps.

Blender -b --python-exit-code 1 -P art/world/rubicon.py -- <source.glb> <output dir>
"""
import sys

import bmesh
import bpy
from mathutils import Matrix

source, out = sys.argv[-2:]
SCALE = 1.1  # The other cars are drawn slightly larger than life to fit the avatars.
DARK = ("black.037", "t_grid_d_d", "t_grid_b_d", "cloth02_darkgrey", "grey", "alcantara_diff_DASHBOARD")
# Engine bay under the closed bonnet, and decals that are fully transparent.
DROP = ("t_engine_d", "script_rt_dials_race", "vehicle_licenseplate")
HUB = (0.827 + 0.0219, 0.4172, 1.7402)  # Front left wheel: game x, y, z.

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=source)
body, wheel = [], []
for o in [o for o in bpy.data.objects if o.type == "MESH"]:
    name = o.data.materials[0].name
    world = o.matrix_world.copy()
    o.parent = None
    o.data = o.data.copy()
    o.data.transform(world)
    o.matrix_world = Matrix()
    # Blender stores game (x, y, z) as (x, -z, y).
    middle = [sum(v.co[i] for v in o.data.vertices) / len(o.data.vertices) for i in range(3)]
    if name.startswith("wheel_01"):
        if middle[0] > 0 and middle[1] < 0 and "WHEEL" not in name:
            o.data.transform(Matrix.Translation((-HUB[0], HUB[2], -HUB[1])))
            wheel.append(o)
        continue
    if name.startswith(DROP):
        continue
    if name in DARK:
        o.data.materials[0] = bpy.data.materials[DARK[0]]
    if name == "t_light_d" and 0.9 < middle[2] and abs(middle[0]) < 0.6:
        lamp = bpy.data.materials.get("headlamp")
        if not lamp:
            lamp = bpy.data.materials.new("headlamp")
            lamp.use_nodes = True
            shader = next(n for n in lamp.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
            shader.inputs["Base Color"].default_value = (1, 0.93, 0.72, 1)
            shader.inputs["Emission Color"].default_value = (1, 0.93, 0.72, 1)
            shader.inputs["Emission Strength"].default_value = 1
        o.data.materials[0] = lamp
    body.append(o)

# Fine normal maps cost megabytes and only read on the tyre tread and the seats.
for m in bpy.data.materials:
    if not m.node_tree or m.name.startswith(("wheel_01", "tdu2_leather2")):
        continue
    for link in [l for l in m.node_tree.links if l.to_socket.name in ("Normal", "Coat Normal")]:
        if link.to_node.type == "BSDF_PRINCIPLED":
            m.node_tree.links.remove(link)

for name, parts in (("rubicon", body), ("rubicon-wheel", wheel)):
    assert parts, name
    bpy.ops.object.select_all(action="DESELECT")
    for o in parts:
        o.data.transform(Matrix.Scale(SCALE, 4))
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    parts[0].name = parts[0].data.name = name
    bpy.ops.export_scene.gltf(
        filepath=f"{out}/{name}.glb", export_format="GLB", use_selection=True, export_yup=True
    )
    size = parts[0].dimensions
    print(name, [round(v, 3) for v in size], [round(v, 3) for v in parts[0].bound_box[0]])

# Tour and parked jeeps: one mesh per file with flat vertex colours, cheap enough for dozens.
# The paint takes PAINT, which JeepFleet.tsx swaps for the colour of each jeep.
PAINT = (0.738, 0.091, 0.019)
PRIMARY = "vehicle_generic_smallspecmap_PRIMARY"
COLORS = {PRIMARY: PAINT, "tdu2_leather2": (0.045, 0.028, 0.018), "t_light_d": (0.6, 0.6, 0.58),
          "t_light_d.001": (0.5, 0.01, 0.01), "t_light_d.002": (0.67, 0.09, 0), "headlamp": (1, 0.93, 0.72),
          "darkgrey2": (0.12, 0.12, 0.12), "univ-glass": (0.03, 0.06, 0.09),
          "vehicle_generic_smallspecmap_SECONDARY": (0.02, 0.02, 0.022)}
SKIP = ("t_logo", "t_grid", "T_Dashboard", "192364", "t_cabin", "cloth", "mix2", "vehicle_generic_smallspecmap.", "wheel_01_diff_WHEEL")


def flat(material):
    for key in (material.name, material.name.rsplit(".", 1)[0]):
        if key in COLORS:
            return COLORS[key]
    return (0.085, 0.082, 0.078) if material.name.startswith("wheel_01_diff.0") and material.name[-1] in "148" else (0.022, 0.022, 0.024)


def fleet(source, name, share, crumbs=0.0, lamps=True):
    """share(material name) -> kept share of its triangles, 0 to drop it. Loose bits under `crumbs` metres go."""
    pieces = []
    for slot, material in enumerate(source.data.materials):
        keep = share(material.name)
        if not keep or material.name.startswith(SKIP):
            continue
        piece = source.copy()
        piece.data = source.data.copy()
        bpy.context.collection.objects.link(piece)
        mesh = bmesh.new()
        mesh.from_mesh(piece.data)
        bmesh.ops.delete(mesh, geom=[f for f in mesh.faces if f.material_index != slot], context="FACES")
        bmesh.ops.remove_doubles(mesh, verts=mesh.verts, dist=0.002)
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
            if max(max(v.co[i] for v in island) - min(v.co[i] for v in island) for i in range(3)) < crumbs:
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
            c.color = (*flat(material), 1)
        pieces.append(piece)
    for x in (-0.53, 0.53) if lamps else ():
        bpy.ops.mesh.primitive_circle_add(vertices=14, radius=0.125, fill_type="NGON", location=(x, -2.4, 1.12), rotation=(1.5708, 0, 0))
        disc = bpy.context.object
        bpy.ops.object.transform_apply()
        for c in disc.data.color_attributes.new("Col", "FLOAT_COLOR", "CORNER").data:
            c.color = (1, 0.93, 0.72, 1)
        pieces.append(disc)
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
near = {PRIMARY: 0.2, "dash_plastic01": 0.012, "tdu2_leather2": 0.04, "org_grain": 0.008, "univ-glass": 0,
        "headlamp": 0.4, "black.038": 0.05, "black.037": 0.06, "carpet": 0.05}
far = {PRIMARY: 0.11, "black.038": 0.03, "black.037": 0.06, "tdu2_leather2": 0.03, "t_tyre": 0.06}


def pick(table, other):
    return lambda name: next((v for k, v in table.items() if name.startswith(k)), other)


fleet(body[0], "jeep", pick(near, 0.05), 0.05)
fleet(body[0], "jeep-far", pick(far, 0), 0.35)
fleet(wheel[0], "jeep-wheel", lambda _: 0.06, lamps=False)
