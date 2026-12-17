"""Blender -b --factory-startup -P art/world/ec135.py -- ec_135.glb /tmp/ec
Then gltf-transform webp --quality 85 and meshopt --level high --quantize-position 16.
EC 135 by GRIP420, CC BY 4.0. See public/assets/world/ec135.txt.
"""
from pathlib import Path
import subprocess
import sys

import bpy
from mathutils import Matrix, Vector

source, out = map(Path,sys.argv[-2:])
out.mkdir(exist_ok=True,parents=True)
art = Path(__file__).resolve().parent
subprocess.run(["node","-e","require('sharp')(process.argv[1]).png().toFile(process.argv[2])",
                art/"cung-air.svg",out/"cung-air.png"],cwd=art.parent.parent,check=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(source))
bpy.context.scene.frame_set(1)
deps = bpy.context.evaluated_depsgraph_get()
paint = bpy.data.images.load(str(out/"cung-air.png"))


def material(name, color, image=None):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    shader = tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = color
    shader.inputs["Roughness"].default_value = .37
    if image:
        tex = tree.nodes.new("ShaderNodeTexImage")
        tex.image = image
        tree.links.new(tex.outputs["Color"], shader.inputs["Base Color"])
    return mat


livery = material("Cung Air", (1,1,1,1),paint)
metal = material("Landing gear",(.04,.065,.087,1))
# The FBX origin is far below the airframe. Bake only the aircraft at rest,
# in metres with the nose along game +Z and the rotor shafts as local pivots.
scale = .15
origin = Vector((0,5.294,-830.241))
pivots = {"Object_7": ("Fenestron",Vector((.665,-29.546,-817.585))),
          "Object_9": ("MainRotor",Vector((0,5.294,-810.430)))}
transform = Matrix.Diagonal((-scale,-scale,scale,1))
aircraft = []
for src in list(bpy.context.scene.objects):
    if src.type != "MESH" or not src.active_material: continue
    original = src.active_material
    if not original.name.startswith("EC135_"): continue
    name, pivot = pivots.get(src.name, (original.name[6:-4],origin))
    obj = src.evaluated_get(deps)
    mesh = bpy.data.meshes.new_from_object(obj)
    mesh.transform(obj.matrix_world)
    mesh.materials.clear()
    if name in ("Body_Outer","Body_Back"):
        mesh.materials.append(livery)
        mesh.materials.append(metal)
        uv = mesh.uv_layers.active
        for face in mesh.polygons:
            if face.center.z - origin.z < 3.28:
                face.material_index=1
            for i in face.loop_indices:
                x,y,z = mesh.vertices[mesh.loops[i].vertex_index].co
                uv.data[i].uv = ((25-y)/64, (z-origin.z)/48 + (.5 if face.center.x < 0 else 0))
    else:
        if name=="Glass":
            glass = original.node_tree.nodes.get("Principled BSDF")
            glass.inputs["Base Color"].default_value=(.12,.28,.39,1)
            glass.inputs["Alpha"].default_value=.52
        mesh.materials.append(original)
    mesh.transform(transform @ Matrix.Translation(-pivot))
    body = bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(body)
    body.location = transform @ (pivot-origin)
    if name in ("CockpitButtons","PilotSeat","Body_Inner"):
        body.modifiers.new("Interior","DECIMATE").ratio = .23
    aircraft.append(body)

# Strip the rescue crew, their rig and animation. Preserve cockpit and empty seats.
for obj in list(bpy.context.scene.objects):
    if obj not in aircraft: bpy.data.objects.remove(obj,do_unlink=True)
for image in bpy.data.images:
    if image != paint and image.size[0] > 512 and any(
        n.type == 'TEX_IMAGE' and n.image == image
        for o in aircraft for n in o.active_material.node_tree.nodes):
        image.scale(512,512)
        image.pack()
bpy.ops.export_scene.gltf(filepath=str(out/"ec135.glb"),export_format="GLB",
                          export_apply=True,export_animations=False,export_skins=False)
