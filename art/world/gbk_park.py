"""Blender -b --factory-startup -P art/world/gbk_park.py -- /tmp/gbk
Run gltf-transform meshopt --level high --quantize-position 16 for each export.
The standalone main stadium and its playable interior are separate assets.
"""
import json
from math import cos, pi, sin, tau
from pathlib import Path
import subprocess
import sys

import bpy

sys.dont_write_bytecode = True
here = Path(__file__).parent.resolve()
sys.path.insert(0, str(here))
from venue_landmarks import Mesh

layout = json.loads(subprocess.check_output([
    "node", "--input-type=module", "-e",
    "import * as p from './src/game/world/gbk-layout.ts';console.log(JSON.stringify(p))"
], cwd=here.parent.parent))
white, stone, metal, dark = "fff9e8", "c4bdaf", "596c73", "20343e"
grass, clay, aqua, gold = "508f50", "b7553e", "168d9a", "efa846"


def band(m, x, z, rx, rz, width, y, color, start=0, end=tau):
    n = 48 if m.low else 96
    ring = []
    for i in range(n + 1):
        a = start + (end - start) * i / n
        for pad in [-width/2, width/2]:
            ring.append((x+(rx+pad)*sin(a), y, z+(rz+pad)*cos(a)))
    m.add(ring, [(i, i+1, i+3, i+2) for i in range(0, n*2, 2)], color)


def pitch(m, x, z, w, d, tint, soccer=False):
    b = m.block
    b(x, -.024, z, w, .054, d, tint)
    if soccer:
        for i in range(0, 12, 2):
            b(x, .004, z + (i-5.5)*d/12, w, .004, d/12, "5b9a56")
    a, c = w/2-1, d/2-1
    b(x,.014,z,2*a,.012,.09,white)
    band(m,x,z,w*.13,w*.13,.1,.025,white)
    for s in [-1, 1]:
        b(x+s*a,.014,z,.1,.012,c*2,white)
        b(x,.014,z+s*c,2*a,.012,.1,white)
        b(x,.014,z+s*c*.71,w*.53,.012,.1,white)
        for q in [-1,1]:
            b(x+q*w*.265,.014,z+s*c*.855,.1,.012,c*.29,white)
        if soccer:
            goal = min(3.4, w*.15)
            for q in [-1,1]:
                b(x+q*goal,1,z+s*c,.11,2,.11,white)
            b(x,2,z+s*c,2*goal,.11,.11,white)


def field(m, kind, x, z, w, d):
    b = m.block
    if kind in ["baseball", "softball"]:
        b(x,-.02,z,w,.05,d,"568b52")
        band(m,x,z+d*.37,w*.62,w*.62,w*.12,.045,clay,pi-.87,pi+.87)
        for i in range(4):
            a = i*pi/2
            b(x+w*.24*sin(a),.022,z+d*.1+d*.24*cos(a),.7,.05,.7,white)
        b(x,.021,z+d*.1,1.4,.04,1.4,clay)
        m.pipe([(x+w*.24*sin(i*pi/2),.045,z+d*.1+d*.24*cos(i*pi/2)) for i in range(5)],.1,white,4)
    elif kind == "panahan":
        b(x,-.02,z,w,.05,d,"76ac50")
        for i in range(-2,3):
            b(x+i*4,.018,z,.08,.01,d,white)
            b(x+i*4,.8,z-12,.09,1.6,.12,dark)
            for j,c in enumerate([white,dark,"3f96cc","cb493d",gold]):
                r = .72-j*.14
                m.oval(x+i*4,1.55,z-12+j*.05,r,.08+r*.92,.08,c)
    else:
        pitch(m,x,z,w,d,{"hoki":"306cab","voli":"e1ba80","basket":"b5704c"}.get(kind,grass),len(kind)==1)
        if kind == "voli":
            for s in [-1,1]:
                b(x+s*6,1.2,z,.09,2.4,.09,dark)
            b(x,2.35,z,12,.1,.07,white)
            for i in range(7):
                b(x,1.45+i*.13,z,12,.015,.02,metal)
        if kind == "basket":
            for s in [-1,1]:
                b(x,1.6,z+s*9,.17,3.2,.17,dark)
                b(x,3.3,z+s*8.8,2,1.3,.1,white)
                band(m,x,z+s*8.3,.45,.45,.07,3,"d9542a")
    if not m.low:
        for side in [-1,1]:
            for i in range(7):
                b(x+side*w/2,1.12,z+d*(i/6-.5),.06,2.24,.06,metal)
            for y in [.24,1.1,2.2]:
                b(x+side*w/2,y,z,.04,.045,d,metal)


