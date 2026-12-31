"""Hair modelling pass, Blender 5.3. Input is the parametric Embun cage only.
Define the crown furrow and the fall of the fringe/nape as independent shape
keys on a real mesh. Coordinates in the control tables use Aether x,y,z.
"""
import bpy, json, sys, math, os
from mathutils import Vector
from pathlib import Path
from math import exp, sin, cos, radians, pi
src,dst=map(Path,sys.argv[sys.argv.index('--')+1:])
data=json.loads(src.read_text())
pos=data['position']; idx=data['indices']; zones=data['regions']
bpy.ops.wm.read_factory_settings(use_empty=True)
def to_bl(x,y,z):
    return Vector((x,-z,y))
def delta(x=0,y=0,z=0):
    return to_bl(x,y,z)
def smooth(a,b,t):
    x=max(0,min(1,(t-a)/(b-a)))
    return x*x*(3-2*x)
def gauss(t,r):
    return exp(-(t/r)**2)
def profile(tab,t):
    p=max(0,min(1,t))*(len(tab)-1)
    n=min(len(tab)-2,int(p))
    v=p-n
    a,b,c,d=[Vector(tab[max(0,min(len(tab)-1,i))]) for i in (n-1,n,n+1,n+2)]
    return b+(c-a)*(.5*v)+(a*2-b*5+c*4-d)*(.5*v*v)+(b*3-a-c*3+d)*(.5*v*v*v)
verts=[to_bl(*pos[i:i+3]) for i in range(0,len(pos),3)]
faces=[idx[i:i+3] for i in range(0,len(idx),3)]
mesh=bpy.data.meshes.new('Embun • Permukaan dan ujung')
mesh.from_pydata(verts,[],faces)
mesh.update()
obj=bpy.data.objects.new('Embun 2.6 • Bentuk',mesh)
bpy.context.scene.collection.objects.link(obj)
bpy.context.view_layer.objects.active=obj
obj.select_set(True)
uv=mesh.uv_layers.new(name="Embun")
for loop in mesh.loops:
    j=loop.vertex_index*2
    uv.data[loop.index].uv=(data['uv'][j],1-data['uv'][j+1])
basis=obj.shape_key_add(name='Embun 2.4',from_mix=False)
def layer(name):
    key=obj.shape_key_add(name=name,from_mix=False)
    key.value=1.0
    return key
crown_key=layer('01  Alur belahan')
bang_key=layer('02  Lengkung poni')
neck_key=layer('03  Ujung tengkuk')
rim_key=layer('04  Helai samping')

def crown(a,t):
    # Work in a polar chart. The root line passes over the zenith rather
    # than converging all of the strokes to one point.
    theta=radians(t)
    x,z=sin(radians(a))*t,cos(radians(a))*t
    ridge=smooth(-12,7,z)*smooth(76,59,z)
    mid=1.2*sin(.094*z)
    part=gauss(x-mid,3.2)
    roll=gauss(abs(x-mid)-9,7.6)
    movement=gauss(x,23)*smooth(-62,-7,z)
    depth=ridge*(.029*roll-.041*part)
    lift=.010*(sin(.41*z-.022*x*x/(1+abs(x)*.06)))*ridge*gauss(x,25)
    dx=.143*movement+.021*gauss(x,41)*sin(.072*z)
    dy=(depth+lift)*cos(theta)-.011*movement
    dz=(depth+lift)*sin(theta)+.013*roll*ridge
    # A shallow opening under the fringe and a narrower silhouette over the ear.
    dy-=.076*smooth(58,69,z)*gauss(x,11)
    dx-=.021*smooth(58,70,z)*gauss(x,8)
    dx-=.035*smooth(46,81,x)*smooth(8,29,z)
    return delta(dx,dy,dz)
# At each control the four values specify shift, drop, outward offset and
# spread of the two edges. No projection or surface sampling from another asset.
controls={
 1:[(0,0,0,0),(-.001,-.009,0,0),(-.056,-.011,-.011,.035),(-.018,-.044,.01,-.009),(.085,-.095,.008,0)],
 2:[(0,0,0,0),(-.009,.017,-.01,.012),(-.042,.0,-.039,-.023),(-.032,-.022,.01,-.014),(-.031,-.019,.041,0)],
 3:[(0,0,0,0),(.006,.0,-.006,-.011),(-.019,.021,.0,-.007),(-.006,-.076,.007,.005),(-.074,-.128,-.01,0)],
 4:[(0,0,0,0),(.008,.005,.009,-.022),(-.049,.003,.012,-.032),(-.088,-.009,-.012,-.043),(-.051,-.069,-.041,.006),(-.062,-.09,-.147,0)],
 5:[(0,0,0,0),(.028,.011,-.016,.013),(.017,-.01,-.035,.011),(.023,-.021,-.075,.025),(-.008,-.082,-.08,.002),(-.092,-.025,-.169,0)],
 6:[(0,0,0,0),(.015,-.016,.022,.007),(.039,-.014,.011,.011),(.089,-.129,-.031,0)],
 7:[(0,0,0,0),(-.025,-.009,.004,.021),(.001,.014,.014,.037),(.055,.038,.009,.022),(.076,-.03,.043,0)],
 8:[(0,0,0,0),(-.029,.002,.002,.009),(.025,.001,.023,.023),(.012,.003,.067,.033),(-.08,-.072,.085,0)],
 9:[(0,0,0,0),(.045,-.004,.079,.036),(.11,.023,.243,.059),(.089,.003,.251,.044),(-.275,-.003,.684,0)],
10:[(0,0,0,0),(.061,.038,-.035,.017),(.13,-.201,.041,.042),(.131,-.342,.098,0)],
11:[(0,0,0,0),(.041,-.028,-.028,.02),(.045,-.113,-.011,.059),(.113,-.149,.014,0)],
12:[(0,0,0,0),(-.012,.017,.025,.036),(-.003,.002,.091,.069),(.06,-.115,.193,0)],
13:[(0,0,0,0),(.021,-.041,.013,.043),(.021,-.049,.057,.041),(-.106,-.078,.101,.039),(-.024,-.243,.127,0)],
14:[(0,0,0,0),(-.003,-.004,.025,.047),(.011,.018,.101,.044),(-.158,.082,.126,-.012),(-.177,-.139,.137,0)],
15:[(0,0,0,0),(.029,.009,.024,.04),(.067,.045,.08,.031),(.135,.117,.108,.039),(.377,.017,.14,0)],
16:[(0,0,0,0),(.046,.031,-.009,.042),(.049,.056,.116,.038),(-.028,.161,.212,.029),(-.172,.101,.183,.051),(-.566,-.038,.075,0)],
17:[(0,0,0,0),(-.004,.041,.004,.021),(-.031,.005,.073,.052),(-.038,.086,.144,.008),(-.101,-.118,.094,0)],
18:[(0,0,0,0),(-.015,-.051,.006,.035),(.024,-.069,.044,.031),(.041,-.091,.118,.03),(.065,-.306,.121,0)],
19:[(0,0,0,0),(-.009,.024,.011,.014),(.057,-.046,.04,.047),(-.044,-.156,.108,0)],
20:[(0,0,0,0),(.012,-.026,.018,-.014),(.008,.015,.006,-.019),(.063,-.003,.022,0)]
}
for i,zone in enumerate(zones):
    region,*args=zone
    if region in ('crown','inside'):
        crown_key.data[i].co+=crown(*args)*(.56 if region=='inside' else 1)
    elif region=='end':
        k,t,u,a,l=args
        crown_key.data[i].co+=crown(a,l)*(1-smooth(0,.29,t))
        if k not in controls: continue
        dx,dy,dz,w=profile(controls[k],t)
        if k in (5,6):
            # Open the roots almost horizontally with an asymmetric, fine notch.
            near=u**1.7 if k==5 else (1-u)**1.7
            spread=smooth(0,.084,t)*(1-smooth(.07,.29,t))*near
            dx+=(-.133 if k==5 else .024)*spread
            dy+=(.109 if k==5 else .061)*spread
        if k==5:
            dx+=.006*smooth(.69,.91,t)*(1-smooth(.91,1,t))
            dy-=.041*smooth(.59,.89,t)*(1-smooth(.89,1,t))
            w-=.002*smooth(.75,.91,t)*(1-smooth(.91,1,t))
        if k==4:
            # Turn the outside edge under the blade, away from the iris.
            turn=gauss(t-.77,.166)*smooth(1,.84,t)
            dx+=(.031-.059*u)*turn
            dy+=.044*(2*u-1)*sin(pi*t)
            dy+=(-.058+.125*u)*turn
            dy+=.032*smooth(.44,.63,t)*(1-smooth(.67,.84,t))*u
            dz+=.078*smooth(.48,.73,t)*(1-smooth(.85,1,t))
        if k>=12:
            # Widen the hollow between the two centre points. Give their
            # trailing ends a slight curl outward on the final section.
            if k<=18:
                dy+=.018*smooth(.75,1,t)
                dx+=(-.026 if k<=15 else .031)*smooth(.53,.86,t)*(1-smooth(.84,1,t))
            neck_key.data[i].co+=delta(dx-(2*u-1)*w,dy,dz)
        else:
            bang_key.data[i].co+=delta(dx+(2*u-1)*w,dy,dz)
    elif region=='accent':
        k,t,u=args
        if k==0:
            d=delta(.132*(1-smooth(.2,.88,t))-.025*t,-.062+.013*t,-.014*sin(1.34*pi*t)+.474*(1-t)-.222*t+.059*(2*u-1)*sin(pi*t))
        elif k==1:d=delta(.023*t,.014*t,-.097*t+.156*sin(pi*t))
        elif k==2:d=delta(-.102*sin(2.5*t),-.122*t,.065*t)
        elif k==3:d=delta(-.019*t,.009*t,-.22*t+.085*sin(pi*t))
        else:d=delta(.123*t,-.374*t,.068*t+.176*sin(pi*t))
        # Give the raised side tufts a rolled plane visible from above.
        if k in (1,3,4):
            d+=delta(.055*(2*u-1)*sin(pi*t),.043*sin(pi*t),(2*u-1)*(.27 if k==3 else .177)*sin(pi*t))
        rim_key.data[i].co+=d
