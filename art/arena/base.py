"""Markas Cawang: boulevard gate, median, black inner gate and the yard behind it.

Game metres: x across the boulevard (0 = median), y up, z towards Jl. MT Haryono.
Runs headless from build.sh, or in an open Blender through exec without touching other objects.
"""
import bpy, bmesh
from math import pi, sin, cos, radians
from pathlib import Path

OUT = Path(globals().get('OUT') or Path(__file__).resolve().parents[2] / 'public/assets/arena')
if bpy.app.background: bpy.ops.wm.read_factory_settings(use_empty=True)
old = bpy.data.collections.get('CawangBase')
if old:
    for o in list(old.objects): bpy.data.objects.remove(o, do_unlink=True)
    bpy.data.collections.remove(old)
col = bpy.data.collections.new('CawangBase'); bpy.context.scene.collection.children.link(col)

RED, DARKRED, BLACK, STONE, GOLD = 'bf2b35', '96212a', '2d323a', '454c56', 'ecc45c'
GREEN, LEAF, LEAF2, GRASS, WHITE, KERB = '2b7a60', '4d7a35', '6d9440', '6f9a49', 'eeeae0', '24282c'
CREAM, ROOF, ROOF2, GLASS, CONCRETE = 'e6ddc5', 'b0503a', '963f2f', '35505a', '9b9c96'

