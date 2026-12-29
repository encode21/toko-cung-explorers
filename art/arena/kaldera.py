"""Blender --background --factory-startup --python art/arena/kaldera.py
Then run gltf-transform meshopt --level high on the two kaldera-*.glb files.
Build one vertex-coloured mesh per chibi-v4 socket, +Y up and +Z forward.
"""
from math import sin, cos, pi
from pathlib import Path
import bpy
from mathutils import Vector

out = Path(__file__).resolve().parents[2] / 'public/assets/arena'
bpy.ops.wm.read_factory_settings(use_empty=True)
fabric = bpy.data.materials.new('Kaldera')
fabric.roughness = .46
vertices, faces, colors = [], [], []
gold, light, brass, dark = 'efaa43', 'ffe59c', '995023', '272035'
white, silver, steel, blue = 'fff6df', 'e6edff', '777e99', '1e76c3'
violet, iris, plum, ruby = '352660', '7254af', '23183e', 'fd5489'


def socket(name):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([(x, -z, y) for x, y, z in vertices], [], faces)
    mesh.materials.append(fabric)
    mesh.update()
    layer = mesh.color_attributes.new(name='Color', type='BYTE_COLOR', domain='CORNER')
    for face, color in zip(mesh.polygons, colors):
        rgb = [(int(color[i:i+2], 16) / 255) ** 2.2 for i in (0, 2, 4)]
        for i in face.loop_indices:
            layer.data[i].color = (*rgb, 1)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    vertices.clear()
    faces.clear()
    colors.clear()


def strip(a, b, color, closed=True):
    n = len(a)
    start = len(vertices)
    vertices.extend(a + b)
    for i in range(n if closed else n - 1):
        j = start + (i+1) % n
        faces.append((start+i, j, j+n, start+i+n))
        colors.append(color)


def rings(rows, n=24, warp=None):
    prev = None
    for y, w, d, x, z, color in rows:
        def point(a):
            p = (x+w*sin(a), y, z+d*cos(a))
            return warp(a, *p) if warp else p
        row = [point(i*2*pi/n) for i in range(n)]
        if prev:
            strip(prev, row, color)
        prev = row


def bead(x, y, z, w, h, d, color, n=12, steps=6):
    angles = [pi*(i/steps-.5) for i in range(steps+1)]
    rings([(y+h*sin(a), w*cos(a), d*cos(a), x, z, color) for a in angles], n)


def jewel(x, y, z, w, h, color, front=1):
    for k, c in [(1, light), (.71, gold), (.52, color)]:
        depth = z + front * (1-k)*w*.8
        rings([(y-k*h,0,0,x,depth,c), (y,k*w,k*w*.52,x,depth,c),
               (y+k*h,0,0,x,depth,c)], 4)


def bar(a, b, radius, color, tip=None):
    a, b = Vector(a), Vector(b)
    v = (b-a).normalized()
    u = v.orthogonal().normalized()
    t = v.cross(u)
    pts = [u*cos(i*pi/4)+t*sin(i*pi/4) for i in range(8)]
    strip([a+p*radius for p in pts], [b+p*(radius if tip is None else tip) for p in pts], color)


