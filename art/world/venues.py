"""Build with Blender -b -t 4 -P art/world/venues.py -- /tmp, then gltf-transform meshopt each GLB."""
import math
import sys
from pathlib import Path
import bpy
import bmesh
from mathutils import Matrix, Vector

OUT = Path(sys.argv[-1])
bpy.ops.wm.read_factory_settings(use_empty=True)
parts = {}
mats = {}
section = "Stonework"


def material(name, color, metal=0, glow=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    rgb = [((int(color[i:i+2], 16) / 255 + 0.055) / 1.055) ** 2.4 for i in (0, 2, 4)]
    node = m.node_tree.nodes["Principled BSDF"]
    node.inputs["Base Color"].default_value = (*rgb, 1)
    node.inputs["Metallic"].default_value = metal
    node.inputs["Roughness"].default_value = .39 if metal else .78
    if glow:
        node.inputs["Emission Color"].default_value = (*rgb, 1)
        node.inputs["Emission Strength"].default_value = glow
    mats[name] = m
    return name


stone = material("Travertine", "e9dfcb")
cream = material("Ivory", "fff4dd")
seam = material("Grout", "ac9e87")
bronze = material("Aged bronze", "544335", .15)
brass = material("Brushed brass", "d4a25e", .28, .09)
gold = material("Gilt trim", "ffd179", .25, .35)
night = material("Basalt", "213838")
glass = material("Glazing", "466779", .26)
sky = material("Reflections", "81a4b2", .19)
light = material("Warm opal", "ffe5ad", 0, 1.7)
red = material("Merah", "d6262c")
leaf = material("Daun", "37714a")
leaf2 = material("Pucuk", "76a052")
walnut = material("Teak", "976042")
steel = material("Satin steel", "c4bba6", .33)


def collect(obj, mat, edge=0):
    obj.data.materials.append(mats[mat])
    if edge:
        modifier = obj.modifiers.new("Edge", "BEVEL")
        modifier.width = edge
        modifier.segments = 2
    parts.setdefault(section, []).append(obj)
    return obj


def box(x, y, z, w, h, d, mat, edge=0, angle=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, -z, y))
    obj = bpy.context.object
    obj.data.transform(Matrix.Diagonal((w,d,h,1)))
    obj.rotation_euler.y = angle
    return collect(obj, mat, edge)


def ball(x, y, z, r, mat):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=r, location=(x,-z,y))
    return collect(bpy.context.object, mat)


def text(label, x, y, z, size, mat, tracking=1.12):
    bpy.ops.object.text_add(location=(x, -z, y), rotation=(math.pi/2,0,0))
    obj = bpy.context.object
    f = obj.data
    f.body = label
    f.align_x = 'CENTER'
    f.align_y = 'CENTER'
    f.size = size
    f.space_character = tracking
    f.extrude = .012
    f.bevel_depth = .002
    f.bevel_resolution = 0
    f.resolution_u = 3
    collect(obj, mat)


def export(name):
    global section
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.convert(target='MESH')
    for group, objects in parts.items():
        bpy.ops.object.select_all(action='DESELECT')
        for obj in objects:
            obj.select_set(True)
        bpy.context.view_layer.objects.active = objects[0]
        bpy.ops.object.join()
        bpy.context.object.name = group
        bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    bpy.ops.export_scene.gltf(filepath=str(OUT / (name+".glb")), export_format='GLB', export_texcoords=False, export_cameras=False, export_lights=False)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete()
    parts.clear()
    section = "Stonework"


def doors(width, height, lift=False):
    global section
    for s in [-1, 1]:
        x = s*width/2
        section = "SlideLeft" if s < 0 else "SlideRight"
        box(x, height/2, 0, width-.01, height, .07, steel if lift else glass, .014)
        if lift:
            for i in range(3):
                box(x+s*(.18+.045*i),height*.5,.043,.014,height-.05,.018,bronze)
            box(x,height*.5,.041,.011,height-.05,.012,cream)
        else:
            box(x, height*.79,.038,width-.08,height*.36,.012,sky)
            box(x, 1.14,.049,width-.055,.055,.01,cream)
            box(x, 1.04,.048,width-.055,.023,.01,gold)
            box(.14*s,1.27,.11,.04,.79,.05,gold,.013)
        for i in [-1,1]:
            box(x+i*(width/2-.022),height/2,.045,.042,height,.042,bronze)
        for y in [.07,height-.04]:
            box(x,y,.046,width,.09,.04,brass)
    section = "Stonework"


# Landmark entrance. Local front is +Z in the game.
box(0,.02,0,16,.12,6,stone,.045)
box(0,.052,2.95,16,.05,.12,bronze)
for i in range(-7,8):
    box(i,.083,.18,.018,.009,5.4,seam)
for i in range(-2,3):
    box(0,.083,i,15.9,.009,.014,seam)
