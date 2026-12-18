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


def wheel(m):
    for r, a, b, c in [(.405,-.15,.15,rubber),(.26,-.16,.16,cream),(.18,-.17,.17,coal),
                       (.095,-.19,.19,chrome)]:
        m.pipe([(a,0,0),(b,0,0)],r,c,24)
    for i in range(24):
        a = i*tau/24
        m.pipe([(-.15,.4*cos(a),.4*sin(a)),(.15,.4*cos(a),.4*sin(a))],.047,coal,5)
        if i%4 == 0:
            m.pipe([(-.177,.14*cos(a),.14*sin(a)),(.177,.14*cos(a),.14*sin(a))],.026,chrome,6)


def hardtop(m):
    b=m.block
    b(0,.48,0,1.72,.22,4.56,rubber,.04)
    b(0,.685,-.4,1.87,.32,3.66,paint,.04)
    b(0,1.07,1.82,1.51,.57,1.13,paint,.11)
    b(0,1.387,1.83,1.57,.105,1.17,paint,.04)
    b(0,1.11,2.406,1.54,.49,.08,cream,.06)
    for i in range(-5,6):
        b(i*.076,1.11,2.45,.045,.33,.04,rubber,.012)
    for s in (-1,1):
        for z in (-2.22,2.4):
            b(0,.6,z,2,.18,.16,coal,.04)
            b(s*.71,.61,z+.08*(1 if z>0 else -1),.13,.1,.04,chrome,.015)
        for r,z,c in [(.177,2.46,rubber),(.142,2.49,chrome),(.125,2.52,'fff6c2')]:
            m.pipe([(s*.592,1.12,2.43),(s*.592,1.12,z)],r,c,18)
        for z in (-1.4,1.4):
            b(s*.925,.94,z,.31,.14,1.17,paint,.045)
            b(s*.93,.855,z,.33,.08,1.24,coal,.02)
        b(s*.912,1,-.45,.108,.54,3.52,paint,.025)
        b(s*.916,1.29,-.45,.13,.062,3.5,cream,.015)
        b(s*1.01,.47,-.05,.19,.09,1.67,coal,.025)
        b(s*.756,.98,-2.241,.192,.263,.09,'c52214',.025)
        b(s*.756,1.127,-2.244,.192,.071,.092,'ffac21')
        for z in (-2.12,-1.07,.066,1.264):
            b(s*.897,1.66,z,.088,.87,.096,cream,.017)
        for z in (.75,-.35,-1.45):
            b(s*.49,.738,z,.76,.13,.69,'614838',.06)
            b(s*.49,1.05,z-.33,.76,.68,.14,'764f38',.059)
            b(s*.49,1.48,z-.33,.46,.255,.136,'543d33',.035)
            b(s*.98,1.162,z-.322,.04,.052,.19,chrome,.018)
        m.pipe([(s*.92,1.31,1.13),(s*1.138,1.53,1.138)],.022,coal)
        b(s*1.137,1.55,1.14,.204,.154,.078,coal,.02)
        b(s*.8,2.216,-.42,.043,.092,3.17,coal)
    for z in (-1.96,-1.23,-.5,.23,1):
        b(0,2.193,z,1.7,.04,.062,coal)
    b(0,1.037,-2.156,1.867,.587,.102,paint)
    b(0,2.076,-.433,1.989,.155,3.7,cream,.062)
    b(0,1.657,1.296,.037,.75,.045,coal)
    for r,z,c in [(.445,-2.47,rubber),(.258,-2.485,cream),(.174,-2.51,coal)]:
        m.pipe([(0,1.13,-2.208),(0,1.13,z)],r,c,24)
    b(0,.611,2.497,.494,.139,.018,rubber)
    m.label('CUNG 4x4',.612,2.51,.38,cream)


def roof(m,x,y,z,w,d,h,c):
    m.loft([[(x+a*w*k,y+dy,z+b*d*k) for a,b in [(1,1),(1,-1),(-1,-1),(-1,1)]]
            for k,dy in [(.5,0),(.47,h*.15),(.14,h)]],c,[.57,.96,1.18])


def temple(m):
    for s in [-1,1]:
        for axis in [-1,1]:
            m.block(s*18,1,axis*8,1.1,2,16,'655e53')
            m.block(s*10,1,axis*16,16,2,1,'776554')
        for i in range(9):
            m.block(s*(3.3-i*.075),.5+i*.8,16,3-i*.25,.86,2.8-i*.21,'76695a',.1)
        for z in [-11,1,10]:
            m.block(s*11,1.1,z,5,2.2,5,'807469',.15)
            m.block(s*11,3,z,3,2.4,3,'a36338')
            for j in range(3):
                roof(m,s*11,4+j*1.22,z,6-j,6-j,1.72,'373839')
    m.block(0,2,-9,6,4,6,'7e5243')
    for j in range(7):
        roof(m,0,4+j*1.36,-9,8-j,8-j,2,'303038')


def lodge(m):
    m.block(0,1.6,0,9,3.2,5,'d6b886')
    m.block(0,.4,0,9.2,.8,5.2,'72685a')
    roof(m,0,3.23,0,11,7,2,'a64e34')
    for s in [-1,1]:
        m.block(s*2.6,1.9,2.53,2.2,1.4,.12,'304755')
        m.block(s*2.6,1.9,2.62,.07,1.4,.08,cream)
        m.block(s*4.1,1.45,3.5,.15,2.9,.15,'554030')
    m.block(0,1.25,2.55,1.4,2.5,.18,'593831')
    m.block(0,2.98,3,9.78,.18,2.1,'516559')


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
    for name,fn in [('hardtop',hardtop),('wheel',wheel),('poten',temple),('lodge',lodge)]:
        m=Mesh(False)
        fn(m)
        obj=m.export(name,out)
        obj.location={'poten':(-5125,6120,664),'lodge':(-8535,1820,850),
                      'hardtop':(-8500,1820,850),'wheel':(-8499,1818.6,850.4)}[name]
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

