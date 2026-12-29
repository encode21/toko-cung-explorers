"""Original Buto Ijo and Raksasa Kaldera sculpts. Coordinates are Y-up, facing +Z."""
from math import cos, sin, pi
from pathlib import Path
from random import Random

import bmesh
import bpy
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

OUT = Path(__file__).resolve().parents[2] / "public/assets/arena"
SIDES = [(-1, "R"), (1, "L")]


def game(p):
    x, y, z = p
    return Vector((x, -z, y)) * 2.7


def color(hex):
    return tuple((int(hex[i:i+2], 16) / 255) ** 2.2 for i in (0, 2, 4)) + (1,)


def rig(center, limbs, eclipse=False):
    if bpy.app.background:
        bpy.ops.wm.read_factory_settings(use_empty=True)
    armature = bpy.data.armatures.new("Guardian")
    obj = bpy.data.objects.new("Guardian", armature)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode="EDIT")

    def chain(parent, names, points, sign=1, side=""):
        for name, (x,y,z) in zip(names, points):
            bone = armature.edit_bones.new(name+side)
            bone.head = game((sign*x,y,z))
            bone.tail = bone.head + Vector((0,0,.09))
            bone.parent = parent
            parent = bone

    chain(None, ["Hips","Chest","Head","Jaw"], center)
    if eclipse:
        chain(armature.edit_bones["Chest"], ["Halo"], [(0,.883,-.314)])
    for sign, side in SIDES:
        chain(armature.edit_bones["Chest"], ["Shoulder","Arm","Forearm","Hand"], limbs[:4], sign, side)
        chain(armature.edit_bones["Hips"], ["Thigh","Shin","Foot"], limbs[4:], sign, side)
    bpy.ops.object.mode_set(mode="OBJECT")
    return obj