# Evaluate the Embun 2.4 cage at the new section density. It is our editable
# basis. The four controls below independently re-form the silhouette.
bpy.context.view_layer.update()
previous=obj.shape_key_add(name='Embun 2.4 sampled',from_mix=True)
source=[v.co.copy() for v in previous.data]
obj.shape_key_clear()
for v,co in zip(mesh.vertices,source):
    v.co=co
mesh.update()
basis=obj.shape_key_add(name='Embun 2.4',from_mix=False)
fringe=layer('01  Poni dan belahan')
temple=layer('02  Pelipis dan telinga')
nape=layer('03  Lengkung tengkuk')
wisps=layer('04  Pucuk dan helai bebas')

# Each pair of control polygons follows a separate edge of the lock.
# First control is the old shared root and the tip belongs to both edges.
# The penultimate handles set the direction in which each tip turns.
guides=[
 ([(-1.335, 17.778, 0.047), (-1.29, 17.505, -0.028), (-1.325, 17.415, -0.16)], [(-1.397, 17.864, 0.45), (-1.342, 17.527, 0.197), (-1.24, 17.373, 0.05)], (-1.159, 17.26, -0.106)),
 ([(-1.404, 17.775, 0.568), (-1.245, 17.616, 0.754), (-1.034, 17.39, 0.949)], [(-1.166, 18.285, 1.054), (-1.071, 17.852, 1.163), (-0.885, 17.433, 1.074)], (-0.52, 17.328, 0.882)),
 ([(-1.186, 18.305, 1.233), (-1.133, 17.733, 1.306), (-0.842, 17.516, 1.371)], [(-0.788, 18.304, 1.519), (-0.82, 17.813, 1.522), (-0.751, 17.613, 1.429)], (-0.565, 17.64, 1.352)),
 ([(-0.956, 18.53, 1.557), (-1.123, 17.97, 1.605), (-0.975, 17.694, 1.564)], [(-0.374, 18.736, 1.678), (-0.506, 17.978, 1.768), (-0.507, 17.888, 1.628)], (-0.785, 17.677, 1.425)),
 ([(-0.829, 18.89, 1.85), (-0.823, 18.146, 1.898), (-1.043, 17.982, 1.823), (-1.187, 17.91, 1.659)], [(-0.253, 18.907, 1.89), (-0.257, 18.031, 1.94), (-0.709, 17.676, 1.891), (-1.164, 17.772, 1.684)], (-1.386, 18.01, 1.55)),
 ([(-0.219, 19.095, 1.835), (-0.267, 18.411, 1.89), (-0.274, 18, 1.92), (-0.431, 17.64, 1.776)], [(0.183, 19.345, 1.725), (0.069, 18.431, 1.928), (0.041, 17.915, 1.907), (-0.292, 17.544, 1.763)], (-0.623, 17.757, 1.637)),
 ([(0.416, 19.315, 1.725), (0.476, 18.735, 1.884), (0.386, 18.305, 1.826)], [(0.59, 19.043, 1.892), (0.64, 18.482, 1.897), (0.408, 18.235, 1.762)], (0.217, 18.08, 1.712)),
 ([(0.423, 18.85, 1.794), (0.647, 18.51, 1.608), (0.802, 18.327, 1.466), (0.893, 18.031, 1.321)], [(0.991, 18.657, 1.609), (1.148, 18.297, 1.399), (1.07, 18.075, 1.338), (0.978, 17.874, 1.26)], (0.842, 17.801, 1.272)),
 ([(0.832, 18.669, 1.642), (1.065, 18.329, 1.445), (1.066, 17.945, 1.288)], [(1.257, 18.29, 1.212), (1.228, 17.947, 1.057), (1.092, 17.734, 1.088)], (0.766, 17.669, 1.2)),
 ([(1.144, 18.326, 1.334), (1.166, 18.006, 1.238), (0.985, 17.743, 1.107)], [(1.38, 17.99, 0.889), (1.246, 17.795, 0.867), (1.085, 17.661, 0.955)], (0.84, 17.625, 1.117)),
 ([(1.344, 18.084, 1.002), (1.225, 17.832, 0.896), (1.06, 17.615, 0.846)], [(1.387, 17.969, 0.613), (1.261, 17.697, 0.601), (1.132, 17.56, 0.685)], (0.908, 17.486, 0.934)),
 ([(1.382, 18.003, 0.752), (1.309, 17.773, 0.683), (1.186, 17.696, 0.383)], [(1.363, 18.044, 0.296), (1.343, 17.946, 0.412), (1.176, 17.739, 0.225)], (1.123, 17.588, 0.067)),
 ([(1.368, 17.994, 0.15), (1.256, 17.708, 0.001), (1.158, 17.536, -0.113)], [(1.381, 17.837, -0.46), (1.327, 17.727, -0.424), (1.256, 17.572, -0.367)], (1.34, 17.448, -0.405)),
 ([(1.145, 18.015, 0.652), (1.051, 17.41, 0.486), (1.002, 17.162, 0.204)], [(1.12, 17.574, -0.728), (1.028, 17.34, -0.587), (1.048, 17.174, -0.366)], (1.209, 17.06, -0.216)),
 ([(1.014, 17.486, -0.194), (0.803, 17.148, 0.067), (0.711, 16.926, 0.063), (0.791, 16.852, -0.023)], [(0.523, 17.538, -0.985), (0.534, 17.243, -0.564), (0.551, 16.879, -0.333), (0.789, 16.812, -0.206)], (0.967, 16.79, -0.131)),
 ([(0.639, 17.419, -0.835), (0.485, 17.142, -0.352), (0.323, 16.928, -0.021), (0.334, 16.789, 0.052)], [(0.075, 17.27, -0.911), (-0.073, 17.232, -0.713), (0.034, 16.882, -0.242), (0.25, 16.857, -0.121)], (0.408, 16.657, 0.005)),
 ([(0.226, 17.411, -0.924), (0.319, 17.11, -0.239), (0.165, 16.748, -0.068), (-0.159, 16.67, -0.192)], [(-0.376, 17.373, -1.058), (-0.307, 17.145, -0.602), (-0.146, 16.774, -0.43), (-0.281, 16.738, -0.401)], (-0.36, 16.596, -0.53)),
 ([(-0.262, 17.366, -0.988), (-0.226, 17.144, -0.392), (-0.187, 16.751, -0.173), (-0.474, 16.689, -0.175)], [(-0.838, 17.464, -0.816), (-0.698, 17.212, -0.582), (-0.591, 16.936, -0.351), (-0.599, 16.744, -0.271)], (-0.698, 16.607, -0.273)),
 ([(-0.526, 17.468, -0.805), (-0.498, 17.065, -0.289), (-0.581, 16.825, -0.054), (-0.709, 16.684, -0.043)], [(-1.108, 17.483, -0.48), (-1.005, 17.182, -0.237), (-0.899, 16.961, 0.007), (-0.829, 16.758, 0.045)], (-0.864, 16.634, 0.029)),
 ([(-1.023, 17.612, -0.484), (-0.828, 17.05, -0.305), (-1.009, 17.041, -0.146)], [(-1.151, 17.72, -0.184), (-1.057, 17.252, 0.029), (-1.095, 17.154, 0.13)], (-1.237, 17.064, -0.007)),
 ([(-1.339, 17.684, -0.384), (-1.224, 17.418, -0.214), (-1.24, 17.389, -0.092)], [(-1.378, 17.791, 0.092), (-1.283, 17.427, 0.137), (-1.324, 17.387, 0.013)], (-1.381, 17.22, -0.053))
]

