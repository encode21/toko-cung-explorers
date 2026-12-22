"""Rig and shrink the stray cat. Source: 3Dima, "Cute Cartoon Cat Low Poly Game Ready" (CC BY 4.0).

blender -b --factory-startup --python art/world/oyen.py -- source.glb raw.glb
npx gltf-transform optimize raw.glb public/assets/pets/oyen.glb --compress meshopt --simplify false \
  --texture-compress webp --texture-size 512 --palette false --join false --flatten false
"""
import sys
import bpy
from mathutils import Matrix, Vector

src, out = sys.argv[-2:]
SCALE = 0.62
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
mesh = next(o for o in bpy.context.scene.objects if o.type == "MESH")
mesh.data.transform(mesh.matrix_world)
mesh.parent = None
mesh.matrix_world = Matrix()
for o in list(bpy.context.scene.objects):
    if o != mesh:
        bpy.data.objects.remove(o)
bpy.context.view_layer.objects.active = mesh
mesh.select_set(True)
# glTF splits vertices along texture seams; weld them or decimating tears the fur open.
weld = mesh.modifiers.new("weld", "WELD")
weld.merge_threshold = 0.0001
bpy.ops.object.modifier_apply(modifier="weld")
if mesh.data.has_custom_normals:
    bpy.ops.mesh.customdata_custom_splitnormals_clear()
bpy.ops.object.shade_smooth()
mod = mesh.modifiers.new("lod", "DECIMATE")
mod.ratio = 0.5
bpy.ops.object.modifier_apply(modifier="lod")

# Source space: nose +X, up +Z. Middle of the body on the Y axis, paws at the lowest vertex.
ys = [v.co.y for v in mesh.data.vertices]
mesh.data.transform(Matrix.Translation((0, -(min(ys) + max(ys)) / 2, 0)))
floor = min(v.co.z for v in mesh.data.vertices)


def step(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


PIVOTS = {
    "root": ((-0.02, 0, -0.1), None),
    "body": ((-0.2, 0, -0.12), "root"),
    "head": ((0.19, 0, 0.03), "body"),
    "tail": ((-0.28, 0, 0.02), "body"),
    "tip": ((-0.34, 0, 0.24), "tail"),
    "frontL": ((0.15, 0.09, -0.19), "body"),
    "frontR": ((0.15, -0.09, -0.19), "body"),
    "hindL": ((-0.21, 0.09, -0.19), "root"),
    "hindR": ((-0.21, -0.09, -0.19), "root"),
}


def weights(p):
    x, y, z = p
    head = step(-0.05, 0.06, (x - 0.105) * 0.43 + (z - 0.06) * 0.9) * step(0.02, 0.13, x)
    tail = step(0, 0.09, z) * (1 if z > 0.09 and x < -0.1 else step(0.19, 0.26, -x))
    tip = tail * step(0.16, 0.32, z)
    leg = step(0.17, 0.31, -z) * step(0.015, 0.05, abs(y))
    side = "L" if y > 0 else "R"
    hind = leg * step(0.07, 0.13, -x)
    front = leg * step(0.05, 0.1, x) * step(-0.31, -0.25, -x)
    w = {"head": head, "tail": tail - tip, "tip": tip, "front" + side: front, "hind" + side: hind}
    w["body"] = max(0.0, 1 - sum(w.values()))
    return w


groups = {n: mesh.vertex_groups.new(name=n) for n in PIVOTS}
for v in mesh.data.vertices:
    for name, w in weights(v.co).items():
        if w > 0.001:
            groups[name].add([v.index], w, "REPLACE")

# Game space: nose +Z after the glTF axis swap, which is -Y here; metres, paws on the ground.
game = Matrix.Rotation(-1.5707963267948966, 4, "Z") @ Matrix.Scale(SCALE, 4) @ Matrix.Translation((0, 0, -floor))
mesh.data.transform(game)
mesh.name = mesh.data.name = "Oyen"

arm = bpy.data.objects.new("Rig", bpy.data.armatures.new("Rig"))
bpy.context.scene.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode="EDIT")
for name, (pivot, parent) in PIVOTS.items():
    bone = arm.data.edit_bones.new(name)
    # Upright bones with roll 0 export without a rest rotation, so the game can pose them directly.
    bone.head = game @ Vector(pivot)
    bone.tail = bone.head + Vector((0, 0, 0.05))
    bone.roll = 0
    if parent:
        bone.parent = arm.data.edit_bones[parent]
bpy.ops.object.mode_set(mode="OBJECT")
mesh.parent = arm
mesh.modifiers.new("rig", "ARMATURE").object = arm

# The source is unlit; the game has nights, so let its lights reach the cat.
for m in mesh.data.materials:
    image = next(n.image for n in m.node_tree.nodes if n.type == "TEX_IMAGE")
    tree = m.node_tree
    tree.nodes.clear()
    tex = tree.nodes.new("ShaderNodeTexImage")
    tex.image = image
    bsdf = tree.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.9
    surface = tree.nodes.new("ShaderNodeOutputMaterial")
    tree.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    tree.links.new(bsdf.outputs[0], surface.inputs["Surface"])
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_animations=False)
print("TRIS", sum(len(p.vertices) - 2 for p in mesh.data.polygons))
