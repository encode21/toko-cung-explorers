"""Bevelled Cawang view models and elemental blades and staves. Guns have a removable magazine."""
import bpy
from math import pi, sin, cos
from mathutils import Vector
from pathlib import Path

OUT=Path(__file__).resolve().parents[2]/'public/assets/arena'
bpy.ops.wm.read_factory_settings(use_empty=True)
mats={}
def material(hexcode):
    if hexcode not in mats:
        m=bpy.data.materials.new(hexcode)
        m.use_nodes=True
        p=m.node_tree.nodes.get('Principled BSDF')
        p.inputs['Base Color'].default_value=[(int(hexcode[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1]
        p.inputs['Roughness'].default_value=.48
        p.inputs['Metallic'].default_value=.27
        mats[hexcode]=m
    return mats[hexcode]
def finish(col,bevel):
    o=bpy.context.object
    o.data.materials.append(material(col))
    if bevel:
        bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
        mod=o.modifiers.new('Chamfer','BEVEL')
        mod.width=bevel
        mod.segments=2
        mod.harden_normals=True
        bpy.ops.object.modifier_apply(modifier=mod.name)
    return o
def box(at,dims,col,b=.003,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(size=1,location=at,rotation=rot)
    bpy.context.object.scale=dims
    return finish(col,b)
def pipe(a,b,r,col,tip=None,vertices=12):
    a,b=Vector(a),Vector(b)
    bpy.ops.mesh.primitive_cone_add(vertices=vertices,radius1=r,radius2=r if tip==None else tip,depth=(b-a).length,location=(a+b)*.5)
    bpy.context.object.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler()
    return finish(col,0)
def combine(name,objects):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects: obj.select_set(True)
    bpy.context.view_layer.objects.active=objects[0]
    bpy.ops.object.join()
    bpy.context.scene.cursor.location=(0,0,0)
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    bpy.ops.object.transform_apply(location=False,rotation=True,scale=True)
    o=bpy.context.object
    o.name=name
    mesh=o.data
    colors=mesh.color_attributes.new(name="Color",type="BYTE_COLOR",domain="CORNER")
    for face in mesh.polygons:
        m=mesh.materials[face.material_index]
        rgb=m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value
        for i in face.loop_indices: colors.data[i].color=rgb
    mesh.materials.clear()
    mesh.materials.append(material('ffffff'))
def save(name,magazine=()):
    combine(name,[o for o in bpy.context.scene.objects if o not in magazine])
    if magazine: combine('Magazine',magazine)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=str(OUT/(name+'.glb')),export_format='GLB',export_yup=True,export_vertex_color="ACTIVE",export_animations=False)
    bpy.ops.object.delete()
black,iron,steel,brass,rubber='191e25','37404b','727980','cd9650','282933'
for kit,body in enumerate(['707760','325759','804631','444d3d','58636c']):
    accent=['ed591f','25d2c4','fcb939','96bf83','c0c9cd'][kit]
    length=[.66,.47,.77,.90,.29][kit]
    pistol=kit==4
    # +Y in Blender points forward (-Z) in the renderer.
    box((0,.055,.061),(.101,.34,.119),iron,.016)
    box((0,.066,.085),(.109,.321,.083),body,.013)
    box((0,.065,.028),(.102,.324,.026),black)
    box((0,-.016,-.075),(.068,.086,.192),rubber,.009,(.2,0,0))
    for i in range(6):
        box((0,-.016-.003*i,-.042-.017*i),(.072,.09,.006),iron,.001,(.2,0,0))
    for s in [-1,1]:
        box((s*.055,.042,.094),(.009,.16,.025),black)
        box((s*.06,.06,.094),(.008,.107,.011),steel,.001)
        box((s*.056,.163,.087),(.007,.044,.054),accent,.001,(.17,0,0))
        for i in range(4):
            y=-.065+i*.074
            pipe((s*.049,y,.052),(s*.058,y,.052),.009,steel,vertices=8)
            pipe((s*.058,y,.052),(s*.059,y,.052),.004,black,vertices=6)
        for j in range(6):
            box((s*.054,-.082+j*.012,.093),(.009,.005,.041),iron,.001)
    pipe((0,.21,.079),(0,length,.079),.024,black)
    for i in range(4):
        y=length-.067+.014*i
        pipe((0,y,.079),(0,y+.012,.079),.031,iron if i%2==0 else black)
    if pistol:
        mag=[box((0,-.033,-.137),(.053,.062,.144),iron,.006,(.2,0,0)),
             box((0,-.042,-.18),(.076,.094,.022),black)]
    else:
        mag=[box((0,.124,-.079),(.063,.091,.209),iron,.009,(-.2,0,0)),
             box((0,.138,-.178),(.068,.10,.022),rubber)]
        box((0,-.205,.047),(.091,.225,.102),black,.013)
        box((0,-.199,.079),(.087,.21,.062),body,.012)
        box((0,-.315,.043),(.102,.054,.143),rubber,.01)
        for j in range(4):box((0,-.334+j*.009,.096),(.109,.004,.047),iron,.001)
        L=(length-.27)*(.58 if kit==3 else .78)
        box((0,.21+L/2,.071),(.098,L,.115),body,.015)
        for s in [-1,1]:
            for j in range(7):
                box((s*.049,.23+L*.126*j,.073),(.009,L*.078,.035),black,.002,(.27,0,0))
            box((s*.051,.205+L/2,.106),(.005,L-.021,.01),steel,.001)
        box((0,.21+L/2,.031),(.107,L*.73,.065),rubber,.012)
        for j in range(6):
            box((0,.21+L*.18+j*L*.112,.024),(.114,.01,.059),iron)
    box((0,.06,.132),(.059,.307,.012),black)
    for j in range(16):
        box((0,-.087+j*.0188,.142),(.074,.012,.012),iron,.002)
    box((0,.124,.148),(.081,.069,.018),accent)
    if kit==3:
        # A slim tube that widens at both ends, with turned knobs.
        tube=[pipe((0,-.09,.206),(0,.12,.206),.029,black,vertices=32)]
        for a,b,r,tip in [(-.15,-.11,.041,.041),(-.11,-.085,.041,.029),(.115,.145,.029,.043),(.145,.195,.043,.043)]:
            tube.append(pipe((0,a,.206),(0,b,.206),r,black,tip,32))
        for y in [-.152,-.118,.188]:
            tube.append(pipe((0,y,.206),(0,y+.008,.206),.044,iron,vertices=32))
        for y in [-.055,.075]:
            tube.append(pipe((0,y,.206),(0,y+.024,.206),.035,iron,vertices=32))
        tube.append(pipe((0,-.153,.206),(0,-.152,.206),.036,'29475a',vertices=32))
        tube.append(pipe((0,.02,.22),(0,.02,.258),.02,steel,vertices=24))
        tube.append(pipe((.02,.02,.206),(.055,.02,.206),.02,steel,vertices=24))
        for o in tube:
            for f in o.data.polygons: f.use_smooth=len(f.vertices)==4
        for y in [-.043,.087]: box((0,y,.162),(.05,.024,.05),black)
    else:
        for s in [-1,1]:
            box((s*.036,-.048,.172),(.012,.059,.055),black,.004)
            box((s*.025,-.056,.164),(.014,.037,.026),steel,.003)
            box((s*.021,-.076,.17),(.007,.003,.007),'eff8bd',.001)
        box((0,length-.104,.135),(.015,.025,.072),iron)
        box((0,length-.118,.16),(.006,.006,.017),accent,.001)
    save('gun-'+str(kit),mag)

for k,col in enumerate(['ff4910','ffbe15','20dfff','993cfd','ffea90']):
    pipe((0,0,-.25),(0,0,.204),.033,black)
    for i in range(13):
        z=-.206+.029*i
        pipe((0,0,z),(0,0,z+.017),.039,brass if i in (0,12) else '6e3826')
    pipe((0,0,-.214),(0,0,-.302),.065,brass,0,8)
    pipe((0,0,.149),(0,0,.25),.083,brass,.054,8)
    for s in [-1,1]:
        pipe((0,0,.186),(.215*s,0,.235),.049,brass,.031,6)
        pipe((s*.209,0,.231),(.272*s,0,.346),.037,'ffe395',0,6)
        for j in range(2+k%2):
            pipe((s*.045,0,.266+.101*j),(s*(.178-.023*j),0,.466+.104*j),.046,brass,0,5)
        pipe((0,s*.047,.265),(0,s*.083,.265),.061,col,.034,6)
    # Ridged bevel and glowing core, different profiles for each element.
    verts=[];faces=[]
    profile=[(.214,.089),(.409,.107),(.67,.066),(1.25,.059),(1.56,.003)]
    for z,w in profile:
        x=max(0,z-.7)**2*[.09,.026,0,-.11,0][k]
        w*=[1,.77,1.18,.88,1][k]
        verts.extend([(x-w,0,z),(x,-w*.39,z),(x+w,0,z),(x,w*.39,z)])
    for j in range(4):
        for i in range(4):
            a=j*4+i;b=j*4+(i+1)%4
            faces.append((a,b,b+4,a+4))
    mesh=bpy.data.meshes.new('Blade')
    mesh.from_pydata(verts,[],faces)
    blade=bpy.data.objects.new('Blade',mesh)
    bpy.context.collection.objects.link(blade)
    for c in [col,'fffdf7']:mesh.materials.append(material(c))
    for face in mesh.polygons:face.material_index=face.index%2
    save('blade-'+str(k))

# Keep the same grip and reach as the blades. The crowns face the lobby camera.
gold,light='efac39','fff1ac'
for role,wood,gem in [('mage','44246f','ac60ff'),('support','116863','41ffe2')]:
    pipe((0,0,-.51),(0,0,1.02),.035,wood,.042)
    for z in [-.51,-.224,.18,.24,.73,.9]:
        pipe((0,0,z),(0,0,z+.034),.052,gold)
    for i in range(10):
        z=-.18+i*.035
        pipe((0,0,z),(0,0,z+.022),.041,'31213d')
    pipe((0,0,-.5),(0,0,-.62),.062,light,0,8)
    pipe((0,0,.76),(0,0,1.03),.035,gold,.099,8)
    for s in [-1,1]:
        pipe((0,0,.84),(s*.13,0,1.1),.045,light,0,6)
        pipe((0,s*.072,.98),(0,s*.109,.98),.052,gem,0,6)
    if role=='mage':
        # Tapered lunar crescent cradling a floating thunder crystal.
        arc=bpy.data.curves.new('Crescent','CURVE')
        arc.dimensions='3D'
        arc.bevel_depth=.083
        arc.bevel_resolution=2
        points=arc.splines.new('POLY').points
        points.add(20)
        for i,p in enumerate(points,-10):
            a=i*pi/14
            p.co=(.254*sin(a),0,1.28-.254*cos(a),1)
            p.radius=1-(i/10)**2
        moon=bpy.data.objects.new('Crescent',arc)
        bpy.context.collection.objects.link(moon)
        bpy.context.view_layer.objects.active=moon
        moon.select_set(True)
        bpy.ops.object.convert(target='MESH')
        finish(gold,0)
        for s in [-1,1]:
            pipe((0,0,1.35),(0,0,1.35+s*.232),.126,gem,0,6)
            pipe((s*.268,0,1.29),(s*.4,0,1.45),.046,light,0,5)
            pipe((0,s*.09,1.35),(0,s*.14,1.35),.064,light,0,6)
    else:
        # Sun halo, paired ivory wings and a faceted healing orb.
        bpy.ops.mesh.primitive_torus_add(major_radius=.215,minor_radius=.026,major_segments=24,
            minor_segments=6,location=(0,0,1.275),rotation=(pi/2,0,0))
        finish(gold,0)
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=.134,location=(0,0,1.275))
        finish(gem,0)
        for i in range(-2,3):
            a=i*pi/6
            r=.345 if i==0 else .295
            pipe((.217*sin(a),0,1.275+.217*cos(a)),(r*sin(a),0,1.275+r*cos(a)),.048,light,0,5)
        for s in [-1,1]:
            for i in range(3):
                pipe((s*.16,0,1.17-.052*i),(s*(.47-.06*i),0,1.425-.135*i),.067,'fffdf0',0,6)
            pipe((0,0,1.01),(s*.34,0,1.15),.055,gold,0,6)
    save('staff-'+role)