def curve(points,t):
    # de Casteljau for variable-degree Bezier profiles in Blender coordinates
    p=list(points)
    while len(p)>1:
        p=[v.lerp(w,t) for v,w in zip(p,p[1:])]
    return p[0]
def polar_id(a,l):
    return (round(a%360,6),round(l,6))
# Raise the shared vertex of the part. Carry this arch into the inner fold
# and bury its lower edge in Aether's forehead. Keep the UV seam coincident.
for i,(kind,*args) in enumerate(zones):
    if kind not in ('crown','inside'): continue
    a,l=args
    if abs(a)>18 or l<38: continue
    q=gauss(a,7.3)*smooth(40,70,l)
    if kind=='inside':
        offset=delta(.017,.062,.119)
    elif data['uv'][2*i+1]>.8:
        offset=delta(.016,.22,.035)
    else:
        offset=delta(.025,.343,-.072)
    fringe.data[i].co=source[i]+offset*q
# A recessed fold behind the arch. Its lower rim returns into the
# forehead along a slight diagonal, avoiding a flat line between locks.
rim={
    -12.15:(.006,19.014,1.671), -8.1:(.091,19.018,1.722),
    -4.05:(.179,19.012,1.707), 0:(.278,19.001,1.687),
     3:(.337,18.982,1.666), 6:(.407,18.955,1.641)
}
for i,(kind,*args) in enumerate(zones):
    if kind=='fold':
        fringe.data[i].co=to_bl(*rim[round(args[0],2)])
roots={}
for i,(kind,*args) in enumerate(zones):
    if kind=='crown' and data['uv'][i*2+1]<.772:
        roots[polar_id(*args)]=fringe.data[i].co.copy()

def flowing(k,t,u,a,l,inside):
    if t>=1:return to_bl(*guides[k][-1])
    root=roots[polar_id(a,l)]
    A,B,end=guides[k]
    # Keep the base curvature across the width, with local volume at midspan.
    control=[root]+[to_bl(*r).lerp(to_bl(*s),u) for r,s in zip(A,B)]+[to_bl(*end)]
    p=curve(control,t)
    if t>=1:return to_bl(*end)
    x,y,z= p.x,p.z,-p.y
    n=delta(x,.24*(y-18.45),z-.18).normalized()
    arch=4*u*(1-u)
    depth=(.067 if k in (4,5,7) else .056 if k<13 else .059)
    lift=depth*arch*sin(pi*t)
    if inside:lift-=(.106-.069*smooth(0,.36,t))*(1-t)*arch
    return p+n*lift

# Free strands use tapered, soft profiles and bilateral banks. Their root
# always starts inside the shared dome. Roll the ribbon towards the skull.
fly=[
 ([(.22,19.886,.778),(.613,20.18,.633),(1.09,20.157,.412),(1.883,19.37,.261),(1.785,18.825,.118),(1.479,18.821,-.123)],[.017,.043,.05,.071,.052,0],.27),
 ([(-.31,19.613,1.115),(-.638,19.73,1.251),(-.982,19.286,1.164),(-1.392,19.049,.861),(-1.518,19.368,.486)],[.05,.056,.171,.07,0],.83),
 ([(-.987,19.212,.557),(-1.351,18.997,.983),(-1.884,17.864,1.209),(-1.614,17.444,.946),(-1.135,17.529,.701)],[.02,.088,.071,.05,0],.33),
 ([(-1.033,19.128,.744),(-1.248,18.81,.631),(-1.471,18.563,.275),(-1.694,18.66,.014),(-1.822,18.875,-.149)],[.039,.122,.123,.058,0],.93),
 ([(.968,19.58,1.021),(1.389,19.204,.832),(1.365,18.362,.604),(1.538,17.941,.315),(1.745,18.123,-.098)],[.058,.156,.198,.095,0],1.07)
]
def outer(k,t,u):
    P,W,roll=fly[k]
    points=[to_bl(*p) for p in P]
    p=curve(points,t)
    d=(curve(points,min(1,t+.002))-curve(points,max(0,t-.002))).normalized()
    side=delta(-d.z,d.x,0).normalized()
    cross=d.cross(side).normalized()
    width=curve([Vector((w,0,0)) for w in W],t).x
    w=(u*2-1)
    if k==4:
        side=Vector((.62,-d.z,d.y)).normalized()
        return p+side*width*w+delta(.033*sin(pi*t)*(1-w*w),0,0)
    return p+(side+cross*roll)*width*w+delta(0,0,.018*sin(pi*t)*(1-w*w))
for i,(kind,*args) in enumerate(zones):
    if kind=='end':
        k,t,u,a,l=args
        key=fringe if 3<=k<=7 else nape if 13<=k<=19 else temple
        key.data[i].co=flowing(k,t,u,a,l,data['uv'][i*2+1]>.772)
    elif kind=='accent':
        wisps.data[i].co=outer(*args)

# Embun 2.6. Evaluate the previous style on the new topology before shaping.
bpy.context.view_layer.update()
sample=obj.shape_key_add(name="Embun 2.4 sampled",from_mix=True)
start=[p.co.copy() for p in sample.data]
obj.shape_key_clear()
for v,p in zip(mesh.vertices,start):
    v.co=p
