"""Run Blender -b -t 4 -P art/world/gbk.py -- /tmp, then gltf-transform meshopt
on each GLB with --quantize-position 16 into public/assets/world.
"""
from math import sin, cos, tau, hypot, pi
from pathlib import Path
import sys

import bpy

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).parent))
from venue_landmarks import Mesh


# Game units. The oval surrounds a 32 x 50 m pitch, centred 4 m north of reception.
def bowl(a, r, h):
    return (35+r)*sin(a), h, (53+r)*cos(a)-4


def panel(m, a, b, r, y, R, Y, color, bottom=.74, top=1):
    m.add([bowl(a,r,y), bowl(b,r,y), bowl(b,R,Y), bowl(a,R,Y)],
          [(0,1,2,3)], color, [bottom,bottom,top,top])


def track(m):
    # Two straights and semicircular bends; no elliptical lane distortion.
    def lane(r, y):
        n = 32 if m.low else 64
        return [(r*sin(a), y, s*14.4+r*cos(a)-4)
                for s in (1,-1) for i in range(n+1) for a in (pi*(i/n+(1-s)/2-.5),)]

    def band(r, R, y, color):
        a, b = lane(r,y), lane(R,y)
        n = len(a)
        m.add(a+b, [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)], color)

    m.block(0,-.17,-4,102,.33,131,'737f83')
    grass = lane(22.8,.009)
    m.add(grass, [list(range(len(grass)))], '306b45')
    band(22.8,30.25,.010,'9d4036')
    band(30.25,30.45,.012,'d9ddd2')
    band(30.45,30.6,.012,'47525b')
    for i in range(9):
        r = 22.8 + .89*i
        band(r-.024,r+.024,.021,'fff6e9')
        if i == 8:
            continue
        for s in (-1,1):
            m.block(s*(r+.445),.022,-18.4,.89,.008,.07,'fff9e9')
            m.block(s*(r+.445),.022,8.6,.89,.008,.07,'fff9e9')
            m.block(s*(r+.445),.022,6-i*1.63,.89,.008,.055,'fff9e9')
            m.block(s*(r+.445),.023,5.8-i*1.63,.12,.008,.26,'f3c54a')
            for j in range(4):
                m.block(s*(r+.12),.022,-15+j*5,.19,.008,.07,'a8dbde')
    # Split start marks on the curves.
    for i in range(8):
        for s in (-1,1):
            a = .115*i
            r = 22.8+i*.89
            m.add([(s*R*cos(t),.023,s*(14.4+R*sin(t))-4)
                   for R,t in [(r,a),(r+.89,a),(r+.89,a+.0026),(r,a+.0026)]],
                  [(0,1,2,3)],'fff6e9')


def pitch(m):
    white = 'fffbe9'

    def arc(x, z, r, start, end, width=.08):
        n = 16 if r < 1 else 48
        points = [(x+R*sin(t),.072,z+R*cos(t)) for i in range(n+1)
                  for t in (start+(end-start)*i/n,) for R in (r,r+width)]
        m.add(points, [(i,i+1,i+3,i+2) for i in range(0,2*n,2)], white)

    arc(0,-4,4,0,tau,.12)
    arc(0,-4,.01,0,tau,.14)
    for s in (-1,1):
        z = s*25-4
        # Goal area, penalty spot and arc.
        m.block(0,.06,z-s*2.65,11,.012,.084,white)
        arc(0,z-s*5.25,.01,0,tau,.13)
        t = pi if s == 1 else 0
        arc(0,z-s*5.25,4,t-1.115,t+1.115)
        for k in (-1,1):
            m.block(k*5.5,.06,z-s*1.325,.084,.012,2.65,white)
            t = (pi if s == 1 else 0) + s*k*pi/4
            arc(k*16,z,.54,t-pi/4,t+pi/4)
            m.pipe([(k*16,.05,z),(k*16,1.29,z)],.025,'fff2bd',5)
            m.add([(k*16,1.29,z),(k*16.52,1.17,z+.1),(k*16,.96,z)],[(0,1,2)],'e31d36')
        # White mesh wraps round the back stays and the full width of the crossbar.
        m.block(0,2.55,z+s*1.6,8.04,.05,.05,white)
        for i in range(33):
            x = -4+i*.25
            m.block(x,1.3,z+s*1.6,.024,2.5,.024,white)
            m.block(x,2.55,z+s*.8,.024,.024,1.6,white)
        for j in range(11):
            y = .05+j*.25
            m.block(0,y,z+s*1.6,8,.024,.024,white)
            for k in (-1,1):
                m.block(k*4,y,z+s*.8,.024,.024,1.6,white)
        for j in range(1,6):
            m.block(0,2.55,z+s*j*.267,8,.024,.024,white)
            for k in (-1,1):
                m.block(k*4,1.3,z+s*j*.267,.024,2.5,.024,white)


