"""Blender --background --factory-startup --python art/arena/kaldera.py
Then run gltf-transform meshopt --level high on the outfits, shield and dagger.
Build one vertex-coloured mesh per chibi-v4 socket, +Y up and +Z forward.
"""
from math import sin, cos, pi
from pathlib import Path
import sys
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
navy, ice, teal, jade = '173357', '65e6ff', '126566', '66ffe0'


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
           (.335,.476,.464,0,-.02,silver),(.475,.411,.395,0,-.014,silver),
           (.57,.293,.296,0,-.016,white),(.615,0,0,0,0,silver)],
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


def frost():
    # Layered open helm with two swept-back crystal horns.
    rings([(-.25,.448,.44,0,-.045,navy),(-.18,.49,.47,0,-.03,ice),
           (.09,.526,.517,0,-.01,navy),(.142,.548,.554,0,0,silver),
           (.195,.547,.548,0,0,blue),(.218,.535,.546,0,0,ice),
           (.395,.453,.446,0,0,navy),(.531,.356,.354,0,0,blue),
           (.596,.245,.241,0,0,silver),(.633,0,0,0,0,silver)],16,
          lambda a,x,y,z:(x,y+max(0,.19-y)*min(1,max(0,cos(a)*2.1)),z))
    for s in [-1,1]:
        bead(s*.48,.09,.045,.116,.19,.19,steel)
        bar((s*.47,.13,.032),(s*.655,.31,.01),.145,silver,.095)
        bar((s*.655,.31,.01),(s*.71,.59,-.174),.096,ice,0)
        bar((s*.48,.167,.23),(s*.37,-.22,.256),.091,blue,.031)
        bar((0,.192,.55),(s*.28,.38,.337),.028,silver,.009)
    jewel(0,.241,.547,.118,.181,ice)


def hood():
    # The hood opens around the cheeks and drops to a point behind the neck.
    rings([(-.318,.364,.394,0,-.057,plum),(-.26,.417,.423,0,-.043,violet),
           (.03,.542,.538,0,-.017,plum),(.217,.533,.553,0,-.012,violet),
           (.391,.453,.467,0,-.021,plum),(.524,.384,.414,0,-.035,violet),
           (.614,.251,.302,0,-.047,plum),(.662,0,0,0,-.283,plum)],24,
          lambda a,x,y,z:(x,y+max(0,.235-y)*min(1,max(0,(cos(a)-.26)*2.3)),z))
    for s in [-1,1]:
        bar((0,.155,.567),(s*.331,.248,.449),.029,ruby,.022)
        bar((s*.331,.248,.449),(s*.494,.05,.229),.023,ruby,.011)
        bar((s*.36,.097,.31),(s*.564,.519,.026),.108,plum,.003)
    jewel(0,.202,.561,.069,.103,ruby)


def circlet():
    rings([(.114,.513,.525,0,0,gold),(.144,.521,.54,0,0,light),
           (.187,.517,.533,0,0,teal),(.212,.511,.529,0,0,gold)],32)
    for s in [-1,1]:
        for i in range(5):
            a = .25*i+.23
            bar((s*.517*sin(a),.185,.54*cos(a)),(s*.58*sin(a+.17),.31+i*.022,.55*cos(a+.17)),.053,light,0)
        bead(s*.483,.015,.144,.066,.106,.078,gold)
        jewel(s*.504,-.106,.172,.044,.087,jade)
    jewel(0,.18,.541,.104,.151,jade)
    rings([(.598,.392,.392,0,-.065,gold),(.588,.438,.438,0,-.065,light),
           (.624,.438,.438,0,-.065,gold),(.637,.392,.392,0,-.065,light),
           (.598,.392,.392,0,-.065,gold)],40)