mesh.update()
basis=obj.shape_key_add(name='Embun 2.4',from_mix=False)
comb=layer("01  Alur belahan dan sisi")
fringe=layer("02  Volume dan belahan poni")
temple=layer("03  Pelipis dan telinga")
nape=layer("04  Belakang dan tengkuk")

# The meridian is shared. At either side start close to the skull,then
# open a rounded section. Neighbouring panels meet in a shallow groove.
loft=[.059,.071,.084,.096,.092,.101,.084,.085,.087,.085,.072,.112,.107,.077,.073,.068,.075,.073,.064,.057,.053]
def relief(k,u,v,a,l,x,y,z):
    p=to_bl(x,y,z)+crown(a,l)
    q=gauss(a,7.3)*smooth(40,70,l)
    if abs(a)<18:p+=delta(.025,.343,-.072)*q
    n=delta(x,.86*(y-18.48),z-.2).normalized()
    swell=(4*u*(1-u))**.87*(1+.31*(1-2*u)*cos(k*1.7))
    inc=smooth(0,.22,v)
    rise=loft[k]*swell*inc*(.55+.45*sin(pi*v*.92))
    # Increase front-to-back volume at the start of the sweep. The arch remains open.
    front=smooth(.91,1.55,z)*smooth(18.41,19.26,y)*(1-.28*gauss(a,6))
    part=gauss(a,3.5)*smooth(.16,1.39,z)
    crownLift=.038*smooth(18.86,19.85,y)
    p+=n*(rise-.023*inc+.052*front+crownLift)
    p+=delta(0,.018*front-.031*part,.086*front-.043*part)
    # Ease the meridian into a round forehead and turn the temples inward.
    p+=delta(0,-.031,.072)*gauss(z-1.7,.43)*gauss(y-19.155,.41)
    p+=delta(0,0,.078)*gauss(y-19.08,.75)*gauss(z-1.14,.54)
    return p

target={}
for i,info in data['guideData'].items():
    i=int(i)
    k,u,v,*rest=info
    top=relief(k,u,v,*rest)
    comb.data[i].co=top
    if v==1:
        a,l=zones[i][1:]
        target[polar_id(a,l)]=top

# Each broad side sweep folds into its own tip,independently of the
# slim front locks. The neck is kept close to Aether behind the ear.
def bend(k,A,B,T):
    guides[k]=(A,B,T)
bend(0,[(-1.399,18.044,-.065),(-1.32,17.51,-.122),(-1.263,17.346,-.221)],[(-1.398,17.971,.68),(-1.353,17.528,.458),(-1.27,17.392,.33)],(-1.173,17.2,-.08))
bend(1,[(-1.387,17.968,.547),(-1.259,17.618,.712),(-1.044,17.377,.865)],[(-1.19,18.216,1.086),(-1.101,17.824,1.139),(-.927,17.441,1.059)],(-.59,17.294,.884))
bend(2,[(-1.247,18.437,1.241),(-1.129,17.718,1.314),(-.881,17.451,1.341)],[(-.801,18.427,1.508),(-.887,17.822,1.562),(-.792,17.68,1.447)],(-.594,17.636,1.31))
bend(3,[(-1.002,18.604,1.569),(-1.172,17.94,1.636),(-.998,17.704,1.557)],[(-.446,18.708,1.7),(-.474,17.985,1.801),(-.516,17.918,1.634)],(-.771,17.674,1.423))
bend(4,[(-.859,19.077,1.985),(-.87,18.181,2.073),(-1.041,17.941,1.92),(-1.224,17.938,1.68)],[(-.272,19.012,2.101),(-.304,18.107,2.149),(-.723,17.625,1.945),(-1.231,17.761,1.697)],(-1.385,18.016,1.558))
bend(5,[(-.221,19.172,2.167),(-.314,18.403,2.116),(-.231,17.986,2.042),(-.458,17.64,1.85)],[(.203,19.383,2.075),(.078,18.418,1.968),(.051,17.892,1.748),(-.309,17.527,1.577)],(-.594,17.78,1.595))
bend(6,[(.439,19.358,1.852),(.48,18.659,1.793),(.379,18.36,1.756)],[(.584,19.08,1.932),(.628,18.497,1.803),(.409,18.264,1.726)],(.215,18.071,1.67))
bend(7,[(.454,18.905,1.758),(.636,18.525,1.558),(.858,18.27,1.462),(.894,18.035,1.271)],[(1.054,18.682,1.621),(1.214,18.23,1.459),(1.122,18.059,1.293),(1.011,17.849,1.242)],(.818,17.785,1.263))
bend(8,[(.921,18.689,1.628),(1.136,18.347,1.471),(1.101,17.908,1.344)],[(1.273,18.385,1.319),(1.247,17.97,1.019),(1.092,17.749,1.018)],(.817,17.665,1.197))
bend(9,[(1.201,18.504,1.356),(1.275,18.092,1.171),(1.087,17.693,1.075)],[(1.375,18.161,.984),(1.312,17.767,.827),(1.174,17.661,.953)],(.957,17.625,1.146))
bend(10,[(1.401,18.331,1.155),(1.327,17.868,.864),(1.162,17.619,.891)],[(1.398,18.092,.699),(1.331,17.747,.644),(1.161,17.615,.803)],(.934,17.491,1.014))
bend(11,[(1.436,18.314,.872),(1.394,17.902,.685),(1.304,17.721,.422)],[(1.422,18.41,.409),(1.386,18.156,.494),(1.314,17.793,.32)],(1.123,17.564,.123))
bend(12,[(1.46,18.431,.513),(1.432,18.06,.238),(1.347,17.554,-.055)],[(1.428,18.117,-.46),(1.361,17.778,-.52),(1.375,17.483,-.359)],(1.326,17.363,-.249))
bend(13,[(1.343, 18.215, 0.16),(1.161,17.964,.39),(1.048,17.356,.34),(.918,17.133,.164)],[(1.131, 17.872, -0.79), (1.059, 17.568, -0.60),(.998,17.357,-.506),(1.056,17.128,-.285)],(1.184,17.092,-.226))
bend(14,[(1.162,17.714,-.536),(.884,17.267,.094),(.727,16.947,.149),(.764,16.852,.046)],[(.619,17.564,-1.136),(.581,17.312,-.41),(.499,16.987,-.191),(.678,16.83,-.105)],(.964,16.881,-.181))
bend(15,[(.78,17.543,-.882),(.614,17.22,-.136),(.459,16.944,.049),(.394,16.819,.092)],[(.096,17.475,-.896),(-.086,17.217,-.413),(-.015,16.925,-.134),(.231,16.837,-.01)],(.453,16.751,.015))
bend(19,[(-1.151,17.822,-.658),(-.918,17.322,-.319),(-.854,17.127,-.236)],[(-1.222,17.681,-.186),(-1.074,17.28,-.005),(-1.093,17.132,.07)],(-1.239,17.05,-.038))
bend(20,[(-1.339,17.932,-.441),(-1.228,17.537,-.403),(-1.183,17.361,-.25)],[(-1.395,17.888,.158),(-1.291,17.477,.144),(-1.305,17.299,.037)],(-1.376,17.204,-.117))

for k in (16,17):
    A,B,T=guides[k]
    def forward(P):
        x,y,z=P
        w=1-smooth(16.85,17.55,y)
        return (x,y+.042*w,z+.11*w)
    bend(k,list(map(forward,A)),list(map(forward,B)),forward(T))