def park(m):
    b = m.block
    g = layout["GBK"]
    X, Z = g["x"], g["z"]
    # Stone plaza, continuous red running lane and fine lane paint.
    for lo, hi, tint in [(-4.3,.15,"ccbea6"),(.15,.26,white),(.26,1.76,"be654c"),
                         (1.76,1.84,white),(1.84,3.34,"be654c"),(3.34,3.45,white),(3.45,4.3,"ccbea6")]:
        offset = (lo+hi)/2
        band(m,X,Z,g["rx"]+offset,g["rz"]+offset,hi-lo,.044,tint)
    for i,(x,z,w,d) in enumerate(layout["GBK_WALKS"]):
        b(x,-.014+i*.0004,z,w,.044,d,"c9bda9")
    for spec in layout["GBK_FIELDS"]:
        field(m,*spec)
    for i in range(12):
        x = X + (i-5.5)*1.12
        b(x,.012,-287,.52,.02,3.5,white)
    for x,z,w,label in [(X,-291,13,"PINTU 1   /   GELORA BUNG KARNO"),
                        (-422,-450,6,"PINTU 10"),(-454,-418,9,"HALL BASKET")]:
        for s in [-1,1]:
            b(x+s*w/2,2.4,z,.68,4.8,.88,stone,.08)
            b(x+s*w/2,1.25,z,1.06,2.5,1.1,"9b4539",.12)
        b(x,4.55,z,w+1.5,1.05,1.48,"932d28",.09)
        b(x,5.14,z,w+2,.15,2.4,white)
        m.label(label,4.55,z+.79,w*.88,white,x)
    # Only the poles are static. GbkPark animates the same cloth as the summit.
    for x,z in layout["GBK_FLAGPOLES"]:
        b(x,3.65,z,.085,7.3,.085,metal)
    # A numbered colonnade follows the oval instead of a rectangular entrance block.
    for i in range(24):
        a = tau*i/24
        x,z = X+38*sin(a),Z+42*cos(a)
        b(x,2.6,z,.64,5.2,.68,stone,.06)
        b(x,1.2,z,.72,2.4,.76,"893b34")
    for s in [-1,1]:
        for i in range(6):
            b(X+s*(1.15+i*1.35),1.06,Z+44,.26,2.12,.9,metal)
    # Tennis is an open fenced court with an east-side ticket booth.
    x,z = layout["GBK_GATES"]["tennis"]["center"]
    b(x,-.02,z,32,.052,24,"337e64")
    b(x-1,.013,z,24,.012,11,"3175a5")
    b(x-1,.54,z,.055,1.03,12,dark)
    b(x-1,1.09,z,.1,.07,12,white)
    b(x-1,.025,z,13,.014,.09,white)
    for side in [-1,1]:
        b(x-1+side*12,.025,z,.1,.014,11,white)
        b(x-1+side*6.5,.025,z,.1,.014,8.3,white)
        for line in [4.15,5.5]:
            b(x-1,.025,z+side*line,24,.014,.1,white)
        for i in range(-16,17,4):
            b(x+i,1.6,z+side*12,.1,3.2,.1,dark)
        for i in range(-12,13,4):
            b(x+side*16,1.6,z+i,.1,3.2,.1,dark)
        for i in range(4 if m.low else 13):
            h = i*(1 if m.low else .26)+.1
            b(x,h,z+side*12,32,.028,.028,metal)
            b(x+side*16,h,z,.028,.028,24,metal)
    b(x+14.5,1.55,z,3.1,3.1,10,"256556")
    b(x+14.5,3.14,z,5,.25,12,white)
    b(x+16.1,1.35,z,.2,2.7,4,dark)
    # Keep the mesh local to the stadium origin for accurate depth quantization.
    m.points = [(x-X, y+Z, h) for x,y,h in m.points]