class Surface:
    def __init__(self):
        self.points, self.faces, self.keys, self.colors, self.smooth = [], [], [], [], []
        self.random = Random(39)

    def rings(self, joint, tint, rings, smooth):
        start = len(self.points)
        n = len(rings[0])
        for i, ring in enumerate(rings):
            for j, point in enumerate(ring):
                self.points.append(game(point))
                self.keys.append(joint)
                self.colors.append(color(tint))
                if i:
                    a, b = start+i*n+j, start+i*n+(j+1)%n
                    self.faces.append((a-n,a,b,b-n))
                    self.smooth.append(smooth)
        for i in (0, len(rings)-1):
            cap = tuple(start+i*n+j for j in range(n))
            self.faces.append(cap if not i else cap[::-1])
            self.smooth.append(False)

    def loft(self, joint, tint, profile, n=16, rough=0):
        rings = []
        for x,y,z,w,d in profile:
            ring = []
            for i in range(n):
                a = (i+.5)*2*pi/n
                k = 1 + self.random.uniform(-rough,rough)
                ring.append((x+w*cos(a)*k, y+d*self.random.uniform(-rough,rough), z+d*sin(a)*k))
            rings.append(ring)
        self.rings(joint, tint, rings, not rough)

    def oval(self, joint, tint, x,y,z, w,h,d, n=12, tilt=0):
        rings = []
        for j in range(7):
            a = (j-3)*.49
            ring = []
            for i in range(n):
                b = i*2*pi/n
                u,v = w*cos(b)*cos(a), h*sin(a)
                ring.append((x+u*cos(tilt)-v*sin(tilt), y+u*sin(tilt)+v*cos(tilt), z+d*sin(b)*cos(a)))
            rings.append(ring)
        self.rings(joint, tint, rings, True)

    def tube(self, joint, tint, points, n=9, rough=0):
        line = [Vector(p[:3]) for p in points]
        axis = Vector((0,0,1))
        rings = []
        for i, p in enumerate(line):
            tangent = (line[min(i+1,len(line)-1)]-line[max(0,i-1)]).normalized()
            u = tangent.cross(axis).normalized()
            axis = u.cross(tangent).normalized()
            ring = []
            for j in range(n):
                a = j*2*pi/n
                ring.append(p+(cos(a)*u+sin(a)*axis)*points[i][3]*(1+self.random.uniform(-rough,rough)))
            rings.append(ring)
        self.rings(joint, tint, rings, not rough)

    def bake(self, armature, name, sculpt=False):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.points, [], self.faces)
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        bpy.context.view_layer.objects.active = obj
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bm.to_mesh(mesh)
        bm.free()
        if sculpt:
            # Fuse the forms into one continuous surface before weighting the joints.
            basalt = name == "Basalt"
            mesh.remesh_voxel_size = .017 if basalt else .0135
            bpy.ops.object.voxel_remesh()
            m = obj.modifiers.new("SMOOTH","SMOOTH")
            m.factor, m.iterations = .78, 3 if basalt else 5
            bpy.ops.object.modifier_apply(modifier=m.name)
            if basalt:
                # Erode the fused surface before reducing it so chipped edges survive.
                normals = [v.normal.copy() for v in obj.data.vertices]
                for v,normal in zip(obj.data.vertices,normals):
                    p = v.co
                    wear = .031*noise.noise(p*5) + .013*noise.noise(p*14) + .006*noise.noise(p*32)
                    v.co += normal * wear * min(1, max(0,p.z*9))
                obj.data.update()
            m = obj.modifiers.new("DECIMATE","DECIMATE")
            m.ratio = 16000 / len(obj.data.polygons) if basalt else .103
            bpy.ops.object.modifier_apply(modifier=m.name)
            mesh = obj.data
            mesh.validate()
            mesh.update()
            # Bake creases and self-shadowing into the skin without a runtime texture lookup.
            tree = BVHTree.FromPolygons([v.co for v in mesh.vertices],[f.vertices[:] for f in mesh.polygons])
            rays = [Vector((cos(j*2.4),sin(j*2.4),.2+.08*j)).normalized() for j in range(12)]
        attr = mesh.color_attributes.new(name="Color", type="FLOAT_COLOR", domain="POINT")
        groups = {bone.name:obj.vertex_groups.new(name=bone.name) for bone in armature.data.bones}
        for i, v in enumerate(mesh.vertices):
            if sculpt:
                x,z,y = v.co/2.7
                weights = caldera_weights(abs(x),y,-z) if basalt else ogre_weights(abs(x),y)
                side = "L" if x>0 else "R"
                for key,w in weights.items():
                    if w>.001:
                        groups[key if key in groups else key+side].add([i],w,"REPLACE")
                normal = v.normal.copy()
                rotation = normal.to_track_quat("Z","Y")
                occlusion = 0
                for ray in rays:
                    dist = tree.ray_cast(v.co+normal*.002,rotation @ ray,.29)[3]
                    if dist is not None:
                        occlusion += 1-dist/.29
                coarse = noise.noise(v.co*7)
                grain = noise.noise(v.co*29)
                tone = max(.16, .92+.39*coarse+.29*grain-occlusion*.078)
                if basalt:
                    ash = (.068+.149*max(0,normal.z)) * tone**1.7
                    attr.data[i].color = (ash*.86,ash*.91,ash*1.04,1)
                else:
                    ridge = max(0,normal.z)*.044
                    attr.data[i].color = ((.047+ridge)*tone,(.226+ridge)*tone,.077*tone,1)
                    v.co += normal * (.005*coarse+.003*grain)
            else:
                groups[self.keys[i]].add([i],1,"REPLACE")
                attr.data[i].color = self.colors[i]
        for i, f in enumerate(mesh.polygons):
            f.use_smooth = sculpt or self.smooth[i]
        if name == "Basalt":
            mesh.set_sharp_from_angle(angle=.55)
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        bs = next(n for n in mat.node_tree.nodes if n.type=="BSDF_PRINCIPLED")
        bs.inputs["Base Color"].default_value = (1,1,1,1)
        bs.inputs["Roughness"].default_value = .67
        mesh.materials.append(mat)
        obj.parent = armature
        obj.modifiers.new("Skin","ARMATURE").object = armature
        print(name,len(mesh.vertices),len(mesh.polygons))


def ogre_weights(x,y):
    def ramp(a,b):
        return min(1,max(0,(y-a)/(b-a)))
    arm = min(1,max(0,(x-.239)/.063))*ramp(.886,.785)*ramp(.23,.30)
    elbow, wrist = ramp(.641,.535), ramp(.461,.38)
    collar = ramp(.68,.8)*.56
    leg = ramp(.414,.304)
    knee, ankle = ramp(.283,.181), ramp(.112,.061)
    chest, head = ramp(.43,.64), ramp(.73,.82)
    trunk = {"Hips":1-chest-leg,"Chest":chest-head,"Head":head,
             "Thigh":leg*(1-knee),"Shin":leg*knee*(1-ankle),"Foot":leg*ankle}
    return {**{k:w*(1-arm) for k,w in trunk.items()},"Shoulder":arm*collar,
            "Arm":arm*(1-collar)*(1-elbow),"Forearm":arm*elbow*(1-wrist),"Hand":arm*wrist}


HAIR, IVORY = "211b1c","e3c38b"