def helmet():
    # Raised open visor, swept white horsehair and sunburst crest.
    rings([(-.19,.429,.43,0,-.02,steel),(-.12,.475,.45,0,-.02,steel),
           (.14,.506,.5,0,-.015,silver),(.2,.511,.506,0,-.015,gold),
           (.335,.457,.447,0,-.02,silver),(.475,.345,.335,0,-.014,silver),
           (.569,.201,.22,0,-.016,white),(.582,0,0,0,0,silver)],
          32, lambda a,x,y,z:(x, y+max(0,.16-y)*min(1,max(0,cos(a)*2.8)), z))
    def visor(a, x, y, z):
        return (x, y+(.072 if y < .21 else .19)*(1-abs(sin(a))), z)
    rings([(.087,.494,.514,0,0,steel),(.112,.525,.541,0,0,gold),
           (.142,.519,.544,0,0,white),(.23,.512,.524,0,0,steel),
           (.252,.49,.508,0,0,silver),(.268,.48,.504,0,0,light)],32,visor)
    for s in [-1, 1]:
        for i in range(4):
            a, b = s*(.085+.216*i), s*(.214+.216*i)
            def slot(h):
                return [visor(t,.528*sin(t),h,.551*cos(t)) for t in (a,b)]
            strip(slot(.14), slot(.226), dark, False)
        bead(s*.454,.003,.089,.092,.185,.134,brass)
        bead(s*.492,.017,.089,.079,.142,.109,gold)
        bead(s*.535,.017,.089,.05,.087,.064,steel)
        bar((s*.444,.041,.1),(s*.365,-.25,.16),.107,silver,.049)
        bar((s*.455,.032,.145),(s*.377,-.25,.2),.049,gold,.017)
    jewel(0,.379,.534,.086,.127,blue)
    bead(0,.585,0,.123,.076,.123,gold)
    for i in [-1,0,1]:
        path = [(0,.57,0,.06),(.015,.719,-.045,.1),(.07,.758,-.197,.126),
                (.135,.703,-.375,.109),(.19,.571,-.505,.086),(.23,.412,-.566,.06),
                (.27,.33,-.67,.038),(.29,.36,-.77,0)]
        for (x,y,z,r),(u,v,w,q) in zip(path,path[1:]):
            bar((x+i*r*.72,y-r*abs(i)*.3,z),(u+i*q*.72,v-q*abs(i)*.3,w),r,
                white if i==0 else silver,q)


def hat():
    # Wavy brim with a double gold edge and a tilted, folding crown.
    rings([(.21,.31,.31,0,0,plum),(.125,.785,.705,0,0,plum),
           (.143,.826,.753,0,0,gold),(.168,.809,.742,0,0,light),
           (.18,.753,.684,0,0,iris),(.234,.503,.478,0,0,violet),
           (.261,.496,.471,0,0,gold),(.388,.462,.443,-.016,0,plum),
           (.401,.46,.44,-.017,0,gold),(.554,.366,.356,-.051,0,violet),
           (.725,.23,.249,-.14,-.01,violet),(.821,.127,.149,-.287,-.024,iris),
           (.864,.015,.029,-.389,-.024,violet)],32,
          lambda a,x,y,z:(x,y+.09*x+.14*(x*x+z*z)*sin(2*a+.7),z))
    bar((-.21,.708,-.026),(-.483,.746,-.046),.148,violet,.104)
    bar((-.481,.746,-.046),(-.684,.535,-.07),.108,violet,.014)
    bead(-.675,.541,-.07,.048,.048,.048,gold)
    jewel(-.68,.441,-.07,.051,.083,ruby)
    jewel(.12,.349,.464,.128,.146,ruby)
    for s in [-1,1]:
        for i in range(3):
            x = s*(.48+i*.041)
            bar((s*.465,.178,.34),(x,.242+i*.033,.268),.03,gold,.006)
    for x,y,z,r in [(.205,.563,.282,.063),(-.21,.47,.38,.031),(-.094,.65,.283,.044)]:
        jewel(x,y,z,r,r*1.45,light)