roots=target
# A wider return beneath the forelock gives it a bowed cross-section in
# profile while keeping both edges welded into the main surface.
def sculpt_tip(k,t,u,a,l,inside):
    p=flowing(k,t,u,a,l,inside)
    if 14<=k<=18:
        # Recess the warm underside. Reduce the rear mass above the neck
        # while keeping a few staggered points near the collar.
        reach=.163*gauss(p.z-17.125,.361)*smooth(.06,.69,p.y)
        p+=delta(0,0,reach)
    if t>=1:return p
    n=delta(p.x,.23*(p.z-18.45),-p.y-.18).normalized()
    arch=4*u*(1-u)
    adjust=loft[k]*(.34 if k<14 else .24)*sin(pi*t)
    if inside:
        if k in (4,5):
            p+=delta(0,0,-(.441 if k==5 else .325)*arch*sin(pi*t)**.94)
        else:adjust-=.051*sin(pi*t)**.72
    return p+n*arch*adjust
for i,(kind,*args) in enumerate(zones):
    if kind=='end':
        k,t,u,a,l=args
        key=fringe if 3<=k<=7 else nape if 13<=k<=19 else temple
        key.data[i].co=sculpt_tip(k,t,u,a,l,data['uv'][i*2+1]>.772)
    if kind=='crown' and data['uv'][i*2+1]>.8:
        a,l=args
        f=1-gauss(a,12)
        q=target[polar_id(a,l)]
        n=delta(q.x,.24*(q.z-18.45),-q.y-.18).normalized()
        comb.data[i].co=start[i].lerp(q-n*.112,f)
    if kind=='inside':
        a,l=args
        q=target[polar_id(a,l)]
        ear=gauss(abs(((a+180)%360)-180)-101,28)
        comb.data[i].co=start[i]+delta(0,.38*ear,0)

# Redirect the high flyaway in depth. The side wing turns just over the ear.
fly[0]=([(.22,19.967,.78),(.635,20.199,.994),(1.124,20.134,.537),(1.789,19.371,-.085),(1.664,18.74,-.348),(1.401,18.818,-.522)],[.017,.039,.048,.072,.053,0],.27)
fly[4]=([(.685,19.715,1.156),(1.368,19.398,1.199),(1.553,18.61,.748),(1.524,18.079,.18),(1.764,18.204,-.181)],[.053,.186,.204,.131,0],.54)
for i,(kind,*args) in enumerate(zones):
    if kind=='accent':
        temple.data[i].co=outer(*args)


# The silver hem turns inwards as it leaves the head. Build two curved,
# tapering sections; turn the cross axis from the ear towards the nape.
turns=[
 ([(1.18,18.938,-.061),(1.284,18.386,-.466),(1.432,17.689,-.708),(1.185,17.238,-.383),(.995,17.133,-.042)],
 [.03,.137,.211,.124,0],.41),
 ([(.746,18.996,-.825),(1.052,18.565,-.943),(1.024,17.958,-1.145),(.789,17.324,-.868),(.658,17.149,-.474)],
 [.045,.161,.327,.271,0],1.126)]
for i,(kind,*args) in enumerate(zones):
    if kind=='sideTurn':
        k,t,u=args
        ctrl,width,angle=turns[k]
        p=curve([to_bl(*xyz) for xyz in ctrl],t)
        w=curve([Vector((h,0,0)) for h in width],t).x
        phi=angle-.24*t
        outward=delta(cos(phi),0,-sin(phi))
        side=delta(-sin(phi),-.16*sin(pi*t),-cos(phi))
        co=p+side*(w*(u*2-1))+outward*(w*.29*4*u*(1-u))
        basis.data[i].co=co-outward*(.11*sin(pi*t))
        nape.data[i].co=co
        # Let all other keys inherit the tucked position.
        for key in (comb,fringe,temple):
            key.data[i].co=basis.data[i].co


bpy.context.view_layer.update()
dg=bpy.context.evaluated_depsgraph_get()
model=obj.evaluated_get(dg)
out=model.to_mesh()
assert len(out.vertices)==len(verts)
coords=[]
for v in out.vertices:
    x,y,z=v.co
    coords.extend((x,z,-y))
model.to_mesh_clear()

# Embun 2.6. Open only the rear part of the Embun shell. Keep every border
# edge and its skin index. Rebuild the interior along paired crease/crest
# curves in the same flat coordinate chart as the painted shading.
from mathutils.geometry import delaunay_2d_cdt
from collections import Counter
from math import atan2,degrees,hypot
from mathutils import Vector as Vec
xy={int(i): Vec(((512-data['uv'][2*int(i)]*1024)/3.15,(397-data['uv'][2*int(i)+1]*1024)/2.42)) for i in data['guideData']}
def within(i):
    x,y=xy[i]
    return abs(x)<78 and y>20
hole=[]; remainder=[]
for tri in faces:
    (hole if all(v in xy for v in tri) and any(within(v) for v in tri) else remainder).append(tri)
c=Counter(tuple(sorted((a,b))) for f in hole for a,b in zip(f,f[1:]+f[:1]))
rim=sorted(e for e,k in c.items() if k==1)
border=sorted(set(x for e in rim for x in e))
border_id={v:i for i,v in enumerate(border)}
P=[xy[v] for v in border]
C=[(border_id[a],border_id[b]) for a,b in rim]
def add(p):
    P.append(Vec(p))
    return len(P)-1
paths=[]
for f,stroke in enumerate(data['folds']):
    groove=[];bank=[]
    for j,r in enumerate(stroke['rail']):
        x,y,dx,dy=(r[k] for k in ('x','y','dx','dy'))
        groove.append(add((x,y)))
        bank.append(add((x+dx,y+dy)) if 0<j<len(stroke['rail'])-1 else groove[-1])
    for edge in (groove,bank): C.extend(zip(edge,edge[1:]))
    paths.append((groove,bank))
# Keep each parting edge and every outer lock border as a hard constraint.
# This allows a crossing on the nape to divide, but never erase, a path.
chart_ids = dict(border_id)
locks = data["panels"]
traces = {}
segments = {}
def constrain(a,b):
    edge = tuple(sorted((a,b)))
    if edge in segments or c.get(edge,0)!=2:return
    for v in edge:
        if v not in chart_ids: chart_ids[v] = add(xy[v])
    segments[edge]=len(C)
    C.append(tuple(chart_ids[v] for v in edge))
for panel in locks:
    rows=panel["lines"]
    for line in (rows[0],rows[-1],[r[0] for r in rows]):
        for a,b in zip(line,line[1:]):constrain(a,b)
# Remember which crease edges might be split by the growth paths.
fold_ids={edge:i for i,edge in enumerate(C)}


# Keep enough points between the folds to support a round outline.
interior=sorted({i for tri in hole for i in tri}-set(border))
for v in interior:
    if min((p-xy[v]).length for p in P)>5.4:add(xy[v])
res=delaunay_2d_cdt(P,C,[],0,.00001)
V,E,F,oldP,oldE,oldF=res
print('Rear:',len(hole),'triangles,',len(border),'boundary vertices,',len(P),'inputs,',len(V),'CDT points')
def sample(q):
    for i,j,k in hole:
        a,b,e=xy[i],xy[j],xy[k]
        det=(b-a).cross(e-a)
        x=(q-a).cross(e-a)/det
        y=(b-a).cross(q-a)/det
        if x>=-.00001 and y>=-.00001 and x+y<=1.00001:
            return (i,j,k),(1-x-y,x,y)
    return None