def regalia(ice):
    metal, light = Surface(), Surface()
    edge, shadow = ("c2deea","182d49") if ice else ("eab365","231332")
    enamel, gem = ("33779f","65eaff") if ice else ("69427c","c15cff")

    def band(bone,x,y,z,w,d,h,tint):
        metal.loft(bone,tint,[(x,y+h*v,z,w*k,d*k)
            for v,k in [(-.5,.94),(-.32,1),(.31,1),(.5,.95)]],24)

    def medallion(bone,x,y,z,size):
        for scale,c,offset in [(1,shadow,0),(.88,edge,.1),(.71,enamel,.21)]:
            metal.oval(bone,c,x,y,z+size*offset,size*scale,size*scale,size*.27,18)
        light.loft(bone,gem,[(x,y+size*a,z+size*.47,size*k,size*k*.42)
            for a,k in [(-.58,.01),(0,.36),(.58,.01)]],6)

    if ice:
        # A fitted, stepped headdress above a deeply carved brow. Leave the jaw free to roar.
        metal.loft("Head",shadow,[(0,.92,.102,.156,.149),(0,.977,.086,.172,.177),
            (0,1.037,.072,.136,.142),(0,1.077,.063,.077,.085),(0,1.084,.061,.012,.015)],28)
        for i in range(4):
            band("Head",0,.939+i*.031,.094-i*.007,.178-i*.011,.175-i*.01,.026,edge if not i else enamel)
        band("Head",0,1.057,.069,.112,.114,.014,edge)
        medallion("Head",0,.98,.257,.047)
        for s,side in SIDES:
            metal.oval("Head",shadow,s*.066,.89,.229,.062,.039,.03,18,s*.31)
            light.oval("Head",gem,s*.066,.889,.258,.036,.012,.008,12,s*.29)
            metal.tube("Head",edge,[(s*.01,.896,.266,.008),(s*.057,.916,.254,.018),
                (s*.115,.934,.222,.013),(s*.157,.965,.157,.004)],12)
            metal.oval("Head","101e2b",s*.033,.854,.291,.015,.009,.008,9,s*.38)
            medallion("Head",s*.154,.87,.141,.051)
            metal.tube("Jaw","f6ebd6",[(s*.076,.757,.254,.024),(s*.105,.793,.281,.021),
                 (s*.121,.834,.283,.013),(s*.12,.861,.275,.001)],12)
            for i in range(6):
                x = s*(.011+i*.016)
                metal.tube("Jaw",["7b97aa","c4dbe2","9fbdd0"][i%3],[
                   (x,.76,.236,.019),(x*1.06,.719,.268,.019),(x*.87,.652+i*.011,.279,.012),
                   (x*.44,.587+i*.018,.253,.001)],8)
        metal.oval("Head","101629",0,.792,.237,.112,.048,.054,20)
        for j in range(-4,5):
            x=j*.016
            metal.loft("Head","eee0bc",[(x,.796,.294,.002,.002),(x,.82,.289,.01,.01)],8)
        # Layered blue lamellar skirt, individual panels and a chased belt.
        for j in range(20):
            a = j*.1*pi
            metal.loft("Hips",shadow if j%2 else enamel,[
                (.26*sin(a),.203+.07*abs(sin(a)),.222*cos(a),.048,.029),
                (.247*sin(a),.339,.216*cos(a),.05,.032),
                (.222*sin(a),.412,.178*cos(a),.035,.019)],9)
        band("Hips",0,.408,0,.243,.217,.057,edge)
        medallion("Hips",0,.411,.219,.056)
    else:
        # A double eclipse behind the mantle, with an interrupted inner rim.
        for r,tint in [(.625,edge),(.562,enamel)]:
            metal.tube("Halo",tint,[(sin(i*pi/36)*r,.883+cos(i*pi/36)*r,-.314,.014)
                for i in range(73)],8)
        for j in range(12):
            a = j*pi/6
            medallion("Halo",.594*sin(a),.883+.594*cos(a),-.303,.044 if j%3 else .069)
    for s,side in SIDES:
        # Each plate is bound to its limb. Recessed edges remain dark between overlapping scales.
        for i in range(3):
            x=s*((.308 if ice else .373)-i*.023)
            y=(.707 if ice else .851)+i*.057
            w=(.131 if ice else .18)-i*.003
            band("Arm"+side,x,y,-.024,w,w*1.22,.099,shadow if i==1 else enamel)
            band("Arm"+side,x,y-.032,-.024,w+.005,w*1.22+.006,.018,edge)
        medallion("Arm"+side,s*(.29 if ice else .35),y-.044,w*1.22-.008,.051)
        for i in range(4):
            band("Forearm"+side,s*(.36 if ice else .471),(.435 if ice else .423)+i*.039,
                 (.062 if ice else .047)-i*.031,.103 if ice else .165,.128 if ice else .164,
                 .037,edge if i in [0,3] else enamel)
        for i in range(6):
            x = s*(.032+i*.027)
            metal.oval("Chest",edge,x,(.597 if ice else .702)+i*.024,.224-i*.009,
                       .019,.021,.018,9)
    medallion("Chest",0,.583 if ice else .691,.216,.079 if ice else .106)
    return metal, light


