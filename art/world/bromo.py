"""Run build(Path('/tmp/bromo-dem')) in an isolated Blender MCP scene after bromo_dem.py."""
from pathlib import Path
from math import sin, cos, tau
import sys
import bpy
import numpy as np

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).parent))
from venue_landmarks import Mesh

rubber, coal, chrome, cream, paint = '171a1d','33383d','b5c0bf','fff1d3','df5526'


def jeep_top(m,kind):
    """Roofs that fit the Rubicon from rubicon.py. The game repaints `paint`."""
    b=m.block; canvas='3d3b31'; c=canvas if kind == 'soft' else paint if kind == 'hard' else coal
    b(0,2.03,-.82,1.62,.09,2.8,c,.04)
    if kind == 'rack':
        for s in (-1,1):
            b(s*.76,2.22,-.82,.045,.05,2.7,coal)
            for z in (-2.1,-.82,.46): b(s*.76,2.14,z,.045,.18,.045,coal)
        for z in (-2.14,.5): b(0,2.22,z,1.56,.05,.045,coal)
        for x,z,w,h,d,k in ((-.35,-1.55,.7,.34,.75,'35684a'),(.4,-1.5,.6,.3,.9,'b5402f'),(0,-.6,1.2,.26,.6,'3c4f78'),(.1,.1,1,.22,.5,'c79a44')):
            b(x,2.09+h/2,z,w,h,d,k,.07)
        return
    for s in (-1,1):
        b(s*.79,1.66,-1.78,.05,.72,.86,c,.02); b(s*.82,1.72,-1.78,.02,.4,.58,'1d282d')
    b(0,1.66,-2.2,1.6,.72,.05,c,.02); b(0,1.72,-2.235,1.16,.42,.02,'1d282d')


def roof(m,x,y,z,w,d,h,c):
    m.loft([[(x+a*w*k,y+dy,z+b*d*k) for a,b in [(1,1),(1,-1),(-1,-1),(-1,1)]]
            for k,dy in [(.5,0),(.47,h*.15),(.14,h)]],c,[.57,.96,1.18])


def gable(m,x,y,z,w,d,h,c):
    """Pitched roof with its ridge along x."""
    a,b=w/2,d/2
    m.add([(x-a,y,z+b),(x+a,y,z+b),(x+a,y+h,z),(x-a,y+h,z),(x+a,y,z-b),(x-a,y,z-b)],
          [(0,1,2,3),(4,5,3,2),(1,4,2),(5,0,3),(1,0,5,4)],c,[.8,.8,1.2,1.2,.8,.8])


def poleng(m,x,y,z,w,h,d,n=4,k=4):
    """Black-and-white checked cloth around a post, one quad per square."""
    for (ax,az,bx,bz) in ((-1,1,1,1),(1,1,1,-1),(1,-1,-1,-1),(-1,-1,-1,1)):
        for i in range(n):
            for j in range(k):
                q=[(x+w/2*(ax+(bx-ax)*u),y+h*v,z+d/2*(az+(bz-az)*u))
                   for u,v in ((i/n,j/k),((i+1)/n,j/k),((i+1)/n,(j+1)/k),(i/n,(j+1)/k))]
                m.add(q,[(0,1,2,3)],'f1eee6' if (i+j)%2 else '1c1c1f')


def kori(m,x,z,w,base,door,tiers,tall,lava,ledge):
    """Roofed gate in black andesite: pillars, gold double door, carved Kala and a stepped crown."""
    b=m.block; d=w*.74; top=base+door+1.35
    gold,light,red,carved='dd9f17','f6d564','c2301e','a8683a'
    b(x,(base+top)/2,z-.2,w*.86,top-base,d*.82,lava)
    for s in (-1,1):
        b(x+s*w*.36,(base+top)/2,z+.12,w*.28,top-base,d,lava,.06)
        b(x+s*w*.36,base+.35,z+.2,w*.33,.7,d+.16,ledge,.06)
        b(x+s*w*.36,top-.5,z+.16,w*.32,.26,d+.12,ledge,.04)
    f=z+d*.41-.14
    b(x,base+door/2,f,w*.42,door,.14,gold)
    for s in (-1,1):
        b(x+s*w*.1,base+door*.44,f+.1,w*.165,door*.8,.07,light)
        for i in range(5): b(x+s*w*.1,base+door*(.14+i*.15),f+.15,w*.1,door*.075,.06,red if i%2 else gold)
    for i in range(7): b(x+(i-3)*w*.055,base+door*.93,f+.12,w*.026,door*.12,.06,red)
    # Kala head over the lintel, with scrolls on both sides.
    for i in range(9):
        k=(i-4)/4; r=.27*w/7
        m.oval(x+k*w*.3,top-.42+.2*(1-k*k),z+d*.43,r*1.5,r*1.3,r,carved)
    m.oval(x,top-.22,z+d*.47,.085*w,.075*w,.06*w,'c98a4b')
    for s in (-1,1):
        m.oval(x+s*.035*w,top-.16,z+d*.47+.055*w,.016*w,.016*w,.014*w,'f6efe0')
    # Each crown tier steps in, with a cornice and upturned corner stones.
    y=top; h=tall/tiers
    for i in range(tiers):
        k=1-.86*(i/(tiers-1))**.83; a,c=w*1.02*k,d*1.06*k
        b(x,y+h*.34,z,a,h*.68,c,lava); b(x,y+h*.82,z,a+.34*k+.1,h*.3,c+.34*k+.1,ledge)
        if i<tiers-2:
            for s in (-1,1):
                for t in (-1,1):
                    r=.17*k+.06
                    px,pz=x+s*(a/2+.1),z+t*(c/2+.1)
                    m.loft([[(px+u*r,y+h*.95,pz+v*r) for u,v in ((1,1),(1,-1),(-1,-1),(-1,1))],
                            [(px+s*.07+u*.02,y+h*1.5,pz+t*.07+v*.02) for u,v in ((1,1),(1,-1),(-1,-1),(-1,1))]],lava)
            b(x,y+h*1.12,z+c/2+.06,a*.2,h*.5,.16,ledge,.03)
        y+=h
    m.pipe([(x,y,z),(x,y+.9,z)],[.16,.03],lava,8)