kept=[(i,k,j) for i,j,k in F if sample((V[i]+V[j]+V[k])/3)]
old_to_new={idx:i for i,ls in enumerate(oldP) for idx in ls}
rim_edges={tuple(sorted((old_to_new[i],old_to_new[j]))) for i,j in C[:len(rim)]}
boundary=Counter(tuple(sorted((a,b))) for tri in kept for a,b in zip(tri,tri[1:]+tri[:1]))
assert {e for e,k in boundary.items() if k==1}==rim_edges,'Rear boundary split'
assert max(boundary.values())==2
existing={old_to_new[j]:vid for j,vid in enumerate(border)}
upper_guides={}
final=[];uvs=[];joint=[];weight=[];soft=[]
rest=[to_bl(*coords0) for coords0 in zip(*[iter(coords)]*3)]
sidekeys=[[],[],[],[]]
meta=[]
def insert(p,uv,zone,w,js,s):
    i=len(final)
    final.append(p)
    for key in sidekeys:key.append(Vec())
    uvs.extend(uv)
    meta.append(zone)
    weight.extend(w);joint.extend(js);soft.append(s)
    return i
def copy_point(i):
    j=insert(rest[i],data['uv'][2*i:2*i+2],zones[i],data['weights'][i*4:i*4+4],data['joints'][i*4:i*4+4],data['soft'][i])
    if i in xy:upper_guides[j]=data['guideData'][str(i)]
    return j
ids={i:copy_point(i) for i in sorted({i for tri in remainder for i in tri})}
patch={}
used=set(q for tri in kept for q in tri)
for h in sorted(used):
    if h in existing:
        patch[h]=ids[existing[h]]
        continue
    q=V[h]
    tri,W=sample(q)
    p=sum((rest[i]*a for i,a in zip(tri,W)),Vec())
    x,y=q
    a=degrees(atan2(-x,-y))
    r=hypot(x,y)
    j=insert(p,((512-x*3.15)/1024,(397-y*2.42)/1024),['crown',a,r],[1,0,0,0],[0]*4,.655)
    patch[h]=j
    upper_guides[j]=[-1,0,.5,a,r,p.x,p.z,-p.y]
newfaces=[tuple(ids[i] for i in tri) for tri in remainder]+[tuple(patch[i] for i in tri) for tri in kept]
# The CDT returns a source list for each sub-edge after an intersection.
# Walk that list in growth order, retaining all new vertices at crossings.
chains={}
for (a,b),sources in zip(E,oldE):
    if a not in patch or b not in patch: continue
    for src_id in sources:chains.setdefault(src_id,set()).update((a,b))
def path_for(src_id):
    a,b=C[src_id]
    v,w=P[a],P[b]
    return [patch[i] for i in sorted(chains[src_id], key=lambda i:(V[i]-v).dot(w-v))]
def bank_path(chain):
    out=[]
    for a,b in zip(chain,chain[1:]):
        run=path_for(fold_ids[a,b])
        out+=run[int(bool(out)):]
    return out
source_map={**ids, **{v:patch[old_to_new[h]] for v,h in chart_ids.items()}}
for i,h in chart_ids.items():
    j=source_map[i]
    if i in border_id:continue
    final[j]=rest[i]
    upper_guides[j]=data["guideData"][str(i)]
def rail(line):
    out=[source_map[line[0]]]
    for a,b in zip(line,line[1:]):
        edge=tuple(sorted((a,b)))
        if edge in segments:
            run=path_for(segments[edge])
            if a>b:run.reverse()
            assert (run[0],run[-1])==(out[-1],source_map[b])
            out+=run[1:]
        else:out.append(source_map[b])
    return out
panels=[]
for k,panel in enumerate(locks):
    columns=panel['lines']
    base=rail([row[0] for row in columns])
    outer=[rail(columns[0]),rail(columns[-1])]
    tips=[[ids[v] for v in row] for row in panel["tips"]]
    panels.append(dict(base=base,outer=outer, tips=tips,
                       hem=[source_map[row[-1]] for row in columns]))


# A crease sits below its own rolled bank. Spread the transition into the
# wide neighbouring faces. Make the crossing read as one lock turning over
# another by leaving the central channel continuous across the junction.
railinfo=[]
lines=[]
for f,(groove,bank) in enumerate(paths):
    for ring in (groove,bank):
        assert all(old_to_new[p] in used for p in ring),('curve outside',f)
    railinfo.append([bank_path(ring) for ring in (groove,bank)])
    lines.append([P[v] for v in groove])
