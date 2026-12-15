"""Venue architecture for Blender MCP. Run with Blender -b -P art/world/venue_landmarks.py -- /tmp.
Use gltf-transform meshopt on each GLB before copying it to public/assets/world.
"""
import math
import sys
from pathlib import Path
from random import Random

import bpy
from mathutils import Vector

TAU = math.tau
stone, sand, trim = '978777', 'dfccaa', 'f5d496'
ink, iron, glass = '162c32', '36505a', '466679'
teak, bark, green, ivory = 'a06540', '563828', '174a3c', 'fff4d7'


def linear(hex_value, shade=1):
    return tuple(min(1, ((int(hex_value[k:k+2], 16)/255+.055)/1.055)**2.4 * shade)
                 for k in (0, 2, 4)) + (1,)


# Build in game coordinates, converting only at the Blender mesh boundary.
class Mesh:
    def __init__(self, low):
        self.low = low
        self.points, self.faces, self.colors = [], [], []
        self.rng = Random(124)

    def add(self, points, faces, color, shades=None):
        start = len(self.points)
        self.points.extend((x, -z, y) for x, y, z in points)
        self.faces.extend(tuple(start+j for j in f) for f in faces)
        if shades is None:
            self.colors.extend([linear(color)]*len(points))
        else:
            self.colors.extend(linear(color, s) for s in shades)

    def loft(self, rings, color, shades=None, cap=True):
        n, rows = len(rings[0]), len(rings)
        faces = []
        for k in range(rows-1):
            for i in range(n):
                a, b = k*n+i, k*n+(i+1)%n
                faces.append((a, b, b+n, a+n))
        if cap:
            faces += [range(n-1, -1, -1), range((rows-1)*n, rows*n)]
        self.add([v for ring in rings for v in ring], faces, color,
                 [s for s in shades for _ in range(n)] if shades else None)

    def block(self, x, y, z, w, h, d, color, bevel=0):
        b = min(w*.35, h*.35, d*.35, bevel) if not self.low else 0
        def ring(yy, inset):
            a, c = w/2-inset, d/2-inset
            return [(x+dx, y+yy, z+dz) for dx,dz in [(a,c),(a,-c),(-a,-c),(-a,c)]]
        if b:
            self.loft([ring(-h/2,b),ring(-h/2+b,0),ring(h/2-b,0),ring(h/2,b)], color, [.54,.72,1,1.16])
        else:
            self.loft([ring(-h/2,0),ring(h/2,0)], color, [.72,1])

    def pipe(self, points, r, color, sides=8):
        n = max(4, sides//2) if self.low else sides
        rings = []
        guide = None
        for i, p in enumerate(points):
            normal = (Vector(points[min(len(points)-1,i+1)]) - Vector(points[max(i-1,0)])).normalized()
            if guide is None:
                guide = normal.orthogonal().normalized()
            cross = normal.cross(guide).normalized()
            guide = cross.cross(normal).normalized()
            radius = r if isinstance(r, (float, int)) else r[i]
            rings.append([Vector(p)+radius*(guide*math.cos(j*TAU/n)+cross*math.sin(j*TAU/n))
                          for j in range(n)])
        self.loft(rings,color)

    def oval(self, x, y, z, a, b, c, color):
        n = 8 if self.low else 14
        rings, shades = [], []
        for i in range(n//2+1):
            lat = (i/n*2-.5)*3.118
            rings.append([(x+a*math.cos(lat)*math.cos(j*TAU/n), y+b*math.sin(lat),
                           z-c*math.cos(lat)*math.sin(j*TAU/n)) for j in range(n)])
            shades.append(.88+.32*math.sin(lat))
        self.loft(rings,color,shades)

    def label(self, inscription, y, z, width, color, x=0):
        font = bpy.data.curves.new("Venue inscription", 'FONT')
        font.body, font.align_x, font.align_y = inscription, 'CENTER', 'CENTER'
        font.space_character, font.extrude, font.resolution_u = 1.15, .012, 3
        obj = bpy.data.objects.new("Lettering",font)
        bpy.context.scene.collection.objects.link(obj)
        bpy.context.view_layer.update()
        scale = width / obj.dimensions.x
        geom = obj.to_mesh()
        self.add([(x+v.co.x*scale, y+v.co.y*scale, z+v.co.z*scale) for v in geom.vertices],
                 [list(f.vertices) for f in geom.polygons],color)
        obj.to_mesh_clear()
        bpy.data.objects.remove(obj,do_unlink=True)
        bpy.data.curves.remove(font)

    def export(self, name, out):
        data = bpy.data.meshes.new(name)
        data.from_pydata(self.points, [], self.faces)
        attr = data.color_attributes.new(name='Tint', type='BYTE_COLOR', domain='POINT')
        attr.data.foreach_set('color', [c for rgba in self.colors for c in rgba])
        obj = bpy.data.objects.new(name, data)
        bpy.context.scene.collection.objects.link(obj)
        mat = bpy.data.materials.new(name)
        mat.use_nodes, mat.use_backface_culling = True, False
        nodes = mat.node_tree.nodes
        shader = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
        shader.inputs['Roughness'].default_value = .72
        tint = nodes.new('ShaderNodeVertexColor')
        tint.layer_name = 'Tint'
        mat.node_tree.links.new(tint.outputs['Color'], shader.inputs['Base Color'])
        data.materials.append(mat)
        bpy.context.view_layer.objects.active = obj
        for o in bpy.context.selected_objects:
            o.select_set(False)
        obj.select_set(True)
        bpy.ops.export_scene.gltf(filepath=str(out/(name+'.glb')), use_selection=True,
                                  export_texcoords=False, export_vertex_color='ACTIVE')
        print(name, len(data.vertices),len(data.polygons))
        return obj


def shrub(m,x,y,z,r):
    # Folded heliconia leaves with a raised central vein.
    for i in range(8 if m.low else 15):
        a, length = i*2.4, r*m.rng.uniform(.7,1.32)
        dx,dz = math.sin(a), math.cos(a)
        rise = .56+(i%4)*.24
        pts, shades, faces = [], [], []
        for k in range(5):
            t = k*.25
            for side in [-1,0,1]:
                width = side*.128*math.sin(t*math.pi)
                pts.append((x+length*(dx*t+dz*width), y+length*(rise*t+.29*math.sin(t*math.pi)-abs(width)*.45),
                            z+length*(dz*t-dx*width)))
                shades.append((.43+t*.72)*(1.28 if side==0 else 1))
            if k:
                for l in [0,1]:
                    j=(k-1)*3+l
                    faces.append((j,j+1,j+4,j+3))
        m.add(pts,faces,('518438','2f6744','88a54a','346442')[i%4],shades)


def palm(m,x,z,height):
    n=7 if m.low else 13
    m.pipe([(x,0,z),(x-.25,height*.52,z),(x,height,z)],[.29,.18,.14], '87684a',10)
    if not m.low:
        for j in range(1,15):
            h=j/16
            u=x-.25*(1-abs(h*2-1))
            m.pipe([(u,h*height,z),(u,h*height+.036,z)],.30-.15*h,'b89871')
    for i in range(n):
        a=i*2.4
        def tip(t,w=0):
            l=(2.6+.45*math.sin(i))*t
            return (x+l*math.cos(a)-w*math.sin(a),height+(3.6+i%3)*t-4.25*t*t-abs(w)*.59,
                    z+l*math.sin(a)+w*math.cos(a))
        if not m.low:
            m.pipe([tip(j/6) for j in range(7)],.035,'738438',4)
        pieces = 5 if m.low else 13
        for j in range(pieces):
            t=j/pieces
            w=.36*math.sin(.2+t*2.85)+.05
            for side in [-1,1]:
                m.add([tip(t),tip(t+1/pieces),tip(t+.81/pieces+.115,w*side*.86),tip(t+.115,w*side)],
                      [(0,1,2,3)],('437c3a','588b39','286643')[i%3],[1.1,.94,.69,.75])


def ragunan(m):
    box=m.block
    # Raised, layered hip roof with carved eaves and clay tile ridges.
    for side in [-1,1]:
        x=side*5.83
        box(x,1.87,0,1.47,3.74,1.32,bark,.07)
        for j in range(8):
            box(x+(j-3.5)*.174,2.21,.693,.127,2.7,.123,teak,.021)
        box(x,.69,0,1.88,1.38,1.78,stone,.07)
        for i in range(5):
            for j in range(3):
                box(x+(j-1)*.61,.17+i*.246,.9,.592,.224,.085,('887564','99846b','b39a78')[(i+j)%3],.015)
        for y in [.12,1.36,3.39]:
            box(x,y,0,2.02,.17,1.91,sand,.036)
        for k in [-1,1]:
            m.pipe([(x,2.5,.31),(x+k*1.38,3.72,.31)],.15,teak,6)
        box(x+side*1.91,.26,.66,4.8,.52,1.75,stone,.05)
        box(x+side*1.91,.525,.66,4.94,.12,1.88,sand,.025)
        for i in range(6):
            shrub(m,x+side*(i*.72+.15),.57,.65,.65)
        palm(m,side*8.3,-.43,5.1)
        # Sandstone elephant relief, ears, curled trunk and ivory tusks.
        m.oval(x,2.38,.88,.77,.78,.15,green)
        for k in [-1,1]:
            m.oval(x+k*.38,2.5,1.04,.25,.35,.12,'ac9376')
            m.oval(x+k*.16,2.48,1.29,.04,.04,.04,ink)
            m.pipe([(x+k*.18,2.32,1.18),(x+k*.24,2.1,1.34),(x+k*.29,2.15,1.49)],
                   [.065,.047,.01],ivory)
        m.oval(x,2.54,1.13,.35,.36,.2,sand)
        m.pipe([(x,2.52,1.27),(x,2.29,1.31),(x,1.99,1.36),(x+.11,1.89,1.39),(x+.18,1.96,1.4)],
               [.149,.121,.087,.069,.057],sand,12)
    box(0,4.16,0,14.26,1.37,1.41,bark,.09)
    box(0,4.18,.754,10.1,1.69,.29,green,.06)
    for y in [3.44,4.93]:
        box(0,y,.909,9.8,.04,.04,trim)
    m.label("TAMAN MARGASATWA",4.65,.93,4.17,trim)
    m.label("RAGUNAN",4.02,.94,6.22,ivory)
    for s in [-1,1]:
        for i in range(3):
            m.pipe([(s*(3.47+i*.3),3.9,.946),(s*(3.91+i*.3),4.39,.946)],.058,trim,6)
    box(0,5,0,15.7,.23,3.1,teak,.04)
    for i in range(7):
        box(0,5.11+i*.127,0,15.87-i*.68,.16,3.28-i*.418,('9f5134','a55632')[i%2],.038)
    if not m.low:
        for i in range(-24,25):
            x=i*.305
            h=min(1,(7.94-abs(x))/2.38)
            m.pipe([(x,5.08,1.64),(x,5.08+h*.91,1.64-1.47*h)],.054,'c57949',6)
    m.pipe([(-6,6.1,0),(-5.7,6,0),(5.7,6,0),(6,6.1,0)],.117,'723a25')


def service_hall(m):
    # 10.5 x 6 m shop-house. The 4.4 m centre shutter is driven by the game.
    b=m.block
    wall, red, amber = 'e6deca','ae3726','ed9a31'
    b(0, .044, 0, 10.48,.088,6,'8c9290')
    b(0, 2.04,-2.89,10.48,4,.2,wall)
    b(0, 1,-2.765,10.1,.2,.1,red)
    b(0, 5.45,0,10.49,2.14,6,wall,.04)
    b(0, 6.5,0,10.76,.23,6.25,iron,.036)
    for s in [-1,1]:
        b(s*5.08,2.25,0,.32,4.5,6,wall)
        b(s*3.72,2.21,2.84,3.02,4.36,.32,wall)
        b(s*3.97,1.99,3.04,1.9,2.42,.13,ink)
        for k in [-1,1]:
            b(s*3.97+k*.45,2,3.12,.84,2.24,.06,glass)
            b(s*3.97+k*.45,2.6,3.17,.84,.06,.05,ink)
        b(s*2.37,1.8,3.03,.32,3.6,.38,red,.04)
        for j in range(5):
            b(s*2.36,.2+j*.29,3.235,.32,.16,.04,amber if j%2 else ink)
        b(s*2.36,3.21,3.23,.39,.16,.08,ivory,.025)
        b(s*2.06,1.89,-.7,.23,3.78,.35,'325b89',.024)
        b(s*2.06,1.88,-.47,.14,1.26,.11,amber)
        b(s*1.13,.108,0,.51,.051,5.77,iron)
        b(s*1.42,.105,0,.061,.045,5.83,amber)
        b(s*2.78,1.35,-2.04,1.6,2.46,1.14,red,.05)
        for j in range(5):
            b(s*2.78,.57+.36*j,-1.44,1.48,.285,.08,iron,.02)
            b(s*2.78,.66+.36*j,-1.39,1.08,.05,.08,sand)
        for j in range(3):
            b(s*(.94+1.63*j),5.41,3.018,1.48,1.62,.09,ink)
            for k in [-1,1]:
                b(s*(.94+1.63*j)+k*.35,5.41,3.081,.645,1.49,.04,glass)
    b(0,4.03,3.1,10.73,1,.52,ink,.04)
    b(0,3.56,3.37,10.7,.084,.054,red)
    b(0,4.5,3.37,10.7,.055,.054,amber)
    m.label("BENGKEL JAYA",4.07,3.38,5.24,ivory)
    for j in [-1,0,1]:
        b(0,3.88,j*1.65,4.1,.092,.22,'fff8ce')
    for k in [-1,1]:
        for j in range(3):
            m.pipe([(k*(3.29+j*.41),3.83,3.42),(k*(3.58+j*.41),4.27,3.42)],.076,amber,6)


def clubhouse(m):
    # Shared architectural insert in front of the six club buildings.
    b=m.block
    for s in [-1,1]:
        b(s*1.11,1.59,.26,2.19,3.16,.18,ink,.025)
        b(s*1.11,1.59,.371,2.04,2.95,.06,'406475')
        b(s*1.11,2.29,.411,2.04,1.45,.03,'68899a')
        b(s*1.11,1.53,.422,2.04,.095,.055,ivory)
        m.pipe([(s*.18,1.05,.47),(s*.18,1.05,.57),(s*.18,1.83,.57),(s*.18,1.83,.47)],.035,trim)
        b(s*2.55,1.71,.34,.63,3.42,.83,ink,.06)
        b(s*2.55,1.82,.769,.08,2.64,.044,trim)
        b(s*5.33,1.7,.37,4.9,3.39,.46,bark,.042)
        for j in range(21 if not m.low else 13):
            b(s*(3.02+j*(.23 if not m.low else .38)),1.7,.67,.128,3.33,.18,teak,.021)
        b(s*5.36,.33,1,4.83,.66,.82,'9b8d7d',.041)
        b(s*5.36,.65,1,4.94,.095,.9,sand,.014)
        for j in range(5):
            shrub(m,s*(3.65+j*.88),.67,.96,.46+.12*(j%2))
        # The club's racket emblem.
        cx=s*5.29
        for r,col in [(.72,ink),(.675,trim),(.64,ink)]:
            m.pipe([(cx,2.32,1.52-r),(cx,2.32,1.57-r)],r,col,32)
        for k in [-1,1]:
            m.pipe([(cx+k*.23,1.91,1.02),(cx-k*.14,2.54,1.02)],.033,ivory)
            m.pipe([(cx-k*.14+.161*math.cos(a*TAU/18),2.54+.194*math.sin(a*TAU/18),1.02)
                    for a in range(19)],.035,ivory)
    b(0,3.31,.88,16,.27,1.72,ink,.047)
    for j in range(-6,7):
        b(j*1.14,3.16,1.17,.6,.068,.134,ivory)
    b(0,.019,.72,4.55,.038,1.44,'776e63')
    b(0,.042,.93,3.51,.025,.8,ink)


def padel_tower(m):
    # Outside the playing surface, leaving the spectator aisle clear.
    b=m.block
    b(0,.55,0,.34,1.1,.34,ink,.045)
    for y in [.12,.21,.9,.99]:
        b(0,y,0,.36,.043,.36,trim)
    b(0,3.52,0,.136,5.02,.136,iron)
    m.pipe([(0,5.58,0),(.62,6.05,0)],.043,iron)
    b(.36,6.04,0,.85,.12,.14,ink)
    b(.8,5.99,0,.55,.18,1.51,ink,.04)
    for k in [-1,1]:
        b(.8,5.89,k*.38,.47,.049,.68,'fff5d6')
        for j in range(5):
            b(.8,6.12,k*.38+j*.13-.26,.42,.09,.061,iron)


def court_seats(m):
    b=m.block
    for s in [-1,1]:
        m.pipe([(s*1.19,.07,.23),(s*1.19,.55,.1),(s*1.19,.06,-.22)],.046,iron)
        m.pipe([(s*1.19,.4,-.19),(s*1.19,1,-.31)],.035,iron)
    for j in range(4):
        b(0,.49,.26-j*.15,2.85,.082,.136,teak,.02)
    for j in range(2):
        b(0,.7+j*.21,-.295,2.85,.19,.092,teak,.023)
    b(1.87,.3,0,.7,.6,.62,'255889',.042)
    b(1.87,.61,0,.75,.12,.65,ivory,.027)
    for i in range(3):
        x=1.62+.196*i
        m.pipe([(x,.67,0),(x,.87,0),(x,.91,0),(x,.96,0)],[.07,.069,.04,.039], '86bdce')
        m.pipe([(x,.96,0),(x,1,0)],.042,'ec7429')
    for i in range(3):
        m.oval(-1.68-.142*i,.138,.12*math.cos(i),.075,.075,.075,'deef53')


def dugout(m):
    b=m.block
    for x in [-3.6,0,3.6]:
        m.pipe([(x,0,-.8),(x,1.53,-.8),(x,2.12,-.58),(x,2.4,0),(x,2.4,1)],.065,iron)
    b(0,1.15,-.85,7.27,2.25,.087,glass)
    b(0,2.34,.035,7.52,.14,2.18,ivory,.05)
    b(0,2.28,1.09,7.45,.36,.13,'ac262a')
    m.label("G E L O R A   B U N G   K A R N O",2.28,1.177,4.5,ivory)
    for i in range(8):
        x=(i-3.5)*.86
        b(x,.22,0,.34,.44,.47,ink)
        b(x,.52,.125,.69,.23,.73,'a32c32',.067)
        b(x,.93,-.19,.69,.97,.23,'d43738',.071)
        b(x,1.46,-.17,.5,.27,.2,'86242b',.057)
        for k in [-1,1]:
            b(x+k*.36,.65,.06,.1,.37,.48,ink,.031)


def grove(m):
    palm(m,0,0,5.82)
    for j in range(5):
        shrub(m,1.11*math.cos(j*2.4),0,1.1*math.sin(j*2.4),.84)
    for j in range(4):
        x,z=math.cos(j*1.59)*1.54,math.sin(j*1.59)*1.54
        m.oval(x,.16,z,.62,.38,.55,'827962')


MODELS = {'zoo-portal':ragunan, 'service-hall':service_hall, 'clubhouse':clubhouse,
          'padel-tower':padel_tower, 'court-seats':court_seats, 'dugout':dugout, 'grove':grove}


def build(out, names):
    for i,name in enumerate(names):
        for lite in (True,False):
            m=Mesh(lite)
            MODELS[name](m)
            obj=m.export(name+('-lite' if lite else ''),Path(out))
            obj.hide_set(lite)
            obj.location.x=(i+1)*30


if __name__ == '__main__':
    build(sys.argv[-1], MODELS)