def flight(m,x,y,z,w,n,rise,run,c):
    """Solid steps descending towards +z from height y."""
    for i in range(n):
        h=y-i*rise
        m.block(x,h/2-.1,z+(i+.5)*run,w,h+.2,run+.01,c if i%2 else c)
        m.block(x,h-.02,z+(i+.94)*run,w+.02,.05,.06,'5c5d63' if c!='c2301e' else 'e0503a')


def guardian(m,x,z):
    """Dwarapala on a red and black pedestal, wrapped in poleng."""
    b=m.block
    b(x,.16,z,1.15,.32,1.15,'b8301f'); b(x,.62,z,.82,.66,.82,'2d2e32'); b(x,1.02,z,1.05,.16,1.05,'b8301f')
    m.oval(x,1.5,z,.33,.42,.28,'b9b4a8'); poleng(m,x,1.12,z,.62,.52,.54)
    m.oval(x,2.05,z+.02,.2,.22,.19,'c4beb0')
    m.loft([[(x+r*cos(i*tau/8),y,z-r*sin(i*tau/8)) for i in range(8)] for r,y in ((.23,2.14),(.2,2.28),(.03,2.56))],'d9a01c')
    for s in (-1,1):
        m.pipe([(x+s*.3,1.74,z),(x+s*.42,1.46,z+.14),(x+s*.2,1.36,z+.32)],[.1,.085,.07],'b9b4a8',7)
        m.oval(x+s*.07,2.08,z+.2,.03,.03,.02,'1c1c1f')
    m.pipe([(x+.32,1.1,z+.34),(x+.32,1.95,z+.3)],[.05,.09],'4a4b50',7)


def offering(m,x,z):
    """Small shrine dressed in poleng, white and yellow cloth."""
    b=m.block
    b(x,.4,z+1.2,1.9,.8,1,'f4f1e8'); b(x,.16,z+1.2,1.94,.3,1.04,'f0bb1c')
    for s in (-1,1):
        for i in range(5):
            a=(i-2)*.35
            m.pipe([(x+s*.5,.8,z+1.2),(x+s*.5+.34*sin(a),1.15+.28*cos(a),z+1.2)],[.1,.03],'e2a51c',5)
    b(x,.55,z-.2,1.7,1.1,1.5,'b8301f'); b(x,1.14,z-.2,1.95,.14,1.75,'2d2e32')
    poleng(m,x,1.2,z-.2,1.36,1,1.16,6,4)
    b(x,1.7,z-.2,1.3,1,1.1,'33343a'); b(x,2.34,z-.2,1.62,.3,1.4,'f4f1e8'); b(x,2.56,z-.2,1.8,.14,1.56,'f0bb1c')
    for s in (-1,1):
        for t in (-1,1): b(x+s*.6,3.05,z-.2+t*.48,.11,.9,.11,'c2301e')
    b(x,2.95,z-.45,.8,.65,.3,'dd9f17')
    roof(m,x,3.5,z-.2,2.3,2,.95,'6d5a3c'); m.oval(x,4.5,z-.2,.12,.17,.12,'dd9f17')


