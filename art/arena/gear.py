"""Gear that turns a genderuwo into the archer or the healer. Each object sits at the origin of the bone it is named after."""
import bpy, math
from mathutils import Vector
from pathlib import Path
OUT=str(Path(__file__).resolve().parents[2]/"public/assets/arena")+"/"
def mat(name,rgb,rough=.8,glow=0):
    m=bpy.data.materials.new(name); m.use_nodes=True
    b=next(n for n in m.node_tree.nodes if n.type=="BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value=(*rgb,1); b.inputs["Roughness"].default_value=rough
    if glow: b.inputs["Emission Color"].default_value=(*rgb,1); b.inputs["Emission Strength"].default_value=glow
    return m
def tube(points,radii,material,sides=7):
    """A bent tapering tube."""
    verts=[];faces=[]
    pts=[Vector(p) for p in points]
    for i,p in enumerate(pts):
        d=(pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)]).normalized()
        a=d.orthogonal().normalized(); b=d.cross(a)
        if i and a.dot(last)<0: a,b=-a,-b
        a=(last-d*last.dot(d)).normalized() if i else a; b=d.cross(a); last=a
        for k in range(sides):
            t=k*math.tau/sides; verts.append(p+radii[i]*(math.cos(t)*a+math.sin(t)*b))
    n=len(pts)
    for i in range(n-1):
        for k in range(sides):
            faces.append((i*sides+k,i*sides+(k+1)%sides,(i+1)*sides+(k+1)%sides,(i+1)*sides+k))
    faces.append(tuple(reversed(range(sides)))); faces.append(tuple((n-1)*sides+k for k in range(sides)))
    me=bpy.data.meshes.new("t"); me.from_pydata(verts,[],faces); me.materials.append(material); me.update()
    o=bpy.data.objects.new("t",me); bpy.context.collection.objects.link(o); return o
def prim(op,material,loc,scale,rot=(0,0,0),**k):
    op(location=loc,rotation=rot,**k); o=bpy.context.object; o.scale=scale; o.data.materials.append(material); return o
def shell(material,rings,arc=(0,math.tau),sides=16):
    """A cloth ring by ring: (z, rx, ry, cy). The hem is ragged."""
    verts=[];faces=[];full=arc[1]-arc[0]>6.2
    for r,(z,rx,ry,cy) in enumerate(rings):
        for k in range(sides+1):
            t=arc[0]+(arc[1]-arc[0])*k/sides
            drop=(0.13 if k%2 else -.05) if r==len(rings)-1 else 0
            verts.append((rx*math.sin(t),cy+ry*math.cos(t),z+drop))
    w=sides+1
    for r in range(len(rings)-1):
        for k in range(sides): faces.append((r*w+k,r*w+k+1,(r+1)*w+k+1,(r+1)*w+k))
    me=bpy.data.meshes.new("c"); me.from_pydata(verts,[],faces); me.materials.append(material); me.update()
    o=bpy.data.objects.new("c",me); bpy.context.collection.objects.link(o)
    s=o.modifiers.new("s","SOLIDIFY"); s.thickness=.035; return o
def join(name,parts):
    bpy.ops.object.select_all(action="DESELECT")
    for o in parts: o.select_set(True)
    bpy.context.view_layer.objects.active=parts[0]
    bpy.ops.object.convert(target="MESH"); bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    bpy.ops.object.join(); o=bpy.context.object; o.name=o.data.name=name
    bpy.ops.object.shade_flat()
def export(f):
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.export_scene.gltf(filepath=OUT+f,export_format="GLB",use_selection=True,export_yup=True)
ico=bpy.ops.mesh.primitive_ico_sphere_add; cone=bpy.ops.mesh.primitive_cone_add
bpy.ops.wm.read_factory_settings(use_empty=True)
bone=mat("Bone",(.78,.68,.5)); wood=mat("Wood",(.12,.05,.03),.7); cloth=mat("Cloth",(.36,.05,.03),.95); ember=mat("Glow",(1,.33,.05),.5,4)
# --- Pemanah Bara: a great bow of horn, a quiver of burning arrows, a horned mask.
bow=[]
for s in (1,-1):
    bow.append(tube([(0,-.05,0),(0,-.16,s*.3),(0,-.2,s*.62),(0,-.02,s*.95),(0,.12,s*1.12),(0,.06,s*1.24)],[.075,.07,.058,.045,.03,.012],bone))
    bow.append(tube([(0,-.17,s*.34),(0,-.21,s*.5)],[.085,.075],ember))
    bow.append(tube([(0,.1,s*1.1),(0,.2,0)],[.011,.011],ember,4))
