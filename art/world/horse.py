"""Rigs the static "Armored Horse" for the Bromo rides and adds the tail it lacks.

Blender -b --python-exit-code 1 -P art/world/horse.py -- <source.glb> <out.glb>
Game frame: nose to +z, saddle over the origin, hooves on y = 0. Bones keep the names HorseRide.tsx looks for.
"""
import math
import random
import sys

import bpy
from mathutils import Matrix, Vector

source, out = sys.argv[-2:]
SADDLE = 1.555  # src/game/bromo/saddle.ts
KEEP = 0.32  # Share of the triangles.

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=source)
parts = [o for o in bpy.data.objects if o.type == "MESH"]
for o in parts:
    world = o.matrix_world.copy()
    o.parent = None
    o.data = o.data.copy()
    o.data.transform(world)
    o.matrix_world = Matrix()
game = lambda co: (co.x, co.z, -co.y)  # Blender stores game (x, y, z) as (x, -z, y).
blend = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, (x - a) / (b - a))))

coat = max(parts, key=lambda o: len(o.data.vertices) * (min(v.co.z for v in o.data.vertices) < -0.9))
# The rider sits at the lowest point along the ridge of the saddle.
ridge = {}
for o in parts:
    for v in o.data.vertices:
        x, y, z = game(v.co)
        if abs(x) < 0.08 and -0.4 < z < 0:
            ridge[round(z / 0.04)] = max(y, ridge.get(round(z / 0.04), -9))
dip = min(ridge, key=ridge.get)
ground = min(v.co.z for v in coat.data.vertices)
# Same window as tests/bromo-saddle.test.mjs.
seat = max(
    y
    for o in parts
    for x, y, z in (game(v.co) for v in o.data.vertices)
    if abs(x) < 0.1 and abs(z - dip * 0.04) < 0.08
)
scale = SADDLE / (seat - ground)
print("SADDLE z", dip * 0.04, "y", seat, "scale", round(scale, 4))

# name: (parent, joint in source metres)
BONES = {"Bip001_Pelvis_03": (None, (0, 0.2, -0.3))}
for s, x in (("L", 0.17), ("R", -0.17)):
    chain = "Bip001_Pelvis_03"
    for name, y, z in (("Thigh", 0.08, -0.72), ("Calf", -0.14, -0.72), ("HorseLink", -0.43, -1.02), ("Foot", -0.86, -0.97)):
        BONES[f"Bip001_{s}_{name}_"] = (chain, (x, y, z))
        chain = f"Bip001_{s}_{name}_"
    chain = "Bip001_Pelvis_03"
    for name, y, z in (("UpperArm", 0.0, 0.26), ("Forearm", -0.52, 0.195), ("Hand", -0.86, 0.215)):
        BONES[f"Bip001_{s}_{name}_"] = (chain, (x, y, z))
        chain = f"Bip001_{s}_{name}_"
BONES["Bip001_Neck_"] = ("Bip001_Pelvis_03", (0, 0.4, 0.35))
BONES["Bip001_Neck1_"] = ("Bip001_Neck_", (0, 0.62, 0.62))
BONES["Bip001_Head_08"] = ("Bip001_Neck1_", (0, 0.82, 0.86))
BONES["Tail_Bone001_"] = ("Bip001_Pelvis_03", (0, 0.32, -1.1))


def weights(x, y, z, legs):
    """Bone -> weight for a vertex. Each step of a chain hands its weight to the next joint."""
    w = {}

    def chain(root, steps):
        name, left = root[0], root[1]
        for bone, amount in steps:
            w[name] = left * (1 - amount)
            name, left = bone, left * amount
        w[name] = left

    s = f"Bip001_{'L' if x > 0 else 'R'}_"
    leg = 0
    if legs and y < 0.12:
        side = blend(abs(x), 0.02, 0.09)
        if z < -0.35:
            leg = side * blend(-y, -0.1, 0.16) * blend(-z, 0.42, 0.6)
            chain((s + "Thigh_", leg), ((s + "Calf_", blend(-y, 0.04, 0.24)), (s + "HorseLink_", blend(-y, 0.38, 0.5)), (s + "Foot_", blend(-y, 0.82, 0.9))))
        elif z > 0.05:
            leg = side * blend(-y, -0.08, 0.18)
            chain((s + "UpperArm_", leg), ((s + "Forearm_", blend(-y, 0.46, 0.58)), (s + "Hand_", blend(-y, 0.82, 0.9))))
    along = (z - 0.35) * 0.76 + (y - 0.4) * 0.65  # Distance up the neck from the withers.
    neck = blend(along, -0.08, 0.16) * blend(y, 0.0, 0.25) * (1 - leg)
    chain(("Bip001_Neck_", neck), (("Bip001_Neck1_", blend(along, 0.24, 0.44)), ("Bip001_Head_08", blend(along, 0.55, 0.7))))
    w["Bip001_Pelvis_03"] = 1 - leg - neck
    return {k: v for k, v in w.items() if v > 0.002}