def temple(m):
    """Pura Luhur Poten. The gates face +z; the holy court lies behind them."""
    b=m.block
    lava,ledge,red,paving='3e3f45','585960','c2301e','a8988a'
    base=1.68
    b(0,-.95,0,78,2,92,paving)
    # Herringbone-like paving bands on the forecourt.
    for i in range(12): b(0,.055,19.5+i*2.25,77,.02,.12,'8d7d70')
    for i in range(19): b(-36+i*4,.056,32.5,.1,.02,26.5,'94857a')
    b(0,base/2,-16,78,base,60,ledge); b(0,base+.02,-16,76,.06,58,'8f867c')
    # Triple gate and its stairs.
    kori(m,0,11,7.2,3.7,4.7,12,10.6,lava,ledge)
    b(0,2.7,11,7.6,2.05,5.8,lava); b(0,3.66,11,8,.14,6.1,ledge)
    flight(m,0,3.7,13.9,2.5,16,.231,.36,red)
    for s in (-1,1):
        kori(m,s*8.2,10.6,4.9,2.5,3.7,10,6.6,lava,ledge)
        b(s*8.2,2.06,10.6,5.2,.9,4.2,lava)
        flight(m,s*8.2,2.5,12.6,1.7,4,.2,.34,red)
        flight(m,s*7,base,14,9,8,.21,.5,lava)
        # Curved cream balustrade on black shoulders.
        for x in (1.55,):
            for i in range(8):
                h=3.7-i*.46
                b(s*x,h/2,14.2+i*.72,.5,h+.5,.74,lava)
            m.pipe([(s*x,4.75,13.8),(s*x,4.35,14.9),(s*x,2.55,17.8),(s*x,1.35,19.5),(s*x,1.2,20)],.13,'d9cfb4',8)
        b(s*1.75,.75,20.3,.95,1.5,.95,lava,.05); b(s*1.75,1.55,20.3,1.15,.16,1.15,red)
        m.oval(s*1.75,2,20.3,.25,.4,.25,'c4beb0'); poleng(m,s*1.75,1.63,20.3,.5,.45,.5)
        m.loft([[(s*1.75+r*cos(i*tau/8),y,20.3-r*sin(i*tau/8)) for i in range(8)] for r,y in ((.2,2.3),(.02,2.8))],'d9a01c')
        guardian(m,s*4.4,19.6); offering(m,s*13.2,20.6)
        # Wing walls: red panels between black pilasters. The left bay is an open side entrance.
        for i in range(6):
            x=s*(12.2+i*5.1)
            b(x,base+1.35,12.9,1.05,2.7,1.15,lava,.05)
            for j in range(5):
                w=1.5-j*.25; b(x,base+2.85+j*.34,12.9,w,.36,w*.95,ledge if j%2 else lava,.03)
            m.pipe([(x,base+4.4,12.9),(x,base+5.1,12.9)],[.16,.02],lava,6)
            if i==5 or (s<0 and i==0): continue
            c=x+s*2.55
            b(c,base+1,12.9,4.1,2,.5,lava); b(c,base+1.08,13.17,3.6,1.3,.06,red); b(c,base+2.1,12.9,4.2,.24,.9,ledge)
        b(s*38.4,base+1,-16,.9,2,58,lava); b(s*38.4,base+2.1,-16,1.2,.24,58,ledge)
        for i in range(6): b(s*38.8,base+1.05,7-i*9.2,.2,1.2,7.4,red)
        for z in (12,3,-6,-15,-25,-35,-45):
            b(s*38.4,base+1.4,z,1.4,2.9,1.4,lava,.05); roof(m,s*38.4,base+2.85,z,1.9,1.9,1,ledge)
        # Low kerb around the forecourt.
        b(s*38.7,.4,30,.6,.8,32,ledge)
        # Pavilions and shrines of the inner court.
        for z,w,d in ((0,11,8),(-20,13,8)):
            x=s*25
            b(x,base+.35,z,w,.7,d,lava,.08); b(x,base+.72,z,w-.4,.06,d-.4,'b8a58b')
            for i in (-1,1):
                for j in (-1,0,1):
                    b(x+j*(w/2-.7),base+2.3,z+i*(d/2-.7),.28,3.2,.28,'8c4a24'); b(x+j*(w/2-.7),base+1,z+i*(d/2-.7),.5,.6,.5,lava)
            b(x,base+3.95,z,w-.4,.3,d-.4,'b98a2c'); roof(m,x,base+4.1,z,w+2.2,d+2.2,3.5,'3a3431')
        for k,z in enumerate((-30,-37)):
            for x in (9,16,23):
                n=3+2*((k+x)%3)
                b(s*x,base+.8,z,2.3,1.6,2.3,lava,.07); poleng(m,s*x,base+1.6,z,1.5,.7,1.5); b(s*x,base+2.3,z,1.4,1.4,1.4,'a6642c')
                for j in range(n):
                    w=3.1*(1-j/(n+2.5)); roof(m,s*x,base+3+j*.8,z,w,w,1,'2f2a29')
        for k,z in enumerate((22.5,4,-26)):
            x=s*(10.6 if z==22.5 else 5)
            y=0 if z>14 else base
            m.pipe([(x,y,z),(x,y+4,z)],.05,'8c4a24',6)
            m.loft([[(x+r*cos(i*tau/12),y+h,z-r*sin(i*tau/12)) for i in range(12)]
                    for r,h in ((1.15,3.35),(1.2,3.5),(1,3.72),(.07,4.25))],'f0bb1c' if k%2 else 'f4f1e8')
        # Penjor: tall bamboo bowed by its offering.
        pole=[(s*(17+2.6*t*t),9.5*t-.9*t**4,21+1.2*t) for t in [i/9 for i in range(10)]]
        m.pipe(pole,[.07-.0055*i for i in range(10)],'c9b25a',6)
        for px,py,pz in pole[4:]: m.pipe([(px,py,pz),(px+.04,py-.75,pz)],[.07,.015],'efe3a6',4)
        m.pipe([pole[-1],(pole[-1][0]+s*.1,pole[-1][1]-1.6,pole[-1][2])],[.03,.16],'f4f1e8',6)
    flight(m,-14.75,base,13.4,3.6,8,.21,.5,lava)
    b(0,base+1,-45.4,77,2,.9,lava); b(0,base+2.1,-45.4,77,.24,1.2,ledge)
    # Visitor hall with its steep orange-edged gable.
    b(21,base+1.9,3.4,11,3.8,8,'dcd9d1')
    for x in (16.6,21,25.4): b(x,base+1.6,7.5,2.6,2.7,.12,'3a4146')
    gable_front(m,21,base+3.6,3.4,13,10,6.4,'8d8f92','d9632b')
    # Padmasana, the empty throne, at the far end facing the gates.
    for i in range(10):
        w=8.6-i*.72
        b(0,base+.42+i*.8,-38,w,.82,w*.78,lava if i%2 else ledge,.07)
    b(0,base+9.2,-38.8,2.3,2.6,.5,lava,.08); b(0,base+8.4,-37.8,2.2,.3,1.9,ledge)
    b(0,base+9.5,-38.48,1.4,1.5,.08,'dd9f17')
    for s in (-1,1): b(s*1.05,base+8.9,-37.8,.3,1,1.7,ledge,.06)
    poleng(m,0,base+.9,-38,8.1,.7,6.4,14,2)


