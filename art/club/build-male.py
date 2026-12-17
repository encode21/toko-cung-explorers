"""Blender 5.3 -b --factory-startup --python art/club/build-male.py -- zepeto_boy_model.glb
Build the adjustable adult player from the supplied, static T-pose.
"""
import sys
from pathlib import Path
import bpy
from mathutils import Vector, Matrix

HERE = Path(__file__).resolve().parent
ASSETS = HERE.parents[1] / 'public/assets/characters'
source = Path(sys.argv[sys.argv.index('--') + 1]).resolve()
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.import_scene.gltf(filepath=str(source))
scene = bpy.context.scene
slots = ['Eyes', 'Shoes', 'Skin', 'Hair', 'Lashes', 'Top', 'Bracelets', 'Bottom', 'Socks']
parts = sorted([o for o in scene.objects if o.type == 'MESH'], key=lambda o: o.name, reverse=True)
assert [o.name[5:9] for o in parts] == ['1082','1081','1079','0781','0774','0767','0765','0763','0761']
scale = 1.805 / 1163.1
# Measurements in the source's upright frame. Blender -Y is glTF +Z.
def point(x, y, z):
    return Vector((x, -z, y+603.31)) * scale

def smooth(x, a, b):
    t = min(max((x-a)/(b-a), 0), 1)
    return t*t*(3-2*t)

for obj, name in zip(parts, slots):
    world = obj.matrix_world.copy()
    obj.parent = None
    obj.matrix_world = Matrix.Identity(4)
    obj.data.transform(Matrix.Translation((0, 0, 603.31*scale)) @ Matrix.Scale(scale*100,4) @ world)
    if name=='Top':
        # The original lettering reads backwards. Mirror the whole garment
        # before assigning the side-specific arm weights, keeping UVs intact.
        obj.data.transform(Matrix.Diagonal((-1,1,1,1)))
        obj.data.flip_normals()
    if name=='Hair':
        # Open the fringe over the eyes so expressions remain visible from
        # the club's elevated camera. Preserve the crown and back silhouette.
        for v in obj.data.vertices:
            y,z = v.co.z/scale-603.31, -v.co.y/scale
            v.co.z += scale*30*smooth(z,29,77)*(1-smooth(y,424,526))
    obj.name = obj.data.name = name
    obj.data.materials[0].name = name
for obj in list(scene.objects):
    if obj.type == 'EMPTY':
        bpy.data.objects.remove(obj, do_unlink=True)

data = bpy.data.armatures.new('ExplorerMale')
rig = bpy.data.objects.new('ExplorerMale', data)
scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
rig.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
def bone(name, start, end, parent=None):
    b = data.edit_bones.new(name)
    b.head, b.tail = point(*start), point(*end)
    if parent:
        b.parent = data.edit_bones[parent]
    return b
bone('Hips',(0,-35,0),(0,55,-5))
bone('Spine',(0,55,-5),(0,177,-19),'Hips')
bone('Chest',(0,177,-19),(0,284,-34),'Spine')
bone('Neck',(0,284,-34),(0,326,-24),'Chest')
bone('Head',(0,326,-24),(0,487,0),'Neck')
for side,s in [('Left',-1),('Right',1)]:
    bone(side+'Arm',(s*120,260,-39),(s*263,258,-39),'Chest')
    bone(side+'Elbow',(s*263,258,-39),(s*378,256,-9),side+'Arm')
    bone(side+'Wrist',(s*378,256,-9),(s*477,256,-3),side+'Elbow')
    bone(side+'Leg',(s*56,-35,0),(s*57,-263,-1),'Hips')
    bone(side+'Knee',(s*57,-263,-1),(s*67,-516,-10),side+'Leg')
    bone(side+'Foot',(s*67,-516,-10),(s*74,-556,104),side+'Knee')
bpy.ops.object.mode_set(mode='OBJECT')
data.display_type = 'OCTAHEDRAL'
def blend(a,b,t):
    return {a:1-t,b:t}

