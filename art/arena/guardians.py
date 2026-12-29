"""Rig the supplied Genderuwo. Source and attribution in public/assets/arena/LICENSE.md."""
from pathlib import Path
from math import sin, cos, pi, exp
import bpy
import bmesh
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parent
OUT = ROOT.parents[1] / "public/assets/arena"
SCALE = 2.7


def ease(a, b, v):
    u = min(1, max(0, (v-a)/(b-a)))
    return u*u*(3-2*u)


def game(p):
    x, y, z = p
    return Vector((x, -z, y)) * SCALE


def weights(x, y, z, arm):
    if y < .51:
        leg = ease(.506, .356, y) * ease(.002, .065, x)
        knee, ankle = ease(.349, .216, y), ease(.113, .043, y)
        body = {"Hips":1-leg, "Thigh":leg*(1-knee), "Shin":leg*knee*(1-ankle), "Foot":leg*ankle}
    else:
        spine = ease(.51,.708,y)
        neck = ease(.842,.974,y) * ease(.136,.069,x)
        jaw = ease(.978,.938,y) * ease(.072,.111,z) * ease(.055,.029,x)
        body = {"Hips":1-spine,"Chest":spine-neck,"Head":neck*(1-jaw),"Jaw":neck*jaw}
    elbow, wrist = ease(.737,.594,y), ease(.535,.435,y)
    shoulder = ease(.78,.917,y)*.63
    return {**{k:v*(1-arm) for k,v in body.items()},
            "Shoulder":arm*shoulder,"Arm":arm*(1-shoulder)*(1-elbow),
            "Forearm":arm*elbow*(1-wrist),"Hand":arm*wrist}


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(ROOT / "genderuwo.glb"))
    body = next(o for o in bpy.context.scene.objects if o.type == "MESH")
    data = body.data
    data.transform(body.matrix_world.copy())
    body.parent = None
    body.matrix_world = Matrix.Identity(4)
    for o in list(bpy.data.objects):
        if o != body:
            bpy.data.objects.remove(o,do_unlink=True)
    body.name = "Hide"
    mat = data.materials[0]
    mat.name = "Hide"
    mat.use_backface_culling = True
    nodes = mat.node_tree
    shader = next(n for n in nodes.nodes if n.type == "BSDF_PRINCIPLED")
    for slot, v in [("Roughness", .73),("Metallic",0)]:
        for link in list(shader.inputs[slot].links):
            nodes.links.remove(link)
        shader.inputs[slot].default_value = v
    while len(data.uv_layers)>1:
        data.uv_layers.remove(data.uv_layers[-1])
    bm=bmesh.new()
    bm.from_mesh(data)
    bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.000009)
    bm.to_mesh(data)
    bm.free()
    bpy.context.view_layer.objects.active = body
    dec = body.modifiers.new("Game mesh","DECIMATE")
    dec.ratio = .49
    bpy.ops.object.modifier_apply(modifier=dec.name)
    for f in data.polygons:
        f.use_smooth=True

    # Source-space pivots, with the same upright rest axes on every joint.
    bones = {"Hips":(None,(0,.453,-.022)), "Chest":("Hips",(0,.597,-.027)),
             "Head":("Chest",(0,.90,-.012)), "Jaw":("Head",(0,.977,.054))}
    for s,side in [(-1,"R"),(1,"L")]:
        for key,parent,x,y,z in [
            ("Shoulder","Chest",.076,.872,-.061),("Arm","Shoulder",.177,.838,-.055),
            ("Forearm","Arm",.242,.661,-.093),("Hand","Forearm",.267,.488,.041),
            ("Thigh","Hips",.098,.45,-.026),("Shin","Thigh",.126,.282,.046),
            ("Foot","Shin",.116,.082,-.053)]:
            bones[key+side]=(parent if parent in ["Chest","Hips"] else parent+side,(s*x,y,z))

    # Trace connected surfaces below the armpits. Fingertips have the same height
    # and lateral coordinates as some thigh vertices, but no shared edges.
    neighbors=[[] for _ in data.vertices]
    for edge in data.edges:
        a,b=edge.vertices
        neighbors[a].append(b)
        neighbors[b].append(a)
    pending=[v.index for v in data.vertices if abs(v.co.x)>.26 and v.co.z<.675]
    arms=set(pending)
    while pending:
        for i in neighbors[pending.pop()]:
            if i not in arms and data.vertices[i].co.z<.675:
                arms.add(i)
                pending.append(i)

    def sculpt(x,y,z,limb=None):
        a=abs(x)
        arm = (ease(.138,.211,a) if limb is None else limb)*ease(.985,.852,y)
        waist = exp(-((y-.592)/.13)**2)*ease(.209,.148,a)
        pec = exp(-((y-.795)/.091)**2)
        x *= 1 + .21*arm+.16*pec
        z += (z+.05)*arm*.24
        if z>0 and a<.18:
            z += (.052*pec - .041*waist)*ease(0,.09,z)
            z += (.012*cos(82*y)-.016*exp(-(a/.014)**2))*waist*ease(.12,.06,a)*ease(.04,.1,z)
        return (x,y,z)

    influence=[]
    for v in data.vertices:
        x,z,y=v.co
        influence.append(float(v.index in arms) if y<.675 else
                         ease(.116,.184,abs(x)+z*.15) * ease(.97,.89,y))
    for _ in range(4):
        influence=[.5*w+.5*sum(influence[j] for j in near)/len(near) if near else w
                   for w,near in zip(influence,neighbors)]
    groups={k:body.vertex_groups.new(name=k) for k in bones}
    for v in data.vertices:
        x,z,y = v.co
        z = -z
        v.co=game(sculpt(x,y,z,influence[v.index]))
        ws=weights(abs(x),y,z,influence[v.index])
        for k,w in ws.items():
            if w>.0001:
                groups[k if k in groups else k+("L" if x>0 else "R")].add([v.index],w,"REPLACE")
    data.update()
    rig=bpy.data.objects.new("Guardian",bpy.data.armatures.new("Guardian"))
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active=rig
    bpy.ops.object.mode_set(mode="EDIT")
    for key,(parent,p) in bones.items():
        bone=rig.data.edit_bones.new(key)
        bone.head=game(sculpt(*p))
        bone.tail=bone.head+Vector((0,0,.09))
        if parent:
            bone.parent=rig.data.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    def bind(o):
        o.parent=rig
        o.modifiers.new("Skin","ARMATURE").object=rig
    bind(body)

    # Make fitted ornaments in one skin. Swept rings can follow tusks, cuffs and horns.
    verts, faces, colors, joints, hot = [],[],[],[],[]
    brass, gold, coal, iron, red = "ad6529","efb862","241e2b","584c54","982020"
    glow = "ff531c"
    def sweep(joint,color,profile,steps=10,lit=False):
        start=len(verts)
        for i,(x,y,z,rx,rz) in enumerate(profile):
            for j in range(steps):
                a=j*2*pi/steps
                verts.append(game((x+rx*cos(a),y,z+rz*sin(a))))
                joints.append(joint)
                colors.append(tuple((int(color[k:k+2],16)/255)**2.2 for k in (0,2,4))+(1,))
                if i:
                    n=start+i*steps+j
                    m=start+i*steps+(j+1)%steps
                    faces.append((n-steps,n,m,m-steps))
                    hot.append(lit)
        for i in (0,len(profile)-1):
            cap=tuple(start+i*steps+j for j in range(steps))
            faces.append(cap if not i else cap[::-1])
            hot.append(lit)
    def band(j,c,x,y,z,r,d,h,lit=False):
        sweep(j,c,[(x,y-h/2,z,r,d),(x,y+h/2,z,r,d)],16,lit)
    def jewel(j,c,x,y,z,w,h,lit=False):
        sweep(j,c,[(x,y-h,z,.001,.001),(x,y,z,w,w*.62),(x,y+h,z,.001,.001)],6,lit)

    for s,side in [(-1,"R"),(1,"L")]:
        sweep("Head",glow,[(s*.019,1.019,.116,.003,.004),(s*.023,1.026,.117,.015,.009),
                           (s*.031,1.033,.114,.004,.003)],10,True)
        for i in range(4):
            x=s*(.17+i*.039)
            y=.91-i*.025
            for c,r,offset in [(glow,.047,-.008),(coal,.048,0)]:
                sweep("Arm"+side,c,[(x,y-.059+offset,-.05,r,r*1.65),
                    (x+s*.022,y+.014+offset,-.05,r*.81,r*1.35),
                    (x+s*(.045+.016*i),y+.083+offset,-.088,.001,.001)],7,c==glow)
        for i in range(3):
            x=s*.362
            y=.53+i*.046
            z=.04-i*.054
            sweep("Forearm"+side,iron if i==0 else coal,[(x,y-.035,z,.049,.059),
                  (x+s*.024,y+.012,z,.038,.054),(x+s*.104,y+.092,z-.043,.001,.001)],7)
    radius = .177
    band("Hips",red,0,.457,-.016,radius,.158,.059)
    for y in [.432,.479]:
        band("Hips",brass,0,y,-.016,radius+.003,.161,.009)
    sweep("Hips",red,[(0,.266,.15,.028,.009),(0,.314,.137,.082,.012),(0,.45,.147,.091,.013)],12)
    jewel("Hips",gold,0,.455,.15,.048,.061)
    jewel("Hips",glow,0,.455,.18,.023,.031,True)

    gear=bpy.data.meshes.new("Regalia")
    gear.from_pydata(verts,[],faces)
    gear.update()
    attr=gear.color_attributes.new(name="Color",type="FLOAT_COLOR",domain="POINT")
    for dest,c in zip(attr.data,colors):
        dest.color=c
    for material in ("Stone","Embers"):
        m=bpy.data.materials.new(material)
        m.use_nodes=True
        bs=next(n for n in m.node_tree.nodes if n.type=="BSDF_PRINCIPLED")
        bs.inputs["Base Color"].default_value=(1,1,1,1)
        bs.inputs["Roughness"].default_value=.58
        gear.materials.append(m)
    for f,lit in zip(gear.polygons,hot):
        f.material_index=int(lit)
    trim=bpy.data.objects.new("Regalia",gear)
    bpy.context.collection.objects.link(trim)
    for key in set(joints):
        trim.vertex_groups.new(name=key).add([i for i,v in enumerate(joints) if v==key],1,"REPLACE")
    bind(trim)
    bpy.ops.export_scene.gltf(filepath=str(OUT/"genderuwo.glb"),export_format="GLB",export_yup=True,
        export_skins=True,export_animations=False,export_vertex_color="ACTIVE",export_materials="EXPORT")
    print("Exported Genderuwo",len(data.polygons),len(gear.polygons))


build()