faces = {'paint': [], 'gold': []}          # (points, colour)
def rgb(h): return [(int(h[i:i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)] + [1]
def face(pts, c): faces['gold' if c == GOLD else 'paint'].append(([(p[0], -p[2], p[1]) for p in pts], c))

def prism(poly, z0, z1, c, side=None, at=None):
    """Extrude an x/y outline (counter-clockwise from the street) between z0 and z1."""
    f = at or (lambda x, y, z: (x, y, z))
    n = len(poly)
    face([f(x, y, z1) for x, y in poly], c)
    face([f(x, y, z0) for x, y in reversed(poly)], c)
    for i in range(n):
        (a, b), (d, e) = poly[i], poly[(i + 1) % n]
        face([f(a, b, z1), f(a, b, z0), f(d, e, z0), f(d, e, z1)], side or c)

def box(x, y, z, w, h, d, c, b=0, yaw=0):
    """Centre x/z, bottom y. A bevel b keeps the big masses from looking razor cut."""
    cs, sn = cos(yaw), sin(yaw)
    def at(px, py, pz): return (x + px * cs + pz * sn, y + py, z - px * sn + pz * cs)
    if not b: return prism([(-w/2, 0), (w/2, 0), (w/2, h), (-w/2, h)], -d/2, d/2, c, at=at)
    def ring(i, py): 
        a, e = w/2 - i, d/2 - i
        return [at(*p) for p in ((-a, py, e - b), (-a + b, py, e), (a - b, py, e), (a, py, e - b), (a, py, -e + b), (a - b, py, -e), (-a + b, py, -e), (-a, py, -e + b))]
    rings = [ring(0, 0), ring(0, h - b), ring(b, h)]
    for lo, hi in zip(rings, rings[1:]):
        for i in range(8): j = (i + 1) % 8; face([lo[i], lo[j], hi[j], hi[i]], c)
    face(rings[-1], c)

def tube(x, y, z, r, h, c, top=None, n=10):
    t = r if top is None else top
    lo = [(x + r * cos(2*pi*i/n), y, z - r * sin(2*pi*i/n)) for i in range(n)]
    hi = [(x + t * cos(2*pi*i/n), y + h, z - t * sin(2*pi*i/n)) for i in range(n)]
    for i in range(n):
        j = (i + 1) % n
        face([lo[i], lo[j], hi[j], hi[i]] if t else [lo[i], lo[j], hi[i]], c)
    if t: face(hi, c)

def bush(x, y, z, r, c, seed=0):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1)
    for f in bm.faces:
        pts = []
        for v in f.verts:
            k = r * (1 + .1 * sin(v.co.x * 9 + seed) * cos(v.co.y * 8 + v.co.z * 7))
            pts.append((x + v.co.x * k, y + v.co.z * k * .82, z - v.co.y * k))
        face(pts, c)
    bm.free()

FONT = '/System/Library/Fonts/Supplemental/Times New Roman Bold.ttf'
font = bpy.data.fonts.load(FONT, check_existing=True)
def text(s, size, at, depth=.09, c=GOLD, spacing=1.0, back=False):
    """Real raised lettering. at(x, y, z) places a point of the flat text in the world."""
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = s; cu.font = font; cu.size = size
    cu.align_x = 'CENTER'; cu.extrude = depth / 2; cu.resolution_u = 2; cu.space_character = spacing
    o = bpy.data.objects.new('t', cu); col.objects.link(o)
    bpy.context.view_layer.update()
    me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    for p in me.polygons:
        if p.normal.z < -.9 and not back: continue       # Hidden against the stone.
        face([at(*me.vertices[i].co) for i in p.vertices], c)
    o.to_mesh_clear(); bpy.data.objects.remove(o); bpy.data.curves.remove(cu)
def flat(x, y, z, back=False):
    return (lambda a, b, d: (x - a, y + b, z - d)) if back else (lambda a, b, d: (x + a, y + b, z + d))

def star(x, y, z, r, back=False, depth=.12):
    pts = [(r * (1 if i % 2 == 0 else .42) * sin(-i * pi/5), r * (1 if i % 2 == 0 else .42) * cos(i * pi/5)) for i in range(10)]
    prism(pts, 0, depth, GOLD, at=flat(x, y, z, back))
def ringplate(x, y, z, r, w, back=False, depth=.12, n=28, c=GOLD):
    f = flat(x, y, z, back)
    for i in range(n):
        a, b = 2*pi*i/n, 2*pi*(i+1)/n
        prism([((r-w)*cos(a), (r-w)*sin(a)), (r*cos(a), r*sin(a)), (r*cos(b), r*sin(b)), ((r-w)*cos(b), (r-w)*sin(b))], 0, depth, c, at=f)
def emblem(x, y, z, r, back=False):
    """The arena's own crosshair and star, not a real unit's insignia."""
    ringplate(x, y, z, r, r * .16, back)
    star(x, y, z, r * .6, back)
    f = flat(x, y, z, back)
    for i in range(4):
        a = i * pi/2
        q = [(r*.78, -r*.06), (r*1.3, -r*.06), (r*1.3, r*.06), (r*.78, r*.06)]
        prism([(u*cos(a) - v*sin(a), u*sin(a) + v*cos(a)) for u, v in q], 0, .1, GOLD, at=f)
def shield(x, y, z, w, h, inner, back=False):
    o = lambda k: [(0, -h/2*k), (w/2*k, -h*.12*k), (w/2*k, h/2*k), (-w/2*k, h/2*k), (-w/2*k, -h*.12*k)]
    prism(o(1), 0, .1, GOLD, at=flat(x, y, z, back)); prism(o(.76), .1, .14, inner, at=flat(x, y, z, back))
    star(x, y + h*.08, z + (-.14 if back else .14), w*.24, back, .04)

# ---------------------------------------------------------------- boulevard
def median(z0, z1, half):
    """Grass island with a rounded nose at both ends and striped kerbs."""
    n = 10
    out = [(half * cos(pi*i/n), z1 - half + half * sin(pi*i/n)) for i in range(n + 1)]
    out += [(-half * cos(pi*i/n), z0 + half - half * sin(pi*i/n)) for i in range(n + 1)]
    pts = []
    for i, a in enumerate(out):             # one-metre stripes along the straight runs
        b = out[(i + 1) % len(out)]; L = ((a[0]-b[0])**2 + (a[1]-b[1])**2) ** .5; k = max(1, round(L))
        pts += [(a[0] + (b[0]-a[0])*j/k, a[1] + (b[1]-a[1])*j/k) for j in range(k)]
    inn = [(x * (half - .24) / half, z0 + .24 + (z - z0) * (z1 - z0 - .48) / (z1 - z0)) for x, z in pts]
    m = len(pts); stripe = 0
    for i in range(m):
        j = (i + 1) % m; c = [WHITE, KERB][(stripe // 1) % 2]; stripe += 1
        a, b, p, q = pts[i], pts[j], inn[i], inn[j]
        face([(a[0], 0, a[1]), (a[0], .2, a[1]), (b[0], .2, b[1]), (b[0], 0, b[1])][::-1], c)
        face([(a[0], .2, a[1]), (b[0], .2, b[1]), (q[0], .2, q[1]), (p[0], .2, p[1])][::-1], c)
    face([(x, .19, z) for x, z in inn][::-1], GRASS)
median(-39, 5.4, 1.9)
for s in (-1, 1):
    for i in range(48):                      # kerb between the lane and the footpath
        box(s * 9.55, 0, 5.5 - i, .3, .2, 1, [WHITE, KERB][i % 2])
    for i in range(9): box(s * 5.65, .012, 2 - i * 5, .14, .012, 2.4, WHITE)
for i in range(9): box(-8.46 + i * .82, .012, 7.2, .42, .012, 2.2, WHITE); box(1.9 + i * .82, .012, 7.2, .42, .012, 2.2, WHITE)
for i in range(5):                           # white pots at the nose
    x = -1 + i * .5; z = 3.9 + .5 * cos(x * 1.5)
    tube(x, .19, z, .13, .3, WHITE, .19); bush(x, .66, z, .24, [LEAF, LEAF2][i % 2], i)
for i in range(7):
    for s in (-.75, .75): bush(s, .36, -5 - i * 4.8, .42, [LEAF, LEAF2][i % 2], i + s)

# ---------------------------------------------------------------- outer gate, z = 0
box(0, .19, 0, 3.1, .5, 2.6, STONE, .08)
box(0, .69, 0, 2.5, 7.3, 1.9, RED, .1)
for s in (-1, 1): box(s * .98, .69, 0, .36, 7.0, 2.16, DARKRED, .05)
box(0, 7.99, 0, 3.0, .34, 2.4, BLACK, .08)
for back in (False, True):
    z = -.95 if back else .95
    f = lambda y: flat(0, y, z, back)
    emblem(0, 7.0, z, .56, back)
    prism([(-.55, -.45), (.55, -.45), (0, .55)], 0, .12, GOLD, at=f(5.45))
    prism([(0, -.62), (.6, 0), (0, .62), (-.6, 0)], 0, .12, GOLD, at=f(4.1))
    prism([(-.3, -.3), (.3, -.3), (.3, .3), (-.3, .3)], .12, .16, RED, at=f(4.1))
    prism([(-.52, -.52), (.52, -.52), (.52, .52), (-.52, .52)], 0, .12, GOLD, at=f(2.75))
    ringplate(0, 2.75, z + (-.12 if back else .12), .36, .12, back, .05, 18, RED)
    prism([(-.6, .5), (0, -.4), (.6, .5), (.3, .5), (0, .05), (-.3, .5)], 0, .12, GOLD, at=f(1.5))
wing = [(1.1, 6.35), (10.5, 5.3), (11.1, 4.0), (11.9, 4.0), (11.75, 5.15), (14.4, 4.85), (14.4, 5.35), (11.9, 5.95), (11.55, 6.95), (11.1, 6.95), (10.85, 6.15), (1.1, 7.55)]
for s in (-1, 1):
    # Concave outline, so extrude it in convex slices.
    for part in ([(1.1, 6.35), (10.5, 5.3), (10.85, 6.15), (1.1, 7.55)], [(10.5, 5.3), (11.1, 4.0), (11.9, 4.0), (11.75, 5.15), (11.9, 5.95), (10.85, 6.15)],
                 [(10.85, 6.15), (11.9, 5.95), (11.55, 6.95), (11.1, 6.95)], [(11.75, 5.15), (14.4, 4.85), (14.4, 5.35), (11.9, 5.95)]):
        prism([(s*x, y) for x, y in (part if s > 0 else reversed(part))], -.42, .42, BLACK)
    rib = [(1.3, 6.9), (10.6, 5.68), (10.65, 5.8), (1.3, 7.05)]
    for z0, z1 in ((.42, .47), (-.47, -.42)): prism([(s*x, y) for x, y in (rib if s > 0 else reversed(rib))], z0, z1, STONE)
    box(s * 12.6, 0, 0, 4.5, .45, 2.9, STONE, .06)
    box(s * 12.6, .45, 0, 4.1, 3.6, 2.4, RED, .1)
    box(s * 12.6, 4.05, 0, 4.4, .25, 2.7, DARKRED, .06)
    for z in (1.21, -1.21):
        for k in (-1, 1): box(s * 12.6 + k * 1.1, .9, z, 1.5, 2.7, .06, DARKRED)
# Lettering stands on an arched rail above the wings.
label, R, cy = 'MARKAS CAWANG', 5.2, 4.55
span = radians(98); steps = 26
for i in range(steps):
    a, b = pi/2 + span/2 - span*i/steps, pi/2 + span/2 - span*(i+1)/steps
    prism([((R-.12)*cos(a), cy + (R-.12)*sin(a)), ((R-.12)*cos(b), cy + (R-.12)*sin(b)), (R*cos(b), cy + R*sin(b)), (R*cos(a), cy + R*sin(a))], -.1, .1, BLACK)
for a in (-.62, -.31, .31, .62):
    x = R * sin(a); base = 7.55 - (abs(x) - 1.1) * .143
    box(x, base - .1, 0, .12, cy + R * cos(a) - base + .05, .12, BLACK)
for i, ch in enumerate(label):
    if ch == ' ': continue
    a = -span/2 * .94 + span * .94 * i / (len(label) - 1)
    def at(px, py, pz, a=a):
        r = R + .08 + py
        return (r * sin(a) + px * cos(a), cy + r * cos(a) - px * sin(a), pz)
    text(ch, .95, at, .16, back=True)

# ---------------------------------------------------------------- inner gate, z = -48
Z = -48
def finial(x, y):
    for i, (w, h) in enumerate(((2.1, .22), (1.5, .3), (1.75, .16), (1.0, .34), (1.2, .14), (.6, .3))):
        box(x, y, Z, w, h, w, BLACK if i % 2 == 0 else STONE, .04); y += h
    tube(x, y, Z, .2, .55, BLACK, 0, 8)
for x, w in ((-12.2, 3.2), (0, 2.6), (12.2, 3.2)):
    box(x, 0, Z, w + .5, .7, 2.7, STONE, .08)
    box(x, .7, Z, w, 5.5, 2.1, BLACK, .08)
    for y in (1.35, 5.75): box(x, y, Z, w + .12, .14, 2.24, STONE, .03)
    box(x, 6.2, Z, w + .45, .3, 2.6, STONE, .06)
top = [(-13.4, 6.5), (13.4, 6.5), (13.4, 7.35), (10.2, 7.55), (7.4, 8.7), (4, 9.25), (0, 9.42), (-4, 9.25), (-7.4, 8.7), (-10.2, 7.55), (-13.4, 7.35)]
prism(top, Z - .75, Z + .75, BLACK)
for (a, b), (c, d) in zip(top[2:], top[3:]):       # coping follows the arch
    prism([(a, b), (a, b + .2), (c, d + .2), (c, d)][::-1], Z - .95, Z + .95, STONE)
box(0, 6.42, Z, 26.8, .16, 1.75, STONE)
for x in (-12.2, 12.2): finial(x, 7.5)
for back in (False, True):
    z = Z + (-.75 if back else .75)
    text('MARKAS CAWANG', 1.12, flat(0, 7.85, z, back), .14, spacing=1.06)
    text('ARENA GUN', .92, flat(0, 6.83, z, back), .14, spacing=1.12)
z = Z + 1.05
emblem(0, 5.05, z, .5)
for i, c in enumerate((DARKRED, GREEN, '27466b')): shield(0, 3.85 - i * 1.02, z, .78, .88, c)
for x in (-12.2, 12.2):                             # tall gold daggers
    f = flat(x, 0, z)
    blade = [(0, 1.75), (.27, 2.35), (.2, 4.0), (0, 5.5), (-.2, 4.0), (-.27, 2.35)]
    prism(blade, 0, .1, GOLD, at=f)
    prism([(-.035, 2.2), (.035, 2.2), (.035, 5.0), (-.035, 5.0)], .1, .15, 'a87722', at=f)
    prism([(-.42, 1.62), (.42, 1.62), (.42, 1.8), (-.42, 1.8)], 0, .16, GOLD, at=f)
    prism([(-.1, .95), (.1, .95), (.13, 1.62), (-.13, 1.62)], 0, .16, GOLD, at=f)
for x in (-12.2, 0, 12.2):                          # planters
    w = 3.6 if x else 3.4
    box(x, 0, Z + 2.0, w, .55, 1.2, STONE, .05)
    for i in range(5): bush(x - w * .38 + i * w * .19, .78, Z + 2 + .16 * sin(i * 2), .46, [LEAF, LEAF2][i % 2], i + x)
    for i in range(6): bush(x - w * .4 + i * w * .16, 1.13, Z + 2.25, .08, ['e8c33d', 'd9503f'][i % 2])
def leaf(x0, z0, yaw, w):
    """Iron gate leaf hinged at x0, z0."""
    cs, sn = cos(yaw), sin(yaw)
    def put(u, y, ww, h, d, c): box(x0 + u * cs, y, z0 - u * sn, ww, h, d, c, yaw=yaw)
    put(w/2, .12, w, .5, .08, BLACK)
    for y in (.62, 1.7, 2.35): put(w/2, y, w, .09, .1, GREEN)
    k = round(w / .3)
    for i in range(k + 1):
        u = i * w / k; h = 2.35 + .3 * sin(pi * i / k)
        put(u, .3, .055, h, .055, GREEN)
        tube(x0 + u * cs, .3 + h, z0 - u * sn, .055, .26, GOLD, 0, 4)
leaf(-10.45, Z, 0, 4.5); leaf(-1.45, Z, pi, 4.5)     # west bay shut
leaf(1.45, Z, radians(68), 4.4); leaf(10.45, Z, radians(112), 4.4)   # east bay stands open
for s in (-1, 1):                                    # guard posts
    x, z = s * 12.5, -41.2
    box(x, 0, z, 2.5, .25, 2.5, CONCRETE, .04)
    box(x, .25, z, 2.1, 1.05, 2.1, RED, .04)
    for a in (-1, 1):
        for b in (-1, 1): box(x + a * .97, 1.3, z + b * .97, .16, 1.25, .16, BLACK)
    box(x, 1.3, z, 1.86, 1.2, 1.86, GLASS)
    box(x, 2.55, z, 2.8, .2, 2.8, BLACK, .05); box(x, 2.75, z, 2.0, .16, 2.0, RED, .04)

# ---------------------------------------------------------------- yard behind the gate
def barrack(x, z, w, d, h, doors, side):
    """Low hall with a tiled gable roof; its windows face the yard."""
    box(x, 0, z, w + .5, .3, d + .5, CONCRETE)
    box(x, .3, z, w, .8, d, GREEN); box(x, 1.1, z, w, h - 1.1, d, CREAM)
    long_z = d > w
    L, W = (d, w) if long_z else (w, d)
    def g(u, y, v): return (x + v, y, z + u) if long_z else (x - u, y, z + v)
    e, r = W/2 + .75, h + W * .3
    quad = lambda p, c: (face(p, c), face(p[::-1], c))
    rows = 7
    for s in (-1, 1):
        for i in range(rows):                        # stepped courses read as tiles
            t0, t1 = i / rows, (i + 1) / rows
            y = lambda t: h - .22 + (r - h + .22) * t
            a = [g(-L/2 - .6, y(t0) + .07, s*e*(1-t0)), g(L/2 + .6, y(t0) + .07, s*e*(1-t0)), g(L/2 + .6, y(t1), s*e*(1-t1)), g(-L/2 - .6, y(t1), s*e*(1-t1))]
            quad(a, [ROOF, ROOF2][i % 2])
            low = [g(-L/2 - .6, y(t0) - .05, s*e*(1-t0)), g(L/2 + .6, y(t0) - .05, s*e*(1-t0))]
            quad([low[0], low[1], a[1], a[0]], ROOF2)
    for u in (-L/2, L/2): quad([g(u, h, -W/2), g(u, h, W/2), g(u, r - .1, 0)], CREAM)
    box(x, r - .06, z, .34 if long_z else L + 1.3, .2, L + 1.3 if long_z else .34, ROOF2)
    k = int(L // 3)
    for i in range(k):
        u = -L/2 + (i + .5) * L / k
        px, _, pz = g(u, 0, side * (W/2 + .03))
        door = i in doors
        dims = (1.3, 2.2) if door else (1.7, 1.15)
        y0 = .3 if door else 1.35
        for grow, c, dep in ((.22, WHITE, .06), (0, DARKRED if door else GLASS, .1)):
            a, b = dims[0] + grow, dims[1] + grow
            box(px, y0 - (0 if door else grow/2), pz, dep if long_z else a, b, a if long_z else dep, c)
barrack(-11.6, -73, 5.2, 34, 3.3, (2, 8), 1)
barrack(11.6, -73, 5.2, 34, 3.3, (2, 8), -1)
barrack(0, -94.2, 16.5, 6.4, 4.2, (2,), 1)
box(0, 0, -90.2, 5.4, .3, 1.9, CONCRETE)
for s in (-1, 1): tube(s * 2.3, .3, -89.7, .17, 3.0, WHITE, n=10)
box(0, 3.3, -90.1, 5.6, .3, 2.2, DARKRED, .05)
emblem(0, 4.05, -89.0, .42)
tube(0, 0, -68, 1.5, .3, WHITE, n=16); tube(0, .3, -68, .95, .3, RED, n=16); tube(0, .6, -68, .07, 9.2, WHITE, .05, 8); bush(0, 9.9, -68, .12, GOLD)
for s in (-1, 1): box(s * 8.2, .012, -73, .12, .012, 36, WHITE)
for i in range(9): box(0, .012, -53 - i * 1.4, 7, .012, .1, WHITE)

# Perimeter: red base, white panels, black coping.
def wall(x0, z0, x1, z1):
    L = ((x1-x0)**2 + (z1-z0)**2) ** .5; k = max(1, round(L / 4)); along_z = abs(z1-z0) > abs(x1-x0)
    for i in range(k):
        t = (i + .5) / k; x, z, l = x0 + (x1-x0)*t, z0 + (z1-z0)*t, L / k
        s = (lambda a, b: (a, b)) if along_z else (lambda a, b: (b, a))
        w, d = s(.3, l); box(x, 0, z, w, .7, d, DARKRED)
        w, d = s(.2, l); box(x, .7, z, w, 1.35, d, WHITE)
        w, d = s(.4, l); box(x, 2.05, z, w, .16, d, BLACK)
        px, pz = (x, z - l/2) if along_z else (x - l/2, z)
        box(px, 0, pz, .5, 2.45, .5, RED, .04)
for s in (-1, 1): wall(s * 14.75, -98, s * 14.75, -1.3)
wall(-14.75, -98, 14.75, -98)
for s in (-1, 1): wall(min(s * 13.9, s * 14.75), Z, max(s * 13.9, s * 14.75), Z)

# ---------------------------------------------------------------- mesh and export
me = bpy.data.meshes.new('markas-cawang'); bm = bmesh.new()
layer = bm.loops.layers.color.new('Color')
for slot, name in enumerate(('paint', 'gold')):
    for pts, c in faces[name]:
        f = bm.faces.new([bm.verts.new(p) for p in pts]); f.material_index = slot
        for l in f.loops: l[layer] = rgb(c)
bmesh.ops.remove_doubles(bm, verts=[v for v in bm.verts if v.link_faces[0].material_index == 1], dist=.0004)
bmesh.ops.triangulate(bm, faces=bm.faces[:])
bm.to_mesh(me); bm.free()
for name, rough, metal in (('paint', .78, 0), ('gold', .36, .15)):
    m = bpy.data.materials.get('cawang-' + name) or bpy.data.materials.new('cawang-' + name); m.use_nodes = True
    nt = m.node_tree; p = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal
    if name == 'gold':                       # Keeps the lettering readable after dark.
        p.inputs['Emission Color'].default_value = rgb('7a5a22'); p.inputs['Emission Strength'].default_value = 1
    if not p.inputs['Base Color'].is_linked:
        a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Color'; nt.links.new(a.outputs['Color'], p.inputs['Base Color'])
    me.materials.append(m)
# The exporter only writes the active colour layer.
me.color_attributes.active_color_index = 0
me.color_attributes.render_color_index = 0
obj = bpy.data.objects.new('markas-cawang', me); col.objects.link(obj)
bpy.ops.object.select_all(action='DESELECT'); obj.select_set(True); bpy.context.view_layer.objects.active = obj
bpy.ops.export_scene.gltf(filepath=str(OUT / 'markas-cawang.glb'), export_format='GLB', export_yup=True, use_selection=True,
    export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_animations=False)
print('triangles', len(me.polygons), 'size', [round(v, 2) for v in obj.dimensions])