def gable_front(m,x,y,z,w,d,h,c,trim):
    """Flared roof whose gable faces +z."""
    half=[(-w/2,0),(-w*.3,h*.16),(-w*.12,h*.5),(0,h)]
    edge=half+[(-a,b) for a,b in half[-2::-1]]
    n=len(edge)
    for t,f in ((d/2,1),(-d/2,-1)):
        ids=range(n) if f<0 else range(n-1,-1,-1)
        m.add([(x+a,y+b,z+t) for a,b in edge],[tuple(ids)],'c9c8c4')
    for (a,b),(p,q) in zip(edge,edge[1:]):
        m.add([(x+a,y+b,z+d/2),(x+p,y+q,z+d/2),(x+p,y+q,z-d/2),(x+a,y+b,z-d/2)],[(0,1,2,3)],c)
        m.pipe([(x+a,y+b,z+d/2),(x+p,y+q,z+d/2)],.13,trim,6)
    m.pipe([(x,y+h,z+d/2),(x,y+h+.8,z+d/2+.1)],[.13,.02],trim,6)


def horse(m,coat='6b4329',mane='241a17',legs=True):
    """Small Tengger pony, saddled, facing +z. The ridden one gets its legs from horse_leg."""
    m.oval(0,1.02,-.05,.27,.3,.66,coat)
    m.oval(0,1.07,-.48,.265,.29,.32,coat)
    m.oval(0,1.05,.42,.24,.3,.28,coat)
    m.pipe([(0,1.1,.48),(0,1.38,.74),(0,1.62,.87)],[.2,.145,.11],coat,10)
    m.pipe([(0,1.69,.83),(0,1.58,1.06),(0,1.43,1.27)],[.12,.1,.065],coat,10)
    for s in (-1,1):
        m.pipe([(s*.06,1.73,.82),(s*.075,1.87,.83)],[.036,.008],coat,6)
        m.oval(s*.09,1.645,.97,.018,.023,.023,'141110')
        for z,k in ((.42,.02),(-.55,-.05)) if legs else ():
            m.pipe([(s*.14,.92,z),(s*.15,.5,z+k),(s*.15,.11,z)],[.11,.056,.042],coat,8)
            m.pipe([(s*.15,.12,z),(s*.15,0,z+.02)],[.052,.066],'25211f',8)
        m.pipe([(s*.3,1.12,-.02),(s*.33,.72,.02)],.015,'2b211c',5)
        m.pipe([(s*.11,1.5,1.14),(s*.2,1.3,.5),(s*.1,1.4,.1)],.013,'2b211c',5)
    m.pipe([(0,1.76,.78),(0,1.6,.7),(0,1.36,.5),(0,1.27,.36)],[.04,.07,.07,.03],mane,7)
    m.pipe([(0,1.19,-.76),(0,1.02,-.94),(0,.52,-.95)],[.045,.085,.02],mane,8)
    m.loft([[(x*k,y,z) for x,y in ((.29,.96),(.25,1.22),(0,1.335),(-.25,1.22),(-.29,.96))]
            for k,z in ((1,-.3),(1.04,-.02),(1,.26))],'b3342f')
    m.oval(0,1.35,-.02,.17,.06,.25,'3d2619'); m.oval(0,1.42,-.22,.16,.07,.05,'3d2619')


def horse_leg(m,lower,coat='6b4329'):
    """Half a leg hanging from its joint: hip to knee, or knee to hoof."""
    if lower:
        m.pipe([(0,.03,0),(0,-.39,0)],[.06,.042],coat,8)
        m.pipe([(0,-.38,0),(0,-.5,.02)],[.052,.066],'25211f',8)
    else:
        m.pipe([(0,.1,0),(0,-.1,0),(0,-.43,0)],[.1,.105,.058],coat,8)


def stall(m,tarp='2f6fae'):
    """Plywood and tarpaulin food stall, open towards +z."""
    b=m.block; wood='8a6a48'
    for x in (-2.4,2.4):
        b(x,1.25,-1.4,.1,2.5,.1,wood); b(x,1.15,1.6,.1,2.3,.1,wood)
    b(0,1.1,-1.42,4.8,2.2,.06,'a98d66')
    for s in (-1,1): b(s*2.42,.95,-.3,.06,1.9,2.2,'a98d66')
    m.loft([[(x,y+dy,z) for x,y,z in ((-2.8,2.68,-1.8),(2.8,2.68,-1.8),(2.8,2.28,2.1),(-2.8,2.28,2.1))][::-1]
            for dy in (0,.06)],tarp)
    b(0,.46,.5,3.9,.92,.62,'c29c6b',.02); b(0,.95,.5,4.1,.06,.76,'e4cf9f')
    for i in range(9):
        b(-1.7+i*.24,1.08,.42,.17,.2,.17,('d8452f','f1b434','3f8c4d','f0ead9')[i%4])
    m.pipe([(1.1,.98,.5),(1.1,1.22,.5)],[.15,.17],'a9adb0',12)
    m.pipe([(1.6,.98,.46),(1.6,1.19,.46)],.11,'4d5256',10)
    for i in range(7): b(-1.8+i*.6,1.75,-1.3,.34,.42,.07,('e65a3a','ffd257','4f9fcf')[i%3])
    b(0,.43,1.35,3.4,.07,.32,wood)
    for s in (-1,1): b(s*1.5,.2,1.35,.08,.4,.28,wood)


def kiosks(m):
    """Permanent row beside the ridge road."""
    b=m.block
    for i in range(4):
        x=(i-1.5)*4; c=('d9c7a0','9fb9a4','d3a27c','b9c4cc')[i]
        b(x,1.15,0,3.92,3.5,4,c); b(x,1.2,2.02,3,1.9,.1,'2d3132')
        b(x,.72,2.2,3.1,.14,.5,'b98d58'); b(x,2.45,2.12,3.6,.5,.08,('c23b2e','246b57','264f86','d88a2b')[i])
        for j in range(6): b(x-1.2+j*.48,.92,2.18,.2,.28,.2,('ffcf4d','d94e34','e9e4d4')[j%3])
    b(0,2.95,.5,16.6,.1,5.6,'8b9296')
    b(0,-.95,0,16.2,1.3,4.2,'77716a')