def sword_grip():
    # The index finger sits by the guard (+Y). The thumb crosses it from the palm.
    bead(0,0,-.036,.059,.065,.039,steel)
    bead(-.032,.001,-.008,.036,.062,.045,silver)
    for i in range(4):
        y = .043 - .029*i
        r = .0155 if i < 3 else .013
        # Wrap each phalanx tightly around the leather, tapering towards the little finger.
        arc = [(-.049,y,-.012),(-.047,y,.022),(-.023,y,.046),
               (.013,y-.002,.051),(.039,y-.006,.032),(.044,y-.008,.009)]
        for j,(a,b) in enumerate(zip(arc,arc[1:])):
            radius = r*(1.16-.07*j)
            bar(a,b,radius,silver,radius*.94)
            bead(*a,radius,r,radius,silver,8,4)
        bead(*arc[-1],r*.87,r*.87,r*.87,silver,8,4)
    bead(.037,.023,-.023,.031,.038,.044,silver)
    bar((.051,.05,-.018),(.056,.044,.028),.021,silver,.019)
    bar((.056,.044,.028),(.027,.016,.058),.019,white,.017)
    bead(.027,.016,.058,.017,.017,.017,white,10,4)
    bar((-.05,0,-.049),(.05,0,-.049),.023,gold)
    socket('SwordGrip')


def free_glove():
    # Open left palm in wrist space, with the same gauntlet plates as the hilt hand.
    bead(0,-.05,0,.057,.066,.076,silver)
    bead(.018,-.014,0,.051,.031,.067,steel)
    bar((0,-.022,0),(0,-.033,0),.069,gold)
    for i in range(4):
        z = (i-1.5)*.038
        length = [.134,.151,.16,.146][i]
        bar((0,-.073,z),(-.006,-.119,z),.021,silver,.019)
        bar((-.006,-.119,z),(-.023,-length,z),.019,silver,.016)
        bead(-.023,-length,z,.016,.018,.016,silver,8,4)
    bar((-.03,-.038,.048),(-.058,-.091,.078),.027,silver,.021)
    bead(-.058,-.091,.078,.021,.022,.022,white,8,4)
    socket('OpenGlove')


def frost_shield():
    # The handle is centred in the palm. The domed face points forward.
    bar((0,-.15,0),(0,.15,0),.035,brass)
    for s in [-1,1]:
        bar((0,s*.14,0),(0,s*.14,.14),.034,gold)
    edge = [(0,.456),(-.172,.352),(-.402,.307),(-.353,-.146),(-.227,-.333),
            (0,-.55),(.227,-.333),(.353,-.146),(.402,.307),(.172,.352)]
    prev = [(0,0,.105)]*len(edge)
    for k,z,c in [(.94,.105,navy),(1,.142,steel),(1,.176,silver),(.94,.208,light),
                  (.865,.195,gold),(.79,.205,blue),(.735,.221,ice),(0,.265,navy)]:
        row = [(x*k,y*k,z) for x,y in edge]
        strip(prev,row,c)
        prev = row
    for i in range(6):
        a = i*pi/3
        x,y = sin(a),cos(a)
        bar((0,0,.271),(.303*x,.334*y,.248),.037,ice,.006)
        for s in [-1,1]:
            bar((.16*x,.176*y,.26),(.191*x+s*.066*y,.21*y-s*.066*x,.25),.016,silver,.003)
    jewel(0,0,.282,.135,.193,ice)
    for x,y in edge:
        bead(x*.898,y*.898,.205,.019,.019,.017,light,8,4)
    socket('shield-frost')


def abyss_dagger():
    # A hooked, two-tone blade. Mirror the same mesh in the left hand.
    bar((0,-.123,0),(0,.208,0),.036,plum)
    for i in range(7):
        y = -.113+i*.044
        bar((0,y,0),(0,y+.014,0),.041,gold if i in (0,6) else ruby)
    jewel(0,-.144,0,.056,.077,ruby)
    for s in [-1,1]:
        bar((0,.198,0),(s*.153,.224,0),.06,gold,.024)
        bar((s*.148,.222,0),(s*.199,.312,0),.032,light,0)
        jewel(0,.224,s*.046,.061,.095,ruby,s)
    profile = [(.198,0,.051),(.295,.009,.105),(.478,.021,.069),(.649,-.015,.05),(.823,-.117,0)]
    for s in [-1,1]:
        ridge = [(x,y,s*w*.48) for y,x,w in profile]
        inner = [(x-s*w,y,0) for y,x,w in profile]
        outer = [(x+s*w*.68,y,s*w*.16) for y,x,w in profile]
        strip(ridge,inner,'7925ba',False)
        strip(outer,ridge,'cf78ff',False)
        strip([(x+s*w,y,0) for y,x,w in profile],outer,'fff1ff',False)
    socket('dagger-abyss')