def weights(name, x,y,z):
    u=abs(x)
    side = 'Left' if x<0 else 'Right'
    if name in ('Hair','Lashes','Eyes'): return {'Head':1}
    if name=='Bracelets': return {side+'Elbow':1}
    if name=='Shoes': return {side+'Foot':1}
    if name=='Socks': return blend(side+'Knee',side+'Foot',1-smooth(y,-510,-465))
    if name=='Bottom' or (name=='Skin' and y<0):
        if y < -172:
            return blend(side+'Leg',side+'Knee',1-smooth(y,-314,-213))
        # The crotch stays on the pelvis. Broad folds are shared by the thighs.
        upper = -17 + 52*smooth(u,0,84)
        return blend('Hips',side+'Leg',1-smooth(y,-110,upper))
    if name=='Skin' and y > 280 and u<101:
        return blend('Neck','Head',smooth(y,285,345))
    if y>173 and u>85:
        if u>310: return blend(side+'Elbow',side+'Wrist',smooth(u,351,401))
        if u>209: return blend(side+'Arm',side+'Elbow',smooth(u,220,302))
        return blend('Chest',side+'Arm',smooth(u,85,154)*smooth(y,181,223))
    if y>100: return blend('Spine','Chest',smooth(y,103,210))
    return blend('Hips','Spine',smooth(y,8,118))

# Width, abdomen, shoulder, upper arm and thigh deltas. Use identical fields on
# the skin and clothes, taper at pivots, and keep the face, hands and feet fixed.
builds = {'slim':(-.13,-.15,-.08,-.11,-.13),
          'heavy':(.225,.35,.105,.225,.21),
          'muscular':(-.035,.035,.20,.32,.145)}
def sculpt(name, v, params):
    waist, belly, chest, bicep, thigh = params
    x, y, z = v.x/scale, v.z/scale-603.31, -v.y/scale
    u = abs(x)
    if y > 305 or u>328: return v
    sleeve = smooth(u,92,150)*smooth(y,171,211)
    if y > 0 and name!='Bottom':
        upper = smooth(y,105,222)
        depth = (1-upper)*belly + upper*chest
        width = (1-upper)*waist + upper*chest
        softness = (1-smooth(y,251,302))*(1-sleeve)
        dx = x*width*softness
        dz = (z + 24)*depth*softness
        flex = bicep*sleeve*(1-smooth(u,214,319))
        dy = (y-259)*flex
        dz += (z+40)*flex
        return v + Vector((dx,-dz,dy))*scale
    limb = (1-smooth(y,-132,-13))
    a = (x - (56 if x>=0 else -56))*thigh
    dx = waist*.83*x*(1-limb) + (a + x*thigh*.43)*limb
    dz = z*(thigh*limb+belly*.75*(1-limb))
    return v + Vector((dx,-dz,0))*scale*smooth(y,-385,-255)

for obj in parts:
    obj.parent = rig
    mod = obj.modifiers.new('ExplorerRig','ARMATURE')
    mod.object = rig
    groups = {b.name:obj.vertex_groups.new(name=b.name) for b in data.bones}
    for v in obj.data.vertices:
        x,y,z = v.co.x/scale, v.co.z/scale-603.31, -v.co.y/scale
        for joint,w in weights(obj.name,x,y,z).items():
            if w>0: groups[joint].add([v.index],w,'REPLACE')
    if obj.name not in ('Skin','Top','Bottom'): continue
    obj.shape_key_add(name='Basis')
    for label, params in builds.items():
        key = obj.shape_key_add(name=label,from_mix=False)
        for v in obj.data.vertices:
            key.data[v.index].co = sculpt(obj.name,v.co,params)
        key.value = 0

# Keep the original textures packed. Export neutral values with individual named
# blend shapes, then expose synchronized Blender sliders for further art edits.
dest = ASSETS / 'club-male.glb'
bpy.ops.export_scene.gltf(filepath=str(dest), export_format='GLB', export_skins=True,
    export_animations=False, export_morph=True, export_morph_normal=False, export_extras=False)
for name in builds:
    rig[name] = 0.0
    rig.id_properties_ui(name).update(min=0.0,max=1.0)
    for obj in parts:
        if not obj.data.shape_keys: continue
        key = obj.data.shape_keys.key_blocks[name]
        driver = key.driver_add('value').driver
        driver.type = 'AVERAGE'
        var = driver.variables.new()
        var.name = name
        var.type = 'SINGLE_PROP'
        var.targets[0].id = rig
        var.targets[0].data_path = '["'+name+'"]'
bpy.ops.object.select_all(action='DESELECT')
rig.select_set(True)
bpy.context.view_layer.objects.active = rig
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        space = area.spaces.active
        space.shading.color_type = 'TEXTURE'
        space.overlay.show_floor = False
        space.region_3d.view_location = (0,0,.9)
        space.region_3d.view_distance = 3.3
        space.region_3d.view_rotation = (.743,.669,0,0)
    elif area.type=='PROPERTIES':
        area.spaces.active.context='OBJECT'
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(HERE / 'male.blend'),compress=True)