for h,j in patch.items():
    if h in existing:continue
    q=V[h]
    n=(final[j]-to_bl(0,18.52,.2)).normalized()
    depth=[0.,0.]
    for f,line in enumerate(lines):
        closest=999
        stroke=data['folds'][f]
        for index,(a,b) in enumerate(zip(line,line[1:])):
            ab=b-a
            t=max(0,min(1,(q-a).dot(ab)/ab.length_squared))
            d=q-a-ab*t
            if d.length<closest:
                closest=d.length
                blend=(index+t)/(len(line)-1)
                direction=ab.normalized()
                width=stroke['rail'][len(line)//2]
                polarity=1 if direction.y*width['dx']-direction.x*width['dy']>0 else -1
                offset=-direction.cross(d)*polarity
        if closest>12 or blend<=0 or blend>=1:continue
        fall=sin(pi*blend)**.82
        reach=hypot(width['dx'],width['dy'])*fall
        roll=gauss(offset-reach,3.35)*smooth(.01,reach,offset)
        valley=gauss(closest,2.25)
        effect=.68*fall*stroke['depth']*(.83*roll-.36*valley)
        group=0 if f<6 else 1
        if abs(effect)>abs(depth[group]):depth[group]=effect
    for a in (0,1):sidekeys[a][j]=n*depth[a]


# Separate only the free ends, with different turns at each tip. The first
# quarter retains the exact width and skinning of the original root.
# (tip motion, bow at midlength, taper strength)
ends={
 13:((.022,.035,.012),(-.021,.005,0),.13),
 14:((.034,-.061,-.016),(.061,-.028,.012),.133),
 15:((.085,-.037,-.012),(.007,.018,-.036),.162),
 16:((.044,.007,-.004),(.064,-.017,-.037),.135),
 17:((.015,-.017,-.046),(.021,-.013,-.059),.162),
 18:((-.121,.038,-.055),(-.024,-.019,-.05),.137),
 19:((-.029,.059,-.059),(.059,.035,.018),.15),
}
old_ids={j:i for i,j in ids.items()};centers={}
for j,(kind,*args) in enumerate(meta):
    if kind!='end':continue
    k,t,u=args[:3]
    if k in ends and u in (0,1):centers.setdefault((k,t),{})[u]=final[j]
for j,(kind,*args) in enumerate(meta):
    p=final[j]
    if kind=='end':
        k,t,u=args[:3]
        if 13<=k<=18:
            # Align the edge of the silver lock with the actual UV break.
            h,row=data['fall'][old_ids[j]]
            a,l=args[3:]
            inside=uvs[j*2+1]>.772
            warped=sculpt_tip(k,h,u,a,l,inside)
            outward=(warped-to_bl(0,18.39,.22)).normalized()
            edge={1:.039,2:.066,3:.009,4:-.004}.get(row,0.)
            # Curl the silver edge with a bias across its width. The dimples
            # on either side continue as grooves above the free tips.
            skew=[.004,-.09,.087,.068,.144,.156][k-13]
            turn=skew*gauss(h-.301,.15)*sin(pi*u)
            roll=-.073*gauss(h-.21,.194)*(1-sin(pi*u))
            if not inside:edge+=roll*sin(pi*u)
            if k in (13,14):turn+=.016*gauss(h-.2,.16)
            if k==13:
                turn+=(.052-.126*u)*gauss(h-.16,.161)
            if k==14:
                turn-=.024*gauss(h-.31,.21)*(1-u)
                turn+=.125*gauss(h-.195,.097)*sin(pi*u)
            if k==15:turn+=.04*gauss(h-.25,.078)*sin(pi*u)
            if k==17:turn+=.075*gauss(h-.31,.083)*sin(pi*u)
            if k==15:turn+=.032*gauss(h-.32,.14)*u
            if k==16:turn+=.062*gauss(h-.21,.18)*(u-.65)
            if k==17:turn+=.059*gauss(h-.295,.148)*(1-u)
            if k==18:turn+=.084*gauss(h-.21,.121)*(1-u)
            warped+=delta(turn,0,0)
            if inside:edge*=1-4*u*(1-u)
            sidekeys[1][j]=warped-p+outward*edge
        if k in ends:
            tip,bow,taper=ends[k]
            q=smooth(.2,1,t)
            middle=p if t>=1 else centers[k,t][0].lerp(centers[k,t][1],.5)
            sidekeys[3][j]=delta(*tip)*q*q+delta(*bow)*sin(pi*q)+(middle-p)*taper*smooth(.27,.78,t)
        elif k in (10,11,12,0,1):
            turn=(1 if k>6 else -1)
            sidekeys[2][j]=delta(.012*turn,.004,.024)*sin(pi*t)
    elif kind=='sideTurn':
        k,t,u=args
        sidekeys[2][j]=delta(-.014,.021,-.028)*sin(pi*t)
    elif kind=='crown' and j in upper_guides and upper_guides[j][0] in (9,10,11,12,13,19,20,0,1,2):
        k,u,v=upper_guides[j][:3]
        normal=(p-to_bl(0,18.5,.2)).normalized()
        sidekeys[2][j]=normal*(-.021*4*u*(1-u)*sin(pi*v))
        soft[j]=.69

# Flood each crown strip from its unique split edge, respecting the full
# outer rail and parting, then include both faces and rim of its free end.
def pairs(line):
    return [tuple(sorted(edge)) for edge in zip(line,line[1:])]
blocked=set()
for panel in panels:
    for line in [*panel['outer'],panel['base']]:blocked.update(pairs(line))
neighbours={}
for face in newfaces:
    if all(i in upper_guides and uvs[2*i+1]<.772 for i in face):
        for e in pairs([*face,face[0]]):neighbours.setdefault(e,[]).append(tuple(face))
for e in blocked:assert len(neighbours.get(e,[]))==2, ("unshared rail",e)
claimed=set()
groups=[]
for k,p in enumerate(panels):
    work=[neighbours[pairs(p["hem"])[0]][0]]
    visited=set()
    while work:
        face=work.pop()
        if face in visited:continue
        visited.add(face)
        for e in pairs([*face,face[0]]):
            if e not in blocked:work+=neighbours[e]
    assert not visited&claimed,('overlap',k)
    claimed.update(visited)
    members={i for f in visited for i in f}
    assert set(p["base"]+p["hem"]).issubset(members),('incomplete',k)
    members.update(i for i,(kind,*args) in enumerate(meta) if kind=='end' and args[0]==k)
    groups.append(sorted(members))
    p["crownFaces"]=len(visited)
assert len(claimed)==len(set(f for a in neighbours.values() for f in a))
print("Panels:",len(groups),"shared parting and root-to-tip borders",len(claimed),"crown faces")


# Rounded banks, anchored into the same vertices across the part. Drive the
# width variation and the envelope of each groove in lock coordinates.
for j,(kind,*args) in enumerate(meta):
    p=final[j]
    if j in upper_guides:
        k,u,t=upper_guides[j][:3]
        if k==-1 or t>=1:continue
        n=(p-to_bl(0,18.49,.22)).normalized()
        # Ease out before the two transverse rear folds. Keep the ends fixed.
        scale=1-smooth(.22,1.32,p.y)
        side=.44+.56*scale
        crest=sin(pi*u)**.88*(1+.27*cos(pi*u)*sin(1.24*k))
        depth=[.012,.032,.059,.016,.027,.027,.023,.042,-.033,.009,-.031,.043,-.014,-.012,-.046,-.048,-.036,-.047,-.034,-.004,-.018][k]
        arc=(sin(pi*t)**.81)*side
        seam=smooth(.32,0,t)*smooth(.37,1.3,-p.y)
        sidekeys[0][j]+=n*((-.047+.016*crest)*seam+.044*gauss(t-.19,.135)*scale*(.33+.37*crest)*(1-t))
        sidekeys[1][j]+=n*arc*(depth*crest-.006)
        soft[j]=.59+.09*(1-scale)
# Direct the two edges of each temple section independently. The hind edge
# turns forward and the leading edge narrows to a tangent along the cheek.
side_bends={
 0:([(-1.49,18.05,.027),(-1.315,17.72,-.058),(-1.154,17.583,.588),(-1.064,17.371,.99)],
    [(-1.41,18.02,.77),(-1.28,17.72,.85),(-1.131,17.641,.979),(-1.04,17.316,1.061)],(-1.026,17.074,.92)),
 1:([(-1.45,18.02,.52),(-1.30,17.83,.59),(-1.17,17.61,.82),(-.966,17.51,.993)],
    [(-1.24,18.34,1.235),(-1.153,17.807,1.127),(-1.032,17.51,1.136),(-.924,17.51,1.127)],(-.756,17.431,1.363)),
 2:([(-1.24,18.333,1.046),(-1.12,17.88,.931),(-1.006,17.61,1.152),(-.872,17.58,1.288)],
    [(-.822,18.48,1.623),(-.983,17.996,1.355),(-.857,17.697,1.25),(-.756,17.57,1.35)],(-.721,17.655,1.497)),
 3:([(-.949,18.53,1.531),(-1.175,18.0,1.28),(-.852,17.55,1.395)],
    [(-.46,18.651,1.861),(-.496,17.961,1.91),(-.543,17.511,1.735)],(-.792,17.706,1.526)),
 19:([(-1.17,17.99,-.783),(-1.078,17.53,-.633),(-1.14,17.29,-.396)],
     [(-1.379,17.92,-.187),(-1.232,17.56,.172),(-1.189,17.319,.09)],(-1.076,17.05,.005)),
 20:([(-1.495,17.763,-.635),(-1.281,17.389,-.156),(-1.222,17.396,.127)],
     [(-1.487,17.987,.329),(-1.276,17.58,.478),(-1.14,17.435,.26)],(-1.08,17.375,.467)),
}
guides_prev=guides.copy()
for k,v in side_bends.items():guides[k]=v

# A loose side curl and the crest arcing back from the part.
wings={
 0:([(.242,20.028,.792),(.621,20.305,.876),(1.227,20.241,.715),(1.732,19.363,.321),(1.657,18.81,-.014),(1.425,18.836,-.326)],[.023,.084,.123,.117,.062,0]),
 2:([(-1.16,19.105,.534),(-1.535,18.764,.385),(-1.69,18.223,.375),(-1.531,17.933,.137),(-1.369,17.765,-.079)],[.02,.141,.137,.064,0])
}
for j,(kind,*args) in enumerate(meta):
    p=final[j]
    if kind=='end' and args[0] in side_bends:
        k,t,u,a,l=args
        pos=sculpt_tip(k,t,u,a,l,uvs[2*j+1]>.772)
        sidekeys[2][j]=pos-p
    elif kind=='accent' and args[0] in wings:
        k,t,u=args
        path,width=wings[k]
        points=[to_bl(*v) for v in path]
        q=curve(points,t)
        tangent=(curve(points,min(1,t+.001))-curve(points,max(0,t-.001))).normalized()
        n=(q-to_bl(0,18.51,.21)).normalized()
        across=n.cross(tangent).normalized()
        normal=tangent.cross(across).normalized()
        w=curve([Vec((v,0,0)) for v in width],t).x
        r=u*2-1
        if k==0:
            across=delta(0,.38,.96).lerp(delta(.8,.12,.29),smooth(.35,1,t)).normalized()
            normal=across.cross(tangent).normalized()
        q+=w*(across*r+normal*(.33*(1-r*r)+.19*r*sin(pi*t)))
        sidekeys[2][j]=q-p
guides=guides_prev
for j,(kind,*args) in enumerate(meta):
    if kind!='end':continue
    k,t,u=args[:3]
    if k==4:
        sidekeys[2][j]+=delta(-.057,.006,-.365)*smooth(.52,1,t)
    if k==3:
        sidekeys[2][j]+=delta(.019,.005,-.18)*smooth(.06,.7,t)
    if k in (15,16,17,18):
        # Follow the nape towards the collar and flick the chestnut tips back.
        sidekeys[3][j]+=delta(0,0,[-.002,-.176,-.166,-.076][k-15])*smooth(.59,1,t)



# Extrude two turned tips out of the parent strips. Cut a single transverse
# row of faces and replace it with a closed taper. Every border edge in the
# old surface receives one new face. Only the UVs split at these attachments.
def split_tip(k, accent, cuts, A, B, tip, count, joint):
    lines=locks[k]['lines']
    front=[source_map[line[i]] for i,line in zip(cuts,lines)]
    under=[source_map[line[i+1]] for i,line in zip(cuts,lines)]
    width=len(front)-1
    window=set(front+under)
    removed=[f for f in newfaces if set(f)<=window]
    assert len(removed)==2*width,(k,len(removed),front,under)
    newfaces[:]=[f for f in newfaces if f not in removed]
    # Keep the two rolls tied into the same sculpt controls as their roots.
    def emit(p,u,t,lining,src=None):
        if src is not None and not lining:
            return src
        w=smooth(.28,1,t)*.58
        uv=((521+494*t)/1024,(870+54*(accent//2)+33*u)/1024)
        if lining:uv=(uv[0],(862+54*(accent//2)+6*u)/1024)
        if not lining:
            # Continue the parent's UV gradient right across the weld.
            ix=round(width*u)
            tail=panels[k]["hem"][ix]
            uv=[uvs[2*front[ix]+z]*(1-.93*t)+uvs[2*tail+z]*.93*t for z in range(2)]
        zone=['return' if lining else 'accent',accent,t,u]
        j=insert(p,uv,zone,[1-w,w,0,0],[0,joint,0,0],-.37 if lining else .32)
        if src is not None:
            for i in range(4):sidekeys[i][j]=sidekeys[i][src].copy()
        groups[k].append(j)
        return j
    def point(a,b,u,t,inside):
        # The far surface narrows to both edges and is tucked under the lip.
        pos=final[a].lerp(final[b],float(inside))
        ctrl=[pos]+[to_bl(*v).lerp(to_bl(*w),u) for v,w in zip(A,B)]+[to_bl(*tip)]
        p=curve(ctrl,t)
        spread=(p-to_bl(0,18.45,.18)).normalized()
        p+=spread*(sin(pi*t)**.86)*(4*u*(1-u))*(-.045 if inside else .079)
        return p
    outer0=[emit(final[i],ix/width,0,False,i) for ix,i in enumerate(front)]
    inner0=[emit(final[i],ix/width,0,True,i) for ix,i in enumerate(under)]
    start=len(newfaces)
    def face(a,b,c):
        if a!=b and b!=c and c!=a:newfaces.append((a,b,c))
    for j in range(1,count+1):
        t=j/count
        top=[];inside=[]
        for ix,(a,b) in enumerate(zip(front,under)):
            u=ix/width
            if j==count:
                if not top:
                    top.append(emit(to_bl(*tip),.5,1,False))
                    inside.append(emit(to_bl(*tip),.5,1,True))
                else:top.append(top[0]);inside.append(inside[0])
                continue
            p=point(a,b,u,t,False)
            q=point(a,b,u,t,True)
            if ix==0 or ix==width:p=q=p.lerp(q,.52)
            one=emit(p,u,t,False)
            two=emit(q,u,t,True)
            for key in sidekeys:
                if ix in (0,width):
                    key[one]=key[two]=(key[a]+key[b])*.5*(1-t)**3
                else:
                    key[one]=key[a]*(1-t)**3
                    key[two]=key[b]*(1-t)**3
            top.append(one);inside.append(two)
        if j==1:
            face(outer0[0],inner0[0],top[0])
            face(outer0[-1],top[-1],inner0[-1])
        for x in range(width):
            face(outer0[x],top[x],outer0[x+1])
            face(top[x],top[x+1],outer0[x+1])
            face(inner0[x],inner0[x+1],inside[x])
            face(inside[x],inner0[x+1],inside[x+1])
        outer0,inner0=top,inside
    panels[k]['branch']=dict(roots=[front,under],parent=k,accent=accent,faces=len(newfaces)-start)
    panels[k]['crownFaces']-=len(removed)
split_tip(1,1,[6,5,4,4,4],
 [(-1.018,19.504,.969),(-1.143,19.061,1.033),(-1.299,19.10,.925)],
 [(-.886,19.521,1.50),(-1.092,19.038,1.557),(-1.275,18.975,1.151)],
 (-1.429,19.319,.749),12,data["wingJoints"][1])
split_tip(0,3,[7,7,7,7],
 [(-1.414,18.932,.242),(-1.498,18.709,.046),(-1.642,18.67,-.169)],
 [(-1.36,18.979,1.01),(-1.515,18.427,.786),(-1.579,18.447,.182)],
 (-1.792,18.848,-.357),11,data["wingJoints"][3])


split_tip(20,5,[6,6,6,6],
 [(-1.21,19.55,-.033),(-1.25,19.489,-.24),(-1.23,19.48,-.49)],
 [(-1.387,19.442,.336),(-1.345,19.306,-.016),(-1.309,19.359,-.334)],
 (-1.36,19.56,-.681),8,data["wingJoints"][3])

# Store an editable version on the very same topology as the game GLB.
bpy.data.objects.remove(obj,do_unlink=True)
mesh=bpy.data.meshes.new("Embun 2.6 • Alur lipatan")
mesh.from_pydata(final,[],newfaces)
mesh.update()
assert len(mesh.polygons)==len(newfaces)
obj=bpy.data.objects.new("Embun 2.6 • Bentuk",mesh)
bpy.context.scene.collection.objects.link(obj)
bpy.context.view_layer.objects.active=obj
obj.select_set(True)
uv=mesh.uv_layers.new(name="Atlas")
for loop in mesh.loops:
    j=loop.vertex_index*2
    uv.data[loop.index].uv=uvs[j],1-uvs[j+1]
obj["panels_json"]=json.dumps(groups)
obj.shape_key_add(name="Embun 2.4",from_mix=False)
for n,key in zip(('01  Belahan atas','02  Alur helai','03  Lengkung samping','04  Ujung tengkuk'),sidekeys):
    sk=layer(n)
    for i,p in enumerate(final):sk.data[i].co=p+key[i]
bpy.context.view_layer.update()
m=obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
coords=[]
for vertex in m.vertices:
    x,y,z=vertex.co
    coords.extend((x,z,-y))
print('Blender 2.6:',len(final),'vertices',len(newfaces),'triangles,',len(railinfo),'folds')
if os.getenv('EMBUN_SAVE_CAGE'):
    bpy.context.preferences.filepaths.file_preview_type='NONE'
    bpy.ops.wm.save_as_mainfile(filepath=str(Path(os.environ['EMBUN_SAVE_CAGE']).resolve()),check_existing=False)
payload=dict(position=coords,indices=[v for t in newfaces for v in t],uv=uvs,weights=weight,joints=joint,soft=soft,regions=meta,guideData=upper_guides,folds=railinfo,panels=panels,groups=groups)
dst.write_text(json.dumps(payload))