def tribune(m):
    """Penanjakan terraces, looking south (+z)."""
    b=m.block
    for i in range(6):
        b(0,(i+1)*.21-.4,-i*1.15,22,(i+1)*.42+.8,1.16,'9b968d' if i%2 else 'aaa59b')
    for x in (-11.1,11.1):
        for i in range(6): b(x,i*.42+.9,-i*1.15,.08,1,.08,'d9b44a')
        m.pipe([(x,1.4,0),(x,3.5,-5.75)],.04,'d9b44a',6)
    b(0,3,-6.35,22.2,.09,.09,'d9b44a'); b(0,3.5,-6.35,22.2,.09,.09,'d9b44a')
    for i in range(12): b(-11+i*2,3,-6.35,.08,1.1,.08,'d9b44a')


def tower(m):
    """Steel lattice relay tower on the Penanjakan ridge."""
    for s in (-1,1):
        for t in (-1,1): m.pipe([(s*1.9,-1,t*1.9),(s*.35,34,t*.35)],[.11,.05],'b9bdbd',5)
    for i in range(12):
        y=i*2.8; a=1.9-y*.0456; e=1.9-(y+2.8)*.0456
        for s in (-1,1):
            c='cf4435' if i//2%2 else 'eceae4'
            for p,q in (((-a,y,s*a),(e,y+2.8,s*e)),((s*a,y,-a),(s*e,y+2.8,e)),
                        ((-e,y+2.8,s*e),(e,y+2.8,s*e)),((s*e,y+2.8,-e),(s*e,y+2.8,e))):
                m.pipe([p,q],.045,c,4)
    m.pipe([(0,33,0),(0,39,0)],.05,'cf4435',5)
    for y,x in ((27,.8),(24,-.9)): m.pipe([(x,y,.4),(x,y,.75)],[.7,.6],'e8e8e4',12)


def gate(m):
    """Stone gapura spanning the 8 m road."""
    b=m.block
    for s in (-1,1):
        for i in range(8):
            w=2.6-i*.23
            b(s*6.3,.1+i*.85,0,w,.87,2.1-i*.17,'6a5f56' if i%2 else '857868',.05)
        roof(m,s*6.3,6.4,0,1.7,1.5,1.2,'33302f')
    b(0,5.5,0,10.6,1.15,.34,'285a48',.03); b(0,6.15,0,11,.14,.5,'d9b44a')


def house(m,wall='d5c4a1',tiles='a2492f',trim='3c6a60'):
    b=m.block
    b(0,-1.25,0,8.4,3.1,6.6,'7b746c'); b(0,1.85,0,8,3.1,6.2,wall)
    sheet(m,0,3.35,0,9.2,7.8,2.2,tiles,.7)
    for s in (-1,1): m.add([(s*4,3.35,-3.1),(s*4,3.35,3.1),(s*4,5.1,0)],[(0,1,2) if s<0 else (2,1,0)],wall)
    b(0,.62,0,8.06,.62,6.26,'8c8378'); b(2.6,5.1,-1.4,.7,1.9,.7,'8c5a44'); b(2.6,6.1,-1.4,.9,.14,.9,'6d655c')
    b(0,1.4,3.14,1.1,2.2,.1,trim); b(0,.26,4,3.4,.12,1.7,'918a80')
    for s in (-1,1):
        window(m,s*2.5,1.9,3.14,1.3,1.2,trim); pots(m,s*3.6,4,'e04c62' if s>0 else 'f2c53d')
        b(s*4.02,1.85,0,.1,1.2,1.6,'23343b')
        b(s*1.6,1.5,4.65,.12,2.5,.12,trim)
    b(0,2.78,4.1,3.8,.1,1.9,'7f8789')


def homestay(m):
    b=m.block
    b(0,-1.25,0,14.4,3.1,8.4,'716a63')
    for k in (0,1):
        y=k*3.1
        b(0,1.85+y,0,14,3.1,8,'e6dcc5' if k else 'c8b48e')
        b(0,.32+y,4.75,14.4,.2,1.7,'8d8379')
        for i in range(5):
            x=(i-2)*2.7
            b(x-.55,1.45+y,4.03,.9,2.1,.1,'6f4428'); b(x+.6,1.65+y,4.03,.95,1.2,.1,'25383f')
            b(x,.9+y,5.52,2.7,.08,.08,'7b4d2d'); b(x-1.35,.65+y,5.52,.1,.7,.1,'7b4d2d')
        for x in (-6.9,0,6.9): b(x,1.8+y,5.5,.18,3,.18,'7b4d2d')
    sheet(m,0,6.5,.7,15.6,11.4,2.7,'45606b',.8)
    for s in (-1,1): m.add([(s*7,6.5,-4),(s*7,6.5,4),(s*7,8.4,.7)],[(0,1,2) if s<0 else (2,1,0)],'e6dcc5')
    b(0,6.1,5.7,6,.7,.1,'24443a',.03); m.label('HOMESTAY TENGGER',6.1,5.77,5,cream)
    for i in range(6): pots(m,-6+i*2.4,6.1,('e04c62','f2c53d')[i%2])


