"""Cawang field gear. Each mesh pivots at its matching chibi-v4 joint."""
from pathlib import Path
from math import pi
import bpy
from mathutils import Vector

out = Path(__file__).resolve().parents[2] / 'public/assets/arena'
bpy.ops.wm.read_factory_settings(use_empty=True)
fabric = bpy.data.materials.new('Field gear')
fabric.roughness = .58
ink, steel, ivory, red = '111627', '556378', 'fff0bc', 'ee3528'
parts = []

# Model in avatar coordinates, +Z forward.
def pt(x, y, z):
    return Vector((x, -z, y))

def paint(color):
    obj = bpy.context.object
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if len(obj.data.polygons) == 6:
        bevel = obj.modifiers.new('Edging', 'BEVEL')
        bevel.width = min(.015, min(obj.dimensions) * .24)
        bevel.segments = 2
        bpy.ops.object.modifier_apply(modifier=bevel.name)
    layer = obj.data.color_attributes.new(name='Color', type='BYTE_COLOR', domain='POINT')
    rgb = [(int(color[i:i+2], 16) / 255) ** 2.2 for i in (0, 2, 4)]
    layer.data.foreach_set('color', (rgb + [1]) * len(layer.data))
    obj.data.materials.append(fabric)
    parts.append(obj)

def plate(x,y,z,w,h,d,c,tilt=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pt(x,y,z), rotation=(0,tilt,0))
    bpy.context.object.scale = (w,d,h)
    paint(c)

def oval(x,y,z,w,h,d,c,tilt=0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=10,
        location=pt(x,y,z), rotation=(0,tilt,0))
    bpy.context.object.scale = (w,d,h)
    bpy.ops.object.shade_smooth()
    paint(c)

def spike(a,b,r,c,tip=.003):
    a,b = pt(*a),pt(*b)
    bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=r, radius2=tip,
        depth=(b-a).length, location=(a+b)/2)
    bpy.context.object.rotation_euler = (b-a).to_track_quat('Z','Y').to_euler()
    paint(c)