box(0,1.65,-2.7,15.7,3.3,.18,night)
box(0,1.65,-2.58,3,3.2,.11,walnut)
box(0,1.2,-2.36,4.3,1,.41,stone)
text("MUSEUM",0,2.3,-2.49,.24,light)
box(0,3.47,-.2,15.7,.76,5.6,stone,.052)
box(0,3.26,0,15.5,.28,5.25,walnut,.022)
box(0,3.98,-.35,16.4,.28,5.95,cream,.055)
box(0,3.82,-.24,16.13,.065,5.91,brass,.014)
box(0,3.53,2.621,13.5,.71,.14,night,.03)
text("MONUMEN NASIONAL",0,3.53,2.708,.525,light,1.26)
for s in [-1,1]:
    box(5.3*s,3.54,2.701,2.14,.033,.018,gold)
    for j in range(3):
        box(s*(4.37+.16*j),3.54,2.724,.083,.083,.013,gold,0,math.pi/4)
    box(s*5,1.59,0,4.85,3.19,1.34,stone,.062)
    # Ribbed returns, staggered stone joints and fluted bronze pilasters.
    for j in range(7):
        box(s*(3.55+j*.42),1.61,.71,.09,3,.13,cream,.017)
    for j in [1,2]:
        box(s*5, .09+j, .685,4.71,.025,.025,seam)
    for x in [3.05,6.95]:
        box(s*x,1.64,1.17,.74,3.2,2.23,cream,.057)
        box(s*x,.28,1.17,.89,.39,2.36,seam,.035)
        box(s*x,1.77,2.29,.48,2.55,.06,bronze,.025)
        for i in [-1,0,1]:
            box(s*x+.127*i,1.77,2.34,.056,2.47,.045,brass,.013)
    box(s*1.97,1.6,-.17,1.32,3.04,.1,glass)
    box(s*1.97,2.38,-.11,1.26,1.06,.02,sky)
    for x in [1.31,2.58]:
        box(s*x,1.6,-.08,.096,3.2,.18,bronze,.012)
    box(s*1.98,1.14,-.06,1.24,.058,.04,cream)
    box(s*2.22,1.6,-1.42,.09,2.95,2.65,stone)
    box(s*2.14,1.67,-1.55,.05,2.7,.07,light)
    # Flagpoles and fabric, with a slight wave along the free edge.
    box(s*6.13,2.63,1.18,.051,5.25,.051,brass,.015)
    ball(s*6.13,5.3,1.18,.081,gold)
    for j in range(12):
        for k,c in enumerate([red,cream]):
            box(s*(6.17+j*.105),4.93-.42*k+.038*math.sin(j*.62),1.18+.055*math.sin(j*.72),.113,.427,.052,c)
    box(s*5,.36,2.14,3.15,.55,1.1,stone,.072)
    box(s*5,.57,2.14,3.22,.11,1.15,bronze,.022)
    for j in range(11):
        ball(s*(3.69+j*.26),.76+.04*math.cos(j),2.12,.36,leaf)
        ball(s*(3.75+j*.25),.85+.05*math.sin(j),2.28,.24,leaf2)
    for j in range(3):
        box(s*(.46+j*.086),.094,1.48,.039,.012,2.72,brass)
for z in [-1.64,-.58,.54,1.68,2.49]:
    box(0,3.093,z,5.15,.038,.063,light)
box(0,2.96,.045,5.19,.36,.21,night)
text("MASUK",0,2.96,.158,.236,gold,1.35)
doors(1.29,2.76)
export("monas-entry")

# Lift, shared by gallery, cawan and viewing deck.
box(0,1.57,-.58,4.6,3.14,1.02,stone,.08)
box(0,1.42,-.036,2.45,2.78,.12,walnut,.022)
box(0,1.08,.029,2.08,.054,.04,gold)
box(0,2.42,.029,2.08,.045,.04,light)
box(0,3.22,-.48,4.95,.19,1.64,cream,.046)
box(0,3.105,-.47,4.78,.06,1.5,brass)
box(0,3.052,.23,2.68,.036,.062,light)
box(0,2.8,.056,2.39,.39,.096,night,.04)
text("L I F T",0,2.8,.116,.226,light)
for s in [-1,1]:
    box(1.14*s,1.31,.085,.19,2.62,.27,bronze,.03)
    box(1.14*s,1.31,.23,.033,2.57,.033,gold)
    box(2.01*s,1.54,.034,.57,3.02,.26,night,.021)
    for i in [-1,0,1]:
        box(2.01*s+i*.154,1.57,.175,.074,2.8,.082,brass,.012)
    box(s*1.5,1.28,.005,.23,.62,.14,bronze,.018)
    for y in [1.18,1.38]:
        ball(s*1.5,y,.082,.065,light)
    for i in [-1,1]:
        box(.75*s+.037*i,2.8,.12,.105,.033,.035,gold,0,s*i*.75)
doors(1.04,2.55,True)
export("monas-lift")

# Sporting equipment. Both grips pivot at the player's palm.
ink = material("Carbon", "162437")
lime = material("Felt", "d9fa37", 0, .61)
coral = material("Copper", "ff7842", .12, .2)
ice = material("Laces", "f9fcfd", 0, .23)
aqua = material("Grip", "0bb8b0", .18, .12)