def mantle(name):
    if name == 'embun':
        for s in [-1,1]:
            bar((s*.211,1.41,-.15),(0,1.19,-.266),.036,navy)
        for i in range(6):
            a = i*pi/3
            bar((0,1.19,-.274),(.173*sin(a),1.19+.196*cos(a),-.254),.023,ice,.004)
        jewel(0,1.19,-.286,.088,.123,ice,-1)
    elif name == 'gerhana':
        bead(0,1.476,0,.341,.117,.302,'bd245e')
        for s in [-1,1]:
            # Empty scabbards under the scarf.
            rings([(1.49,.139,.047,s*.068,-.266,plum),(1.2,.121,.04,s*.117,-.331,ruby),
                   (.83,.113,.031,s*.268,-.458,'bd245e'),(.45+s*.126,0,0,s*.384,-.685,ruby)],6)
            bar((s*.224,1.301,-.413),(-s*.257,.79,-.471),.054,plum,.029)
            bar((s*.224,1.301,-.413),(s*.206,1.282,-.415),.059,gold)
            bar((-s*.257,.79,-.471),(-s*.287,.759,-.475),.03,light,0)
    else:
        for s in [-1,1]:
            for i in range(5):
                x,y = s*(.682-i*.066),1.545-i*.228
                rings([(y-.093,0,0,x,-.47,white),
                       ((y+1.24)/2,.131,.061,x*.53,-.391,white if i%2==0 else silver),
                       (1.352,.073,.048,s*.087,-.291,light)],8)
            bar((0,1.231,-.435),(s*.53,1.505,-.497),.047,gold,.009)
        jewel(0,1.156,-.422,.158,.242,jade,-1)


def dress(name, cloth, trim, gem):
    mage = name == 'bulan'
    if name in ('surya','bulan'):
        cloak(mage)
    else:
        mantle(name)
    rings([(.765,.34,.276,0,0,brass),(.79,.348,.281,0,0,light),
           (.95,.288,.239,0,0,white if mage else steel),(.983,.292,.244,0,0,gold),
           (1.065,.251,.213,0,0,cloth),(1.084,.262,.222,0,0,gold),
           (1.153,.249,.219,0,0,dark),(1.172,.252,.224,0,0,gold),
           (1.377,.279,.241,0,0,cloth),(1.419,.266,.225,0,0,light),
           (1.505,.231,.196,0,0,trim),(1.559,.154,.16,0,0,gold)],24,
          lambda a,x,y,z:(x,y-.077*max(cos(a),0)**4,z))
    jewel(0,1.055,.222,.076,.107,gem)
    jewel(0,1.373,.237,.055,.089,gold)
    for s in [-1,1]:
        bar((0,1.21,.242),(s*.211,1.41,.147),.013,gold)
        bar((s*.073,.686,.273),(s*.045,.988,.215),.012,gold)
    socket('Body')
    for side in ['Left','Right']:
        if name == 'embun':
            rings([(-.171,.179,.197,0,0,navy),(-.131,.206,.223,0,0,ice),
                   (.018,.17,.208,0,0,blue),(.105,0,0,0,0,silver)],10)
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


def save(model):
    bpy.ops.export_scene.gltf(filepath=str(out/f'{model}.glb'),export_format='GLB',
        export_vertex_color='ACTIVE',export_animations=False)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete()


if '--' not in sys.argv or 'grip' in sys.argv[sys.argv.index('--')+1:]:
    sword_grip()
    save('sword-grip')
    free_glove()
    save('open-glove')


for name,head,cloth,trim,gem in [('surya',helmet,silver,steel,blue),('bulan',hat,violet,iris,ruby),
                                ('embun',frost,blue,navy,ice),('gerhana',hood,plum,violet,ruby),
                                ('fajar',circlet,white,teal,jade)]:
    if '--' in sys.argv and name not in sys.argv[sys.argv.index('--')+1:]:
        continue
    head()
    if name in ('surya', 'embun', 'gerhana'):
        # Tuck the rim in at the temples. Keep room at the crown for the chibi hair.
        rim = .84 if name == 'gerhana' else .88
        for i, (x, y, z) in enumerate(vertices):
            crown = min(1, max(0, (y-.25)/.22))
            vertices[i] = (x*(rim+(.97-rim)*crown), y, z*(.84+.13*crown))
    socket('Head')
    dress(name,cloth,trim,gem)
    save('kaldera-'+name)
    if name == 'embun':
        frost_shield()
        save('shield-frost')
    elif name == 'gerhana':
        abyss_dagger()
        save('dagger-abyss')