def terrace(m, upper):
    sectors, rows = (48,17) if upper else (36,20)
    step, rise = (.62,.36) if upper else (.57,.287)
    depth, base = (10.2,9.35) if upper else (0,1.15)
    for i in range(sectors):
        mid = tau*(i+.5)/sectors
        a, b = mid-pi/sectors, mid+pi/sectors
        arc = hypot(35*cos(mid),53*sin(mid))
        stairs = .49/(arc+depth)
        for j in range(rows):
            r, y = depth+j*step, base+j*rise
            # Concrete treads continue up the aisles, separated by folded seats.
            portal = i%2 == 0 and 4 <= j < 10
            left = a + (1.42/(arc+r) if portal else 0)
            right = b - (1.42/(arc+r) if i%2 and 4 <= j < 10 else 0)
            panel(m,left,right,r,y-rise,r,y,'9d9fa0')
            panel(m,left,right,r,y,r+step,y,'c4c4bc')
            if portal:
                w = 1.42/(arc+r)
                panel(m,a-w,a+w,r,y-rise,r,y,'15242e')
                panel(m,a-w,a+w,r,y,r+step,y,'1c2a32')
                if j == 9:
                    panel(m,a-w,a+w,r-.01,y-.12,r-.01,y+.11,'f7f6ed')
            l, u = max(left,a+stairs), min(right,b-stairs)
            count = max(1, round((u-l)*(arc+r)/(.99 if m.low else .52)))
            gap = (u-l)/count
            for k in range(count):
                t = l + (k+.5)*gap
                # Rippling Merah Putih blocks across both tiers.
                wave = j/rows + .115*sin(8*t+upper*1.4) + .06*sin(16*t) + m.rng.uniform(-.065,.065)
                if wave > .46:
                    color = m.rng.choice(('b71629','d42330','bc1826','e33637'))
                elif wave > .35:
                    color = m.rng.choice(('a3aab0','d9d9d7','cf2530'))
                else:
                    color = m.rng.choice(('f2efdf','deded8','ececea','bfc2c3'))
                shade = (.58 if upper else .89) * (1-.49*(j/rows)**4)
                w = gap*.455
                if m.low:
                    panel(m,t-w,t+w,r+.08,y+.06,r+.46,y+.5,color,shade*.39,shade)
                else:
                    # A shaded seat pan and a moulded, tapered backrest.
                    m.add([bowl(t-w,r+.045,y+.175),bowl(t+w,r+.045,y+.175),
                           bowl(t+w,r+.415,y+.15),bowl(t-w,r+.415,y+.15),
                           bowl(t+w*.89,r+.495,y+.48),bowl(t-w*.89,r+.495,y+.48)],
                          [(0,1,2,3),(3,2,4,5)],color,
                          [shade,shade,shade*.34,shade*.34,shade*1.15,shade*1.15])
        if i%2 == 0:
            # Rails along both sides of the opening.
            for s in (-1,1):
                t = a+s*1.43/(arc+depth+4)
                m.pipe([bowl(t,depth+step*j,base+rise*j+dy)
                        for j,dy in [(4,0),(4,.66),(10,.66),(10,0)]],.049,'e4e5de',4)