def booth(m):
    b=m.block
    b(0,-.6,0,3.6,1.5,3,'77716a'); b(0,1.4,0,3.2,2.6,2.6,'8a6b45')
    b(0,1.75,1.32,2.1,1,.08,'25383f'); b(0,1.2,1.5,2.4,.1,.5,'d8c8a4')
    roof(m,0,2.7,0,4.6,4,1.5,'2f5a48')


def savanna(m,flower):
    """Low Tengger scrub, or Javanese edelweiss when a flower colour is given."""
    for i in range(9 if flower else 7):
        a=i*2.4; r=.1+.055*i; h=.5+.09*(i%4)
        x,z=r*cos(a),r*sin(a)
        m.pipe([(x*.3,0,z*.3),(x,h*.85,z)],[.022,.01],'6e6a4c',4)
        if flower:
            m.oval(x,h,z,.12,.05,.12,flower)
        else:
            m.oval(x*1.3,h*.8,z*1.3,.23,.2,.23,('5d7138','71813f','4c612f')[i%3])


def sheet(m,x,y,z,w,d,h,c,k=.46):
    """Corrugated pitched roof with a ridge cap and fascia boards."""
    gable(m,x,y,z,w,d,h,c)
    n=int(w/k)
    for s in (-1,1):
        for i in range(n+1):
            a=x-w/2+i*w/n
            m.pipe([(a,y+.02,z+s*d/2),(a,y+h+.02,z)],.035,c,4)
        m.block(x,y-.02,z+s*d/2,w+.1,.16,.07,'e9dfc8')
        m.pipe([(x+s*w/2,y-.02,z+d/2),(x+s*w/2,y+h,z),(x+s*w/2,y-.02,z-d/2)],.07,'e9dfc8',5)
    m.pipe([(x-w/2-.05,y+h+.03,z),(x+w/2+.05,y+h+.03,z)],.1,'7c3b28',6)


def window(m,x,y,z,w,h,shutter):
    b=m.block
    b(x,y,z,w,h,.1,'efe6d2'); b(x,y,z+.04,w-.18,h-.18,.06,'2b434e')
    b(x,y,z+.07,.05,h-.18,.03,'efe6d2'); b(x,y+h*.14,z+.07,w-.18,.05,.03,'efe6d2')
    b(x,y-h/2-.06,z+.1,w+.2,.09,.26,'8a5f3c')
    for s in (-1,1):
        b(x+s*(w/2+.22),y,z+.03,.4,h,.06,shutter)
        for i in range(5): b(x+s*(w/2+.22),y-h/2+.14+i*(h-.28)/4,z+.07,.32,.04,.03,'f3ead6')


def pots(m,x,z,c):
    m.pipe([(x,0,z),(x,.36,z)],[.16,.23],'a5583a',10)
    for i in range(5):
        a=i*tau/5
        m.oval(x+.13*cos(a),.5+.05*(i%2),z+.13*sin(a),.14,.16,.14,'4f7a3a'); m.oval(x+.17*cos(a),.64,z+.17*sin(a),.05,.05,.05,c)


def shell(m,wall,tiles,post_c='6b4429'):
    """Shared post building: stone plinth, weatherboards, veranda and corrugated roof.

    The footprint stays 9 x 5 m. The front half is an open counter facing +z.
    """
    b=m.block
    b(0,-.47,1,9.4,.96,8,'7b746b'); b(0,.02,1,9.5,.06,8.1,'a39a8c')
    for i in range(11): b(0,.4+i*.255,-1.15,8.8,.235,2.7,wall if i%2 else wall,.02)
    for i in range(10): b(0,.53+i*.255,-1.15,8.84,.03,2.74,'5d4a38')
    for s in (-1,1):
        for z in (-2.45,.2): b(s*4.4,1.6,z,.18,2.9,.18,post_c)
        for z in (2.5,4.7): b(s*4.4,1.55,z,.16,2.8,.16,post_c); b(s*4.4,.26,z,.34,.26,.34,'8f877b')
        m.pipe([(s*4.4,2.35,4.7),(s*3.75,2.95,4.7)],.055,post_c,5)
    sheet(m,0,2.98,1.05,10.4,8.6,1.75,tiles)
    # Closed gable ends, and a sign board standing on the eaves.
    for s in (-1,1): m.add([(s*4.4,3,-2.4),(s*4.4,3,4.6),(s*4.4,4.35,1.05)],[(0,1,2) if s<0 else (2,1,0)],wall)
    b(0,3.62,5.36,5.4,.8,.1,'24443a',.03); b(0,3.62,5.33,5.6,.96,.06,'d9b44a',.03)
    for x in (-3.2,3.2):
        m.pipe([(x,2.95,3.6),(x,2.55,3.6)],.012,coal,4); m.oval(x,2.46,3.6,.1,.12,.1,'ffe3a1')


def counter(m,top,front):
    b=m.block
    b(0,.72,2.05,6.6,1.1,.66,front,.02); b(0,1.3,2.05,6.9,.08,.86,top)
    for i in range(12): b(-3.15+i*.573,.72,2.4,.05,1.05,.04,'5d4a38')


def table(m,x,z):
    """Low table and the two benches whose seats the game uses."""
    b=m.block; wood='9a6d42'
    b(x,.72,z,1.7,.07,.8,wood)
    for s in (-1,1):
        b(x+s*.7,.36,z,.09,.7,.6,'6b4429'); b(x,.43,z+s*.85,1.7,.06,.34,wood)
        for t in (-1,1): b(x+t*.7,.2,z+s*.85,.08,.42,.28,'6b4429')
    m.pipe([(x-.3,.76,z),(x-.3,.88,z)],[.06,.07],'f4f1e8',10); m.pipe([(x+.35,.76,z+.1),(x+.35,.88,z+.1)],[.06,.07],'f4f1e8',10)
    for u,v in ((x-.3,z),(x+.35,z+.1)): m.pipe([(u,.865,v),(u,.886,v)],[.056,.056],'3d2112',10)
    m.pipe([(x,.76,z-.1),(x,1,z-.1)],[.05,.04],'c4352b',8)