def socket(name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts: o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    bpy.context.object.name = name
    parts.clear()

def finger(points, radius, color):
    curve = bpy.data.curves.new('Finger', 'CURVE')
    curve.dimensions = '3D'
    curve.bevel_depth, curve.bevel_resolution = radius, 1
    curve.resolution_u, curve.use_fill_caps = 3, True
    path = curve.splines.new('NURBS')
    path.points.add(len(points)-1)
    path.use_endpoint_u = True
    path.order_u = 3
    for node, xyz in zip(path.points, points):
        node.co = (*pt(*xyz), 1)
    path.points[-1].radius = .24
    obj = bpy.data.objects.new('Finger', curve)
    bpy.context.collection.objects.link(obj)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.convert(target='MESH')
    bpy.ops.object.shade_smooth()
    paint(color)

def glove(s, base, cloth, trim):
    # Local -Y follows the forearm. The four fingers curl around the grip along Z.
    oval(0,-.014,0,.065,.066,.068,base)
    oval(.033*s,-.063,0,.044,.062,.074,base)
    plate(.069*s,-.061,0,.024,.067,.111,cloth)
    plate(.082*s,-.05,0,.006,.009,.062,trim)
    for i in range(4):
        z = .052 - .035*i
        y = -.119 + .004*abs(i-1) + .009*(i==3)
        finger([(.038*s,-.069,z),(.047*s,y,z),(.002*s,y-.005,z),
                (-.042*s,y,z),(-.045*s,-.059,z),(-.025*s,-.043,z)],
               .018 if i<3 else .016,base)
        plate(.052*s,y+.013,z,.022,.027,.026,cloth,.28*s)
    finger([(0,-.013,.033),(-.046*s,-.028,.058),(-.068*s,-.053,.042),
            (-.061*s,-.077,.021),(-.044*s,-.088,.012)],.023,cloth)
    for y,width,height,color in [(.019,.082,.067,base),(.001,.084,.015,trim)]:
        bpy.ops.mesh.primitive_cylinder_add(vertices=24,radius=width,depth=height,location=pt(0,y,0))
        bpy.ops.object.shade_smooth_by_angle(angle=.75)
        paint(color)

for k,(base,cloth,trim,glow) in enumerate([
    ('202434','374257','f6a722','fff19b'), # Garuda
    ('13182b','28364a','788ba2','31e3ff'), # Recon
    ('422480','763dde','ff50bc','55ffee'), # Cyber
    ('294136','677849','abc079','ffc444'), # Komando
    ('781c29','d73527','ffac30','ffe889'), # Barong
]):
    if k in (0,4):
        oval(0,.31,-.016,.47,.214,.45,base)
        oval(0,.304,.025,.486,.114,.466,trim)
        oval(0,.354,.022,.475,.109,.47,cloth)
        for s in (-1,1):
            if k == 0:
                # Swept wing crest with three stepped gold primaries.
                for i in range(3):
                    a=(s*(.08+.024*i),.26+i*.046,.462-i*.014)
                    b=(s*(.38+i*.063),.37+i*.145,.163)
                    spike(a,b,.067,trim)
                    spike((a[0],a[1]+.027,a[2]),b,.029,glow)
            else:
                spike((s*.31,.38,.01),(s*.557,.58,.03),.11,trim,.061)
                spike((s*.557,.58,.03),(s*.495,.765,.04),.061,ivory)
                for i in range(4):
                    oval(s*(.31+.042*i),.365-.068*i,.251,.112,.146,.094,red if i%2 else trim,s*.5)
                oval(s*.124,.428,.457,.109,.10,.048,ink)
                oval(s*.124,.436,.495,.071,.070,.035,ivory)
                oval(s*.124,.424,.525,.035,.044,.012,red)
                spike((s*.156,.305,.462),(s*.199,.203,.491),.034,ivory)
        plate(0,.352,.486,.134,.134,.051,trim,pi/4)
        plate(0,.352,.523,.082,.082,.036,red if k==0 else ink,pi/4)
        spike((0,.272,.495),(0,.185,.489),.068,glow)
    if k == 1:
        oval(0,.344,-.03,.473,.267,.472,cloth)
        plate(0,.236,.313,.694,.168,.212,base)
        for s in (-1,1):
            plate(.148*s,.226,.426,.245,.102,.058,steel,.088*s)
            plate(.148*s,.218,.46,.193,.055,.028,ink,.088*s)
            plate(.148*s,.217,.478,.157,.016,.014,glow,.088*s)
            plate(.413*s,.055,0,.095,.25,.195,base)
        spike((.45,0,.04),(.26,-.119,.347),.017,steel)
        oval(.244,-.119,.344,.072,.034,.031,ink)
    if k == 2:
        for s in (-1,1):
            for i in range(3):
                spike((s*(.24+i*.064),.32-i*.047,-.12),
                      (s*(.307+i*.126),.63-i*.117,-.19),.075,trim if i==0 else cloth)
            oval(s*.429,.042,0,.099,.183,.174,base)
            plate(s*.456,.047,.125,.103,.163,.041,glow)
            plate(s*.456,.041,.155,.065,.121,.041,cloth)
            plate(s*.431,.227,.078,.067,.253,.061,trim,.22*s)
        plate(0,.255,.385,.55,.062,.066,base)
        plate(0,.256,.423,.34,.018,.011,glow)
    if k == 3:
        oval(0,.271,0,.455,.103,.449,ink)
        oval(-.045,.393,-.014,.505,.19,.476,'952539',-.147)
        oval(.165,.354,.4,.111,.112,.038,base)
        plate(.166,.356,.443,.103,.103,.018,glow,pi/4)
        plate(.166,.356,.46,.023,.071,.013,ivory)
    socket('Head')

    # Fitted plate carrier, shoulder straps, utility belt and compact pack.
    plate(0,1.295,.09,.43,.394,.234,base)
    plate(0,1.34,.205,.35,.226,.04,cloth)
    plate(0,1.29,-.226,.385,.427,.154,base)
    for i in range(3):
        plate(0,1.17+i*.094,-.309,.324,.051,.044,cloth)
    for s in (-1,1):
        plate(.157*s,1.454,.131,.076,.238,.153,cloth,-.22*s)
        plate(.158*s,1.434,.224,.078,.047,.029,trim)
        for j in range(2):
            plate(.084*s,1.305+j*.058,.239,.169,.026,.012,trim,.35*s)
    plate(0,1.071,0,.473,.117,.38,ink)
    for i in range(5):
        plate((i-2)*.09,1.142,.213,.078,.162,.075,cloth)
        plate((i-2)*.09,1.175,.251,.08,.051,.022,trim if i==2 else base)
    plate(0,1.027,.206,.1,.066,.04,trim)
    if k == 4:
        for s in (-1,1):
            oval(s*.081,1.35,.242,.053,.055,.028,ivory)
            oval(s*.081,1.346,.27,.025,.026,.014,ink)
            spike((.104*s,1.303,.244),(.14*s,1.204,.266),.026,ivory)
    if k == 3:
        for j in range(5):
            x = .105 if j%2 else -.084
            plate(x,1.19+j*.061,-.334,.117,.038,.014,base,-.25)
            plate(x*.82,1.19+j*.061,-.34,.072,.024,.013,trim,.22)
    socket('Body')
    for s,side in [(-1,'Left'),(1,'Right')]:
        oval(s*.028,-.06,0,.14,.147,.16,base)
        for j in range(3):
            plate(.105*s,-.003-j*.055,0,.09,.055,.194-j*.016,
                  trim if j==0 else cloth,.24*s)
        if k in (0,4):
            for j in range(3):
                spike((s*.094,-.075+j*.035,-.06),(s*(.191+.026*j),.006+j*.053,-.138),.042,trim)
        if k==3:
            plate(.057*s,-.047,.14,.095,.042,.026,trim,-.46*s)
            plate(.066*s,-.067,.132,.085,.039,.023,base,.37*s)
            plate(.014,-.094,.156,.119,.067,.018,ivory)
            plate(.014,-.076,.165,.119,.036,.009,red)
        socket(side+'Arm')
        glove(s,base,cloth,trim)
        socket(side+'Wrist')
    # One small mesh on the support arm, visible up close through the FPS camera.
    if k == 0:
        plate(0,.107,.083,.079,.06,.01,trim)
        for s in (-1,1):
            for i in range(3):
                plate(.019*s,.092+i*.014,.091,.039,.006,.005,base,.38*s)
        plate(0,.11,.093,.018,.018,.006,glow,pi/4)
    elif k == 1:
        for i in range(3):
            plate(0,.08+i*.026,.083,.092,.021,.015,cloth)
            plate(.02,.08+i*.026,.092,.033,.004,.003,steel)
    elif k == 2:
        for s in (-1,1):
            plate(s*.023,.071,.08,.018,.163,.009,base,.09*s)
            plate(s*.023,.071,.086,.006,.15,.005,glow,.09*s)
        plate(0,.075,.084,.03,.03,.01,trim,pi/4)
    elif k == 3:
        for i in range(5):
            plate(.024*(-1)**i,.046-.032*i,.083,.073,.027,.014,base,-.33)
            plate(-.013*(-1)**i,.034-.032*i,.087,.044,.014,.009,trim,.55)
        oval(0,.109,.083,.046,.046,.018,steel)
        oval(0,.109,.096,.039,.039,.011,ink)
        plate(.009,.111,.109,.023,.004,.003,glow,.21)
        plate(-.006,.12,.109,.004,.027,.003,ivory,.48)
    else:
        plate(0,.078,.081,.097,.12,.011,base)
        for s in (-1,1):
            plate(.037*s,.078,.09,.012,.119,.008,trim)
            plate(.016*s,.084,.09,.031,.012,.007,glow,.49*s)
            spike((.018*s,.065,.094),(.011*s,.039,.095),.008,ivory)
    socket('FieldCuff')
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=str(out/f'outfit-{k}.glb'), export_format='GLB',
        export_vertex_color='ACTIVE', export_animations=False)
    bpy.ops.object.delete()