def facade(m):
    for i in range(144):
        a, b = tau*i/144, tau*(i+1)/144
        panel(m,a,b,0,0,0,1.14,'586471')
        panel(m,a,b,-.03,1.06,-.03,1.17,'e4e6df')
        # A continuous recessed concourse, with a glazed press box on the west.
        vip = 97 <= i < 119
        panel(m,a,b,11.55,6.65,11.55,9.6,'1c303d' if not vip else '517887')
        panel(m,a,b,11.55,8.66,10.04,8.66,'55616c')
        panel(m,a,b,10.04,8.66,10.04,9.39,'b20f23' if not vip else '354957')
        panel(m,a,b,10.02,9.32,10.02,9.46,'e8e9e3')
        panel(m,a,b,10.07,9.5,10.07,9.56,'bdc9cc')
        panel(m,a,b,20.7,15,20.7,16.25,'414f57')
        for y in (16.32,16.67):
            panel(m,a,b,20.7,y,20.7,y+.065,'788590')
        m.pipe([bowl(a,11.36,6.83),bowl(a,11.36,8.68)],.074,'c6cacf',4)
        if vip or i%4 == 0:
            panel(m,a+.003,b-.003,11.43,8.28,11.43,8.37,'fff5d0')
        # Field-side perimeter boards, leaving the exit and information desk clear.
        if 5 <= i < 139:
            panel(m,a+.0007,b-.0007,-1.1,.05,-.99,.86,
                  ('152d47','c62433','233b59','dfe5e4')[(i//4)%4])
            panel(m,a,b,-.99,.86,-.81,.86,'53606c')
    for s in (-1,1):
        m.block(0,12.95,s*59.6-4,14.6,5.66,.55,'26333d')
        m.block(0,12.95,s*59.27-4,14.04,5.12,.19,'0c2135')
        m.block(0,15.36,s*59.14-4,13.84,.16,.1,'dc2431')
        for x in (-5,5):
            m.block(x,17.9,s*59.8-4,.22,5.35,.25,'445465')


def canopy(m):
    steel, rim = '667988', 'dae1e4'
    n = 72
    for i in range(n):
        a, b = i*tau/n, (i+1)*tau/n
        c = (a+b)*.5
        # Cantilevered oval roof and continuous inner compression ring.
        for start, end in [(a,c),(c,b)]:
            panel(m,start,end,-8,21.4,23,22.55,'d0d7da' if i%2 else 'bbc5cb',.84,.48)
            panel(m,start,end,-8,21.36,-8,21.75,rim)
            panel(m,start,end,-8,19.46,-8,19.78,steel)
            panel(m,start,end,22.5,20,22.5,22.54,'8a969d')
            for r in (-7.97, .3, 9, 18):
                y = 21.31+(r+8)*.037
                panel(m,start,end,r,y-.21,r,y,'667481')
        if i%3 == 0:
            m.pipe([bowl(a,21.7,13.9),bowl(a,21.7,22.5)],.46,'c1c9cc',6)
            m.pipe([bowl(a,21.7,16.2),bowl(a,17.4,21.9)],.23,steel,5)
        if not m.low:
            # Circumferential bracing between the radial trusses.
            for r in (1,12):
                m.pipe([bowl(a,r,19.68),bowl(c,r,21.12+(r+8)*.037),bowl(b,r,19.68)],.064,steel,4)
                m.pipe([bowl(a,r,19.68),bowl(b,r,19.68)],.082,steel,4)
        # Exposed triangular steel lattice.
        if not m.low or i%2 == 0:
            m.pipe([bowl(a,-8,19.57),bowl(a,21.8,19.87)],.12,steel,4)
            m.pipe([bowl(a,-8+2.46*j,19.58+.025*j if j%2==0 else 21.25+.09*j)
                    for j in range(13)],.085,'7f919e',4)
        m.pipe([bowl(a,-8,19.6),bowl(c,-8,21.4),bowl(b,-8,19.6)],.075,steel,4)
        if i%3 != 1:
            panel(m,a+.003,b-.003,-8.01,19.81,-8.01,20.72,'26313a')
            for j in range(5):
                l = a+.005+j*(b-a-.01)/5
                for y in (19.91,20.31):
                    panel(m,l,l+(b-a-.01)/5-.0016,-8.05,y,-8.05,y+.305,'ffffff',1,1)


def build(out):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for low in (True,False):
        m = Mesh(low)
        track(m)
        pitch(m)
        facade(m)
        terrace(m,False)
        terrace(m,True)
        canopy(m)
        obj = m.export('gbk-interior'+('-lite' if low else ''),out)
        obj.hide_set(low)
        obj.hide_render = low
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'GBK.blend'),compress=True)


if __name__ == '__main__':
    build(Path(sys.argv[-1]))