def warung(m):
    b=m.block
    shell(m,'d9b98a','a64a31'); counter(m,'e6cf9c','b8432f')
    for y in (1.2,1.75,2.3):
        b(0,y,.42,7.4,.05,.36,'8a5f3c')
        for i in range(22):
            b(-3.5+i*.333,y+.17,.42,.22,.28,.16,('e0482f','f4c23a','3d8f57','f1ece0','3c6fb0','e88a2a')[(i*5+int(y*7))%6],.02)
    for i in range(16): b(-3.2+i*.43,2.78,2.3,.24,.34,.05,('f0512f','ffd34d','43a0d0','7abf4c')[i%4])
    m.pipe([(-2.4,1.34,2),(-2.4,1.66,2)],[.24,.28],'a9adb0',14); m.oval(-2.4,1.68,2,.27,.05,.27,'d8dcdc')
    m.pipe([(2.5,1.34,2),(2.5,1.8,2)],.17,'dfe9ea',12)
    for i in range(5): m.oval(.2+i*.2,1.42,2.15,.09,.07,.09,'e7a23b')
    for x in (-2.2,2.2): table(m,x,6.3)
    for s in (-1,1): pots(m,s*4.9,5.2,'e04c62')


def kopi(m):
    b=m.block
    shell(m,'7d8f7a','3f4c4a'); counter(m,'c98f56','4c3324')
    for x in (-2.6,2.6): window(m,x,1.75,.24,1.3,1.1,'d9b44a')
    b(0,1.75,.24,1.9,1.5,.08,'20282a')
    for i in range(6): b(-.1+(i%2)*.1,2.3-i*.2,.3,1.2-(i%3)*.2,.05,.02,'efe9d6')
    # Clay stove with its kettle, grinder and a row of cups.
    b(-2.3,1.56,2.05,.8,.42,.56,'a5583a',.08); m.oval(-2.3,1.98,2.05,.25,.22,.25,'b9bec0')
    m.pipe([(-2.1,1.95,2.05),(-1.88,2.13,2.05)],[.05,.03],'b9bec0',7); m.pipe([(-2.5,2.1,2.05),(-2.3,2.34,2.05),(-2.1,2.1,2.05)],.02,coal,5)
    b(1.1,1.5,2.05,.3,.32,.3,'6b4429'); m.pipe([(1.1,1.66,2.05),(1.1,1.95,2.05)],[.07,.2],'c9ced0',10)
    for i in range(6): m.pipe([(1.7+i*.22,1.34,2.12),(1.7+i*.22,1.46,2.12)],[.06,.075],'f4f1e8' if i%2 else 'b8432f',10)
    for x in (-2.2,2.2): table(m,x,6.3)
    for s in (-1,1): pots(m,s*4.9,5.2,'f2c53d')
    # Sacks of Tengger coffee beans.
    for x,z in ((3.7,3.3),(4.05,2.9),(3.8,3.05)): m.oval(x,.48 if z!=3.05 else .95,z,.34,.36,.3,'b89a68')