def buto(ice=False):
    armature = rig([(0,.382,-.03),(0,.536,-.034),(0,.758,.089),(0,.821,.165)],
                   [(.105,.766,-.027),(.271,.757,-.021),(.353,.581,-.058),(.36,.424,.062),
                    (.127,.38,-.028),(.151,.238,.039),(.15,.082,-.044)])
    skin, trim, lit = Surface(), Surface(), Surface()
    def muscle(*args):
        skin.oval(None,"689036",*args,n=20)
    # A thick neck and sloped shoulders carry the head forward between the deltoids.
    muscle(0,.444,-.025,.204,.151,.158)
    muscle(0,.631,-.035,.233,.226,.17)
    muscle(0,.546,.061,.208,.183,.164)
    muscle(0,.777,-.036,.223,.156,.167)
    muscle(0,.875,.106,.146,.146,.138)
    muscle(0,.828,.165,.12,.082,.109)
    muscle(0,.895,.231,.032,.062,.035)
    muscle(0,.858,.258,.059,.026,.037)
    hide, bronze, leather = "3c693e","ac7945","382023"
    for s,side in SIDES:
        muscle(s*.112,.722,.074,.14,.071,.129)
        muscle(s*.18,.758,-.013,.131,.103,.124)
        muscle(s*.27,.744,-.018,.114,.114,.132)
        muscle(s*.328,.651,-.039,.094,.135,.091)
        muscle(s*.335,.65,.011,.066,.1,.075)
        muscle(s*.36,.543,-.026,.105,.104,.111)
        muscle(s*.364,.491,.016,.082,.095,.101)
        muscle(s*.36,.405,.087,.065,.069,.08)
        muscle(s*.36,.362,.117,.072,.067,.073)
        muscle(s*.308,.376,.162,.028,.056,.046)
        for i in range(3):
            muscle(s*(.124+.022*i),.547+.045*i,.108,.061,.039,.054)
            muscle(s*.043,.517+.051*i,.192,.051,.043,.048)
        for j in range(4):
            x = s*(.314+j*.033)
            y = .309+.007*abs(j-1)
            muscle(x,y+.027,.145,.022,.058,.048)
            trim.tube("Hand"+side,"614a35",[(x,y+.025,.176,.017),(x,y,.186,.015),
                      (x,y-.031,.18,.008),(x-s*.01,y-.054,.158,.001)],7)
        muscle(s*.141,.325,-.023,.11,.154,.122)
        muscle(s*.155,.228,.013,.085,.094,.099)
        muscle(s*.157,.153,-.027,.081,.111,.086)
        muscle(s*.15,.059,.015,.088,.061,.14)
        for j in range(4):
            x = s*(.093+j*.039)
            muscle(x,.039,.13-.008*j,.031,.035,.052)
            trim.tube("Foot"+side,"765135",[(x,.051,.161-.008*j,.018),
                      (x,.041,.185-.008*j,.014),(x,.022,.208-.008*j,.001)],7)
        muscle(s*.101,.854,.178,.048,.045,.059)
        muscle(s*.049,.84,.232,.055,.032,.051)
        muscle(s*.04,.861,.264,.027,.022,.026)
        muscle(s*.063,.929,.192,.074,.033,.054)
        # Recessed, ember-red eyes, bone ridges, flared nostrils and creased cheeks.
        trim.oval("Head","10150f",s*.065,.891,.226,.058,.03,.025,14,s*.34)
        lit.oval("Head","be0000",s*.065,.89,.251,.031,.011,.006,10,s*.31)
        lit.oval("Head","ff5600",s*.065,.889,.257,.004,.009,.002,8)
        trim.tube("Head","27442a",[(s*.006,.895,.255,.012),(s*.036,.901,.259,.019),
                  (s*.091,.93,.229,.025),(s*.134,.929,.178,.007)],10)
        trim.tube("Head","355735",[(s*.032,.878,.252,.004),(s*.064,.871,.25,.008),
                  (s*.107,.886,.225,.011),(s*.132,.893,.202,.002)])
        trim.oval("Head","101210",s*.034,.858,.291,.015,.008,.007,9,s*.42)
        trim.tube("Head","203522",[(s*.064,.86,.267,.002),(s*.089,.836,.261,.006),
                  (s*.105,.803,.235,.009),(s*.123,.782,.2,.001)],7)
        trim.tube("Head",hide,[(s*.133,.851,.102,.043),(s*.181,.873,.074,.037),
                    (s*.226,.914,.012,.018),(s*.258,.956,-.049,.002)],10)
        trim.tube("Head","342323",[(s*.146,.855,.13,.018),(s*.185,.89,.097,.013),
                   (s*.225,.922,.021,.001)],7)
        # Weathered horns, irregular growth bands and a broken left tip.
        horn = [(.101,.945,.114,.056),(.156,.988,.089,.047),(.192,1.037,.053,.037),
                (.201,1.084,.049,.026),(.186,1.124,.064,.014),(.154,1.165,.094,.001)]
        start = len(trim.colors)
        trim.tube("Head","5e422a",[(s*x,y,z,r) for x,y,z,r in horn[:6 if s<0 else 4]],12,.06)
        for i in range(start,len(trim.colors)):
            trim.colors[i] = color(["21191c","392b25","624832","95704a","cfa670",IVORY][(i-start)//12])
        # Asymmetrical tusks, chipped fangs and a snarl which opens with the jaw.
        trim.tube("Jaw","a77f51",[(s*.072,.753,.249,.03),(s*.097,.779,.289,.025),
                  (s*.124,.821,.297,.017)],12)
        trim.tube("Jaw",IVORY,[(s*.119,.813,.297,.018),(s*.132,.85,.294,.01),
                  (s*.127,.873 if s>0 else .892,.289,.001)],12)
        for j in range(5):
            x = s*(.01+.018*j)
            z = .291-.0022*j*j
            tip = .809-.006*j-(.034 if j==3 else .008*sin(j*8+s))
            trim.loft("Head",IVORY,[(x*.91,tip,z+.008,.001,.001),(x,tip+.012,z+.011,.006,.005),(x,.824-.004*j,z,.011,.01)],7)
            if j<4:
                trim.loft("Jaw","c6a26a",[(x,.769,z-.004,.011,.008),
                          (x*.92,.79-.004*sin(j*9+s),z+.003,.002,.002)],7)
        # Shaggy locks below the temples and along the hunched back.
        for j in range(17):
            u = j/16
            y = .692+.068*sin(j*4.4)
            z = .166-.285*u
            x = s*(.125+.023*sin(pi*u))
            trim.tube("Head",["17191b","2c2422","211e1f"][j%3],
                    [(x*.67,.986,z*.52,.039),(x,.927,z,.036),(x*1.15,.842,z+.009,.035),
                     (x*1.24,.792,z+.018,.024),(x*(1.24+.37*sin(j*4)),y,z+.054,.002)],7,.21)
        # Tarnished forearm guards with hammered rims.
        for joint,x,y,z,w,h in [("Forearm",.36,.486,.015,.099,.102),("Shin",.153,.143,-.029,.084,.095)]:
            def wrap(off, radius, width, c):
                trim.loft(joint+side,c,[(s*x,y+v,z-v*.59,radius+v*.17,(radius+v*.14)*1.18)
                          for v in (off-width/2,off+width/2)],14)
            wrap(0,w,h,leather)
            for k in [-1,0,1]:
                wrap(k*h*.46,w+.003,.012 if k else .005,bronze)
            for k in range(-2,3):
                a=k*.54
                trim.oval(joint+side,"895732",s*(x+w*sin(a)),y+.02,z+w*1.16*cos(a)-.009,.009,.01,.008,6)
        for j in range(5):
            x=s*(.196+.036*j)
            y=.869-.01*j
            trim.tube("Arm"+side,"73553b",[(x,y-.063,-.042,.034),
                (x+s*.025,y+.012,-.053,.026),(x+s*.062,y+.075,-.09,.001)],8,.12)
        # Rough mantle, with uneven, layered locks draped over the shoulders.
        for j in range(21):
            u = j/20
            x = .172+u*.172
            z = .096-.155*(u**3)
            tip = .719+.041*sin(j*4.3)
            trim.tube("Arm"+side,["241d1a","342620","191717","4d3826"][j%4],[
                (s*x,.819,-.032,.029),(s*(x+.012),.849-.068*u*u,z*.56,.028),
                (s*(x+.031),.816-.053*u*u,z+.012,.02),
                (s*(x+.086),tip,z+.036,.001)],6,.18)
        trim.tube("Chest","40231d",[(0,.624,.242,.008),(s*.062,.654,.228,.008),
                (s*.135,.716,.211,.009),(s*.166,.766,.11,.013),(s*.1,.801,.021,.009)],8)
        for j in range(5):
            x = .049+j*.022
            y = .632+j*.018
            z = .225-.004*j
            trim.tube("Chest","c8a674",[(s*x,y+.012,z,.011),(s*x,y,z+.01,.014),
                       (s*(x-.003),y-.03,z+.019,.01),(s*(x-.016),y-.059+.016*sin(j*4+s),z+.031,.001)],7)
            trim.oval("Chest","b58051",s*x,y+.015,z,.013,.011,.011,7)
    # A narrow scar crosses the left brow.
    trim.tube("Head","87503a",[(.092,.991,.167,.001),(.079,.968,.205,.004),
              (.067,.934,.242,.005),(.059,.919,.259,.003),(.054,.909,.261,.001)],6)
    trim.tube("Head","7a4932",[(.047,.877,.255,.003),(.056,.86,.257,.004),(.071,.838,.272,.001)],6)
    trim.oval("Head","1b090b",0,.791,.237,.113,.052,.05,20)
    trim.oval("Jaw","233628",0,.751,.212,.106,.044,.068,16)
    trim.oval("Jaw","632123",0,.764,.259,.084,.019,.032,16)
    trim.oval("Head",HAIR,0,.946,.047,.147,.118,.15,18)
    for j in range(-6,7):
        x = j*.018
        h = 1.087-.006*abs(j)+.011*sin(j*4.1)
        trim.tube("Head",["241e1b","1b1818","362520"][j%3],
                  [(x,.966,.16,.02),(x*.94,1.012,.131,.024),(x,h-.037,.09,.028),
                   (x*1.13,h,.014,.018),(x*1.47,h+.059+.044*sin(j*8),-.079,.001)],7,.12)
        trim.tube("Jaw",HAIR,[(x*.76,.751,.261,.016),(x*.8,.711,.252,.017),
                  (x*.61,.621+.014*abs(j)+.016*sin(j*5),.215,.001)],6,.13)
    for j in range(3):
        # Scars rake across one side of the chest.
        trim.tube("Chest","854937",[(.045+j*.023,.766,.161,.002),(.07+j*.025,.749,.197,.005),
                  (.101+j*.024,.717,.205,.004),(.152+j*.011,.68,.181,.001)],6)
    # Torn leather and a dull bronze belt, with overlapping, uneven tails.
    for j in range(23):
        a = j*2*pi/23
        h = .253+.023*cos(j*13.1)-.068*max(0,cos(a))**12
        trim.loft("Hips",["442022","291e20","56272a"][j%3],
              [(.251*sin(a),h,.237*cos(a),.012,.009),
               (.244*sin(a),.329,.209*cos(a),.046,.034),
               (.217*sin(a),.408,.18*cos(a),.039,.026)],7,.12)
    for y,h,w,c in [(.409,.066,.227,leather),(.382,.008,.23,bronze),(.435,.009,.23,bronze)]:
        trim.loft("Hips",c,[(0,y+v,.005,w,w*.893) for v in (-h/2,h/2)],26)
    for j in range(-5,6):
        a = j*.275
        trim.oval("Hips",bronze,.23*sin(a),.408,.005+.204*cos(a),.012,.012,.01,7)
    trim.oval("Hips","704526",0,.401,.214,.055,.056,.025,10)
    trim.oval("Hips","292321",0,.401,.236,.038,.038,.01,10)
    if ice:
        trim, lit = regalia(True)
    skin.bake(armature,"Jade",True)
    trim.bake(armature,"Stone")
    lit.bake(armature,"Embers")


def save(name):
    bpy.ops.export_scene.gltf(filepath=str(OUT / (name+".glb")),export_format="GLB",export_yup=True,use_active_scene=True,
        export_skins=True,export_animations=False,export_vertex_color="ACTIVE",export_materials="EXPORT")


def caldera_weights(x,y,z):
    def ramp(a,b,t):
        return min(1,max(0,(t-a)/(b-a)))
    # The skull projects forwards from the ridge, which stays with the spine.
    neck = ramp(.82,.96,y)*ramp(.065,.2,z)*ramp(.22,.14,x)
    chest, leg = ramp(.49,.67,y), ramp(.52,.375,y)
    knee, ankle = ramp(.345,.24,y), ramp(.132,.063,y)
    # Keep thumbs and knees separate. Blend only where the arm joins the body.
    if y < .69:
        arm = float(x > (.317 if y < .27 else .293))
    else:
        spread = ramp(.69,.87,y)
        arm = ramp(.244-.09*spread,.287+.086*spread,x)
    collar = ramp(.747,1.017,y-.23*max(0,x-.32))
    elbow, wrist = ramp(.694,.571,y), ramp(.476,.395,y)
    trunk = {"Hips":1-chest-leg,"Chest":chest-neck,"Head":neck,
             "Thigh":leg*(1-knee),"Shin":leg*knee*(1-ankle),"Foot":leg*ankle}
    return {**{k:w*(1-arm) for k,w in trunk.items()},"Shoulder":arm*collar,
            "Arm":arm*(1-collar)*(1-elbow),"Forearm":arm*elbow*(1-wrist),"Hand":arm*wrist}


def kaldera(eclipse=False):
    armature = rig([(0,.476,-.041),(0,.612,-.044),(0,.94,.134),(0,.94,.271)],
                   [(.148,.903,-.051),(.332,.873,-.033),(.421,.633,-.074),(.488,.39,.066),
                    (.131,.476,-.038),(.179,.29,.064),(.183,.082,-.054)],eclipse)
    crust, trim, lit = Surface(), Surface(), Surface()
    coal, basalt, ash = "18151d","413c41","776c64"
    rng = Random(173)

    def crag(x,y,z,w,h,d,lean=0):
        crust.loft("Chest",basalt,[(x+lean*v,y+h*v,z-d*.28*v,w*k,d*k)
                   for v,k in [(-1,.67),(-.31,1),(.55,.88),(1,.5)]],7,.21)

    # A stooped spine under a broken rim of volcanic rock.
    crust.loft("Chest",basalt,[(0,.36,-.05,.131,.12),(0,.47,-.05,.202,.147),
        (0,.6,-.046,.168,.157),(0,.754,-.04,.222,.197),(0,.895,-.063,.309,.24),
        (0,1.03,-.075,.272,.19),(0,1.128,-.097,.159,.104)],17,.056)
    crust.oval("Head",basalt,0,.998,.114,.166,.14,.219)
    crust.oval("Head",basalt,0,1.024,.237,.143,.135,.123)
    for i in range(11):
        x = (i-5)*.047
        crag(x,1.059-abs(x)*.19,-.114,.079,rng.uniform(.083,.177),.136,x*.14)

    for s,side in SIDES:
        # Wide shoulders, weight-bearing thighs and splayed stone toes.
        crust.oval("Chest",basalt,s*.146,.872,.112,.164,.127,.124,tilt=s*.18)
        crust.oval("Chest",basalt,s*.145,.737,.032,.093,.175,.111,tilt=-s*.36)
        crust.loft("Thigh"+side,basalt,[(s*x,y,z,w,d) for x,y,z,w,d in [
            (.183,.052,-.044,.079,.097),(.186,.16,-.046,.084,.102),
            (.184,.239,.006,.105,.101),(.176,.305,.06,.103,.11),
            (.149,.418,.005,.123,.144),(.117,.516,-.043,.106,.122)]],11,.108)
        crag(s*.186,.301,.139,.074,.088,.069,-s*.017)
        crag(s*.227,.188,-.04,.058,.114,.107,s*.023)
        crust.oval("Foot"+side,basalt,s*.188,.058,.008,.115,.065,.165)
        for i in range(4):
            x = (.114+i*.052)*s
            crust.loft("Foot"+side,basalt,[(x,.006,.119-i*.009,.034,.077),
                (x,.04,.125-i*.009,.036,.083),(x,.086,.056,.03,.045)],7,.05)

        # The hanging arms are continuous with the mantle, right down to the curled fingers.
        crust.loft("Arm"+side,basalt,[(s*x,y,z,w,d) for x,y,z,w,d in [
            (.487,.31,.122,.109,.116),(.486,.417,.041,.109,.123),(.461,.538,-.031,.151,.161),
            (.418,.632,-.082,.104,.115),(.384,.766,-.034,.117,.135),(.333,.865,-.036,.151,.174),
            (.309,.975,-.049,.145,.158),(.28,1.043,-.054,.087,.096)]],13,.086)
        for i in range(7):
            a = i*.82
            crag(s*(.316+.101*sin(a)),1.008+rng.uniform(-.064,.065),-.064+.129*cos(a),
                 rng.uniform(.068,.112),rng.uniform(.098,.182),.095,s*rng.uniform(.03,.089))
        for i in range(6):
            a = i*.83
            crag(s*(.46+.102*sin(a)),.531+rng.uniform(-.049,.05),-.03+.115*cos(a),
                 .057,rng.uniform(.077,.13),.076,s*.021)
        for i in range(4):
            x = s*(.393+i*.062)
            h = (.217,.187,.197,.237)[i]
            crust.tube("Hand"+side,basalt,[(x,.378,.138,.047),(x,.292,.206-i*.019,.044),
                (x,h,.152-i*.014,.038),(x-s*.012,h+.006,.086-i*.013,.025)],8,.1)
        crust.tube("Hand"+side,basalt,[(s*.407,.394,.072,.062),(s*.354,.334,.119,.05),
            (s*.372,.281,.179,.043),(s*.409,.27,.172,.026)],8,.08)

        # Heavy overhangs cast deep shadows across two narrow vents in the face.
        crag(s*.113,1.052,.252,.059,.093,.094,s*.029)
        crag(s*.064,1.103,.268,.053,rng.uniform(.057,.119),.078,s*.026)
        crust.tube("Head",basalt,[(s*.005,1.047,.348,.02),(s*.043,1.064,.346,.038),
            (s*.107,1.087,.314,.038),(s*.146,1.117,.263,.015)],9,.17)
        crag(s*.113,.989,.297,.042,.067,.063,s*.029)
        trim.oval("Head",coal,s*.059,1.017,.344,.063,.032,.026,tilt=s*.36)
        for h,z,tint in [(.014,.372,"ff2602"),(.004,.383,"ffbd22")]:
            lit.tube("Head",tint,[(s*.017,1.009,z-.002,.001),(s*.042,1.005,z,h),
                (s*.064,1.015,z-.003,h*.78),(s*.103,1.04,z-.019,.001)],7)
        crust.tube("Head",basalt,[(s*.019,.966,.372,.021),(s*.059,.982,.359,.019),
            (s*.111,1.001,.339,.031),(s*.144,1.029,.295,.019)],7,.15)
        trim.tube("Jaw",basalt,[(s*.119,.97,.278,.04),(s*.093,.906,.309,.042),
            (s*.047,.871,.343,.036),(0,.859,.341,.037)],8,.21)
        for i in range(5):
            x = s*(.011+.021*i)
            z = .389-.002*i*i
            y = .964-.0014*i*i
            length = [.021,.034,.074,.04,.021][i]*rng.uniform(.83,1.18)
            trim.tube("Head",ash,[(x,y+.016,z-.013,.018),(x,y-.004,z,.014),
                (x*.97,y-length*.53,z+.011,.009),(.81*x,y-length,z+.003,.001)],7,.14)
            y = .88+.0009*i*i
            trim.tube("Jaw",ash,[(x,y-.016,z-.024,.017),(x,y,z-.012,.013),
                (x*1.05,y+rng.uniform(.013,.037),z-.005,.001)],7,.12)

        # Fractured shelf along the brow and steep, offset columnar rocks on the back.
        crust.tube("Head",basalt,[(s*.004,1.025,.37,.012),(s*.032,1.045,.36,.022),
            (s*.108,1.069,.325,.037),(s*.152,1.108,.247,.018)],6,.21)
        crust.tube("Head",basalt,[(s*.143,1.036,.301,.016),(s*.109,.99,.344,.033),
            (s*.103,.955,.339,.023),(s*.112,.907,.33,.006)],6,.19)
        for i in range(4):
            x = .21+i*.043
            crag(s*x,1.049-i*.018,-.122,.061,rng.uniform(.113,.188),.096,s*.055)
        crag(s*.322,.96,.082,.071,.125,.078,s*.046)
        crag(s*.505,.568,.054,.069,.115,.049,s*.032)

    crust.loft("Head",basalt,[(0,.966,.37,.039,.02),(0,.987,.373,.032,.037),
        (0,1.025,.355,.019,.032),(0,1.084,.335,.037,.019)],7,.13)
    trim.oval("Head",coal,0,.933,.308,.117,.095,.056)
    # Shade the embers in the throat from charred edges to a hot centre.
    start = len(lit.points)
    lit.oval("Head",coal,0,.909,.326,.098,.065,.048,24)
    for i in range(start,len(lit.points)):
        x,_,y = lit.points[i]/2.7
        t = max(0,1-(x/.085)**2-((y-.9)/.053)**2+noise.noise(lit.points[i]*29)*.3)
        lit.colors[i] = (.008+.92*t*t,.001+.15*t**4,.001,1)
    for i in range(-2,3):
        x = i*.026
        trim.tube("Jaw",basalt,[(x,.872,.369,.02),(x,.85,.384,.018),
            (x*1.29,.796+abs(x)*.58+rng.uniform(-.008,.01),.35,.006)],6,.18)
    trim.loft("Jaw",basalt,[(0,.816,.331,.034,.039),(0,.858,.341,.086,.052),
        (0,.889,.33,.092,.044)],9,.12)
    if eclipse:
        plates, gems = regalia(False)
        plates.bake(armature,"Regalia")
        gems.bake(armature,"Gems")
    crust.bake(armature,"Basalt",True)
    trim.bake(armature,"Stone")
    lit.bake(armature,"Embers")


if __name__ == "__main__":
    buto()
    save("buto-ijo")
    kaldera()
    save("raksasa-kaldera")
    buto(True)
    save("resi-embun")
    kaldera(True)
    save("batara-gerhana")
