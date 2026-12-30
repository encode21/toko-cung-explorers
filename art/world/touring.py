"""Run from the project root with Blender in background mode."""
import bpy
from pathlib import Path
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
materials = {}
def timber(a,b,width,depth,color):
    a,b=Vector(a),Vector(b)
    bpy.ops.mesh.primitive_cube_add(size=1,location=(a+b)/2)
    obj=bpy.context.object
    obj.scale=(width,depth,(b-a).length)
    obj.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler()
    if color not in materials:
        m=bpy.data.materials.new(color)
        m.diffuse_color=(*[v/255 for v in bytes.fromhex(color)],1)
        m.use_nodes=True
        node=m.node_tree.nodes.get("Principled BSDF")
        node.inputs['Base Color'].default_value=m.diffuse_color
        node.inputs['Roughness'].default_value=.85
        materials[color]=m
    obj.data.materials.append(materials[color])

wood='432416'
for side in [-1,1]:
    for x in [-2.4,2.4]:
        y=side*1.6
        timber((x,y,-.2),(x,y,3),.22,.22,wood)
        timber((x,y,1.98),(x*.65,y,2.96),.14,.14,'673920')
        timber((x,y,-.18),(x,y,.36),.38,.38,'423f39')
    timber((-2.85,side*1.6,2.9),(2.85,side*1.6,2.9),.23,.22,wood)
    for i in range(13):
        y=i*.185*side
        h=4.6-abs(y)*.88
        timber((-3.15,y,h),(3.15,y,h),.28,.18,['622215','772e1d','6c2515'][i%3])
    for x in [-3.15,3.15]:
        timber((x,0,4.7),(x,side*2.44,2.54),.13,.26,wood)
        timber((x,0,4.39),(x,side*1.53,2.94),.12,.17,wood)
        timber((x,-1.97,2.96),(x,1.97,2.96),.12,.2,wood)
timber((-3.28,0,4.73),(3.28,0,4.73),.36,.21,'411913')
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.join()
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
bpy.context.object.name='Saung'
bpy.ops.export_scene.gltf(filepath=str(Path('public/assets/touring/saung.glb').resolve()),export_format='GLB',export_animations=False)