def tube(points, radius, mat, cyclic=False):
    curve = bpy.data.curves.new("Cord", "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = radius
    curve.bevel_resolution = 1
    path = curve.splines.new('POLY')
    path.points.add(len(points)-1)
    for p, (x,y,z) in zip(path.points,points):
        p.co = (x,-z,y,1)
    path.use_cyclic_u = cyclic
    obj = bpy.data.objects.new("Cord", curve)
    bpy.context.collection.objects.link(obj)
    collect(obj,mat)


def oval(w,h,y,depth):
    return [(w*math.sin(i*math.pi/20), y+h*math.cos(i*math.pi/20),depth) for i in range(40)]


for tennis in [False,True]:
    w,h,cy=(.185,.232,.423) if tennis else (.184,.192,.331)
    trim = aqua if tennis else coral
    box(0,0,0,.057,.237,.054,ink,.012)
    box(0,-.118,0,.068,.022,.06,trim,.005)
    for j in range(7):
        box(0,-.086+j*.029,0,.059,.005,.056,steel,.001,-.19)
    for s in [-1,1]:
        tube([(0,.11,0),(s*.055,.158,0),(s*.13,cy-h*.68,0)],.018,ink)
    tube(oval(w,h,cy,0),.021,ink,True)
    tube(oval(w+.013,h+.013,cy,.009),.008,trim,True)
    tube(oval(w-.011,h-.011,cy,-.014),.007,trim,True)
    if tennis:
        for i in range(-6,7):
            x = w*i/7
            y = h*i/7
            edge = math.sqrt(1-(i/7)**2)
            tube([(x,cy-h*edge,0),(x,cy+h*edge,0)],.0029,ice)
            tube([(-w*edge,cy+y,.002),(w*edge,cy+y,.002)],.0029,ice)
    else:
        bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=w, depth=.039, rotation=(math.pi/2,0,0), location=(0,0,cy))
        face = collect(bpy.context.object,ink)
        holes=[]
        for i in range(-3,4):
            for j in range(-3,4):
                if i*i+j*j>10:
                    continue
                bpy.ops.mesh.primitive_cylinder_add(vertices=9, radius=.012, depth=.09, rotation=(math.pi/2,0,0),location=(.044*i,0,cy+.044*j))
                holes.append(bpy.context.object)
        for o in holes:
            o.select_set(True)
        bpy.ops.object.join()
        cutter=bpy.context.object
        modifier=face.modifiers.new("Perforations","BOOLEAN")
        modifier.operation="DIFFERENCE"
        modifier.object = cutter
        bpy.context.view_layer.objects.active = face
        bpy.ops.object.modifier_apply(modifier=modifier.name)
        bpy.data.objects.remove(cutter,do_unlink=True)
        for s in [-1,1]:
            tube([(-.099,cy+.122,.021*s),(0,cy+.162,.021*s),(.099,cy+.122,.021*s)],.009,trim)
            tube([(-.07,cy-.131,.021*s),(0,cy-.157,.021*s),(.07,cy-.131,.021*s)],.006,ice)
    export("tennis-racket" if tennis else "padel-racket")

# Truncated icosahedron with inset seams and curved panel centres.
bm=bmesh.new()
bmesh.ops.create_icosphere(bm,subdivisions=1,radius=1)
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3,radius=.232)
collect(bpy.context.object,bronze)


def panel(points,mat):
    normal=sum(points,Vector()).normalized()
    points=[p.normalized() for p in points]
    vertices=[normal*.25]+[(normal*.025+p*.975).normalized()*.243 for p in points]
    count=len(points)
    faces=[(0,j+1,(j+1)%count+1) for j in range(count)]
    if points[0].cross(points[1]).dot(normal)<0:
        faces=[(i,k,j) for i,j,k in faces]
    mesh=bpy.data.meshes.new("Panel")
    mesh.from_pydata(vertices,[],faces)
    obj=bpy.data.objects.new("Panel",mesh)
    bpy.context.collection.objects.link(obj)
    collect(obj,mat)


for v in bm.verts:
    points = [v.co*2+e.other_vert(v).co for e in v.link_edges]
    axis=v.co.orthogonal().normalized()
    points.sort(key=lambda a:math.atan2(a.dot(v.co.cross(axis)),a.dot(axis)))
    panel(points,ink)
for f in bm.faces:
    points=[]
    for loop in f.loops:
        a,b=loop.vert.co,loop.link_loop_next.vert.co
        points.extend([a*2+b,a+b*2])
    panel(points,ice)
bm.free()
export("football")

bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3,radius=.145)
collect(bpy.context.object,lime)
for s in [-1,1]:
    angles=[i*math.pi/24 for i in range(48)]
    tube([tuple(Vector((math.cos(t),math.sin(t),s*(.76+.42*math.cos(2*t)))).normalized()*.146)
          for t in angles],.006,ice,True)
export("tennis-ball")