def cloak(mage):
    def fold(t):
        row = []
        for i in range(25):
            a = i/12-1
            x = a*(.244+.355*t)
            z = -.105-.36*t-(1-a*a)*.153+(.02+.04*t)*cos(a*4*pi)
            y = 1.494-t*(1.149-.127*a*a+(.12*cos(3*pi*a) if mage else .047*cos(2*pi*a)))
            row.append((x,y,z))
        return row
    cloth = violet if mage else white
    for start,end,c in [(0,.07,gold),(.07,.891,cloth),(.891,.91,gold),
                        (.91,.97,iris if mage else steel),(.97,1,light)]:
        strip(fold(start),fold(end),c,False)
    for s in [-1,1]:
        bar((s*.241,1.5,-.08),(s*.6,.45,-.417),.016,gold)
    if mage:
        # Open grimoire strapped to the mantle, away from the blade grip.
        for s in [-1,1]:
            def page(y,z):
                return [(0,y,z),(s*.114,y+.038,z-.06),(s*.243,y+.021,z-.075)]
            strip(page(.826,-.501),page(1.148,-.501),brass,False)
            strip(page(.849,-.513),page(1.13,-.513),white,False)
            for i in range(4):
                strip(page(.9+i*.053,-.52),page(.908+i*.053,-.52),gold,False)
        jewel(0,1,-.554,.063,.09,ruby,-1)
    else:
        # Domed kite shield, with a layered lip and a sapphire boss.
        for k,c in [(1,brass),(.936,light),(.853,steel),(.71,silver)]:
            z = -.469-(1-k)*.23
            rings([(1.009-.442*k,0,0,0,z,c),(1.009-.141*k,.298*k,.066,0,z,c),
                   (1.009+.209*k,.328*k,.092,0,z,c),(1.009+.302*k,0,0,0,z,c)],8)
        jewel(0,1.04,-.635,.123,.197,blue,-1)


def dress(mage):
    cloth, trim = (violet, iris) if mage else (silver, steel)
    cloak(mage)
    rings([(.765,.34,.276,0,0,brass),(.79,.348,.281,0,0,light),
           (.95,.288,.239,0,0,white if mage else steel),(.983,.292,.244,0,0,gold),
           (1.065,.251,.213,0,0,cloth),(1.084,.262,.222,0,0,gold),
           (1.153,.249,.219,0,0,dark),(1.172,.252,.224,0,0,gold),
           (1.377,.279,.241,0,0,cloth),(1.419,.266,.225,0,0,light),
           (1.505,.231,.196,0,0,trim),(1.559,.154,.16,0,0,gold)],24,
          lambda a,x,y,z:(x,y-.077*max(cos(a),0)**4,z))
    jewel(0,1.055,.222,.076,.107,ruby if mage else blue)
    jewel(0,1.373,.237,.055,.089,gold)
    for s in [-1,1]:
        bar((0,1.21,.242),(s*.211,1.41,.147),.013,gold)
        bar((s*.073,.686,.273),(s*.045,.988,.215),.012,gold)
    socket('Body')
    for side in ['Left','Right']:
        rings([(-.198,.146,.162,0,0,brass),(-.175,.156,.176,0,0,gold),
               (-.111,.148,.166,0,0,trim),(-.09,.165,.179,0,0,light),
               (.006,.133,.151,0,0,cloth),(.06,.061,.084,0,0,gold),
               (.064,0,0,0,0,light)],16)
        socket(side+'Arm')
        rings([(-.237,.091,.096,0,0,dark),(-.196,.103,.109,0,0,gold),
               (-.059,.125,.129,0,0,cloth),(-.048,.127,.132,0,0,light),
               (.009,.094,.101,0,0,trim)],14)
        socket(side+'Elbow')
        rings([(-.319,.115,.119,0,0,brass),(-.295,.124,.136,0,0,gold),
               (-.069,.129,.141,0,0,trim),(-.044,.136,.147,0,0,light),
               (.032,.118,.124,0,0,cloth)],14)
        jewel(0,-.024,.144,.067,.104,iris if mage else silver)
        socket(side+'Knee')


for name,head in [('surya',helmet),('bulan',hat)]:
    head()
    socket('Head')
    dress(name == 'bulan')
    bpy.ops.export_scene.gltf(filepath=str(out/f'kaldera-{name}.glb'),export_format='GLB',
        export_vertex_color='ACTIVE',export_animations=False)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete()