def bind(o, of):
    groups = {name: o.vertex_groups.new(name=name) for name in BONES}
    for v in o.data.vertices:
        w = of(*game(v.co))
        total = sum(w.values())
        for name, value in w.items():
            groups[name].add([v.index], value / total, "REPLACE")


for o in parts:
    mod = o.modifiers.new("cut", "DECIMATE")
    mod.ratio = 1 if len(o.data.polygons) < 50 else KEEP
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier=mod.name)
    bind(o, lambda x, y, z, legs=o is coat: weights(x, y, z, legs))
    for m in o.data.materials:
        for link in [l for l in m.node_tree.links if l.to_node.type == "BSDF_PRINCIPLED" and l.to_socket.name in ("Normal", "Metallic", "Roughness")]:
            m.node_tree.links.remove(link)
        shader = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        shader.inputs["Metallic"].default_value = 0
        shader.inputs["Roughness"].default_value = 0.62

# Tail: a bundle of tapering locks hanging from the dock.
random.seed(4)
verts, faces = [], []
for lock in range(16):
    a, spread, length = random.random() * math.tau, random.random(), random.uniform(0.72, 0.95)
    first = len(verts)
    for i in range(8):
        t = i / 7
        fan = 0.008 + 0.06 * spread * math.sin(math.pi * min(1, t * 0.8 + 0.04))
        centre = Vector((fan * math.cos(a), 0.35 - length * t ** 1.25, -1.085 - 0.13 * math.sin(math.pi * min(1, t * 0.9)) + fan * math.sin(a)))
        r = 0.03 * min(1, 0.35 + 4 * t) * (1 - t) ** 0.6 + 0.002
        for k in range(5):
            b = k * math.tau / 5
            p = centre + Vector((r * math.cos(b), 0, r * math.sin(b)))
            verts.append((p.x, -p.z, p.y))
    for i in range(7):
        for k in range(5):
            faces.append([first + i * 5 + k, first + i * 5 + (k + 1) % 5, first + i * 5 + 5 + (k + 1) % 5, first + i * 5 + 5 + k])
data = bpy.data.meshes.new("tail")
data.from_pydata(verts, [], faces)
hair = bpy.data.materials.new("hair")
hair.use_nodes = True
shader = next(n for n in hair.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
shader.inputs["Base Color"].default_value = (0.022, 0.012, 0.008, 1)
shader.inputs["Roughness"].default_value = 0.8
data.materials.append(hair)
tail = bpy.data.objects.new("tail", data)
bpy.context.collection.objects.link(tail)
bind(tail, lambda x, y, z: {"Tail_Bone001_": 1})
for p in data.polygons:
    p.use_smooth = True

bpy.ops.object.select_all(action="DESELECT")
for o in (*parts, tail):
    o.select_set(True)
bpy.context.view_layer.objects.active = coat
bpy.ops.object.join()
place = Matrix.Scale(scale, 4) @ Matrix.Translation((0, dip * 0.04, -ground))
coat.data.transform(place)
coat.name = coat.data.name = "horse-rider"

rig = bpy.data.objects.new("rig", bpy.data.armatures.new("rig"))
bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="EDIT")
for name, (parent, (x, y, z)) in BONES.items():
    bone = rig.data.edit_bones.new(name)
    bone.head = place @ Vector((x, -z, y))
    bone.tail = bone.head + Vector((0, 0, 0.1))
    bone.parent = rig.data.edit_bones[parent] if parent else None
bpy.ops.object.mode_set(mode="OBJECT")
coat.parent = rig
coat.modifiers.new("rig", "ARMATURE").object = rig
for o in list(bpy.data.objects):
    if o not in (rig, coat):
        bpy.data.objects.remove(o)
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_yup=True, export_animations=False)
print("horse", [round(v, 3) for v in coat.dimensions], len(coat.data.polygons), "faces", [m.name for m in coat.data.materials])