bow.append(tube([(0,-.05,-.16),(0,-.05,.16)],[.092,.092],cloth))
join("HandL",bow)
q=[tube([(.12,.5,-.05),(-.3,.52,.78)],[.13,.19],wood,9),tube([(.02,.51,.13),(0,.51,.19)],[.17,.175],bone,9),tube([(-.26,.52,.68),(-.29,.52,.76)],[.2,.205],bone,9)]
for i,(x,y) in enumerate([(0,0),(.09,.05),(-.08,.06),(.03,-.09),(-.07,-.06)]):
    a=Vector((-.27+x,.52+y,.7)); b=a+Vector((-.16,.0,.38+.05*(i%3))); q.append(tube([a,b],[.014,.014],wood,4))
    q.append(prim(cone,ember,b,(1,1,1),(0,-.4,0),vertices=4,radius1=.06,radius2=.0,depth=.2))
q.append(tube([(-.3,.4,.75),(-.42,-.05,.72),(-.1,-.42,.4),(.3,-.4,.02),(.4,.1,-.15)],[.05]*5,cloth,5))
join("Chest",q)
h=[]
for s in (1,-1):
    h.append(tube([(s*.17,-.06,.42),(s*.4,-.02,.56),(s*.52,-.1,.82),(s*.42,-.24,1.02)],[.09,.075,.05,.008],bone))
    h.append(prim(ico,ember,(s*.115,-.39,.26),(.05,.03,.028),subdivisions=1))
h.append(shell(cloth,[(.62,.05,.06,.05),(.52,.27,.28,.02),(.28,.36,.36,.02),(-.05,.4,.4,.08),(-.3,.46,.44,.12)],(math.radians(-128),math.radians(128))))
h.append(prim(ico,bone,(0,-.33,.27),(.23,.1,.2),subdivisions=2))
for s in (1,-1): h.append(prim(cone,bone,(s*.08,-.4,.08),(1,1,1),(math.pi,0,0),vertices=5,radius1=.035,depth=.16))
join("Head",h); export("gear-pemanah.glb")
# --- Dukun Kaldera: antlers over a bone mask, a ragged cloak, a staff that holds a green flame.
bpy.ops.wm.read_factory_settings(use_empty=True)
bone=mat("Bone",(.82,.77,.6)); wood=mat("Wood",(.1,.065,.035),.8); cloth=mat("Cloth",(.035,.16,.13),.95); trim=mat("Trim",(.55,.33,.07),.45); jade=mat("Glow",(.2,1,.5),.4,4)
st=[tube([(0,0,-1.12),(.03,-.02,-.4),(-.02,0,.3),(.03,0,.95),(0,0,1.3)],[.04,.055,.05,.06,.075],wood)]
for a in range(4):
    t=a*math.tau/4+.4; c,s=math.cos(t),math.sin(t)
    st.append(tube([(0,0,1.25),(.22*c,.22*s,1.42),(.25*c,.25*s,1.68),(.09*c,.09*s,1.92)],[.05,.045,.034,.008],wood,5))
st.append(prim(ico,jade,(0,0,1.6),(.15,.15,.19),subdivisions=2))
for z in (.62,.7,1.18): st.append(tube([(0,0,z),(0,0,z+.04)],[.085,.085],trim,8))
for i,x in enumerate((-.1,.12)): st+= [tube([(x,0,1.2),(x*1.5,0,.88-.1*i)],[.01,.01],trim,4),prim(ico,bone,(x*1.5,0,.82-.1*i),(.05,.04,.065),subdivisions=1)]
join("HandR",st)
h=[prim(ico,bone,(0,-.33,.28),(.22,.12,.25),subdivisions=2),prim(ico,bone,(0,-.44,.1),(.11,.13,.13),subdivisions=1)]
for s in (1,-1):
    h.append(prim(ico,jade,(s*.1,-.43,.3),(.055,.035,.045),subdivisions=1))
    main=[(s*.14,-.1,.48),(s*.34,-.02,.72),(s*.56,.02,.92),(s*.6,-.06,1.25)]
    h.append(tube(main,[.06,.052,.04,.01],bone,6))
    h.append(tube([main[1],(s*.3,-.16,.98)],[.04,.008],bone,5)); h.append(tube([main[2],(s*.84,-.04,1.08)],[.035,.007],bone,5)); h.append(tube([main[2],(s*.45,.0,1.2)],[.03,.007],bone,5))
h.append(shell(cloth,[(.6,.06,.06,.05),(.5,.28,.28,.03),(.24,.37,.36,.03),(-.12,.44,.42,.08)],(math.radians(-125),math.radians(125))))
join("Head",h)
c=[shell(cloth,[(.78,.34,.3,.05),(.68,.72,.45,.06),(.3,.86,.52,.1),(-.35,.84,.62,.16),(-1.02,.93,.74,.22)],(math.radians(-118),math.radians(118)),20)]
for i in range(9):
    t=math.radians(-80+20*i); c.append(prim(ico,bone if i%2 else trim,(.42*math.sin(t),-.42*math.cos(t)-.02,.62-.2*math.cos(t)),(.06,.05,.075),subdivisions=1))
join("Chest",c); export("gear-dukun.glb")