def ticket(m):
    b=m.block
    shell(m,'c9a36b','2f5a73'); counter(m,'e9dfc8','2f5a73')
    b(0,1.95,2.05,6.6,1.2,.06,'a9c8d2')
    for x in (-3.3,-1.1,1.1,3.3): b(x,2,2.05,.1,1.4,.12,'6b4429')
    for x in (-2.2,0,2.2): b(x,1.5,2.1,.8,.32,.05,'24343b')
    # Key board, route map and a stack of helmets.
    b(-2.5,1.9,.3,2.4,1.3,.06,'6b4429')
    for i in range(12): b(-3.4+(i%6)*.36,2.2-(i//6)*.5,.36,.08,.22,.04,('d8452f','f1b434','3f8c4d')[i%3])
    b(2.4,1.95,.3,2.2,1.2,.06,'e9e2cf'); m.pipe([(1.6,1.6,.35),(2,2,.35),(2.5,1.85,.35),(3.1,2.3,.35)],.03,'c2301e',5)
    for i in range(4): m.oval(-3+i*.42,1.45,2.2,.16,.14,.18,('df5526','2f62a3','e8e2d4','3f7a4c')[i])
    # Tyres and fuel cans beside the counter.
    for i in range(3): m.pipe([(5.3,.12+i*.24,2.6),(5.3,.33+i*.24,2.6)],.42,rubber,18)
    for i in range(3): b(5.2,.3,3.6+i*.36,.36,.56,.24,'c2301e' if i%2 else '3f5c3f',.04)
    for s in (-1,1): pots(m,s*4.9,5.4,'e04c62')


def ranger(m):
    b=m.block
    shell(m,'e3d6b8','35573f')
    for x in (-2.7,2.7): window(m,x,1.75,.24,1.4,1.2,'35573f')
    b(0,1.35,.26,1.2,2.2,.1,'6f4428'); b(0,1.75,.33,.8,.8,.04,'2b434e'); m.oval(.45,1.3,.36,.05,.05,.04,'d9b44a')
    # Information board and a veranda bench.
    b(-2.6,1.45,3.1,2.6,1.5,.09,'6b4429',.03); b(-2.6,1.45,3.16,2.4,1.3,.04,'f2ecd8')
    b(-3.1,1.5,3.2,1.1,.9,.02,'7fa06a'); m.pipe([(-3.5,1.2,3.22),(-3.2,1.5,3.22),(-2.9,1.4,3.22),(-2.7,1.8,3.22)],.02,'c2301e',4)
    for i in range(5): b(-2,1.85-i*.2,3.2,.8-(i%2)*.2,.06,.02,'45505a')
    for x in (-3.8,-1.4): b(x,1,3.05,.1,1.9,.1,'6b4429')
    b(2.6,.6,1.1,2.6,.08,.5,'9a6d42'); b(2.6,1,.84,2.6,.4,.06,'9a6d42')
    for s in (-1,1): b(2.6+s*1.1,.36,1.1,.1,.5,.45,'6b4429'); pots(m,s*4.9,5.4,'f2c53d')
    # Flag pole and radio mast.
    m.pipe([(6,0,5),(6,7.5,5)],.05,'e9e9e4',6); b(6.75,7.1,5,1.4,.45,.03,'c2212b'); b(6.75,6.65,5,1.4,.45,.03,'f7f5ef')
    m.pipe([(-3.6,3.4,-1),(-3.6,8.2,-1)],.04,'b9bdbd',5)
    for y in (6.6,7.3,7.9): b(-3.6,y,-1,1.1,.03,.03,'b9bdbd')


def terrain(out):
    heights = np.fromfile(out/'graded.bin','<f4').reshape(1351,901)
    h,w = heights.shape
    z,x=np.mgrid[:h,:w]
    grid=np.stack([x*10-9900,9900-z*10,heights],axis=-1).astype('f')
    ids=(z[:-1,:-1]*w+x[:-1,:-1]).astype('i')
    faces=np.stack([ids,ids+w,ids+w+1,ids+1],axis=-1)
    mesh=bpy.data.meshes.new('Tengger DEM')
    mesh.vertices.add(w*h)
    mesh.vertices.foreach_set('co',grid.ravel())
    mesh.loops.add(faces.size)
    mesh.loops.foreach_set('vertex_index',faces.ravel())
    mesh.polygons.add(ids.size)
    mesh.polygons.foreach_set('loop_start',np.arange(0,faces.size,4,dtype='i'))
    mesh.update()
    obj=bpy.data.objects.new('Bromo • UTM 49S',mesh)
    bpy.context.scene.collection.objects.link(obj)
    # A compact regular-grid export keeps collision and dynamic LOD aligned, incl. tile edges.
    mesh.vertices.foreach_get('co',grid.ravel())
    np.rint(grid[:,:,2]*50).astype('<u2').tofile(out/'height.bin')
    horizon=np.fromfile(out/'horizon.bin','<f4').reshape(321,231)-1500
    # Blend the last 300 m into the graded game surface. Sink the overlap so
    # the real slopes beyond the compressed Pakis road never float above it.
    for b in range(69, 207):
        for a in range(69, 162):
            edge = min(a - 70, 160 - a, b - 70, 205 - b)
            if edge < -1 or edge > 4:
                continue
            y = heights[np.clip((b-70)*10, 0, 1350), np.clip((a-70)*10, 0, 900)]
            horizon[b,a] = y - 110 * edge + 16
    for east in range(2):
        m=Mesh(False)
        for i in range(0,320,2):
            for j in range(east*115,east*115+115):
                if 73<=j<157 and 74<=i<202: continue
                points=[(a*100-16900,float(horizon[b,a]),b*100-16900)
                        for a,b in [(j,i),(j,i+2),(j+1,i+2),(j+1,i)]]
                m.add(points,[(0,1,2,3)],'607367' if max(p[1] for p in points)<1350 else '82786e')
        m.export('horizon-'+str(east),out)


def build(out):
    for obj in list(bpy.context.scene.objects):
        if obj.name in ('Cube','Light','Camera') or obj.get("bromo"):
            bpy.data.objects.remove(obj,do_unlink=True)
    parts={'poten':(temple,(-5281,6465,650.8)),
           **{name:(fn,(x,1838,850)) for name,fn,x in (('warung',warung,-8539),('kopi',kopi,-8526),
                                                       ('ticket',ticket,-8513),('ranger',ranger,-8487))}}
    # The rest stand in a row beside the post for review.
    for i,(name,fn) in enumerate([
        *((f'jeep-{k}',lambda m,k=k:jeep_top(m,k)) for k in ('hard','soft','rack')),
        ('horse',horse),('horse-grey',lambda m:horse(m,'a39c94','dcd8d0')),
        ('horse-body',lambda m:horse(m,legs=False)),('horse-thigh',lambda m:horse_leg(m,False)),
        ('horse-shin',lambda m:horse_leg(m,True)),
        ('stall',stall),('stall-orange',lambda m:stall(m,'d9742c')),('kiosks',kiosks),('tribune',tribune),
        ('tower',tower),('gate',gate),('house',house),('house-blue',lambda m:house(m,'9db8bd','6d4a3c','e9e2d0')),
        ('homestay',homestay),('booth',booth),('scrub',lambda m:savanna(m,None)),
        ('edelweiss',lambda m:savanna(m,'f1ecd6'))]):
        parts[name]=(fn,(-8580+i*20,1900,850))
    for name,(fn,place) in parts.items():
        m=Mesh(name in ('scrub','edelweiss'))
        fn(m)
        obj=m.export(name,out)
        obj.location=place
    terrain(out)
    for obj in bpy.context.scene.objects:
        obj['bromo']=True
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            view=area.spaces.active
            view.clip_end=45000
            view.region_3d.view_distance=9800
            view.region_3d.view_location=(-5400,5400,780)
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bromo.blend'),compress=True)