def terrace(m,x,z,side,rows,length,colors):
    b = m.block
    for j in range(rows):
        h = .63+j*.48
        u = x+side*j*.84
        b(u,h/2,z,.85,h,length,stone)
        if m.low:
            b(u,h+.19,z,.53,.36,length,colors[j%len(colors)])
            continue
        for i in range(int(length/.64)-1):
            if i%16 in [0,1]: continue
            v = z-length/2+.62+i*.64
            tint = colors[(i//9+j//3)%len(colors)]
            b(u,h+.16,v,.53,.17,.55,tint)
            b(u+side*.22,h+.41,v,.12,.48,.55,tint)


def exterior(m,site):
    b = m.block
    k = site["key"]
    depth,span = site["size"]
    a,c = span/2,depth/2
    pool = k=="akuatik"
    if k=="madya":
        b(0,.005,0,span,.02,depth,"788f57")
        for i in range(5):
            band(m,0,0,20+i*.65,12+i*.65,.58,.049,clay)
            band(m,0,0,20.325+i*.65,12.325+i*.65,.07,.049,white)
        b(0,.025,0,29,.02,15,"4c914f")
        band(m,0,0,2.2,2.2,.11,.056,white)
        b(0,.05,0,.1,.01,14,white)
        for side in [-1,1]:
            b(0,.05,side*7,28,.01,.1,white)
            b(side*14,.05,0,.1,.01,14,white)
            b(side*10,.05,0,.1,.01,7,white)
            for end in [-1,1]:
                b(side*12,.05,end*3.5,4,.01,.1,white)
        b(0,2,-17,span-5,4,5,stone)
        b(0,4.2,-15,span-4,.3,8,white)
        b(0,2,c-2.5,span,4,5,stone)
        b(0,5,c-3,span+1,.42,9,white)
        for v in range(5):
            b(0,.66+v*.55,13+v*.63,span-2,.5,.68,"b84b40")
    else:
        b(0,4.5,0,span-1,9,depth-1,"417a86" if pool else "434e5c",.35)
        for y in [1,4,8.6]:
            b(0,y,0,span,.48,depth,white,.12)
        if pool:
            # Vault, daylight strips and raised standing seams.
            def roof(i):
                x = (a+1)*(i/12-1)
                return x, 9.32+4.4*(1-(x/(a+1))**2)
            for i in range(24):
                ends = [roof(i),roof(i+1)]
                tint = "608a9d" if i in (6,7,16,17) else "d7e5e6"
                m.loft([[(x,y,z) for z,y in [(c+1,h),(-c-1,h),(-c-1,8.9),(c+1,8.9)]]
                        for x,h in ends],tint)
                x,h = ends[0]
                m.pipe([(x,h,-c-1),(x,h,c+1)],.075,white,6)
        else:
            # A hipped canopy with raised ribs around a glazed clerestory.
            def rim(y,inset):
                return [(sx*(a-inset),y,sz*(c-inset))
                        for sx,sz in [(1,1),(1,-1),(-1,-1),(-1,1)]]
            eaves, upper = rim(9.35,-1.2),rim(13.25,9)
            m.loft([rim(8.95,-1.2),eaves,upper],"e0dbd0",[.7,1,1])
            b(0,13.61,0,span-18,.72,depth-18,"446576")
            b(0,14.04,0,span-17,.21,depth-17,"b8c7cb",.06)
            for side in range(4):
                for i in range(12):
                    def rib(ring):
                        p,q = ring[side],ring[(side+1)%4]
                        return tuple(u+(v-u)*i/12 for u,v in zip(p,q))
                    m.pipe([rib(eaves),rib(upper)],.07,white,5)
        for side in [-1,1]:
            for i in range(-int(a)+1,int(a),2):
                b(i,4.7,side*c,.3,9.3,.51,white)
            for i in range(-int(c)+1,int(c),2):
                b(side*a,4.7,i,.5,9.3,.32,white)
        if not pool:
            for i in range(-18,19,3):
                m.pipe([(i,4,c+.38),(i+1.5,8.6,c+.38),(i+3,4,c+.38)],.14,"c48c64",6)
    accent = aqua if pool else "923632"
    b(0,1.6,c,9,3.2,.82,dark)
    for i in range(-4,5):
        b(i,1.52,c+.43,.08,3.04,.1,white)
    b(0,3.86,c+.45,18,1.48,1.6,accent,.1)
    b(0,4.65,c+.62,19,.18,3.6,white)
    m.label({"madya":"STADION MADYA","istora":"ISTORA SENAYAN","akuatik":"STADION AKUATIK"}[k],3.88,c+1.27,14,white)


def arena(m, site):
    b = m.block
    k = site["key"]
    a, c = site["width"]/2, site["depth"]/2
    pool, open_air = k=="akuatik", k=="madya"
    accent = "188da4" if pool else "ad332d"
    b(0,-.12,0,2*a,.24,2*c,"e0d6c1" if pool else "b6ada0")
    for s in [-1,1]:
        terrace(m,s*(a-10),0,s,12,2*c-18,[accent, "547d9e" if pool else "d64435",white,accent])
        b(s*a,4,0,.45,8,c*2,stone)
        b(0,2.3,s*c,2*a,4.6,.48,stone)
        # Raked concrete overhangs, clerestory glazing and steel roof trusses.
        for j in range(0,int(c*2),6):
            z = j-c+1
            b(s*(a-.45),6.4,z,.55,12.8,.55,white)
            m.pipe([(s*a,7,z),(s*(a-10),12.5,z)],.14,metal)
            b(s*(a-7),12.52,z,14,.3,.25,metal)
            b(s*(a-12),12.19,z,2,.16,.6,white)
        b(s*(a-6.5),12.8,0,14,.3,c*2,"d5dadd")
        if not open_air:
            b(s*a,10.5,0,.3,5,c*2,"395462")
            b(0,8.7,s*c,a*2,8.3,.46,"25404c")
            for y,tint in [(5,white),(5.32,accent),(11,stone)]:
                b(0,y,s*(c-.3),2*a,.23,.19,tint)
    if not open_air:
        b(0,15,0,2*a,.35,2*c,"657381")
        for side in [-1,1]:
            b(side*a,14,0,.5,2,2*c,metal)
            b(0,14,side*c,2*a,2,.5,metal)
        for i in range(0,int(c*2),6):
            z = i-c+1
            for y in [12.8,14.7]:
                b(0,y,z,2*a,.22,.25,stone)
            for j in range(-14,14):
                m.pipe([(j*2,12.8+(j%2)*1.9,z),((j+1)*2,12.8+((j+1)%2)*1.9,z)],.075,white,4)
            for x in [-10,0,10]:
                b(x,12.55,z,3.2,.13,.56,white)
    b(0,7,-c+.5,22,4.5,.5,dark,.1)
    b(0,5,-c+.8,22,.23,.09,accent)
    m.label(site["label"].upper(),7.1,-c+.79,18,white)
    b(0,1.95,c-.3,6,3.9,.24,dark)
    b(0,3.65,c-.5,6,.71,.25,"1b744b")
    first = len(m.points)
    m.label("KELUAR",3.67,0,2.4,white)
    m.points[first:] = [(-x,-c+.64-y,h) for x,y,h in m.points[first:]]
    if open_air:
        for s in [-1,1]:
            b(s*8,3,-c+.5,.26,6,.28,metal)
    if pool:
        b(0,.004,0,25,.012,50,"277999")
        for s in [-1,1]:
            b(s*12.65,.065,0,.3,.14,50,white)
            b(0,.065,s*25.15,25.6,.14,.3,white)
        for i in range(10):
            x = -11.25+i*2.5
            for s in [-1,1]:
                b(x,.35,s*25.58,.57,.7,.57,white)
                b(x,.74,s*25.58,.72,.12,.78,"3965a9")
        for i in range(11):
            x = -12.5+i*2.5
            for j in range(-25,25):
                tint = "e05030" if abs(j+.5)>20 else ("185c99" if i%3==0 else "f7cf4d")
                b(x,.08,j+.5,.14,.14,.96,tint,.032)
    elif open_air:
        b(0,.002,0,51,.01,96,"53944d")
        for j in range(7):
            band(m,0,0,17.5+j*1.02,40+j*1.02,1.05,.014,clay)
            band(m,0,0,17+j*1.02,39.5+j*1.02,.065,.018,white)
        pitch(m,0,0,25,54,grass,True)
        for x in [-27,27]:
            for z in [-42,42]:
                b(x,10,z,.23,20,.23,metal)
                b(x,19,z,4,2.5,.3,dark)
                for i in range(5):
                    for j in range(3):
                        b(x-1.5+i*.75,18.25+j*.75,z-.22*(1 if z>0 else -1),.57,.55,.2,white)
    else:
        # Exhibition floor, no playable net or sport logic.
        for i in range(48):
            b(i*.56-13.16,.016,0,.56,.032,40,["c68d54","ce965e","cc925b"][i%3])
        for s in [-1,1]:
            b(s*12.5,.042,0,.08,.01,38,white)
            b(0,.042,s*19,25,.01,.08,white)
        band(m,0,0,5,5,.17,.053,white)


out = Path(sys.argv[-1])
out.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
assets = [("park",park,None)]
for site in layout["GBK_ARENAS"]:
    assets.extend([(site["key"],exterior,site),(site["key"]+"-inside",arena,site)])
for idx,(key,build,site) in enumerate(assets):
    for low in (True,False):
        mesh = Mesh(low)
        if site:
            build(mesh,site)
        else:
            build(mesh)
        obj = mesh.export("gbk-"+key+("-lite" if low else ""),out)
        if build == exterior:
            obj.location = (site["marker"][0]-layout["GBK"]["x"], layout["GBK"]["z"]-site["marker"][1], 0)
            obj.rotation_euler.z = site["yaw"]
        elif build == arena:
            obj.location = (idx*100,0,0)
        obj.hide_set(low)
        obj.hide_render = low
bpy.ops.wm.save_as_mainfile(filepath=str(here/"GBK-Park.blend"),compress=True)
