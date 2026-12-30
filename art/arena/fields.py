"""The gun maps. Colliders come from the relay, this only dresses them. Cawang grows with the team size.

Game metres: x to the right of blue, y up, z towards the blue spawn. One GLB per map.
Runs headless from build.sh. ONLY=downtown builds a single map, SHOT=dir also renders previews.
"""
import bpy, json, os, random, subprocess
from math import pi, sin, cos, hypot
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(os.environ.get('OUT') or ROOT / 'public/assets/arena')
maps = json.loads(subprocess.check_output([os.environ.get('NODE', 'node'), '-e',
    "import('./relay/arena-world.mjs').then(m => console.log(JSON.stringify({ ...m.fields, ...Object.fromEntries([1, 2, 3, 4, 5].map(n => ['cawang' + n, m.bounds(true, n, 0)])) })))"], cwd=ROOT))

faces = []
def rgb(h, k=1): return [min(1, (int(h[i:i + 2], 16) / 255) ** 2.2 * k) for i in (0, 2, 4)]
def face(pts, c, flat=False): faces.append(([(p[0], -p[2], p[1]) for p in pts], c, flat))
def quad(a, b, c, d, col, flat=False): face([a, b, c, d], col, flat)

def box(x, y, z, w, h, d, c, b=0, yaw=0, top=None):
    """Centre x/z, bottom y. b chamfers the upright edges and the rim. top recolours the lid."""
    cs, sn = cos(yaw), sin(yaw)
    def at(px, py, pz): return (x + px * cs + pz * sn, y + py, z - px * sn + pz * cs)
    a, e = w / 2, d / 2
    if not b:
        lo = [at(*p) for p in ((-a, 0, e), (a, 0, e), (a, 0, -e), (-a, 0, -e))]
        hi = [at(*p) for p in ((-a, h, e), (a, h, e), (a, h, -e), (-a, h, -e))]
        for i in range(4): j = (i + 1) % 4; face([lo[i], lo[j], hi[j], hi[i]], c)
        face(hi, top or c)
        if y > .3: face(lo[::-1], c)
        return
    def ring(i, py):
        m, n = a - i, e - i
        return [at(*p) for p in ((-m, py, n - b), (-m + b, py, n), (m - b, py, n), (m, py, n - b),
                                 (m, py, -n + b), (m - b, py, -n), (-m + b, py, -n), (-m, py, -n + b))]
    rings = [ring(0, 0), ring(0, h - b), ring(b, h)]
    for lo, hi in zip(rings, rings[1:]):
        for i in range(8): j = (i + 1) % 8; face([lo[i], lo[j], hi[j], hi[i]], c)
    face(rings[-1], top or c)
    if y > .3: face(rings[0][::-1], c)

def loft(rings, c, cap=True):
    """Skin closed rings, each counter-clockwise seen from above."""
    for lo, hi in zip(rings, rings[1:]):
        for i in range(len(lo)): j = (i + 1) % len(lo); face([lo[i], lo[j], hi[j], hi[i]], c)
    if cap: face(rings[-1], c)
def circle(x, y, z, r, n, r2=None): return [(x + r * cos(2*pi*i/n), y, z - (r2 or r) * sin(2*pi*i/n)) for i in range(n)]
def tube(x, y, z, r, h, c, top=None, n=10): loft([circle(x, y, z, r, n), circle(x, y + h, z, r if top is None else max(top, .01), n)], c)
def dome(x, y, z, r, h, c, n=16, r2=None, k=5):
    loft([circle(x, y + h * sin(pi/2*i/k), z, max(.01, r * cos(pi/2*i/k)), n, max(.01, (r2 or r) * cos(pi/2*i/k))) for i in range(k + 1)], c)
def rod(a, b, r, c, n=6):
    """A pipe between two points."""
    d = [b[i] - a[i] for i in range(3)]; L = hypot(*d); d = [v / L for v in d]
    u = (0, 1, 0) if abs(d[1]) < .9 else (1, 0, 0)
    s = [d[1]*u[2]-d[2]*u[1], d[2]*u[0]-d[0]*u[2], d[0]*u[1]-d[1]*u[0]]; m = hypot(*s); s = [v / m for v in s]
    t = [d[1]*s[2]-d[2]*s[1], d[2]*s[0]-d[0]*s[2], d[0]*s[1]-d[1]*s[0]]
    ring = lambda p: [tuple(p[k] + r * (cos(2*pi*i/n) * s[k] + sin(2*pi*i/n) * t[k]) for k in range(3)) for i in range(n)]
    loft([ring(a), ring(b)], c); face(ring(a)[::-1], c)
def floor(x, z, w, d, c, y): quad((x-w/2, y, z+d/2), (x+w/2, y, z+d/2), (x+w/2, y, z-d/2), (x-w/2, y, z-d/2), c, True)
def ring(x, z, r, w, c, y, n=36):
    for i in range(n):
        a, b = 2*pi*i/n, 2*pi*(i+1)/n
        P = lambda q, t: (x + q*cos(t), y, z - q*sin(t))
        quad(P(r-w, a), P(r, a), P(r, b), P(r-w, b), c, True)

def sides(b):
    """The four faces of a collider: point(along, up, out), width."""
    x, z, w, d = b['x'], b['z'], b['w'], b['d']
    yield (lambda u, v, o: (x + u, v, z + d/2 + o)), w
    yield (lambda u, v, o: (x - u, v, z - d/2 - o)), w
    yield (lambda u, v, o: (x + w/2 + o, v, z - u)), d
    yield (lambda u, v, o: (x - w/2 - o, v, z + u)), d
def panel(P, u0, u1, v0, v1, o, c):
    """A plate that stands o proud of the face, with its edges."""
    f = [P(u0, v0, o), P(u1, v0, o), P(u1, v1, o), P(u0, v1, o)]; g = [P(u0, v0, 0), P(u1, v0, 0), P(u1, v1, 0), P(u0, v1, 0)]
    face(f, c)
    if o > .04:
        for i in range(4): j = (i + 1) % 4; face([g[i], g[j], f[j], f[i]], c)
def rows(width, step, edge=.8):
    n = max(1, int((width - edge) / step)); return [(i - (n - 1) / 2) * step for i in range(n)]

# Scenery that has no collider belongs outside the walls or well overhead.
# ---- Building kit. Windows, doors and shutters are cut into the walls, not painted on them.
def tone(c, k=1):
    """Hex or linear colour, brightened by k."""
    return tuple(min(1, v * k) for v in (rgb(c) if isinstance(c, str) else c))
def blend(a, b, t): a, b = tone(a), tone(b); return tuple(p + (q - p) * t for p, q in zip(a, b))
def slab(P, u0, u1, v0, v1, o0, o1, c, back=False):
    """A block on a wall between two depths. The hidden back is left out."""
    a = [P(u0, v0, o0), P(u1, v0, o0), P(u1, v1, o0), P(u0, v1, o0)]; f = [P(u0, v0, o1), P(u1, v0, o1), P(u1, v1, o1), P(u0, v1, o1)]
    face(f, c)
    for i in range(4): j = (i + 1) % 4; face([a[i], a[j], f[j], f[i]], c)
    if back: face(a[::-1], c)
def pane(P, u0, u1, v0, v1, o, c): face([P(u0, v0, o), P(u1, v0, o), P(u1, v1, o), P(u0, v1, o)], c)
def wall(P, L, y0, y1, c, holes=(), cuts=()):
    """A wall face with openings left out."""
    vs = sorted({y0, y1, *[v for v in cuts if y0 < v < y1], *[v for q in holes for v in q[2:4] if y0 < v < y1]})
    for a, b in zip(vs, vs[1:]):
        u = -L/2
        for q in sorted(q for q in holes if q[2] < b - .001 and q[3] > a + .001) + [(L/2, L/2, 0, 0)]:
            if q[0] > u + .001: pane(P, u, q[0], a, b, 0, c)
            u = max(u, q[1])
def recess(P, u0, u1, v0, v1, deep, side, back):
    """The four cheeks and the back of an opening."""
    f = [P(u0, v0, 0), P(u1, v0, 0), P(u1, v1, 0), P(u0, v1, 0)]; g = [P(u0, v0, -deep), P(u1, v0, -deep), P(u1, v1, -deep), P(u0, v1, -deep)]
    for i in range(4): j = (i + 1) % 4; face([f[i], f[j], g[j], g[i]], side)
    if back: face(g, back)
GLASS = '25323d'
def glazing(q):
    """Glass that faces the sky: nobody inside sees it and the sun ignores it, but a bullet can break it."""
    face(q, GLASS)
def shutter(P, q, c, side):
    u0, u1, v0, v1 = q; recess(P, u0, u1, v0, v1, .2, side, None); n = max(3, int((v1 - v0)/.22)); s = (v1 - v0)/n
    for i in range(n):
        a = v0 + i*s
        face([P(u0, a, -.2), P(u1, a, -.2), P(u1, a + s*.6, -.13), P(u0, a + s*.6, -.13)], c); face([P(u0, a + s*.6, -.13), P(u1, a + s*.6, -.13), P(u1, a + s, -.2), P(u0, a + s, -.2)], c)
def leaf(P, q, c, side, trim):
    u0, u1, v0, v1 = q; recess(P, u0, u1, v0, v1, .14, side, c); w = u1 - u0
    # Recessed panels with a light bottom bevel and a brass lever.
    for a, b in ((.08, .46), (.54, .92)):
        l, r = u0+w*.14, u1-w*.14
        y, t = v0+(v1-v0)*a, v0+(v1-v0)*b
        pane(P, l, r, y, t, -.128, tone(c, .55))
        pane(P, l+.035, r-.035, y+.04, t-.04, -.117, tone(c, 1.21))
        pane(P, l, r, y, y+.027, -.116, tone(c, 1.58))
    pane(P, u1-.164, u1-.078, v0+.927, v0+1.15, -.124, '3d342c')
    slab(P, u1-.296, u1-.096, v0+1.05, v0+1.09, -.134, -.055, 'ceac6a')
    # Front and reveals share the same three strips.
    for a, b in ((u0-.1, u0), (u1, u1+.1)):
        pane(P, a, b, v0, v1, .05, trim)
        for i, j in ((a, -1), (b, 1)):
            quad(P(i, v0, .05*j), P(i, v0, -.05*j), P(i, v1, -.05*j), P(i, v1, .05*j), trim)
    slab(P, u0-.1, u1+.1, v1, v1+.1, 0, .05, trim)
def cooler(P, u, v):
    """Wall-mounted condenser with a vent and two folded steel brackets."""
    slab(P, u-.42, u+.42, v, v+.56, 0, .38, 'c9c7bf')
    face([P(u-.12+.22*cos(pi*i/5), v+.28+.22*sin(pi*i/5), .391) for i in range(10)], '3a3d40')
    for j in range(3): pane(P, u+.174, u+.344, v+.14+j*.065, v+.172+j*.065, .391, '64696a')
    pane(P, u+.174, u+.344, v+.38, v+.453, .391, '486075')
    for s in (-.3, .3):
        f = [P(u+s, v-.12, 0), P(u+s, v, .35), P(u+s, v, 0)]
        face(f, '55585a'); face(f[::-1], '55585a')
def spout(P, u, y0, y1, c='8b8d8a'):
    # Half-round drainpipe against the wall. The back is never visible.
    rim = [(-.066, 0), (-.066, .065), (-.034, .12), (.034, .12), (.066, .065), (.066, 0)]
    for (a, o), (b, q) in zip(rim, rim[1:]):
        quad(P(u+a, y0, o), P(u+b, y0, q), P(u+b, y1, q), P(u+a, y1, o), c)
    pane(P, u-.067, u+.067, y0+.37, y0+.432, .13, '585956')
# Architectural trim has a visible profile. Only the sides facing a player need depth.
STONE = 'e4d6b7'
WINDOW = ['17232e', '152532', '253541', '233341']

def arch(P, u, y, radius, rise, width, depth, c, fill=None, n=8):
    """Segmental arch in the wall plane, from spring line to crown."""
    def curve(w):
        return [P(u+(radius+w)*cos(i*pi/n), y+(rise+w)*sin(i*pi/n), depth) for i in range(n+1)]
    inner, outer = curve(0), curve(width)
    if fill: face(inner, fill)
    for i in range(n): quad(inner[i], outer[i], outer[i+1], inner[i+1], c)

def ledge(P, a, b, y, height, depth, c):
    """Continuous cornice with a shaded soffit and a sloping cap."""
    quad(P(a, y, 0), P(b, y, 0), P(b, y, depth), P(a, y, depth), tone(c, .54))
    pane(P, a, b, y, y+height, depth, c)
    quad(P(a, y+height, depth), P(b, y+height, depth), P(b, y+height+.035, 0), P(a, y+height+.035, 0), c)

def window(P, q, trim, classic=False):
    a, b, v, h = q; u = (a+b)/2
    recess(P, a, b, v, h, .19, '4a423b', WINDOW)
    pane(P, u-.031, u+.031, v, h, -.135, trim)
    pane(P, a, b, h-.41, h-.36, -.128, trim)
    ledge(P, a-.09, b+.09, v-.11, .08, .14, trim)
    if classic:
        arch(P, u, h, (b-a)/2, .3, .105, .035, trim, '534539', 6)
        for x in (a-.09, b): pane(P, x, x+.09, v, h, .036, trim)
        pane(P, u-.094, u+.094, h+.25, h+.46, .056, STONE)

def awning(P, L, cloth):
    n = max(3, round(L/.56)); e = L/2-.09
    for i in range(n):
        a, b = -e+2*e*i/n, -e+2*e*(i+1)/n
        c = cloth if i%3 else 'eadbbb'
        f = [P(a, 2.47, .62), P(b, 2.47, .62), P(b, 2.89, .04), P(a, 2.89, .04)]
        face(f, c); face(f[::-1], tone(c, .55))
        face([P(a, 2.32, .62), P((a+b)/2, 2.265, .62), P(b, 2.32, .62), f[1], f[0]], c)

def shopfront(P, L, cloth, seed, sign):
    e = L/2; n = max(1, round((L-.52)/2.8)); pitch = (L-.5)/n
    openings = [(.35-e+i*pitch, .15-e+(i+1)*pitch, .11, 2.54) for i in range(n)]
    wall(P, L, 0, 3.15, STONE, openings)
    for i, q in enumerate(openings):
        a, b, v, h = q; u = (a+b)/2
        if i != n//2 and (i+seed)%3 == 0:
            shutter(P, q, '837e72', TRIM)
            pane(P, u-.19, u+.19, .28, .345, -.102, TRIM)
            continue
        recess(P, *q, .18, TRIM, WINDOW)
        for x in (a, b-.074, u-.037): pane(P, x, x+.074, v, h, -.12, '44382b')
        pane(P, a, b, 1.95, 2.03, -.107, '64563f')
        pane(P, a, b, v, .34 if i == n//2 else .66, -.108, cloth)
        if i == n//2:
            for x in (u-.11, u+.11): slab(P, x-.025, x+.025, .88, 1.38, -.17, -.056, 'd4ac5e')
        else: pane(P, a, b, .66, .725, -.085, STONE)
    awning(P, L, cloth)
    pane(P, -e, e, 2.84, 3.15, .054, tone(cloth, .6))
    if sign:
        r = min(e-.2, 2.14)
        slab(P, -r, r, 2.85, 3.56, 0, .226, tone(cloth, .5))
        for v in (2.9, 3.48): pane(P, .06-r, r-.06, v, v+.027, .24, STONE)
        letters(sign, min(.58, r*2.65/len(sign)), lambda u, v: P(u, v+3.21, .25), 'f4e3b4')

def depot(P, L, h, seed, kind):
    """Cawang's freight bays, control rooms and painted roof edge."""
    e = L/2; paint = ['396260', 'a05a39', '596974', '9b733f'][seed%4]
    r = min(1.7, e-.53)
    opening = (-r, r, .08, 2.82)
    wall(P, L, 0, 3.14, 'b0ab99', [opening])
    shutter(P, opening, '605e59', TRIM)
    for s in (-1, 1):
        u = (r+.123)*s
        slab(P, u-.12, u+.12, 0, 2.95, 0, .135, '3d4242')
        for j in range(4):
            y = .15+j*.32
            quad(P(u-.116, y, .15), P(u+.116, y+.12, .15), P(u+.116, y+.28, .15), P(u-.116, y+.16, .15), 'e7ab45')
    slab(P, -r-.3, r+.3, 2.8, 3.08, 0, .26, paint)
    pane(P, -.54, .54, 2.865, 2.963, .274, 'f6d392')
    if L > 6:
        for s in (-1, 1):
            a = s*(e+r)/2
            pane(P, a-.46, a+.46, .73, 1.92, .018, '646660')
            for j in range(6):
                v = .83+j*.182
                pane(P, a-.37, a+.37, v, v+.095, .036, '282e30')
            pane(P, a-.46, a+.46, 1.94, 2.07, .04, paint)
    pane(P, -e, e, 3.14, h, 0, paint)
    n = max(1, round((h-3.14)/2.84)); step = (h-3.14)/n
    for j in range(n):
        v = 3.14+j*step
        if step < 1.62:
            for i in range(3): pane(P, .44-e, e-.44, v+.23+i*.15, v+.315+i*.15, .025, TRIM)
            continue
        a = .42-e; b = e-(2 if L >= 6 and not j else .42)
        pane(P, a, b, v+.37, v+step-.44, .027, TRIM)
        count = max(1, round((b-a)/1.45))
        for i in range(count):
            pane(P, a+(b-a)*i/count+.046, a+(b-a)*(i+1)/count-.046, v+.45, v+step-.52, .041, WINDOW)
        if kind in ('tower', 'launch'):
            pane(P, a, b, v+step-.86, v+step-.796, .07, 'a6b0ac')
            for x in (a, b): slab(P, x-.08, x+.08, v+.18, v+step-.29, .01, .14, '343d40')
        ledge(P, a-.09, b+.09, v+.24, .105, .18, 'd5cbb2')
        if b < e-1:
            letters('HQ' if kind == 'launch' else f'{seed%20:02}', .91, lambda x, y: P(e-1.12+x, v+step/2+y, .02), 'e9dfc1')
    for s in (-1, 1):
        u = s*(e-.13)
        slab(P, u-.115, u+.115, 0, h-.23, 0, .14, '646762')
    ledge(P, -e, e, h-.24, .2, .17, '343a3e')

def shell(b, skin, trim, seed, cloth=None, only=None):
    """One facade per visible street. Cawang keeps its entire roof walkable."""
    x, z, w, d, h = (b[k] for k in 'xzwdh')
    classic = only is not None
    for k, (P, L) in enumerate(sides(b)):
        if classic and k != only: continue
        if b.get('kind') in ('tower', 'launch', 'roof'):
            depot(P, L, h, seed, b['kind'])
            continue
        e = L/2; paint = blend(trim, STONE, .62)
        if L < 2.25:
            pane(P, -e, e, 0, h, 0, skin)
            ledge(P, -e, e, h-.27, .21, .17, paint)
            continue
        if cloth:
            sign = None if classic or L < 5 else ['ROTI', 'KOPI', 'SOTO', 'KEDAI', 'BUKU'][seed%5]
            shopfront(P, L, cloth, seed, sign)
        else:
            bays = rows(L, 2.28, .36) or [0]
            doors = [(u-.61, u+.61, .02, 2.35) if i == len(bays)//2 else (u-.76, u+.76, .83, 2.32) for i, u in enumerate(bays)]
            wall(P, L, 0, 3.15, blend(skin, STONE, .45), doors)
            for q in doors:
                if q[2] < .5: leaf(P, q, ['345459', '604231', '485744'][seed%3], TRIM, paint)
                else: window(P, q, paint)
            for u in (.118-e, e-.118): pane(P, u-.113, u+.113, 0, 3.1, .025, paint)
        ledge(P, -e, e, 3.045, .15, .19, paint)
        n = max(1, round((h-3.52)/2.96)); step = (h-3.52)/n
        for i in range(n):
            v = 3.15+step*i; y = v+step*.213; top = v+step*.763
            if classic or cloth:
                count = max(1, int(L/2.37)); pitch = L/count; r = min(.76, pitch*.29)
                holes = [((j+.5)*pitch-e-r, (j+.5)*pitch-e+r, y, top) for j in range(count)]
                wall(P, L, v, v+step, skin, holes)
                for j, q in enumerate(holes):
                    window(P, q, paint, classic and (seed+i)%2 == 0)
                    if i == 0 and j == 0 and seed%4 == 0 and y > 3.98: cooler(P, q[0]+.43, y-.7)
                for u in (.118-e, e-.118): pane(P, u-.113, u+.113, v, v+step, .019, paint)
            else:
                # Offices have continuous recessed ribbon windows divided by bronze fins.
                wall(P, L, v, v+step, skin, [(.34-e, e-.34, y, top)])
                recess(P, .34-e, e-.34, y, top, .18, TRIM, '363941')
                count = round((L-.68)/1.52); pitch = (L-.68)/count
                for j in range(count):
                    a = .34-e+j*pitch
                    pane(P, a+.045, a+pitch-.045, y, top, -.154, WINDOW)
                    if j: slab(P, a-.04, a+.04, y-.12, top+.19, -.17, .105, paint)
                ledge(P, .2-e, e-.2, top+.05, .116, .27, trim)
                for u in (.12-e, e-.12): slab(P, u-.115, u+.115, v, v+step, 0, .11, paint)
            if i: pane(P, -e, e, v-.06, v+.06, .035, paint)
        pane(P, -e, e, h-.37, h, 0, tone(skin, .68))
        ledge(P, -e, e, h-.247, .216, .22, paint)
        pane(P, -e, e, h-.47, h-.39, .036, paint)
        if classic:
            if seed%3 == 0 and L > 4:
                arch(P, 0, h-.02, min(e-.25, 1.7), .54, .12, .17, STONE, skin)
                pane(P, -.36, .36, h+.15, h+.24, .19, STONE)
            continue
        if k%2: spout(P, e-.215, .12, h-.47)
    if not classic: floor(x, z, w, d, '79766d', h)

def corrugated(P, L, y0, y1, c, p=.36):
    n = max(3, round(L/p)); s = L/n
    for i in range(n):
        a = -L/2 + i*s; e = [(a, 0), (a + s*.3, 0), (a + s*.45, -.05), (a + s*.85, -.05), (a + s, 0)]
        for (u, o), (t, q) in zip(e, e[1:]): face([P(u, y0, o), P(t, y0, q), P(t, y1, q), P(u, y1, o)], c)
def container(b, paints, levels=1, far=False):
    x, z, w, d, h = (b[k] for k in 'xzwdh'); t = h/levels;
    if far:
        for i in range(levels):
            box(x, i*t, z, w, t-.04, d, paints[i % len(paints)])
        return
    for i in range(levels):
        y, c = i*t, paints[i % len(paints)]
        rail = tone(c, .58)
        for k, (P, L) in enumerate(sides(b)):
            left, right = .16 - L/2, L/2 - .16
            # Rails close the ends of the folded steel. Castings have open twist-lock slots.
            for a in (-L/2, right):
                pane(P, a, a+.16, y, y+t, 0, rail)
                for v in (y, y+t-.14):
                    pane(P, a, a+.16, v, v+.14, .01, '686863')
                    pane(P, a+.038, a+.122, v+.04, v+.101, .021, TRIM)
            for v in (y, y+t-.14): pane(P, left, right, v, v+.14, 0, rail)
            recess(P, left, right, y+.14, y+t-.14, .09, rail, None)
            Q = lambda u, v, o: P(u, v, o-.025)
            if L == max(w, d):
                corrugated(Q, right-left, y+.14, y+t-.14, c, .43)
                # Small painted freight mark and hazard diamond, no individual text meshes.
                a, v = right-.74, y+t-.75
                for j in range(3):
                    u = a + j*.17
                    quad(P(u, v, 0), P(u+.11, v, 0), P(u+.27, v+.3, 0), P(u+.16, v+.3, 0), IVORY)
                u = left+.43
                quad(P(u, v, 0), P(u+.21, v+.21, 0), P(u, v+.42, 0), P(u-.21, v+.21, 0), 'ecb341')
                pane(P, u-.024, u+.024, v+.17, v+.323, .012, TRIM)
                pane(P, u-.024, u+.024, v+.095, v+.139, .012, TRIM)
            elif k in (0, 3):
                pane(P, left, right, y+.14, y+t-.14, -.08, RUBBER)
                for s in (-1, 1):
                    a, e = sorted((s*.026, s*(right-.03)))
                    pane(P, a, e, y+.175, y+t-.17, -.048, c)
                    for v in (.2, .5, .8):
                        u=s*(right-.02)
                        pane(P, u-.1, u+.1, y+v*t, y+v*t+.09, .012, '797875')
                    for u in (s*.26, s*(right-.25)):
                        slab(P, u-.026, u+.026, y+.14, y+t-.14, -.046, .014, ALLOY)
                        pane(P, u-.053, u+.053, y+.91, y+1.08, .025, TRIM)
                        pane(P, u-.055, u+.242, y+.96, y+1.015, .036, ALLOY)
                    pane(P, a+.12, e-.12, y+t-.54, y+t-.29, -.036, 'd3c9ab')
                    for j in range(2):
                        pane(P, a+.16, e-.17-j*.1, y+t-.47+j*.09, y+t-.44+j*.09, -.022, TRIM)
            else: corrugated(Q, right-left, y+.14, y+t-.14, c)
    if levels > 1:
        floor(x, z, w, d, c, h)
        return
    # One continuous folded roof, including the border, instead of separate boxes.
    S = long_axis(b); a, e = max(w, d)/2, min(w, d)/2
    corrugated(lambda u, v, o: S(u, h+o, -v), 2*a, .13-e, e-.13, tone(c, .88), .55)
    for q in (-1, 1):
        f = lambda u, v, o: S(q*u, h+v, q*(e-.13+o))
        quad(f(a, -.05, 0), f(-a, -.05, 0), f(-a, 0, 0), f(a, 0, 0), rail)
        quad(f(-a, 0, .13), f(a, 0, .13), f(a, 0, 0), f(-a, 0, 0), rail)

RUBBER, TRIM, ALLOY, IVORY = '161618', '292a2b', 'adb3b2', 'f0e6cd'

def long_axis(b):
    x, z, w, d = (b[k] for k in 'xzwd')
    return (lambda u, v, o: (x + u, v, z + o) if w > d else (x + o, v, z - u))

def wheel(P, u, y, r, depth, n=12):
    """One visible sidewall. The tread returns into the wheel well."""
    def point(a, k, off): return P(u + r*k*cos(a), y + r*k*sin(a), depth + off)
    def rim(k, off): return [point(i*2*pi/n, k, off) for i in range(n)]
    rings = [rim(1, -.24), rim(1, -.025), rim(.9, 0), rim(.6, 0), rim(.51, -.018)]
    for a, e, c in zip(rings, rings[1:], (RUBBER, '242527', RUBBER, ALLOY)):
        loft([a, e], c, False)
    face(rings[-1], '52555a')
    for i in range(6):
        a = i*pi/3
        face([point(a + t, k, -.008) for k, t in ((.26, -.2), (.48, -.25), (.48, .25), (.26, .2))], 'c3c6bf')
    face(rim(.22, .005)[::2], '94999b')

def chassis(b, paint, axles, r, sill, belt):
    """Local +u is the nose. A cut arch, lip and recessed liner replace overlapping cylinders."""
    S = long_axis(b); a = max(b['w'], b['d'])/2 - .06; t = min(b['w'], b['d'])/2 - .07
    for s in (-1, 1):
        P = lambda u, v, o: S(s*u, v, s*(t + o))
        E = lambda u, v, o: S(s*(a + o), v, -s*u)
        pane(E, .12 - t, t - .12, sill, belt, 0, paint)
        quad(P(a - .12, sill, 0), E(.12 - t, sill, 0), E(.12 - t, belt, 0), P(a - .12, belt, 0), paint)
        last = .12 - a
        for u in sorted(s*i for i in axles):
            def arch(k, off):
                q = r + k
                return [P(u - q, sill, off), *[P(u - q*cos(i*pi/8), r + q*sin(i*pi/8), off) for i in range(9)], P(u + q, sill, off)]
            edge, lip, inner = arch(.07, 0), arch(.03, .025), arch(.03, -.24)
            pane(P, last, u - r - .07, sill, belt, 0, paint)
            pane(P, last, u - r - .07, sill, sill + .075, .01, TRIM)
            for i in range(10):
                if 0 < i < 9:
                    x0, x1 = [u - (r + .07)*cos(j*pi/8) for j in (i - 1, i)]
                    quad(edge[i], edge[i+1], P(x1, belt, 0), P(x0, belt, 0), paint)
                quad(lip[i], lip[i+1], edge[i+1], edge[i], tone(paint, .72))
                quad(lip[i], lip[i+1], inner[i+1], inner[i], RUBBER)
            wheel(P, u, r, r, .04, 16 if r > .4 else 12)
            last = u + r + .07
        pane(P, last, a - .12, sill, belt, 0, paint)
        pane(P, last, a - .12, sill, sill + .075, .01, TRIM)
        pane(P, .12 - a, a - .12, sill, belt, -.25, RUBBER)
        slab(E, .07 - t, t - .07, sill, sill + .135, -.08, .055, TRIM)
    quad(S(-a, sill, -t + .12), S(a, sill, -t + .12), S(a, sill, t - .12), S(-a, sill, t - .12), RUBBER)
    return S, a, t

def coach_ring(S, a, t, y, cut=.12, rake=0):
    return [S(u, y, o) for u, o in ((-a, t-cut), (cut-a, t), (a-cut-rake, t), (a-rake, t-cut),
                                      (a-rake, cut-t), (a-cut-rake, -t), (cut-a, -t), (-a, cut-t))]

def vehicle_glass(P, points):
    # Keep each sheet in the breakable glass range used by markSurfaces.
    face([P(u, v, .012) for u, v in points], ['152331', '182737', '253540', '223441'])

def car(b, paint, jeep=False):
    h = b['h']; belt = .87 if jeep else .78
    S, a, t = chassis(b, paint, (-1.34, 1.34), .37 if jeep else .32, .29 if jeep else .21, belt)
    loft([coach_ring(S, a, t, belt), coach_ring(S, a - .11, t - .1, belt + .07)], paint)
    # Windscreen, pillars and roof follow the same rake.
    back, nose, rb, rn = (-1.92, .76, -1.83, .55) if jeep else (-1.59, .99, -.96, .29)
    base = belt + .07
    for s in (-1, 1):
        E = lambda u, v, o: S(s*(a + o), v, -s*u)
        P = lambda u, v, o: S(s*u, v, s*(t + o))
        Q = lambda u, v, o: S(s*u, base + v*(h - .055 - base), s*(t - .105 - .1*v + o))
        left, right, tl, tr = (back, nose, rb, rn) if s > 0 else (-nose, -back, -rn, -rb)
        mid = -.27*s
        quad(Q(left, 0, 0), Q(right, 0, 0), Q(tr, 1, 0), Q(tl, 1, 0), paint if not jeep else '5e5944')
        vehicle_glass(Q, [(left+.16, .08), (mid-.06, .08), (mid-.06, .93), (tl+.1, .93)])
        vehicle_glass(Q, [(mid+.06, .08), (right-.16, .08), (tr-.1, .93), (mid+.06, .93)])
        U, V = (nose, rn) if s > 0 else (back, rb)
        end = lambda u, v, o: S(U+(V-U)*v+s*o, base + v*(h-.055-base), -s*u*(t-.105-.1*v))
        pane(end, -1, 1, 0, 1, 0, paint if not jeep else '5e5944')
        vehicle_glass(end, [(-.93, .04), (.93, .04), (.9, .94), (-.9, .94)])
        pane(P, -.93, .93, .38, .43, .012, tone(paint, .52))
        for u in (-.76, .18):
            pane(P, s*u - .085, s*u + .085, belt - .09, belt - .055, .013, ALLOY)
            pane(P, s*(u-.2)-.009, s*(u-.2)+.009, .39, belt, .01, tone(paint, .36))
        slab(P, s*.65-.1, s*.65+.1, base, base+.095, -.16, .057, TRIM)
        if jeep:
            slab(P, -.83, .83, .23, .31, -.21, .055, TRIM)
            for u in (-1.34, 1.34): slab(P, u-.5, u+.5, .8, .86, -.085, .05, tone(paint, .7))
            for j in range(4): pane(P, s*(.62+j*.07)-.02, s*(.62+j*.07)+.02, .59, .74, .014, RUBBER)
        if jeep and s < 0:
            wheel(E, 0, .794, .339, .054)
        if jeep and s > 0:
            for i in range(-3, 4): pane(E, i*.106-.034, i*.106+.034, .47, .79, .015, RUBBER)
            for q in (-.6, .6):
                for size, off, c in ((.155, .012, TRIM), (.119, .023, IVORY)):
                    face([E(q+size*cos(i*pi/6), .652+size*sin(i*pi/6), off) for i in range(12)], c)
                pane(E, q-.065, q+.065, .44, .49, .026, 'eb9831')
        else:
            pane(E, -.79, .79, .48, .685, .009, RUBBER)
            for q in (-.59, .59):
                pane(E, q-.167, q+.167, .51, .66, .02, IVORY if s>0 else 'bc2b1b')
                pane(E, q-.167, q+.167, .51, .55, .032, 'db8b2d')
            if s>0:
                for y in (.51, .57, .63): pane(E, -.38, .38, y, y+.018, .021, ALLOY)
            else: pane(E, -.35, .35, .57, .605, .021, ALLOY)
            pane(E, -.235, .235, .35, .467, .013, 'e6dbc0')
            pane(E, -.186, .186, .38, .441, .025, '434443')
    box(*S((rb+rn)/2, h-.055, 0), *((rn-rb+.08, .055, 2*t-.35) if b['w']>b['d'] else (2*t-.35, .055, rn-rb+.08)), '655f4c' if jeep else paint, .022)

def bus(b, paint):
    """Short city bus with a raked screen, folding doors and a two-tone skirt."""
    h = b['h']; S, a, t = chassis(b, paint, (-2.55, 2.04), .46, .31, 1.25)
    trim, gold = '20262a', 'eab348'
    line, stop = ('03', 'PASAR') if b['w'] > b['d'] else ('07', 'KOTA') if b['z'] > 0 else ('12', 'STASIUN')
    lo = coach_ring(S, a, t, 1.25); hi = coach_ring(S, a, t, 2.88, rake=.18)
    loft([lo, hi], trim, False)
    loft([hi, coach_ring(S, a-.06, t-.05, h-.18, rake=.18), coach_ring(S, a-.14, t-.19, h-.12, rake=.18)], IVORY)
    for s in (-1, 1):
        P = lambda u, v, o: S(s*u, v, s*(t + o))
        pane(P, -3.81, 3.81, 1.14, 1.25, .012, IVORY)
        pane(P, -3.81, 3.81, 1.08, 1.125, .012, gold)
        pane(P, -3.62, 3.62, 2.72, 2.86, .012, paint)
        for u in (-3.56, -.32, 3.62): pane(P, u-.07, u+.07, .55, .616, .018, gold)
        # Lower service hatches, louvres and the swept fleet stripe.
        for u in (-1.79, -.53, .48, 1.34):
            pane(P, s*u-.012, s*u+.012, .4, 1.08, .01, tone(paint, .34))
            pane(P, s*u-.08, s*u+.08, .93, .97, .022, TRIM)
        for i in range(5): pane(P, -3.435*s-.275, -3.435*s+.275, .61+i*.07, .646+i*.07, .012, TRIM)
        for u, c in ((.59, IVORY), (.85, gold)):
            f = [P(s*(u+p), v, .025) for p, v in ((0, .41), (.16, .41), (.58, 1.06), (.42, 1.06))]
            face(f if s>0 else f[::-1], c)
        if s > 0:
            windows = [(-3.7, -2.79), (-2.73, -1.74), (-.53, .41), (.47, 1.46), (1.52, 2.56)]
            Q = lambda x, y, o: P(x, y, .037+o)
            for u in (-1.13, 3.14):
                slab(P, u-.538, u+.538, .345, 2.686, 0, .033, TRIM)
                for j in (-.25, .25):
                    for v0, v1 in ((.54, 1.18), (1.24, 2.55)):
                        vehicle_glass(Q, [(u+j-.214, v0), (u+j+.214, v0), (u+j+.214, v1), (u+j-.214, v1)])
                    pane(P, u+j-.2, u+j+.2, .425, .468, .05, gold)
                pane(P, u-.016, u+.016, .37, 2.62, .054, '6c7071')
        else: windows = [(i*1.045-3.585, i*1.045-2.6) for i in range(7)]
        for i, (l, r) in enumerate(windows):
            vehicle_glass(P, [(l, 1.38), (r, 1.38), (r, 2.62), (l, 2.62)])
            pane(P, l, r, 2.31, 2.35, .023, TRIM)
            if i%2: pane(P, l+.046, l+.22, 2.23, 2.27, .023, ALLOY)
        letters('CUNG', .24, lambda u, v: P(u, .738+v, .027), IVORY)
        # Mirror arms, marker lights, bumper and licence plate.
        slab(P, s*3.72-.14, s*3.72+.14, 2.53, 2.59, -.13, .06, TRIM)
        slab(P, s*3.846-.047, s*3.846+.047, 2.21, 2.555, -.05, .064, TRIM)
        pane(lambda u, v, o:S(3.792-o, v, s*t+u), -.04, .05, 2.25, 2.52, .008, ALLOY)
        E = lambda u, v, o: S(s*(a+o), v, -s*u)
        pane(E, -1.09, 1.09, 1.14, 1.25, .012, IVORY)
        pane(E, -.29, .29, .491, .65, .014, 'd99b37')
        letters('B  '+line+'  TC', .108, lambda u, v:E(u, .57+v, .027), RUBBER)
        for j in (-.88, .88):
            slab(E, j-.198, j+.198, .54, 1.06, 0, .021, trim)
            pane(E, j-.169, j+.169, .88, 1.025, .034, 'e88932')
            pane(E, j-.169, j+.169, .696, .85, .034, IVORY if s>0 else 'ce3020')
            pane(E, j-.169, j+.169, .588, .66, .034, 'b5b2a9' if s>0 else 'af231e')
        for i in range(4): pane(E, -.59, .59, .72+i*.082, .775+i*.082, .014, trim)
        if s>0:
            pane(E, -.615, .615, 1.039, 1.083, .028, ALLOY)
            for j in (-.86, .86): pane(E, j-.11, j+.11, .342, .396, .066, 'cdbda0')
            F = lambda u, v, o:E(u, v, o-.18*(v-1.25)/1.63)
            vehicle_glass(F, [(-1.058, 1.31), (1.058, 1.31), (1.058, 2.49), (-1.058, 2.49)])
            for u in (-.965, .01):
                quad(F(u, 1.425, .03), F(u+.82, 1.345, .03), F(u+.82, 1.38, .03), F(u, 1.46, .03), RUBBER)
                quad(F(u+.56, 1.31, .031), F(u+.63, 1.31, .031), F(u+.41, 1.401, .031), F(u+.36, 1.402, .031), '50555b')
            pane(F, -1.045, -.52, 2.53, 2.842, .014, paint)
            letters(line, .346, lambda u, v:F(u-.78, 2.69+v, .027), IVORY)
            letters(stop, .29, lambda u, v:F(u+.251, 2.69+v, .027), gold)
        else:
            vehicle_glass(E, [(-1.045, 1.57), (1.045, 1.57), (1.045, 2.56), (-1.045, 2.56)])
            for i in range(3): pane(E, -.98, .98, 1.29+i*.08, 1.325+i*.08, .012, '606369')
            pane(E, -.3, .3, 2.665, 2.745, .012, 'b42721')
            letters(line, .3, lambda u, v:E(u+.77, 2.318+v, .029), gold)
    lie = b['w']>b['d']
    box(*S(-.5, h-.12, 0), *((2.45, .108, 1.31) if lie else (1.31, .108, 2.45)), 'c4bfae', .044)
    for i in range(10):
        pane(lambda u, v, o:S(u, h, -v), i*.19-1.46, i*.19-1.37, -.51, .51, 0, '656769')

def barrier(b, paint='c9c5ba'):
    """Cast concrete, wide at the foot, with worn warning stripes."""
    w, d, h = (b[k] for k in 'wdh'); L, T = max(w, d), min(w, d)/2; n = max(1, round(L/2)); s = L/n; S = long_axis(b)
    pro = [(T, 0), (T, .16), (T*.55, .42), (T*.38, h - .04), (T*.3, h), (-T*.3, h), (-T*.38, h - .04), (-T*.55, .42), (-T, .16), (-T, 0)]
    for i in range(n):
        a, e = -L/2 + i*s + .02, -L/2 + (i + 1)*s - .02; A, E = [S(a, v, o) for o, v in pro], [S(e, v, o) for o, v in pro]
        for j in range(9): face([A[j], E[j], E[j + 1], A[j + 1]], paint)
        face(A, paint); face(E[::-1], paint)
        for q in (1, -1):
            # Follow the actual slope so the reflectors stay on the concrete.
            P = lambda u, v, o: S((a+e)/2+q*u, v, q*(T*(.55-.17*(v-.42)/(h-.46))+o))
            R = (e-a)/2-.085
            pane(P, -R, R, .54, h-.14, .009, '38383a')
            for j in range(3):
                u = (j-1)*R*.53
                quad(P(u-.2, .54, .019), P(u+.015, .54, .019), P(u+.2, h-.14, .019), P(u-.015, h-.14, .019), 'eabc52')
            for u in (-R+.108, R-.108):
                pane(P, u-.056, u+.056, .645, .856, .021, 'c13b24')
                pane(P, u-.046, u+.046, .745, .83, .03, IVORY)

# ---- Ground, rock and plants.
SAND = ['bd7048', 'b56848', 'ce8656', '9a513b', 'c97a4d', 'dd995d']
def grit(x, y, z, s=1): 
    from mathutils import noise, Vector
    return noise.fractal(Vector((x*s + 31.7, y*s + 7.1, z*s - 12.3)), 1, 2, 4)
def rock(b, seed=0, cols=SAND, over=0, top=None, level=False, gap=2.1):
    """Weathered layers. The outline stays within a third of a metre inside the collider."""
    x, z, w, d, h = (b[k] for k in 'xzwdh'); r = random.Random(seed or int(abs(x)*91 + abs(z)*37 + w)); m = min(w, d); c = min(.85, m*.24); most = min(.3, m*.13)
    path = []
    for cx, cz, a0 in ((w/2 - c, d/2 - c, 0), (-w/2 + c, d/2 - c, 90), (-w/2 + c, -d/2 + c, 180), (w/2 - c, -d/2 + c, 270)):
        for k in range(4): a = (a0 + k*30)*pi/180; path.append((cx + c*cos(a), cz + c*sin(a), cos(a), sin(a)))
    pts = []
    for p, q in zip(path, path[1:] + path[:1]):
        k = max(1, round(hypot(q[0] - p[0], q[1] - p[1])/gap))
        for i in range(k): t = i/k; pts.append(tuple(p[j] + (q[j] - p[j])*t for j in range(4)))
    canyon = b.get('kind') in ('rock', 'ledge')
    ys, v = [0], 0
    while v < h - .9:
        t = r.uniform(.78, 1.53) if canyon else r.uniform(.5, 1.25)
        ys += [v + t*.86, v + t]; v += t
    ys = [y for y in ys if y < h - .25] + [h]
    lines, tints = [], []
    for i, y in enumerate(ys):
        if i % 2 == 0: ledge = r.uniform(0, .7)
        if i == len(ys) - 1: ledge = .1 if level else .6
        col = tone(cols[(i//2 + seed) % len(cols)], 1 if i % 2 else .9); ring, tint = [], []
        for px, pz, nx, nz in pts:
            g = grit(x + px, y*1.4, z + pz, .55); e = most*max(0, min(1, ledge + g*.55)); e = min(e, .12) if level and y == h else e
            k = .84 + .3*grit(x + px, y*3, z + pz, 1.3)
            dy = 0 if level else g*.14
            if canyon:
                # Vertical erosion cuts across sloping beds. The walkable cap stays level.
                groove = max(0, grit(x+px, .2, z+pz, .91))
                e = min(most, e*.38+(.012 if i%2 else .13)+groove*.18)
                k *= (1-.43*groove)*(1.13 if i%2 else .76)
                dy = .21*sin(.6*px+.27*pz+seed)+.1*grit(px, 0, pz)
            ring.append((x + px - nx*e, y if y in (0, h) else min(h-.08, y+dy), z + pz - nz*e))
            tint.append(tone(col, k))
        lines.append(ring); tints.append(tint)
    n = len(pts)
    # Written clockwise from above, so every face is turned round.
    for A, B, S, T in zip(lines, lines[1:], tints, tints[1:]):
        for i in range(n): j = (i + 1) % n; face([A[j], A[i], B[i], B[j]], [S[j], S[i], T[i], T[j]])
    A, S = lines[-1], tints[-1]; lid = tone(top) if top else tone(cols[0], 1.12)
    for k in (.6, .25):
        B = [(x + (p[0] - x)*k, h + (0 if level else .25*(1 - k)*r.uniform(.5, 1.4)), z + (p[2] - z)*k) for p in lines[-1]]; T = [tuple(q*(.86 + .2*grit(p[0], 0, p[2], .8)) for q in lid) for p in B]
        for i in range(n): j = (i + 1) % n; face([A[j], A[i], B[i], B[j]], [S[j], S[i], T[i], T[j]])
        A, S = B, T
    face(A[::-1], S[::-1])
    for i in range(over): boulder(x + r.uniform(-.28, .28)*w, z + r.uniform(-.28, .28)*d, m*r.uniform(.1, .2), cols[i % len(cols)], seed + i + 5, y=h - .1)
def boulder(x, z, r, c, seed, sq=.72, y=-.1, wide=1, deep=1):
    q = random.Random(seed); n = 10; o = q.random()*50; R = []
    for m, v in ((.86, 0), (1, .3), (.93, .62), (.62, .9), (.24, 1)):
        R.append([(x + r*wide*m*(1 + .3*grit(cos(2*pi*i/n) + o, v, sin(2*pi*i/n)))*cos(2*pi*i/n), y + r*sq*v*1.15, z - r*deep*m*(1 + .3*grit(cos(2*pi*i/n) + o, v, sin(2*pi*i/n)))*sin(2*pi*i/n)) for i in range(n)])
    for k, (A, B) in enumerate(zip(R, R[1:])):
        for i in range(n): j = (i + 1) % n; face([A[i], A[j], B[j], B[i]], tone(c, .84 + .3*((i*7 + k*3) % 5)/5))
    face(R[-1], tone(c, 1.1))
def clump(b, cols=SAND):
    """Fallen blocks that fill a low collider."""
    x, z, w, d, h = (b[k] for k in 'xzwdh'); n = max(1, round(max(w, d)/min(w, d))); lie = w > d; s = max(w, d)/n
    for i in range(n): o = -max(w, d)/2 + s*(i + .5); t = dict(x=x + (o if lie else 0), z=z + (0 if lie else o), w=s if lie else w, d=d if lie else s, h=h*(1 - .06*(i % 2))); rock(t, 11 + i*3 + int(abs(x*3 + z)), cols, gap=.6)
def tree(x, z, h, leaf='41602f', leaf2='587a3a', y=0):
    q = random.Random(int(x*13 + z*7)); rod((x, y, z), (x + .15, y + h*.34, z), .19, '57432f', 6); top = (x + .15, y + h*.34, z)
    for i in range(6 if y else 4):
        a = i*2.4 + q.random(); e = h*(.17 if i else .02); p = (top[0] + cos(a)*e, y + h*(.55 + .07*(i % 4)), top[2] + sin(a)*e); rod(top, p, .07, '57432f', 4); r = h*q.uniform(.15, .21)
        R = [[(p[0] + r*cos(t)*(1 + .4*grit(cos(2*pi*k/8)*2 + i, t, sin(2*pi*k/8)*2))*cos(2*pi*k/8), p[1] + r*.8*sin(t), p[2] - r*cos(t)*(1 + .4*grit(cos(2*pi*k/8)*2 + i, t, sin(2*pi*k/8)*2))*sin(2*pi*k/8)) for k in range(8)] for t in ((-1.2, -.5, .2, .8, 1.35) if y else (-1.2, -.25, .5, 1.35))]
        for u, (A, B) in enumerate(zip(R, R[1:])):
            for k in range(8): j = (k + 1) % 8; face([A[k], A[j], B[j], B[k]], tone(leaf if (k + u + i) % 3 else leaf2, .7 + .16*u))
        face(R[-1], leaf2)
def patches(W, D, cols, n, seed, y, size=(1, 4), step=.0004):
    """Soft changes in the ground, painted as thin irregular sheets."""
    r = random.Random(seed); base = faces[0][1]
    for i in range(n):
        x, z, q = r.uniform(-W, W), r.uniform(-D, D), r.uniform(*size); face([(x + q*r.uniform(.7, 1.1)*cos(2*pi*k/11), y + step*i, z - q*.75*r.uniform(.7, 1.1)*sin(2*pi*k/11)) for k in range(11)], blend(cols[i % len(cols)], base, .45) if len(cols) > 3 else cols[i % len(cols)], True)
def ridge(W, D, steps, cols, seed=3, gap=2.2):
    """Terraced ground that climbs away from the edge of a map."""
    n = int(4*(W + D)/gap); path = []
    for i in range(n):
        t = i/n*4*(W + D); s = 2*W; e = 2*D
        path.append((-W + t, D, 0, 1) if t < s else (W, D - (t - s), 1, 0) if t < s + e else (W - (t - s - e), -D, 0, -1) if t < 2*s + e else (-W, -D + (t - 2*s - e), -1, 0))
    lines, tints = [], []
    for k, (o, y) in enumerate(steps):
        ring, tint = [], []; col = tone(cols[k % len(cols)])
        for x, z, nx, nz in path:
            # Corners fan out instead of folding.
            fx, fz = nx + (x/W)**9*.6*abs(nz), nz + (z/D)**9*.6*abs(nx); g = grit(x + nx*o, y*.4, z + nz*o, .13); a = max(.35, o + (max(-1.6, min(1.6, g*o*.45)) if k else 0)); p = (x + fx*a, max(0, y*(1 + g*.5)) if k else 0, z + fz*a); ring.append(p); q = .84 + .34*grit(p[0], p[1]*2, p[2], .5); tint.append(tuple(min(1, max(0, v*q)) for v in col))
        lines.append(ring); tints.append(tint)
    for A, B, S, T in zip(lines, lines[1:], tints, tints[1:]):
        for i in range(n): j = (i + 1) % n; face([A[j], A[i], B[i], B[j]], [S[j], S[i], T[i], T[j]])
def wire(W, D, y, c='6b6d6c'):
    """Posts leaning in with three strands and loose coils."""
    for s in (-1, 1):
        for along, L, at in ((0, W, lambda u, o: (u, s*(D + o))), (1, D, lambda u, o: (s*(W + o), u))):
            n = round(2*L/3.2); 
            for i in range(n + 1): u = -L + 2*L*i/n; a, b = at(u, .25), at(u, .02); rod((a[0], y, a[1]), (b[0], y + .55, b[1]), .025, c, 4)
            for k in range(3): a, b = at(-L, .2 - k*.08), at(L, .2 - k*.08); rod((a[0], y + .16 + k*.17, a[1]), (b[0], y + .16 + k*.17, b[1]), .009, c, 3)

def crates(b, wood='a97b46', dark='7a5531'):
    x, z, w, d, h = (b[k] for k in 'xzwdh')
    levels = max(1, round(h/1.3)); t = h/levels
    for P, L in sides(b):
        n = max(1, round(L/1.35)); step = L/n
        for j in range(levels):
            y = j*t
            for i in range(n):
                a = i*step-L/2; e = a+step
                recess(P, a+.105, e-.105, y+.11, y+t-.11, .034, dark, None)
                # The shadows between boards are baked into their colours.
                for k in range(5):
                    u = a+.105+k*(step-.21)/5
                    c = tone(wood, (.8, 1, .9, 1.12, .92)[k])
                    pane(P, u, u+(step-.21)/5, y+.11, y+t-.11, -.034, [tone(c, .56), c, c, tone(c, .56)])
                for v in (y, y+t-.11): pane(P, a, e, v, v+.11, 0, dark)
                for u in (a, e-.105):
                    pane(P, u, u+.105, y+.11, y+t-.11, 0, dark)
                    for v in (y+.012, y+t-.098): pane(P, u+.012, u+.093, v, v+.086, .009, '45453f')
                quad(P(a+.09, y+.11, -.014), P(a+.24, y+.11, -.014), P(e-.09, y+t-.11, -.014), P(e-.24, y+t-.11, -.014), dark)
                if i==0:
                    u, v = a+.33, y+t-.4
                    pane(P, u-.142, u+.142, v-.112, v+.112, -.019, 'e2c999')
                    for q in (u-.056, u+.056):
                        pane(P, q-.013, q+.013, v-.073, v+.03, -.006, TRIM)
                        face([P(q-.042, v+.02, -.006), P(q+.042, v+.02, -.006), P(q, v+.085, -.006)], TRIM)
    n = round(w/.32)
    for i in range(n): floor(x-w/2+w*(i+.5)/n, z, w/n, d, dark if i%3==1 else wood, h)
    for s in (-1, 1): floor(x, z+s*(d/2-.065), w, .13, dark, h+.008)


def palm(x, z, h, y=0):
    p = [(x + .5*(i/5)**2, y + h*i/5, z) for i in range(6)]
    loft([circle(X, Y, Z, .15, 7) for X, Y, Z in p], '8b6a47')
    X, Y, Z = p[-1]
    for i in range(9):
        a = 2*pi*i/9; o = lambda r, v, s: (X + r*cos(a) - s*sin(a), Y + v, Z - r*sin(a) - s*cos(a))
        for (r0, v0, w0), (r1, v1, w1) in zip(((0, 0, .08), (.9, .45, .34), (1.8, .2, .3)), ((.9, .45, .34), (1.8, .2, .3), (2.6, -.65, .02))):
            q = [o(r0, v0, -w0), o(r1, v1, -w1), o(r1, v1, w1), o(r0, v0, w0)]
            face(q, '4e8f3d' if i % 2 else '63a548'); face([(p[0], p[1] - .02, p[2]) for p in q[::-1]], '3f7434')

def stairs(b, c): box(b['x'], 0, b['z'], b['w'], b['h'], b['d'], c)
def nosing(m, kinds, edge):
    """Paint the climbing edge of every stair, found from its next lower neighbour."""
    for b in m['boxes']:
        if b['kind'] in kinds:
            for s in (-1, 1):
                if b['w'] < b['d'] or b['w'] == 1: box(b['x'] + s*(b['w']/2 - .05), b['h'], b['z'], .09, .018, b['d'] - .1, edge)
                if b['d'] < b['w'] or b['d'] == 1: box(b['x'], b['h'], b['z'] + s*(b['d']/2 - .05), b['w'] - .1, .018, .09, edge)
def zones(m, y=.05):
    for p in m['points']: ring(p['x'], p['z'], 4.1, .16, 'f2d28a', y)
def border(m, fn, step):
    W, D = m['wall'], m['depth']; i = 0
    for s in (1, -1):
        for n, L, short, at in ((round(2*W/step), 2*W, True, lambda u, o: (u, s*(D + o))), (round(2*D/step), 2*D, False, lambda u, o: (s*(W + o), u))):
            for k in range(n): fn(at, -L/2 + L*(k + .5)/n, L/n, i, short); i += 1

PLASTER = [('8f5443', 'cfc3ad'), ('bfae88', '6a5b4c'), ('7f8b94', 'c9cbc8'), ('b98f68', '5e5044'), ('9a9a90', 'd0ccbf'), ('8e5a46', 'bfb197')]
CLOTH = ['8f3a30', '35646c', '4e6b45', 'a8783a']
def quarter(m, seed=1, off=0):
    """Single-sided background terraces, with detailed street-level bays."""
    def house(at, u, L, i, short):
        h = 8+(i*7+seed)%9; x, z = at(u, 3+off)
        w, d = (L, 6) if short else (6, L)
        b = dict(x=x, z=z, w=w, d=d)
        P, _ = list(sides(b))[(1 if z > 0 else 0) if short else (3 if x > 0 else 2)]
        skin, trim = PLASTER[(i*5+seed)%6]; e = L/2
        box(x, 0, z, w, h, d, skin, top='595655')
        if not off:
            slab(P, -e+.25, e-.25, .16, 2.95, 0, .085, '554e49')
            for j in range(4):
                a = .3-e+j*(L-.6)/4
                pane(P, a+.06, a+(L-.6)/4-.06, .3, 2.7, .101, WINDOW)
            if i%3 == 0: awning(P, L, CLOTH[i%4])
        n = max(1, int((h-3.2)/2.55))
        for j in range(n):
            v = 3.2+j*(h-3.2)/n
            pane(P, -e, e, v, v+.15, .026, trim)
            for a in rows(L, 2.25, .16):
                pane(P, a-.72, a+.72, v+.53, v+2.12, .028, WINDOW)
                pane(P, a-.034, a+.034, v+.53, v+2.12, .048, trim)
                pane(P, a-.85, a+.85, v+.4, v+.54, .058, STONE)
        ledge(P, -e, e, h-.34, .24, .215, STONE)
        for a in (-e+.15, e-.15): pane(P, a-.125, a+.125, 0, h-.31, .035, trim)
        if i%2:
            loft([[(x+s*(w/2-.03), h, z+t*(d/2-.03)) for s, t in ((-1, 1), (1, 1), (1, -1), (-1, -1))],
                  [(x+s*w*.28, h+1.52, z+t*d*.08) for s, t in ((-1, 1), (1, 1), (1, -1), (-1, -1))]], '844737')
        else: box(x, h, z, w*.62, 1.26, d*.56, '868581')
    border(m, house, 8.2)

def towers(W, D, n, y0=16, near=66):
    """Only the two faces looking towards the streets need glazing."""
    for i in range(n):
        a = i*2.4; r = near+(i*13%34); h = y0+(i*19%34)
        x, z = cos(a)*r, sin(a)*(r+8); w, d = 9+i%5, 9+i%4
        c = ['8795a0', 'bab4a7', '76848a', 'a49f95'][i%4]
        box(x, 0, z, w, h, d, c)
        box(x, h, z, w*.74, 2.4, d*.7, tone(c, .62))
        if i%3 == 0: box(x, h+2.4, z, .14, 5, .14, '525259')
        for k, (P, L) in enumerate(sides(dict(x=x, z=z, w=w, d=d))):
            if k not in (1 if z > 0 else 0, 3 if x > 0 else 2): continue
            for v in range(1, int(h/3.1)):
                pane(P, .41-L/2, L/2-.41, v*3.1, v*3.1+2.28, .05, ['344553', '344553', '5b737f', '5b737f'])
            for u in rows(L, 1.84 if i%2 else 3.5, .5): pane(P, u-.132, u+.132, 2.9, h-.34, .09, c)
            pane(P, -L/2, L/2, h-.6, h-.29, .12, 'e3ddc8')

def newsstand(P):
    """A row of front pages leant against the back of the window."""
    pane(P, -1.1, 1.1, 1.05, 1.49, -.18, '715036')
    for i, c in enumerate(('99462b', '3f6568', '454b5d', '8f3430', '385955')):
        u = (i-2)*.42
        Q = lambda a, v, o: P(u+a, v, -.065-(v-1.08)*.3+o)
        pane(Q, -.19, .19, 1.08, 1.64, 0, 'dccfb2')
        pane(Q, -.173, .173, 1.525, 1.607, .01, c)
        pane(Q, -.17, .037, 1.277, 1.485, .01, c)
        for j in range(3): pane(Q, .056, .166, 1.32+j*.065, 1.34+j*.065, .01, TRIM)
    slab(P, -1.1, 1.1, 1.08, 1.162, -.19, -.024, '725036')

def downtown(m):
    W, D = m['wall'], m['depth']; r = random.Random(4)
    floor(0, 0, 2*W + 2, 2*D + 2, '6f6d68', 0)
    for x, w in ((0, 13), (-24, 12), (24, 12)):
        floor(x, 0, w, 2*D, '43454a', .018)
        for i in range(int(D*2/5)): floor(x, -D + 2 + i*5, .14, 2.2, 'c9c0a6', .036)
        for s in (-1, 1): floor(x + s*(w/2 - .3), 0, .12, 2*D, 'b08d3c', .036); floor(x + s*(w/2 + .08), 0, .18, 2*D, '97938a', .03)
    floor(0, 0, 2*W, 12, '43454a', .027)
    for x in (0, -24, 24):
        for s in (-1, 1):
            for i in range(9): floor(x - 4.4 + i*1.1, s*7.6, .55, 2.6, 'c4c0b4', .045)
    patches(W, D, ['3b3d41', '4a4c50', '38393c'], 30, 5, .046, (.5, 1.7))
    for i in range(26): x, z = r.uniform(-W, W), r.uniform(-D, D); ring(x, z, .4, .06, '5d5f61', .06, 14); ring(x, z, .33, .33, '2f3134', .06, 14)
    zones(m, .065); n = 0
    for b in m['boxes']:
        k = b['kind']; x, z, w, d, h = (b[q] for q in 'xzwdh')
        if k in ('office', 'shop'): shell(b, *PLASTER[(n if k == 'office' else n + 3) % 6], n + 1, CLOTH[n % 4] if k == 'shop' else None); n += 1
        elif k == 'bus': bus(b, '9c3a30' if z > 0 else '35617f')
        elif k == 'car': car(b, ['b08a35', '41627f', '8f342c', 'b9b8b1', '4a6b54'][int(abs(x*3 + z)) % 5])
        elif k == 'barrier': barrier(b)
        elif k == 'gate':
            for P, L in sides(b):
                pane(P, -L/2, L/2, 0, h, 0, '8f8c7c')
                if L<2: continue
                n = round(L/3.65); pitch = L/n
                for i in range(n):
                    u = pitch*(i+.5)-L/2; r = pitch/2-.185
                    pane(P, u-r, u+r, .06, 3.42, .028, '3c5050')
                    for j in range(5):
                        a = u-r+.072+j*(2*r-.12)/5
                        pane(P, a, a+.055, .16, 3.36, .052, '70817d')
                    for y in (.29, 2.32, 3.23): slab(P, u-r, u+r, y, y+.093, .03, .104, '273b3b')
                    for j in (-1, 1):
                        a = u+j*r*.5
                        pane(P, a-.335, a+.335, 2.52, 3.04, .071, WINDOW)
                    slab(P, u-.42, u+.42, 3.53, 3.75, 0, .118, TRIM)
                    pane(P, u-.32, u+.32, 3.595, 3.686, .13, 'edc783')
                ledge(P, -L/2, L/2, h-.21, .17, .18, STONE)
            floor(x, z, w, d, 'a9a396', h)
        elif k == 'kiosk':
            c = '3c6a5f' if z > 0 else '93583a'
            for P, L in sides(b):
                q = (-1.15, 1.15, 1.05, 2.15); wall(P, L, 0, h - .5, c, [q], (.4,)); recess(P, *q, .35, tone(c, .7), '20262a'); slab(P, -1.25, 1.25, .95, 1.05, 0, .28, 'bfb5a0', True); slab(P, -L/2, L/2, 0, .22, 0, .06, '4b4d4c')
                for u in rows(L, .5, 0): pane(P, u-.03, u+.03, .22, .92, .015, tone(c, .6))
                newsstand(P)
                slab(P, -1.1, 1.1, 2.25, 2.61, 0, .1, 'd6cdb8')
                letters('PERS', .36, lambda u, v:P(u, 2.43+v, .115), tone(c, .43))
            loft([[(x + s*(w/2 + .35), h - .5, z + q*(d/2 + .35)) for s, q in ((-1, 1), (1, 1), (1, -1), (-1, -1))], [(x + s*(w/2 + .35), h - .38, z + q*(d/2 + .35)) for s, q in ((-1, 1), (1, 1), (1, -1), (-1, -1))], [(x + s*.3, h + .5, z + q*.3) for s, q in ((-1, 1), (1, 1), (1, -1), (-1, -1))]], '9a7a3c')
        elif k == 'deck':
            for P, L in sides(b): wall(P, L, 0, h, '85837c', (), (.8, 1.6)); slab(P, -L/2, L/2, h - .22, h, 0, .1, 'a5a197'); slab(P, -L/2, L/2, h - .06, h, .1, .12, 'b08d3c')
            face([(x - w/2, h, z + d/2), (x + w/2, h, z + d/2), (x + w/2, h, z - d/2), (x - w/2, h, z - d/2)], '969289'); s = 1 if x > 0 else -1
            for q in (-2.4, 2.4): rod((x + s*3, h, z + q), (x + s*3, h + 3.5, z + q), .09, '454b4e', 8); rod((x + s*3, h + 2.6, z + q), (x + s*1.6, h + 3.4, z + q), .05, '454b4e', 6)
            for i in range(9): box(x + s*.6, h + 3.4, z - 2.9 + i*.72, 5.6, .07, .66, ['4f6a70', '476067'][i % 2])
            P = list(sides(b))[3 if s > 0 else 2][0]
            slab(P, -3.16, 3.16, h+2.98, h+3.53, -.61, -.047, '284848', True)
            letters('SIMPANG KOTA', .5, lambda u, v:P(u, h+3.25+v, -.032), STONE)
            for q in (-1.6, 1.6): box(x + s*2.4, h + .34, z + q, .5, .08, 1.5, '6f4c31', .02); box(x + s*2.4, h, z + q, .3, .34, .12, '454b4e')
        elif k == 'stair': stairs(b, '87857d')
        elif k == 'rail':
            box(x, 0, z, w, 2.4, d, '85837c'); box(x, 2.4, z, w, h - 2.5, d, '5a686d'); box(x, h - .1, z, w + .05, .1, d + .05, 'b9b6ac', .03)
    nosing(m, ('stair',), 'b08d3c'); quarter(m); towers(W, D, 34)
    for z in (-26, 0, 26): rod((-W, 9.5, z), (W, 9.5, z), .03, '26292d', 4)

def bookend(P, L, h, wood):
    """Panel the short ends of a free-standing case instead of intersecting rows of books."""
    pane(P, -L/2, L/2, .12, h-.1, 0, wood)
    pane(P, -.49, .49, .29, h-.26, .012, tone(wood, .48))
    pane(P, -.446, .446, .34, h-.31, .023, tone(wood, 1.15))
    pane(P, -.242, .242, h-.72, h-.5, .035, 'c69951')
    pane(P, -.183, .183, h-.63, h-.596, .046, '462e21')

def book(P, a, e, y, h, back, front, c):
    """Visible spine, page block and sides. The shelf covers the bottom."""
    pane(P, a, e, y, h, front, [tone(c, .56), c, c, tone(c, .56)])
    quad(P(a, h, front), P(e, h, front), P(e, h, back), P(a, h, back), 'c9b58e')
    for u, lo, hi in ((a, back, front), (e, front, back)):
        quad(P(u, y, lo), P(u, y, hi), P(u, h, hi), P(u, h, lo), tone(c, .64))
    if int(a*10)%3==0: pane(P, a+.021, e-.021, h-.101, h-.067, front+.009, 'd1b369')

def counter(b, wood, top):
    x, z, w, d, h = (b[k] for k in 'xzwdh')
    box(x, 0, z, w-.1, h-.08, d-.1, wood)
    box(x, h-.08, z, w, .08, d, top, .024)
    for P, L in sides(b):
        pane(P, .05-L/2, L/2-.05, .09, .143, -.038, 'be9659')
        n = max(1, round(L/1.1))
        for i in range(n):
            a, e = -L/2+L*i/n+.11, -L/2+L*(i+1)/n-.11
            pane(P, a, e, .2, h-.2, -.024, tone(wood, 1.35))
            pane(P, a+.05, e-.05, .255, h-.26, -.014, tone(wood, .79))
            u=(a+e)/2
            pane(P, u-.1, u+.1, h-.394, h-.355, 0, 'c7a05c')

def piano(b):
    """Closed grand piano. The keyboard faces the west aisle."""
    x, z, w, d, h = (b[k] for k in 'xzwdh')
    ebony, gold = '231e20', 'be9551'
    outline = [(-1.19, .99), (-.24, .99), (.13, .91), (.55, .59), (1.18, .49), (1.41, .28),
               (1.49, .02), (1.49, -.54), (1.32, -.84), (.98, -.99), (-1.19, -.99)]
    rings = [[(x+u*k, y, z+v*k) for u, v in outline] for y, k in ((.65, .98), (.73, 1), (h-.09, 1), (h-.064, .985), (h, 1))]
    for i, (A, B) in enumerate(zip(rings, rings[1:])): loft([A, B], gold if i==2 else ebony, False)
    face(rings[-1], '33292a')
    face(rings[0][::-1], ebony)
    for u, v in ((-1.19, .84), (-1.19, -.84), (1.09, -.26)):
        tube(x+u, 0, z+v, .079, .08, gold, n=8)
        tube(x+u, .08, z+v, .07, .63, ebony, .145, 8)
    box(x-1.28, .654, z, .44, .129, d, ebony)
    for s in (-1, 1): box(x-1.33, .78, z+s*.95, .34, .15, .1, ebony)
    # A solid cabinet behind the pedals reads as cover even when crouching.
    box(x-.04, 0, z, 1.83, .656, 1.39, '302524', .048)
    box(x-.04, .09, z, 1.86, .037, 1.42, gold)
    box(x-.99, .16, z, .08, .51, .17, ebony)
    for i in (-1, 0, 1): box(x-1.075, .138, z+i*.08, .23, .044, .052, gold)
    box(x-1.325, .78, z, .35, .062, 1.8, 'f1e9d8')
    for i in range(1, 52):
        v = z-.9+i*1.8/52
        floor(x-1.325, v, .35, .009, ebony, .818)
        if i%7 not in (2, 5): box(x-1.258, .811, v, .205, .037, .021, ebony)
    box(x-1.2, .886, z, .04, .034, 1.8, gold)

def statue(b):
    x, z, w, d = (b[q] for q in 'xzwd')
    box(x, 0, z, w, .5, d, '8f8576', .08); box(x, .5, z, w - .4, .7, d - .4, 'd8cdb6', .06); loft([circle(x, v, z, q, 12) for q, v in ((.5, 1.2), (.42, 1.5), (.3, 1.9), (.42, 2.3), (.46, 2.55), (.16, 2.75))], 'cfc4ad'); dome(x, 2.72, z, .2, .42, 'cfc4ad', 10)
    rod((x - .42, 2.45, z), (x - .62, 1.9, z + .2), .09, 'cfc4ad'); rod((x + .42, 2.45, z), (x + .66, 2.9, z + .1), .09, 'cfc4ad')
LUX = dict(red=('8e4a40', 'marble'), blue=('4f6a80', 'marble'), hall=('c9b083', 'marble'), library=('55634a', 'wood'), west=('b98f63', 'wood'), site=('b5a27c', 'marble'),
           mid=('a9846a', 'wood'), bed=('8b6a78', 'wood'), east=('bfae8c', 'marble'), vault=('a8744e', 'wood'), door=('c9b083', 'wood'))
def landscape(P, u, y, r, color):
    """Gilt frame with a small inlaid mountain scene."""
    slab(P, u-r, u+r, y-.98, y+.98, 0, .083, 'b08a47')
    a = r-.085
    pane(P, u-a, u+a, y-.89, y+.89, .097, [tone(color, 1.36)]*2+[tone(color, .6)]*2)
    face([P(u+a*(.37+.22*cos(i*pi/5)), y+.32+.22*sin(i*pi/5), .11) for i in range(10)], 'e7bd78')
    for i, k in enumerate((.34, -.24)):
        pts = [(-1, -.88), (1, -.88), (1, -.28-i*.14), (.61, -.04-i*.34), (.25, -.2-i*.19), (-.28, k), (-1, -.25-i*.24)]
        face([P(u+x*a, y+v, .125+i*.015) for x, v in pts], ['8f7960', '34463e'][i])

def chandelier(x, z, top, y, gold):
    """An open octagonal drum with a frosted lower bowl."""
    tube(x, y+.37, z, .034, top-y-.37, gold, n=6)
    for v, r in ((y, .87), (y+.22, .87), (y+.58, .24)):
        loft([circle(x, v, z, r, 12), circle(x, v+.073, z, r, 12)], gold, False)
    for i in range(8):
        a = i*pi/4
        p = lambda w, v: (x+.86*cos(a+w), y+v, z-.86*sin(a+w))
        f = [p(-.29, .065), p(.29, .065), p(.29, .22), p(-.29, .22)]
        face(f, 'ffe5ae', True); face(f[::-1], 'ffe5ae', True)
        if i%2: rod(p(0, .25), (x, y+.69, z), .027, gold, 4)
    loft([circle(x, y-.29, z, .105, 10), circle(x, y-.08, z, .39, 10), circle(x, y+.04, z, .42, 10)], 'f3ca8d')

def banister(b, wood, dark):
    x, z, w, d, h = (b[q] for q in 'xzwdh'); y = b['from']
    S = long_axis(b); L = max(w, d); n = max(1, round(L/1.62))
    box(x, h-.132, z, w+.065, .132, d+.065, wood)
    box(x, y+.116, z, w, .105, d, dark)
    for i in range(n+1):
        u = .08-L/2+(L-.16)*i/n
        box(*S(u, y, 0), .148, h-y, .148, wood)
        if not i: continue
        a = u-(L-.16)/n
        for s in (-1, 1):
            P = lambda q, v, o: S(s*q, y+v, s*o)
            mid = s*(u+a)/2
            pane(P, mid-(u-a)/2, mid+(u-a)/2, .804, .839, .139, 'ce9e5a')
            for q in (-.31, 0, .31):
                center = mid+q*(u-a)
                quad(P(center-.135, .49, .02), P(center, .185, .02), P(center+.135, .49, .02), P(center, .792, .02), 'bc8b4b')

def luxville(m):
    """A grand house: panelled walls, a coffered ceiling with glass in it, chandeliers and carpets."""
    W, D = m['wall'], m['depth']; r = random.Random(12); rooms = {}
    for name, a, b, c, d in m['rooms']:
        for x in range(a, c):
            for z in range(b, d): rooms.setdefault((x, z), name)
    at = lambda x, z: rooms.get((int(x // 1), int(z // 1)))
    WOOD, DARK, GOLD, CREAM = '6d452b', '4a2e1e', 'b58d3f', 'e2d3b2'; TOP = 7
    deep = {c: min((max(abs(dx), abs(dz)) for dx in range(-3, 4) for dz in range(-3, 4) if (c[0] + dx, c[1] + dz) not in rooms), default=4) for c in rooms}
    for (x, z), name in rooms.items():
        kind = LUX[name][1]
        if kind == 'marble': floor(x + .5, z + .5, 1, 1, 'd8cdb6' if (x + z) % 2 else '8f8576', 0)
        else: [floor(x + .5, z + .25 + k*.5, 1, .5, ['8a5630', '7a4a28', '935e36', '815030'][(z*2 + k + (x // 3)*3) % 4], 0) for k in (0, 1)]
        if name == 'door': continue
        # Three by three panes in the ceiling, away from the walls.
        glass = lambda x, z: deep.get((x, z), 0) > 2 and x % 5 < 3 and z % 5 < 3 and rooms.get((x, z)) != 'door'
        if not glass(x, z):
            face([(x, TOP, z), (x + 1, TOP, z), (x + 1, TOP, z + 1), (x, TOP, z + 1)], 'cdb98f' if (x // 5 + z // 5) % 2 else 'd6c49c')
            for dx, dz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                if not glass(x+dx, z+dz): continue
                # A flared skylight reveal, with a single brass lip facing the room.
                a, b = x+.5+dx*.5, z+.5+dz*.5
                P = lambda u, v, o: (a+dz*u+dx*o, v, b-dx*u+dz*o)
                quad(P(-.5, TOP-.17, -.12), P(.5, TOP-.17, -.12), P(.5, TOP+.1, 0), P(-.5, TOP+.1, 0), CREAM)
                quad(P(-.5, TOP, 0), P(.5, TOP, 0), P(.5, TOP-.17, -.12), P(-.5, TOP-.17, -.12), GOLD)
        else:
            glazing([(x+.04, TOP+.1, z+.96), (x+.96, TOP+.1, z+.96), (x+.96, TOP+.1, z+.04), (x+.04, TOP+.1, z+.04)])
            # Only the underside of the muntins is visible.
            for a, b, w, d in ((x+.5, z, 1, .09), (x, z+.5, .09, 1)):
                face([(a-w/2, TOP+.083, b-d/2), (a+w/2, TOP+.083, b-d/2), (a+w/2, TOP+.083, b+d/2), (a-w/2, TOP+.083, b+d/2)], DARK)
    for name, a, b, c, d in m['rooms']:
        # Low headers turn the openings into doorways.
        if name == 'door':
            box((a + c)/2, 4, (b + d)/2, c - a, TOP - 4, d - b, WOOD)
            box((a+c)/2, 3.86, (b+d)/2, c-a, .14, d-b, GOLD)
            frame = dict(x=(a+c)/2, z=(b+d)/2, w=c-a, d=d-b)
            for P, L in sides(frame):
                if L < 2.5: continue
                arch(P, 0, 4.09, L/2-.21, 1.45, .15, .051, CREAM, '43331d')
                for j in range(1, 8):
                    t = j*pi/8
                    face([P(0, 4.09, .069), P((L/2-.21)*cos(t-.019), 4.09+1.45*sin(t-.019), .069), P((L/2-.21)*cos(t+.019), 4.09+1.45*sin(t+.019), .069)], GOLD)

    def runs(P, L):
        """The stretches of a wall face that look into a room."""
        n = round(L); seen = []
        for i in range(n):
            q = P(-L/2 + i + .5, 0, .5); name = at(q[0], q[2])
            if seen and seen[-1][2] == name: seen[-1][1] += 1
            else: seen.append([-L/2 + i, -L/2 + i + 1, name])
        return [v for v in seen if v[2]]
    ART = ['3f5f73', '7d3b32', '5f7048', 'b08a4a', '4a3f5c']; k = 0
    for b in m['boxes']:
        kind = b['kind']; x, z, w, d, h = (b[q] for q in 'xzwdh')
        if kind == 'wall':
            for P, L in sides(b):
                for u0, u1, name in runs(P, L):
                    paper = LUX[name][0]; long = u1 - u0; k += 1
                    pane(P, u0, u1, 0, 1.2, 0, WOOD); pane(P, u0, u1, 1.2, TOP, 0, paper)
                    ledge(P, u0, u1, 0, .18, .088, DARK)
                    ledge(P, u0, u1, 1.16, .105, .092, GOLD)
                    ledge(P, u0, u1, TOP-.67, .096, .108, GOLD)
                    ledge(P, u0, u1, TOP-.365, .33, .246, CREAM)
                    for j in range(max(1, round(long/1.34))):
                        step = long/max(1, round(long/1.34)); a = u0+j*step
                        pane(P, a+.09, a+step-.09, .285, 1.075, .016, '9e6c40')
                        pane(P, a+.13, a+step-.13, .327, 1.033, .031, '543020')
                    if long < 2.5: continue
                    n = max(1, round(long/4.5)); s = long/n
                    for i in range(n+1):
                        u = max(u0+.17, min(u1-.17, u0+s*i))
                        slab(P, u-.17, u+.17, 1.28, 5.36, 0, .123, CREAM)
                        pane(P, u-.045, u+.045, 1.42, 5.04, .138, GOLD)
                        slab(P, u-.216, u+.216, 5.13, 5.32, 0, .168, GOLD)
                    for i in range(n):
                        u = u0+s*(i+.5)
                        arch(P, u, 5.31, s/2-.242, .827, .139, .124, CREAM, tone(paper, .69))
                        quad(P(u-.082, 5.92, .147), P(u+.082, 5.92, .147), P(u+.14, 6.32, .147), P(u-.14, 6.32, .147), GOLD)
                        if name == 'library':
                            # Books from the panelling up to a high shelf.
                            e = s/2 - .3; c = max(1, int(2*e/.26))
                            for v in range(5):
                                y = 1.42 + v*.62; slab(P, u - e, u + e, y - .07, y, 0, .16, DARK)
                                for q in range(c): o = u - e + 2*e*(q + .5)/c; book(P, o - .11, o + .11, y, y + r.uniform(.36, .5), 0, .1, r.choice(['7a2f2a', '31485a', '4d5b39', '8a6a35', '5b3a4a', 'a08a62']))
                        elif (i + k) % 2:
                            landscape(P, u, 3.24, min(1.36, s/2-.37), ART[(i+k)%5])
                        else:
                            pane(P, u-.125, u+.125, 2.56, 3.52, .032, GOLD)
                            slab(P, u-.2, u+.2, 3, 3.52, .03, .222, 'ffe9b0')
                            for y in (2.94, 3.51): slab(P, u-.24, u+.24, y, y+.079, 0, .24, GOLD)
        elif kind == 'shelf':
            box(x, .16, z, w - .16, h - .26, d - .16, DARK); box(x, h - .1, z, w, .1, d, WOOD); box(x, 0, z, w, .16, d, WOOD)
            for P, L in sides(b):
                if L == min(w, d):
                    bookend(P, L, h, WOOD)
                    continue
                for u in (-L/2 + .06, L/2 - .06): slab(P, u - .06, u + .06, .1, h, -.1, 0, WOOD)
                for v in range(4):
                    y = .2 + v*.54; slab(P, -L/2, L/2, y - .05, y, -.1, 0, WOOD); c = int((L - .3)/.17)
                    for i in range(c): u = -L/2 + .15 + (L - .3)*(i + .5)/c; book(P, u - .075, u + .075, y, y + r.uniform(.3, .44), -.1, -.02, r.choice(['7a2f2a', '31485a', '4d5b39', '8a6a35', '5b3a4a', 'a08a62']))
        elif kind == 'desk': counter(b, WOOD, 'd8cdb6')
        elif kind == 'sofa':
            c = '7c2b33' if k % 2 else '2f5a52'; k += 1; lie = w > d; L, T = max(w, d), min(w, d); S = lambda u, o: (x + u, z + o) if lie else (x + o, z + u); B = lambda u, y, o, l, t, q, col, e=.08: box(S(u, o)[0], y, S(u, o)[1], *((l, t, q) if lie else (q, t, l)), col, e)
            B(0, .08, 0, L, .27, T, tone(c, .56), .045)
            n = round(L - .4); step = (L-.5)/n
            for i in range(n):
                u = (i-(n-1)/2)*step
                B(u, .36, 0, step-.015, h-.36, .31, c, .074)
                for s in (-1, 1): B(u, .33, s*.369, step-.014, .16, .44, tone(c, 1.26), .05)
            for s in (-1, 1):
                B(s*(L/2-.126), .32, 0, .248, .356, T, c, .068)
                B(0, .059, s*T*.4, L-.1, .064, .08, GOLD, 0)
        elif kind == 'bed':
            box(x, 0, z, w, .4, d, WOOD, .04); box(x, .4, z, w - .12, .3, d - .12, 'e6dcc6', .1); box(x - .5, .68, z, w - 1.1, .08, d - .06, '7a3040', .03); [box(x + w/2 - .45, .68, z + s*.55, .6, .2, .8, 'f0e8d8', .08) for s in (-1, 1)]
            for u in (-1.19, .298):
                box(x+u, .755, z, .066, .016, d-.135, GOLD)
            box(x+w/2-.074, .4, z, .148, .5, d, WOOD, .025)
        elif kind == 'piano': piano(b)
        elif kind == 'statue': statue(b)
        elif kind == 'pillar':
            box(x, 0, z, w, .5, d, '8f8576', .08); tube(x, .5, z, .58, TOP - 1.3, 'd8cdb6', .5, 16); box(x, TOP - .8, z, w, .8, d, GOLD, .1)
        elif kind == 'crates': crates(b)
        elif kind == 'walk':
            y = b['from']
            box(x, y, z, w, h-y, d, DARK, top=WOOD)
            for P, L in sides(b):
                ledge(P, -L/2, L/2, h-.12, .075, .07, GOLD)
            for t, c, v in ((1.8, GOLD, .012), (1.65, '782735', .023)):
                if d > 2: floor(x, z, w, t, c, h+v)
                else: floor(x, z, t, d+1.54, c, h+v+.005)
            if d > 2:
                for u in rows(w, 2.6, .5): box(x+u, y-.14, z, .22, .14, d, WOOD)
        elif kind == 'banister': banister(b, WOOD, DARK)
        elif kind in ('deck', 'stage'):
            for P, L in sides(b): pane(P, -L/2, L/2, 0, h, 0, WOOD); slab(P, -L/2, L/2, h - .16, h, 0, .08, GOLD); [slab(P, u - .5, u + .5, .22, h - .32, 0, .03, '7d5133') for u in rows(L, 1.25, .2)]
            floor(x, z, w, d, '8a5630', h); floor(x, z, *((w - .8, d - 1.4) if w > d else (w - 1.6, d - .8)), '7a2632', h + .02)
        elif kind == 'stair':
            stairs(b, 'deceb2')
            # The runner meets the carpet on the landing. The gold edges mark each rise.
            for P, L in sides(b):
                if L > 1:
                    pane(P, -.82, .82, h-.4, h, .009, '782735')
                    pane(P, -L/2, L/2, h-.089, h-.04, .023, '704633')
                else:
                    pane(P, -.5, .5, 0, h-.09, .017, WOOD)
                    pane(P, -.5, .5, h-.13, h-.085, .028, GOLD)
                    if h > .6: pane(P, -.41, .41, .14, h-.26, .028, '865738')
            S = long_axis(b)
            for a, c, y in ((.875, GOLD, .013), (.816, '782735', .025)):
                pane(lambda u, v, o:S(u, h+o, -v), -a, a, -.5, .5, y, c)
        elif kind == 'rail':
            box(x, 0, z, w, h-.9, d, WOOD)
            for P, L in sides(b):
                if L < 1: continue
                for u in rows(L, 1.12, .12):
                    pane(P, u-.49, u+.49, .2, h-1.1, .018, DARK)
                    pane(P, u-.42, u+.42, .28, h-1.18, .03, '815133')
            banister({**b, 'from': h-.9}, WOOD, DARK)
    nosing(m, ('stair',), GOLD)
    def carpet(x, z, w, d, c='7a2030'): floor(x, z, w, d, 'b0843c', .02); floor(x, z, w - .3, d - .3, c, .032)
    for q in ((6, -26.5, 28, 2.6), (-7, -14.5, 5, 11), (-23, -4.5, 30, 2.4), (-37, 8, 2.6, 18), (-25.5, 3.5, 15, 2), (-20, 12.5, 2.6, 11), (10, 11.5, 3, 17), (39.5, -7, 3, 38), (-5, 26.6, 32, 2.6, '27405c'), (25, 7, 5, 5, '3b4f3a'), (22, 15, 12, 2, '4a3552'), (-35.5, -20, 16, 2, '3b4f3a')): carpet(*q)
    zones(m, .05); p = m['points'][0]
    for x, z in ((6, -25), (-7, -14.5), (-35, -11), (-23, -4.5), (-37, 12), (-10, 14.5), (-8, 26), (10, 9), (22, 15), (25.5, 7), (39.5, -20), (39.5, 6), (10, -9), (17.5, -8.5), (26, -9)):
        chandelier(x, z, TOP, 5.24, GOLD)

def letters(text, size, at, c):
    """Flat lettering, centred. at maps across and up to a point."""
    cu = bpy.data.curves.new('sign', 'FONT'); cu.body = text; cu.size = size; cu.resolution_u = 2; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'
    o = bpy.data.objects.new('sign', cu); bpy.context.scene.collection.objects.link(o); me = o.to_mesh()
    for q in me.polygons:
        p = [me.vertices[i].co for i in q.vertices]; p = p if q.normal.z > 0 else p[::-1]; face([at(v.x, v.y) for v in p], c)
    o.to_mesh_clear(); bpy.data.objects.remove(o)
def oldtown(m):
    """Old hotel streets in late light. Every room of the plan is a street, a cafe or a shop."""
    r = random.Random(21); rooms = {}
    for name, a, b, c, d in m['rooms']:
        for x in range(a, c):
            for z in range(b, d): rooms.setdefault((x, z), name)
    at = lambda x, z: rooms.get((int(x // 1), int(z // 1)))
    SKIN = [('9a5f45', 'cdb48c'), ('c4a272', '6d5237'), ('a8805a', 'd6c3a0'), ('8a6b52', 'c9ae85'), ('b98d5e', '5f4833'), ('7f4d3c', 'c2a67e')]; WOOD, GOLD = '5b3b27', 'b08a45'
    for (x, z), name in rooms.items():
        if name == 'cafe': floor(x + .5, z + .5, 1, 1, 'd2c4a6' if (x + z) % 2 else '7d5a48', 0)
        elif name in ('shop', 'door'): [floor(x + .5, z + .25 + k*.5, 1, .5, ['8a5630', '7a4a28', '935e36', '815030'][(z*2 + k + (x // 3)*3) % 4], 0) for k in (0, 1)]
        else: floor(x + .5, z + .5, 1, 1, ['82786a', '7a7164', '8a7f70'][(x*7 + z*3) % 3], 0)
        if name in ('cafe', 'shop'): face([(x, 4, z), (x + 1, 4, z), (x + 1, 4, z + 1), (x, 4, z + 1)], 'cbb48b' if name == 'cafe' else 'b99f78')
        # A kerb wherever a street meets a house.
        if name == 'street':
            for dx, dz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                if (x + dx, z + dz) not in rooms: floor(x + .5 + dx*.2, z + .5 + dz*.2, .6 if dx else 1, .6 if dz else 1, 'a59a86', .02)
    for name, a, b, c, d in m['rooms']:
        if name != 'door': continue
        x, z, w, e = (a + c)/2, (b + d)/2, c - a, d - b
        box(x, 2.9, z, w, 7.6, e, '94694a'); q = dict(x=x, z=z, w=w, d=e)
        for P, L in sides(q):
            p = P(0, 0, .5)
            if not at(p[0], p[2]) or L > 4: continue
            slab(P, -L/2, L/2, 2.76, 2.9, 0, .1, WOOD)
            if at(p[0], p[2]) == 'street':
                for v in (5.2, 8):
                    pane(P, -.58, .58, v, v+1.48, .018, WINDOW)
                    pane(P, -.04, .04, v, v+1.48, .036, STONE)
                    arch(P, 0, v+1.48, .58, .24, .12, .04, STONE, '624633', 5)
                # A striped awning over the way in.
                n = max(3, round(L/.5))
                for i in range(n): u0, u1 = -L/2 + L*i/n, -L/2 + L*(i + 1)/n; f = [P(u0, 2.95, 1), P(u1, 2.95, 1), P(u1, 3.6, .04), P(u0, 3.6, .04)]; face(f, '8f3a30' if i % 2 else 'dccfb4'); face(f[::-1], '6a4c3c')
    n = 0; SIGN = ['HOTEL', 'KAFE', 'BIOSKOP', 'TOKO ROTI', 'APOTEK', 'PENJAHIT', 'TOKO BUKU', 'KOPI TUA']; signs = 0
    def street(P, k, u0, u1):
        nonlocal n, signs
        count = max(1, round((u1 - u0)/8)); s = (u1 - u0)/count
        for i in range(count):
            n += 1; mid = u0 + s*(i + .5); h = 10 + (n*5 % 4)*.9; skin, trim = SKIN[n*5 % 6]; a = P(mid, 0, -.25); shop = s > 5 and n % 3 == 0
            q = dict(x=a[0], z=a[2], w=s if k < 2 else .5, d=.5 if k < 2 else s, h=h); shell(q, skin, trim, n, CLOTH[n % 4] if shop else None, only=k)
            b = P(mid, 0, -.38); box(b[0], 0, b[2], *((s, h, .22) if k < 2 else (.22, h, s)), skin); Q = lambda u, v, o, mid=mid: P(u + mid, v, o)
            if shop:
                slab(Q, -min(2.6, s/2 - .4), min(2.6, s/2 - .4), 2.9, 3.56, 0, .23, '3a2a20'); letters(SIGN[signs % 8], .55, lambda u, v: Q(u, 3.23 + v, .25), 'ead9a8'); signs += 1
            elif s > 6 and n % 3 == 1:
                # A sign that hangs across the pavement, read from both ends of the street.
                slab(Q, -.14, .14, 4.4, 9, .25, 1.35, '7a2c26', True); [slab(Q, -.05, .05, v, v + .08, 0, .3, '3a3530') for v in (4.7, 8.6)]
                for j, t in enumerate('HOTEL'):
                    letters(t, .82, lambda u, v: Q(.145, 8.45 - j*.86 + v, .8 - u), 'ead9a8'); letters(t, .82, lambda u, v: Q(-.145, 8.45 - j*.86 + v, .8 + u), 'ead9a8')
            if n % 2: u = s/2 - .6; slab(Q, u - .04, u + .04, 3.3, 3.38, 0, .5, '2f2b28'); p = Q(u, 2.86, .5); box(p[0], p[1], p[2], .26, .4, .26, 'ffe9b0'); box(p[0], 3.26, p[2], .34, .08, .34, '2f2b28')
            if s > 5 and n % 4 == 2:
                slab(Q, -1.5, 1.5, 3.55, 3.68, 0, .67, '918573', True)
                slab(Q, -1.5, 1.5, 4.5, 4.56, .59, .67, '36322e', True)
                for j in range(13):
                    u = -1.44+j*.24
                    pane(Q, u-.022, u+.022, 3.68, 4.5, .634, '36322e')
                    if j%2: quad(Q(u-.115, 4.11, .65), Q(u, 3.88, .65), Q(u+.115, 4.11, .65), Q(u, 4.34, .65), 'a58c55')
    def indoors(P, u0, u1, name):
        L = u1 - u0; skin = '9c5a41' if name == 'cafe' else '8d8a5e'
        pane(P, u0, u1, 0, 1.1, 0, WOOD); pane(P, u0, u1, 1.1, 4, 0, skin); slab(P, u0, u1, 1.06, 1.18, 0, .07, GOLD); slab(P, u0, u1, 0, .18, 0, .05, '3a271b'); slab(P, u0, u1, 3.78, 4, 0, .14, 'd8c49a')
        c = max(1, round(L/2.6)); s = L/c
        for i in range(c):
            u = u0 + s*(i + .5)
            if s < 1.4: continue
            pane(P, u-s/2+.15, u+s/2-.15, .3, .92, .024, '74503a')
            pane(P, u-s/2+.206, u+s/2-.206, .353, .87, .039, '573523')
            if s > 2: arch(P, u, 2.94, s/2-.18, .52, .103, .086, 'd6b986', tone(skin, .64), 6)
            if i % 2 == 0: slab(P, u - .6, u + .6, 1.75, 2.85, 0, .06, GOLD); pane(P, u - .5, u + .5, 1.85, 2.75, .065, r.choice(['5f7048', '3f5f73', 'b08a4a', '7d3b32'])); pane(P, u - .2, u + .3, 2, 2.4, .07, 'd8c49a')
            else: slab(P, u - .05, u + .05, 2.2, 2.5, 0, .14, GOLD); box(*P(u, 2.5, .14), .16, .24, .16, 'ffe9b0')
    for b in m['boxes']:
        k = b['kind']; x, z, w, d, h = (b[q] for q in 'xzwdh')
        if k == 'wall':
            for i, (P, L) in enumerate(sides(b)):
                seen = []
                for j in range(round(L)):
                    q = P(-L/2 + j + .5, 0, .5); name = at(q[0], q[2])
                    if seen and seen[-1][2] == name: seen[-1][1] += 1
                    else: seen.append([-L/2 + j, -L/2 + j + 1, name])
                for u0, u1, name in seen:
                    if name == 'street': street(P, i, u0, u1)
                    elif name == 'door': pane(P, u0, u1, 0, 2.9, 0, WOOD)
                    elif name: indoors(P, u0, u1, name)
        elif k == 'car': car(b, ['7a3a2e', '3f5560', 'a8905c', '4c5a44'][int(abs(x*3 + z)) % 4])
        elif k == 'bus': bus(b, '8a6a35')
        elif k == 'crates': crates(b)
        elif k == 'barrier': barrier(b)
        elif k == 'shelf':
            box(x, .16, z, w - .16, h - .26, d - .16, '3a271b'); box(x, h - .1, z, w, .1, d, WOOD); box(x, 0, z, w, .16, d, WOOD)
            for P, L in sides(b):
                if L == min(w, d):
                    bookend(P, L, h, WOOD)
                    continue
                for v in range(4):
                    y = .2 + v*.54; slab(P, -L/2, L/2, y - .05, y, -.1, 0, WOOD); c = int((L - .2)/.22)
                    for i in range(c): u = -L/2 + .1 + (L - .2)*(i + .5)/c; book(P, u - .08, u + .08, y, y + r.uniform(.2, .4), -.1, -.02, r.choice(['7a2f2a', '4d5b39', 'c2a24e', 'd8c49a', '35646c']))
        elif k == 'desk': counter(b, WOOD, 'cdbf9f')
        elif k == 'kiosk':
            for P, L in sides(b):
                newsstand(P)
                q = (-1.1, 1.1, 1.05, 2.15); wall(P, L, 0, h, '4d6b52', [q], (.4,)); recess(P, *q, .35, '37503c', '20262a'); slab(P, -1.2, 1.2, .95, 1.05, 0, .1, 'd8c49a'); slab(P, -1.2, 1.2, 2.3, 2.75, 0, .1, '3a2a20'); letters('KORAN', .36, lambda u, v: P(u, 2.52 + v, .11), 'ead9a8')
            box(x, h - .02, z, w + .5, .14, d + .5, '3b523f', .04)
        elif k == 'deck':
            for P, L in sides(b): wall(P, L, 0, h, '8a7f70'); slab(P, -L/2, L/2, h - .16, h, 0, .06, 'b0a48e')
            floor(x, z, w, d, '968a78', h)
        elif k == 'stair': stairs(b, '8a7f70')
    nosing(m, ('stair',), 'c2a24e')
    for name, a, b, c, d in m['rooms']:
        if name in ('cafe', 'shop'):
            for i in range(max(1, (c - a)//4)): x = a + (c - a)*(i + .5)/max(1, (c - a)//4); z = (b + d)/2; rod((x, 3.3, z), (x, 4, z), .02, '2f2b28', 4); tube(x, 3.1, z, .3, .22, '2f2b28', .08, 12); face([(x + .26*cos(t*pi/5), 3.11, z + .26*sin(t*pi/5)) for t in range(10)], 'ffe9b0')
    for i in range(16): x, z = r.choice([q for q, v in sorted(rooms.items()) if v == 'street']); ring(x + .5, z + .5, .34, .34, '3d3a36', .03, 14)
    zones(m, .05)

def burninghall(m):
    """A two storey library: bookcases to the ceiling, tall windows, and a bridge with a blue runner."""
    W, D = m['wall'], m['depth']; r = random.Random(8); TOP, UP = 10, 3.2; WOOD, DARK, PALE, CREAM = '7a4a38', '452a21', '8f5d47', 'd9ccb4'
    BOOK = ['6e3a30', '3d4a4a', '5a5438', '8a6a45', '4e3440', '94846a', '3a3330']
    for x in range(-W, W, 2):
        for z in range(-D, D, 2):
            # Large tiles split into four triangles, like diamonds from above.
            c = (x + 1, 0, z + 1); p = [(x, 0, z + 2), (x + 2, 0, z + 2), (x + 2, 0, z), (x, 0, z)]
            for q in range(4): face([p[q], p[(q + 1) % 4], c], ['6f6a58', '8b806a', '777260', '97896f'][(q + (x//2 + z//2) % 2 * 2) % 4], True)
    def books(P, u0, u1, v0, v1, deep=.3):
        """A bookcase let into a wall."""
        slab(P, u0, u0 + .1, v0, v1, 0, deep, WOOD); slab(P, u1 - .1, u1, v0, v1, 0, deep, WOOD); slab(P, u0 - .05, u1 + .05, v1 - .14, v1, 0, deep + .06, PALE); slab(P, u0, u1, v0, v0 + .18, 0, deep + .03, WOOD)
        n = max(1, round((v1 - v0 - .3)/.52)); t = (v1 - v0 - .32)/n; pane(P, u0 + .1, u1 - .1, v0 + .18, v1 - .14, .02, DARK)
        for i in range(n):
            y = v0 + .18 + i*t; slab(P, u0 + .1, u1 - .1, y - .025, y + .025, .02, deep - .02, WOOD); u = u0 + .14
            while u < u1 - .3:
                w = r.uniform(.16, .42)
                if r.random() < .86: book(P, u, min(u + w, u1 - .12), y + .025, y + t*r.uniform(.62, .86), .02, deep - r.uniform(.06, .12), r.choice(BOOK))
                u += w + .015
    def panels(P, L, k, windows=False):
        """One side of a wall over both floors. Windows are real holes, so the sun comes in."""
        n = max(1, round(L/3.3)); s = L/n; holes = []
        for i in range(n):
            u = -L/2 + s*(i + .5)
            if windows and i % 5 != 4: holes.append((u - .95, u + .95, 5, 9.1))
        wall(P, L, UP, TOP, CREAM, holes, (4.3,)); pane(P, -L/2, L/2, 0, UP, 0, CREAM)
        for q in holes:
            u0, u1, v0, v1 = q; u = (u0+u1)/2; spring = v1-.95
            recess(P, *q, .26, DARK, None)
            glazing([P(u0, v0, -.16), P(u0, v1, -.16), P(u1, v1, -.16), P(u1, v0, -.16)])
            # Close only the two spandrels. Light still enters through the arch.
            for sgn in (-1, 1):
                edge = [P(u+sgn*.95*cos(i*pi/8), spring+.95*sin(i*pi/8), 0) for i in range(5)]
                for i in range(4):
                    f = [edge[i], P(u+sgn*.95, v1, 0), edge[i+1]]
                    face(f if sgn > 0 else f[::-1], CREAM)
                a = u+sgn*1.015
                slab(P, a-.067, a+.067, v0, spring, 0, .082, WOOD)
            arch(P, u, spring, .95, .95, .15, .08, WOOD)
            arch(P, u, spring, .82, .82, .043, .044, 'bb9159')
            for j in range(1, 6):
                t = j*pi/6
                face([P(u, spring, .022), P(u+.95*cos(t-.029), spring+.95*sin(t-.029), .022),
                      P(u+.95*cos(t+.029), spring+.95*sin(t+.029), .022)], DARK)
            for j in range(1, 4):
                a = u0+j*.475
                pane(P, a-.036, a+.036, v0, spring, -.082, DARK)
            for j in range(1, 5):
                v = v0+(spring-v0)*j/4
                pane(P, u0, u1, v-.042, v+.042, -.053, DARK)
            ledge(P, u0-.2, u1+.2, v0-.16, .124, .2, PALE)
        slab(P, -L/2, L/2, 0, .22, 0, .08, DARK); slab(P, -L/2, L/2, TOP - .35, TOP, 0, .25, WOOD); slab(P, -L/2, L/2, UP - .3, UP, 0, .07, WOOD)
        for i in range(n + 1): u = min(max(-L/2 + s*i, -L/2 + .1), L/2 - .1); slab(P, u - .09, u + .09, 0, TOP, 0, .1, WOOD)
        for i in range(n):
            u = -L/2 + s*(i + .5); e = s/2 - .16
            if e < .5: continue
            for floor_, (v, top) in enumerate(((0, 2.75), (UP, 6 if not windows else 4.6))):
                q = (i + k + floor_) % 4
                if windows and floor_: books(P, u - e, u + e, v, v + 1.35) if q % 2 else slab(P, u - e, u + e, v, v + 1.1, 0, .05, WOOD)
                elif q in (0, 1): books(P, u - e, u + e, v, top)
                else:
                    slab(P, u - e, u + e, v, v + 1, 0, .05, WOOD); slab(P, u - e, u + e, v + 1, v + 1.08, 0, .09, PALE)
                    if q == 2: landscape(P, u, v+1.91, min(e-.065, .86), r.choice(['8a6a3c', '5a6444', '7a4a34']))
                    else: slab(P, u - .05, u + .05, v + 1.6, v + 1.95, 0, .16, 'a07c3e'); box(*P(u, v + 1.95, .16), .18, .24, .18, 'ffe9b0')
            if not windows: [slab(P, u - e, u + e, v, v + .1, 0, .05, WOOD) for v in (6.6, 8.2)]; books(P, u - e, u + e, 6.8, 9.4) if (i + k) % 2 else None
    rim = [dict(x=0, z=D + .5, w=2*W, d=1), dict(x=0, z=-D - .5, w=2*W, d=1), dict(x=W + .5, z=0, w=1, d=2*D), dict(x=-W - .5, z=0, w=1, d=2*D)]
    for b, i in zip(rim, (1, 0, 3, 2)): panels(*list(sides(b))[i], i, i != 2)
    # Boards and beams overhead.
    for x in range(-W, W, 2):
        for z in range(-D, D, 2):
            # Roof lights throw the sun across the hall.
            if x in (-12, -10, 0, 2, 10, 12) and (z + D) % 12 in (4, 6, 8): [box(x + 1 + o, TOP, z + 1, .07, .1, 2, DARK) for o in (-.96, 0, .96)]; box(x + 1, TOP, z + 1, 2, .1, .07, DARK); glazing([(x + .05, TOP, z + 1.95), (x + 1.95, TOP, z + 1.95), (x + 1.95, TOP, z + .05), (x + .05, TOP, z + .05)])
            else: face([(x, TOP, z), (x + 2, TOP, z), (x + 2, TOP, z + 2), (x, TOP, z + 2)], ['8c7560', '7f6a57'][(x//2) % 2])
    for z in range(-D + 3, D, 6): box(0, TOP - .5, z, 2*W, .5, .4, WOOD)
    for x in (-17, -6, 6, 17): box(x, TOP - .35, 0, .3, .35, 2*D, DARK)
    k = 0
    for b in m['boxes']:
        kind = b['kind']; x, z, w, d, h = (b[q] for q in 'xzwdh'); y = b.get('from', 0); k += 1
        if kind == 'wall': [panels(P, L, k + i) if L > 2 else pane(P, -L/2, L/2, 0, TOP, 0, WOOD) for i, (P, L) in enumerate(sides(b))]
        elif kind == 'walk':
            n = round(w if w > d else d); lie = w > d
            for i in range(n):
                o = -n/2 + i + .5; c = ['7a4a38', '6b3f30', '84533f'][(i*5) % 3]
                floor(x + (o if lie else 0), z + (0 if lie else o), 1 if lie else w, d if lie else 1, c, h)
            face([(x - w/2, y, z - d/2), (x + w/2, y, z - d/2), (x + w/2, y, z + d/2), (x - w/2, y, z + d/2)], 'b7a58c')
            for P, L in sides(b): slab(P, -L/2, L/2, y - .12, h, 0, .1, WOOD); slab(P, -L/2 - .1, L/2 + .1, h - .1, h + .01, 0, .16, PALE)
            for i in range(int(n/2.5)): o = -n/2 + 1.2 + i*2.5; box(x + (o if lie else 0), y - .16, z + (0 if lie else o), *((.2, .16, d) if lie else (w, .16, .2)), DARK)
            if n > 8:
                for wide, c, up in ((1.5, 'b59a6a', .012), (1.25, '2f3b58', .02)): floor(x, z, n if lie else wide, wide if lie else n, c, h + up)
        elif kind == 'banister': banister(b, WOOD, DARK)
        elif kind == 'post':
            box(x, 0, z, w, .72, d, WOOD)
            box(x, .72, z, w-.11, h-1, d-.11, CREAM)
            for v in (.64, h-.42): box(x, v, z, w+.08, .142, d+.08, 'b58a50')
            box(x, h-.28, z, w+.16, .28, d+.16, WOOD)
            for P, L in sides(b):
                for u in (-.22, .22): pane(P, u-.052, u+.052, .764, h-.42, -.043, PALE)
        elif kind == 'shelf':
            lie = w > d; L, T = max(w, d), min(w, d); box(x, y + h - y - .12, z, w + .08, .12, d + .08, PALE, .02); box(x, y, z, w, .16, d, WOOD); box(x, y, z, *((w, h - y - .1, .3) if lie else (.3, h - y - .1, d)), DARK)
            for i, (P, S) in enumerate(sides(b)):
                Q = lambda u, v, o, P=P: P(u, v + y, o)
                if S == L:
                    n = max(1, round((h - y - .3)/.48)); t = (h - y - .28)/n
                    for u in (-S/2 + .06, 0, S/2 - .06): slab(Q, u - .06, u + .06, .1, h - y - .1, -.3, 0, WOOD)
                    for v in range(n):
                        e = .16 + v*t; slab(Q, -S/2, S/2, e - .03, e + .03, -.3, 0, WOOD); u = -S/2 + .14
                        while u < S/2 - .3:
                            g = r.uniform(.16, .4)
                            if r.random() < .84: book(Q, u, min(u + g, S/2 - .13), e + .03, e + t*r.uniform(.6, .86), -.3, -r.uniform(.05, .1), r.choice(BOOK))
                            u += g + .015
                else: pane(Q, -S/2, S/2, 0, h - y - .1, 0, WOOD); slab(Q, -.2, .2, h - y - .62, h - y - .3, 0, .03, 'e4d9bf'); slab(Q, -S/2 + .1, S/2 - .1, .25, .8, 0, .03, PALE)
        elif kind == 'desk':
            box(x, h-.1, z, w, .1, d, PALE, .02)
            box(x, .18, z, w-.26, h-.28, d-.26, DARK)
            for s in (-1, 1):
                for q in (-1, 1): box(x+s*(w/2-.1), 0, z+q*(d/2-.1), .14, h-.1, .14, WOOD)
            for P, L in sides(b):
                if L<2: continue
                for u in (-.94, 0, .94):
                    slab(P, u-.414, u+.414, .29, h-.19, -.13, -.09, WOOD)
                    pane(P, u-.09, u+.09, .63, .679, -.072, 'd4ad5a')
            S = long_axis(b)
            for i, u in enumerate((-.94, .1, .98)):
                H = .044+.024*i; c = BOOK[(i+k)%7]
                for v, t, color in ((0, .014, c), (.014, H, 'e3d0a8'), (H+.014, .016, c)):
                    box(*S(u, h+v, .21), .38, t, .293, color, yaw=.28*i)
            X, Y, Z = S(-.48, h, -.15)
            tube(X, Y, Z, .162, .05, 'a07c3e', .112)
            tube(X, Y+.05, Z, .021, .35, 'bf9653', n=6)
            tube(X, Y+.34, Z, .195, .14, '356052', .134)
            tube(X, Y+.325, Z, .198, .025, 'd5ab60')
            face(circle(X, Y+.326, Z, .174, 10)[::-1], 'ffe9b0')
        elif kind == 'stair': stairs(b, '84533f')
    nosing(m, ('stair',), 'b59a6a')
    # Loose pages, in small drifts on both floors.
    for cx, cz, y in ((-7, 7.5, 0), (5.5, 12.5, 0), (-14, 12, 0), (0, 21.5, 0), (13, 20.5, 0), (-6, 3.6, UP), (-19, 5, UP), (19.5, 16, UP), (12, .6, UP)):
        for s in (1, -1):
            for i in range(11):
                x, z, a = s*(cx + r.uniform(-1, 1)), s*(cz + r.uniform(-.7, .7)), r.uniform(0, 6.3); c, n = cos(a), sin(a); v = y + .03 + i*.003
                face([(x + u*c + o*n, v, z - u*n + o*c) for u, o in ((-.15, .21), (.15, .21), (.15, -.21), (-.15, -.21))], ['e8e0cc', 'dcd2ba', 'f0ead9'][i % 3], True)
    for z in (-21, -9, 9, 21):
        chandelier(0, z, TOP, 7, 'ae884c')

def ruin(b, seed):
    """The old practice yard. Openings are gaps between solid piers, lintels and brick returns."""
    x, z, w, d, h = (b[k] for k in 'xzwdh')
    k = b['kind']; stone, rust, paint = 'afa38c', '693e29', 'bd772e'
    if k == 'lintel':
        y = b['from']
        box(x, y, z, w, .7, d, '9c917b')
        # Only one end of the bay still has an upper storey.
        if h-y > 1:
            box(x, y+.7, z, w, h-y-.7, d-.16, '945038')
            for u in rows(w, .53, .08):
                if (round(u*13)+seed)%3: box(x+u, h, z, .51, .16, .79, '9e5940')
        for P, L in sides(b):
            if L < 2: continue
            pane(P, -L/2, L/2, y+.084, y+.17, .021, '6c604d')
            for u in rows(L, 1.55, .16): pane(P, u-.041, u+.041, y+.42, y+.505, .018, '50483c')
            if h-y > 1:
                for u in rows(L, 2.24, .4):
                    pane(P, u-.98, u+.98, y+.81, h-.19, -.056, '493831')
                    for j in range(4):
                        a = u-.96+j*.49
                        pane(P, a, a+.45, y+.85, h-.25, -.037, '3c4141' if j%3 else '54544d')
                    quad(P(u-1, y+.86, .017), P(u+1, h-.4, .017), P(u+1, h-.16, .017), P(u-1, y+1.1, .017), '9e764a')
                    ledge(P, u-1.03, u+1.03, y+.73, .08, .134, 'aa9475')
    elif k == 'pier':
        box(x, 0, z, w, h, d, stone, .081)
        box(x, 0, z, w+.14, .36, d+.14, '6c6358')
        for P, L in sides(b):
            e = L/2-.091
            pane(P, -e, e, .38, 1.18, .017, '665d50')
            pane(P, -e, e, 1.21, 1.42, .017, paint)
            for v in (2.1, 3.56, 5.33):
                if v > h: break
                pane(P, -e, e, v, v+.035, .018, '685d4e')
                for s in (-.34, .34): pane(P, s-.043, s+.043, v+.15, v+.24, .019, '645b50')
            # Chipped plaster and a couple of exposed iron ties.
            u = e-.26; v = 1.72+seed%4*.41
            face([P(u-.18, v, .024), P(u+.26, v-.39, .024), P(u+.26, v+.72, .024), P(u-.09, v+.38, .024)], '594c40')
            for a in (u+.06, u+.19): pane(P, a-.021, a+.021, v-.23, v+.49, .036, rust)
        for a in (-.32, .32):
            for t in (-.32, .32): rod((x+a, h-.1, z+t), (x+a*1.18, h+.37+.44*abs(a+t), z+t), .034, rust, 4)
    elif k == 'masonry':
        box(x, 0, z, w, h, d, 'ac5a3e', top='86432d')
        for P, L in sides(b):
            if L < 3: continue
            e = L/2
            ledge(P, -e, e, .08, .22, .074, '786954')
            # Stair-stepped scars in the render, with individual displaced bricks on the low walls.
            n = int(L/.56)
            for i in range(n):
                u, a = -e+L*i/n, -e+L*(i+1)/n
                v = .39+.18*((i*7+seed)%3)
                if h > 2:
                    pane(P, u, a, .31, v, .022, 'bda786')
                    pane(P, u, a, h-v*.61, h, .024, 'c0a987')
                else:
                    pane(P, u+.02, a-.02, h-.2, h-.025, .019, '83432c')
            if h > 4:
                for u in rows(L, 3.18, 0): slab(P, u-.16, u+.16, 0, h+.13, 0, .15, stone)
                ledge(P, -e, e, h-.29, .22, .17, stone)
                pane(P, -e, e, .84, 1.18, .031, 'd0b077')
            elif h > 2:
                pane(P, -.85, .85, 1.31, 2.84, .038, '673c2c')
                letters('01' if x*z < 0 else '02', 1.08, lambda u, y: P(u, 2.09+y, .055), 'e8d5a8')
                for side in (-1, 1):
                    u = side*(e-.13)
                    slab(P, u-.12, u+.12, 0, h, 0, .11, '816144')
            for j in range(1, int(h/.27)):
                v = j*.27
                pane(P, -e, e, v, v+.017, .008, '723e31')
                if h < 4:
                    for u in rows(L, .66, .3):
                        a = u+.3*(j%2)
                        pane(P, a, a+.021, v, v+.27, .009, '774438')
        if h < 2:
            S = long_axis(b)
            for i, u in enumerate(rows(max(w, d), .58, .16)):
                if (i+seed)%4 == 1: continue
                box(*S(u, h, 0), .54, .16, .66, '94462e' if i%2 else 'b66745', .027, (.09 if i%2 else -.078) + (pi/2 if d > w else 0))
    elif k == 'range':
        for P, L in sides(b):
            e = L/2
            bay = (-1.72, 1.72, .08, 3.14)
            openings = [(u-.8, u+.8, 4.26, 6.14) for u in rows(L, 2, .6)]
            wall(P, L, 0, h, 'a69982', [bay, *openings], (3.54,))
            shutter(P, bay, '524f47', TRIM)
            for q in openings: window(P, q, '534a3d')
            ledge(P, -e, e, h-.28, .24, .2, '665946')
            ledge(P, -e, e, 3.38, .26, .23, '85533b')
            for side in (-1, 1):
                u = side*(e-.22)
                slab(P, u-.21, u+.21, 0, h, 0, .15, stone)
                a, c = sorted((side*1.73, side*(e-.44)))
                pane(P, a, c, .57, .98, .026, '8d4a32')
                for i in range(5):
                    v = 1.63+i*.18
                    pane(P, a+.32, c-.32, v, v+.104, .034, '484641')
            slab(P, -2, 2, 3.02, 3.54, 0, .264, '4b493c')
            letters('POS LATIHAN', .42, lambda u, v: P(u, 3.28+v, .276), 'f3dbab')
        floor(x, z, w, d, '847969', h)
        for t in (-1, 1):
            tube(x+t*2, h, z, .097, 3.9, '6c6458', .043, 6)
            for y in (h+2.8, h+3.6): box(x+t*2, y, z, 2, .08, .08, '63584b')

def redrock(m):
    W, D = m['wall'], m['depth']; floor(0, 0, 2*W + 8, 2*D + 8, 'bd9468', 0)
    patches(W, D, ['b48a5e', 'c7a076', 'ad8256', 'ba9063'], 110, 9, .012, (.8, 3.6))
    for s in (-1, 1):
        for o in (-.8, .8): 
            for i in range(24): floor(s*23.5 + o + .25*sin(i*.7), -D + 6 + i*(2*D - 12)/23, .3, 4, '9c774f', .062)
    # Dust covers the joints in the concrete apron between the training bays.
    for a in range(-5, 5):
        for t in range(-6, 6):
            if abs(a+.5)+abs(t+.5) > 9: continue
            floor(a*4+2, t*4+2, 3.96, 3.96, ['a79981', 'ab9b82', 'ab9b86'][(t*11+a)%3], .061)
    for s in (-1, 1):
        for i in range(12): floor(s*5, i*3.8-21, .13, 2.3, 'dbb266', .077)
    zones(m, .1)
    for i, b in enumerate(m['boxes']):
        k = b['kind']; x, z, w, d, h = (b[q] for q in 'xzwdh')
        if k in ('pier', 'lintel', 'masonry'):
            first = len(faces)
            ruin(b, i)
            for j in range(first, len(faces)): faces[j] = (*faces[j], i+1)
        elif k == 'range': ruin(b, i)
        elif k == 'rock': rock(b, i + 1, over=0 if min(w, d) < 3 else 2)
        elif k == 'ledge': rock(b, i + 1, top='c9a477', level=True, gap=.8)
        elif k == 'boulder': clump(b)
        elif k == 'jeep': car(b, ['7a6a4c', '6b6f58', '8a6f4a'][i % 3], True)
    ridge(W, D, [(0, 0), (.45, 1.1), (.9, 2.4), (2.1, 2.7), (2.7, 4.6), (3.3, 6.2), (6, 6.6), (6.8, 9.4), (7.5, 11.5), (13, 12.2), (14.5, 16), (16, 18.5), (28, 20), (60, 23)], SAND)
    r = random.Random(12)
    for i in range(46):
        s = 1 if i % 2 else -1; q = r.uniform(.22, .5)
        x, z = (r.uniform(-W, W), s*(D - q*.4)) if i % 4 < 2 else (s*(W - q*.4), r.uniform(-D, D)); boulder(x, z, q, SAND[i % 6], i, y=-.06)
    # A few large eroded silhouettes behind the playable ridges.
    for i in range(14):
        a = i*pi/7 + .2; dist = 72 + i*17%19
        x, z = cos(a)*dist, sin(a)*(dist+8)
        for j in range(1+i%3):
            R = (10+i%5*1.8)/(1+j*.82); height = 26 + (i*11+j*7)%16
            outline = [(r.uniform(.71, 1.18), k*pi/6) for k in range(12)]
            def rim(y, radius):
                return [(x+j*11 + R*q*radius*cos(t), y*height + .89*sin(2*t+i), z-j*4 - R*q*radius*sin(t)) for q, t in outline]
            lo = rim(.15, 1.9)
            for y, radius, c in ((.54, 1, 'ad6541'), (.64, .78, 'cb7f4e'), (.83, .69, 'a75938'), (.86, .76, '864330'), (.91, .66, 'd78c56'), (.92, .58, '9e5034'), (.99, .56, 'c37a4d'), (1, .43, 'e19f69')):
                hi = rim(y, radius)
                loft([lo, hi], c, False)
                lo = hi
            face(lo, 'd89562')

def crackdown(m):
    W, D = m['wall'], m['depth']; r = random.Random(3); floor(0, 0, 2*W + 8, 2*D + 8, 'a68c69', 0)
    patches(W, D, ['9b815f', 'b09674', '937a59', 'a48a66', '877052'], 120, 3, .012, (.7, 3.4))
    for s in (-1, 1):
        for o in (-.85, .85):
            for i in range(20): floor(s*14.2*(1 - i/60) + o, s*(4 + i*2), .28, 2.3, '8b7354', .062)
    zones(m, .1); paint = ['5f6f72', '7c4a3a', '6d7360', '87795c', '4f5f6b', '8a857a']
    for i, b in enumerate(m['boxes']):
        k = b['kind']; x, z, w, d, h = (b[q] for q in 'xzwdh')
        if k == 'container': container(b, [paint[(i*5 + 1) % 6]])
        elif k == 'stack': container(b, [paint[(i*5 + 2) % 6], paint[(i*3 + 4) % 6]], 2)
        elif k == 'crates': crates(b, '8a7a55' if i % 2 else '8d6b43', '5f5438' if i % 2 else '644a2e')
        elif k == 'car': car(b, 'b08a35' if z > 0 else '8f8d84')
        elif k == 'jeep': car(b, '7d6f50', True)
        elif k == 'barrier': barrier(b)
        elif k == 'deck':
            for P, L in sides(b):
                e = L/2
                bay = (-1.58, 1.58, .1, 1.94)
                wall(P, L, 0, h, 'aaa08c', [bay])
                shutter(P, bay, '656969', TRIM)
                for s in (-1, 1):
                    u = s*1.7
                    slab(P, u-.12, u+.12, .07, 2.06, 0, .108, '383939')
                    pane(P, u-.12, u+.12, .45, .61, .12, 'eeaf3e')
                    u = s*(e+1.82)/2
                    pane(P, u-.24, u+.24, .93, 1.76, .02, '605e57')
                    for i in range(4): pane(P, u-.2, u+.2, 1+i*.19, 1.11+i*.19, .036, TRIM)
                ledge(P, -e, e, 2.05, .27, .139, '3d4042')
                for u in rows(L, .53, 1.4):
                    quad(P(u-.16, 2.06, .16), P(u+.09, 2.06, .16), P(u+.24, 2.31, .16), P(u-.01, 2.31, .16), 'edb437')
                pane(P, -.6, .6, 1.21, 1.91, .018, TRIM)
                letters('01' if z > 0 else '02', .51, lambda a, y: P(a, 1.56+y, .037), IVORY)
            floor(x, z, w, d, '938f82', h)
            for s in (-1, 1): floor(x+s*(w/2-.2), z, .14, d, 'e1b053', h+.015)
        elif k == 'stair': stairs(b, '8b867a')
    nosing(m, ('stair',), 'a5803a')
    # A cast wall with posts, wire on top and open desert behind it.
    for s in (-1, 1):
        for b, k in ((dict(x=0, z=s*(D + .25), w=2*W + 1, d=.5, h=3), 1 if s > 0 else 0), (dict(x=s*(W + .25), z=0, w=.5, d=2*D + 1, h=3), 3 if s > 0 else 2)):
            P, L = list(sides(b))[k]; wall(P, L, 0, 3, '968f80', (), (.7, 1.9)); slab(P, -L/2, L/2, 0, .35, 0, .1, '7d776b')
            pane(P, -L/2, L/2, .58, .84, .028, '915239')
            for i, u in enumerate(rows(L, 3.6, 0)):
                slab(P, u-.17, u+.17, 0, 3.12, 0, .12, 'a49d8e')
                if i%3 == 1:
                    pane(P, u-.16, u+.16, 1.86, 2.51, .14, '363a39')
                    pane(P, u-.16, u+.16, 2.04, 2.29, .15, 'e2a23f')
            box(b['x'], 3, b['z'], b['w'] + .1, .14, b['d'] + .16, 'a8a192')
    wire(W, D, 3.1)
    ridge(W + .6, D + .6, [(0, 0), (4, .3), (12, 1), (26, 3), (42, 9), (60, 16), (80, 20)], ['a68c69', '9b815f', 'b09674'], gap=5)
    for i in range(16):
        a = i*2.4; q = 9 + (i*7 % 16); s = 1 if i % 2 else -1; x, z = ((i*13 % 60) - 30, s*(D + q)) if i % 4 < 2 else (s*(W + q), (i*17 % 80) - 40); lie = i % 3 == 0
        container(dict(x=x, z=z, w=7 if lie else 2.6, d=2.6 if lie else 7, h=5.2 if i % 3 else 7.8), [paint[i % 6], paint[(i + 2) % 6], paint[(i + 4) % 6]], 2 if i % 3 else 3, True)
    for sign in (-1, 1):
        # Clerestory windows along the roof of the freight shed outside each end.
        z = sign*(D+13)
        box(0, 0, z, 48, 7, 12, '736e61')
        P = lambda u, y, o: (-sign*u, y, z-sign*(6+o))
        pane(P, -24, 24, 4.33, 6.64, .03, TRIM)
        for u in rows(48, 2, 0):
            pane(P, u-.92, u+.92, 4.51, 6.43, .05, WINDOW)
        for u in rows(48, 8, 0):
            face([P(u-4, 7, .13), P(u+4, 7, .13), P(u+3, 9.55, .13)], 'a79779')
            quad(P(u-4, 7, .22), P(u+3, 9.55, .22), P(u+3, 9.55, -12), P(u-4, 7, -12), '5b615e')
            quad(P(u+3, 9.55, .22), P(u+4, 7, .22), P(u+4, 7, -12), P(u+3, 9.55, -12), WINDOW)
        # Gantry truss, cab, hoist and spreader.
        x, z = sign*(W+12), sign*21
        ochre = 'd39134'
        for e in (-5, 5):
            for q in (-4, 4):
                rod((x+e, 0, z+q), (x+e*.87, 13, z+q*.4), .35, ochre, 4)
                rod((x+e, 4, z+q*.8), (x+e*.87, 11.6, z-q*.45), .103, '7b5430', 4)
            box(x+e, 6.5, z, .43, .35, 5.8, ochre)
        for q in (-1.6, 1.6):
            for y in (12.6, 14.34): box(x, y, z+q, 18.5, .37, .48, ochre)
            for i in range(10):
                u = x-9+i*1.8
                rod((u, 12.92+i%2*1.45, z+q), (u+1.8, 14.37-i%2*1.45, z+q), .157, ochre, 4)
        box(x, 12.38, z, 18.5, .24, 3.6, '655443')
        box(x+2, 11.9, z, 2.48, .48, 3.1, '414442')
        box(x+2, 9.16, z-1.24, 2.25, 2.74, 2.21, ochre)
        for P, L in sides(dict(x=x+2, z=z-1.24, w=2.25, d=2.21)):
            for a in (-1, .02): pane(P, a, a+.98, 10.07, 11.71, .023, WINDOW)
        for a in (-.92, .92): rod((x+2+a, 11.9, z+.86), (x+2+a, 7.55, z+.86), .046, TRIM, 4)
        box(x+2, 7.18, z+.86, 2.5, .37, 6, ochre)
    for sx in (-1, 1):
        for sz in (-1, 1):
            x, z = sx*(W + 1.4), sz*(D + 1.4); tube(x, 0, z, .22, 13, '7d8080', .12, 8); box(x, 13, z, 2.4, .12, .3, '55585a'); [box(x + e, 12.7, z, .5, .34, .4, 'ffe9b0') for e in (-.85, 0, .85)]

def cawang(m):
    W, D = m['wall'], m['depth']; r = random.Random(5); floor(0, 0, 2*W + 2, 2*D + 2, '85827a', 0)
    for i in range(-int(W/4), int(W/4) + 1): floor(i*4, 0, .05, 2*D, '66645e', .012); floor(0, i*4, 2*W, .05, '66645e', .013)
    patches(W, D, ['7c7971', '8f8b82', '75726b'], 50, 8, .015, (.6, 2.4)); ring(0, 0, 3.8, 3.8, '6d7274', .05, 48)
    for s in (-1, 1):
        for e in (-1, 1):
            for i in range(5, int(D - 9), 3): floor(s*(W - 9), e*i, .13, 1.6, 'b99a52', .045)
    n = 0
    for b in m['boxes']:
        k = b['kind']; x, z, w, d, h = (b[q] for q in 'xzwdh'); n += 1
        if k in ('tower', 'launch', 'roof'):
            shell(b, *PLASTER[(n*2 + (k == 'tower')) % 6], n + 3)
            # Flush service grilles keep jet landings clear.
            floor(x, z, 1.85, 1.4, '3a403e', h+.013)
            for j in range(8):
                floor(x, z-.57+j*.163, 1.64, .079, '888c88', h+.023)
            # Painted edges tell a jet pilot where the roof ends.
            for s in (-1, 1): floor(x + s*(w/2 - .22), z, .16, d - .3, 'b99a52', h + .012); floor(x, z + s*(d/2 - .22), w - .3, .16, 'b99a52', h + .014)
        elif k == 'freight': container(b, [['7c4a3a', '45626e', '6d7360'][n % 3] if z > 0 else ['45626e', '7c4a3a', '87795c'][n % 3]])
        elif k == 'crate': crates(b, '8d6b43', '644a2e')
        elif k == 'mast':
            # A concrete lift shaft, open lattice in looks but solid to a bullet.
            box(x, 0, z, w - .1, h - .1, d - .1, '7f7a70')
            for P, L in sides(b):
                for u in (-L/2 + .12, L/2 - .12): slab(P, u - .12, u + .12, 0, h, -.05, .02, '9a9488')
                for i in range(int(h/1.8)):
                    y = i*1.8
                    pane(P, .13-L/2, L/2-.13, y, y+1.8, -.042, '2f3839')
                    slab(P, -L/2, L/2, y, y+.18, -.05, .04, 'a4a49a')
                    for s in (-1, 1):
                        a = (L/2-.26)*s
                        f = [P(-a-.064, y+.18, 0), P(-a+.064, y+.18, 0), P(a+.064, y+1.8, 0), P(a-.064, y+1.8, 0)]
                        face(f, 'b09256')
            box(x, h - .2, z, w + .2, .2, d + .2, '6a655c')
    for s in (-1, 1):
        for b, k in ((dict(x=0, z=s*(D + .18), w=2*W + .7, d=.36, h=3.4), 1 if s > 0 else 0), (dict(x=s*(W + .18), z=0, w=.36, d=2*D + .7, h=3.4), 3 if s > 0 else 2)):
            P, L = list(sides(b))[k]; wall(P, L, 0, 3.4, '7d7a73', (), (.8, 2.2)); slab(P, -L/2, L/2, 2.95, 3.12, 0, .05, ('5b8494' if s > 0 else '95594a') if k < 2 else 'a88a48')
            for u in rows(L, 4, 0): slab(P, u - .16, u + .16, 0, 4.6, -.2, .1, '6a6862', True)
            box(b['x'], 3.4, b['z'], b['w'], .1, b['d'] + .1, '94908a')
    quarter(m, 2, .8); towers(W, D, 30, 12, W*1.42 + 16)

# Longitude and latitude, rounded by hand.
ISLES = {
    'sumatra': [(95.3, 5.6), (97.6, 5.2), (99.8, 3.0), (101.8, 1.7), (103.6, .2), (104.4, -1.9), (106, -3), (105.9, -5.8), (104.6, -5.8), (102.3, -4), (100.5, -1.3), (98.7, 1.7), (97.2, 3.2)],
    'jawa': [(105.2, -6.8), (106.2, -5.9), (108.5, -6.6), (110.8, -6.4), (112.7, -6.9), (114.4, -7.7), (114.4, -8.7), (111.5, -8.3), (108.5, -7.8), (106.5, -7.4)],
    'kalimantan': [(109, 1.6), (110.2, 1.2), (112, 1.4), (114.5, 2.4), (115.8, 4.2), (117.6, 4.1), (118, 2), (118.9, .9), (117.4, -.8), (116.4, -3), (114.6, -4.1), (111.8, -3.4), (110.1, -1.6), (109.1, .1)],
    'sulawesi': [(119, -5.5), (119.5, -3.4), (118.9, -2.7), (119.7, -.1), (120.8, 1.3), (123.4, .9), (125.1, 1.6), (124.4, .3), (121, .5), (120.2, -.9), (121.4, -.9), (123.3, -.7), (121.8, -1.9), (122.7, -3.4), (122.6, -5.4), (121.5, -4.6), (120.9, -2.8), (120.4, -3.1), (120.4, -5.6)],
    'papua': [(131, -.8), (132.8, -.4), (134.2, -.9), (134.9, -3.3), (137.8, -1.5), (141, -2.6), (141, -9.1), (138.9, -8.3), (138.2, -5.5), (135.2, -4.4), (132.9, -4), (132.3, -2.9), (133.8, -2.3), (131.4, -1.4)],
    'bali': [(114.5, -8.1), (115.2, -8.05), (115.7, -8.4), (115.1, -8.85)], 'lombok': [(116, -8.3), (116.7, -8.3), (116.5, -8.9), (115.9, -8.8)],
    'sumbawa': [(116.8, -8.5), (119, -8.2), (119, -8.8), (116.9, -9)], 'flores': [(119.9, -8.4), (122.8, -8.2), (122.8, -8.7), (120, -8.8)], 'timor': [(123.5, -10.3), (125.1, -9.2), (127, -8.4), (125.2, -9.6), (123.8, -10.5)],
    'halmahera': [(127.5, .9), (128, 2), (128.6, 1.2), (128.3, -.8), (127.8, -.6)], 'seram': [(128, -3.1), (130.7, -3.1), (130.6, -3.7), (128.2, -3.4)], 'bangka': [(105.3, -1.7), (106.1, -1.7), (106.7, -2.9), (106, -2.7)],
}
def boat(b):
    """Painted fishing skiff. The coaming, planks and seats share a swept hull."""
    S = long_axis(b)
    l, t, h = max(b['w'], b['d'])/2, min(b['w'], b['d'])/2, b['h']
    sections = [(-1, .07, .38), (-.74, .73, .08), (-.36, .98, 0), (.36, .98, 0), (.74, .73, .08), (1, .07, .38)]
    for s in (-1, 1):
        rings = []
        for u, k, rise in sections:
            q = t*k; y = h-.17+.17*abs(u)**4
            rings.append([S(u*l, v, s*o) for v, o in ((rise, .53*q), (.47+rise, .86*q), (y-.23, .96*q),
                        (y-.175, .97*q), (y-.07, q), (y, q), (y, q-.055), (.69, q*.74-.04))])
        for A, B in zip(rings, rings[1:]):
            for j, c in enumerate(('603427', 'b44d30', 'ebad37', '236068', 'ead7a4', '9c6236', '6e422a')):
                f=[A[j], B[j], B[j+1], A[j+1]]
                face(f if s>0 else f[::-1], c)
        for u in (-.54, 0, .54):
            pane(lambda a, v, o:S(s*a, v, s*(t*.98+o)), u-.036, u+.036, .956, 1.03, .012, '5b3827')
        u = s*l
        quad(S(u, .38, s*.03), S(u, .38, -s*.03), S(u, h, -s*.056), S(u, h, s*.056), 'ead7a4')
    for (u, q, _), (v, r, _) in zip(sections, sections[1:]):
        quad(S(u*l, .69, q*t*.74-.04), S(v*l, .69, r*t*.74-.04), S(v*l, .69, .04-r*t*.74), S(u*l, .69, .04-q*t*.74), '835432')
    for u in (-1.34, 0, 1.34):
        box(*S(u, .886, 0), *((.3, .085, 1.24) if b['w']>b['d'] else (1.24, .085, .3)), 'bd844b')
    # A paddle resting over the seats.
    rod(S(-1.47, 1.0, .42), S(.81, .976, -.16), .029, 'e6bc7b', 6)
    face([S(u, .976, o) for u, o in ((.72, -.115), (.99, -.083), (1.65, -.23), (1.69, -.4), (1.58, -.5), (.94, -.337), (.72, -.185))], 'cb823b')

def nusantara(m):
    from mathutils.geometry import tessellate_polygon
    from mathutils import Vector
    W, D = m['wall'], m['depth']; r = random.Random(7)
    floor(0, 0, 2*W + 6, 2*D + 6, '2f5f6c', 0)
    for i in range(60): x, z = r.uniform(-W, W), r.uniform(-D, D); floor(x, z, r.uniform(1, 3.4), .09, '3d7480', .012)
    def place(lon, lat): return ((-(lat + 2.6))*3.85, (118.2 - lon)*2.02)
    for name, pts in ISLES.items():
        p = [place(*q) for q in pts]; n = len(p)
        for i in range(n):
            # A beach along every shore, under the grass.
            a, b = p[i], p[(i + 1) % n]; L = hypot(b[0]-a[0], b[1]-a[1]); u = ((b[0]-a[0])/L*.5, (b[1]-a[1])/L*.5); y = .02 + .0004*i
            q = [(a[0]-u[0]-u[1], a[1]-u[1]+u[0]), (b[0]+u[0]-u[1], b[1]+u[1]+u[0]), (b[0]+u[0]+u[1], b[1]+u[1]-u[0]), (a[0]-u[0]+u[1], a[1]-u[1]-u[0])]
            face([(v[0], y, v[1]) for v in q], 'cdb68a', True)
        for tri in tessellate_polygon([[Vector((q[0], q[1], 0)) for q in p]]):
            f = [(p[i][0], .042, p[i][1]) for i in tri]; u, v, w = f
            up = (v[2]-u[2])*(w[0]-u[0]) - (v[0]-u[0])*(w[2]-u[2]); face(f if up > 0 else f[::-1], '5f7540', True)
    # Boardwalks join the islands.
    for x, z, w, d in ((0, 0, 2.4, 92), (0, 0, 60, 2.4), (0, 25, 50, 2), (0, -25, 50, 2)):
        floor(x, z, w, d, '8d6f4d', .058 if w > d else .064)
        n = int(max(w, d)/1.2)
        for i in range(n): o = -max(w, d)/2 + i*1.2; floor(x + (o if w > d else 0), z + (0 if w > d else o), *((.07, d) if w > d else (w, .07)), '5f4830', .072)
    zones(m, .09); n = 0
    def walls(b, c, post, trim, accent):
        h = b['h']
        for P, L in sides(b):
            e = L/2
            holes = [(-.82, .82, .08, 2.55)] + [(u-.62, u+.62, 1, 2.55) for u in (-e+1.55, e-1.55)]
            wall(P, L, 0, .57, '625949', holes)
            wall(P, L, .57, h, c, holes, (3.2, 4.2))
            leaf(P, holes[0], post, '382217', trim)
            for q in holes[1:]:
                window(P, q, trim)
                for u in (q[0]-.09, q[1]): pane(P, u, u+.09, 1, 2.55, .025, post)
            for a, t in ((-e, -.82), (.82, e)): ledge(P, a, t, .48, .11, .12, post)
            for u in (-e+.12, -e+2.45, -.96, .96, e-2.45, e-.12):
                slab(P, u-.1, u+.1, .59, h, 0, .13, post)
                pane(P, u-.1, u+.1, 2.69, 2.84, .14, trim)
            ledge(P, -e, e, 2.91, .2, .18, post)
            pane(P, -e, e, 3.12, 4.11, .145, accent)
            for v in (3.12, 4.06, h-.33): pane(P, -e, e, v, v+.07, .16, trim)
            count = round(L/.83)
            for i in range(count):
                u = (i+.5)*L/count-e
                for size, col, depth in ((.38, trim, .16), (.21, post, .17)):
                    quad(P(u-size, 3.62, depth), P(u, 3.62-size, depth), P(u+size, 3.62, depth), P(u, 3.62+size, depth), col)
                face([P(u-.32, h-.21, .16), P(u, h-.62, .16), P(u+.32, h-.21, .16)], trim)
            for u in rows(L, 1.54, .6):
                pane(P, u-.58, u+.58, 4.45, 5.22, .025, '38271c')
                for v in (4.55, 4.76, 4.97): pane(P, u-.56, u+.56, v, v+.105, .046, post)
    def saddle(b, toraja):
        x, z, w, d, h = (b[q] for q in 'xzwdh')
        # Level eaves keep the wall closed while the ridge curves up to a point.
        c, trim = ('8a4930', 'e4ad58') if toraja else ('363334', 'd3a454')
        reach = 2.1 if toraja else 1.06
        for a, b in ([(-1, 1)] if toraja else [(-1, 1), (-.43, .43)]):
            sections = []
            for i in range(13):
                t = a + (b-a)*i/12
                tip = abs(t/b)
                u = x+t*(w/2+reach)
                y = h+(2.24 if toraja else 1.45)+(3.05 if toraja else 3.6)*tip**3
                r = (d/2+.79)*(1 if b == 1 else .68)
                sections.append(((u, y, z), (u, h-.14, z+r), (u, h-.14, z-r)))
            for i, (p, q) in enumerate(zip(sections, sections[1:])):
                for side in (1, 2):
                    f = [p[side], q[side], q[0], p[0]]
                    face(f if side == 1 else f[::-1], tone(c, .86 if i%2 else 1))
                    if b == 1: rod(p[side], q[side], .095, '603621', 4)
                if b == 1: quad(p[2], q[2], q[1], p[1], '54351e')
                rod(p[0], q[0], .115, trim, 4)
            for section, sign in ((sections[0], -1), (sections[-1], 1)):
                peak, left, right = section
                face([left, right, peak] if sign == 1 else [right, left, peak], '913a28')
                for end in (left, right): rod(end, peak, .12, trim, 5)
                rod((peak[0], h-.12, z), peak, .1, trim, 4)
                if b == 1:
                    P = lambda u, v, o: (peak[0]+sign*o, h+v, z-sign*u)
                    for j in range(4):
                        r = 1.65-.34*j
                        v = .68+j*.97
                        quad(P(-r, v, .06), P(0, v-.45, .06), P(r, v, .06), P(0, v+.45, .06), trim)
                    if toraja:
                        rod((x+sign*(w/2+.1), h-1, z), (peak[0], h-.13, z), .14, '63331f')
    def hip(x, y, z, a, e, rise, u, v, c):
        def rect(y, w, d): return [(x+s*w, y, z+t*d) for s, t in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
        lo = rect(y, a, e); hi = rect(y+rise, u, v)
        face(lo[::-1], '55341e')
        loft([lo, rect(y+.15, a, e)], '603726', False)
        loft([rect(y+.15, a, e), rect(y+rise*.46, .58*a+.42*u, .58*e+.42*v), hi], c)
        for p, q in zip(lo, hi): rod(p, q, .103, tone(c, 1.5), 5)
        box(x, y+rise, z, u*2+.23, .16, v*2+.12, '664128')
    for b in m['boxes']:
        k = b['kind']; x, z, w, d, h = (b[q] for q in 'xzwdh'); n += 1
        if k == 'gadang':
            walls(b, '823b2b', '4b291d', 'deb354', '962e25')
            saddle(b, False)
        elif k == 'tongkonan':
            walls(b, '925131', '3e2620', 'd19b4e', '61241b')
            saddle(b, True)
        elif k == 'joglo':
            walls(b, '99683f', '5b3521', 'd5aa65', '623825')
            hip(x, h-.18, z, w/2+.91, d/2+.91, 1.46, 2.56, 2.02, 'a85338')
            hip(x, h+1.38, z, 2.81, 2.26, 2.18, 1.22, .12, '98442d')
        elif k == 'melayu':
            walls(b, 'c2a055', '285745', 'f0cb73', '294d42')
            hip(x, h-.18, z, w/2+.82, d/2+.82, 2.76, 2.35, .15, '397060')
            for s in (-1, 1):
                for t in (-1, 1): rod((x+s*2.35, h+2.66, z), (x+s*2.72, h+3.57, z+t*.48), .1, 'e3c25a')
        elif k == 'honai':
            for P, L in sides(b):
                q = (-.68, .68, .09, 2.02)
                wall(P, L, 0, 4.5, '68432b', [q])
                leaf(P, q, '372219', '48301b', 'b4854f')
                for u in rows(L, .4, 0):
                    pane(P, u-.178, u+.178, .12 if abs(u) > .85 else 2.22, 4.5, .04, '875937')
                for v in (2.28, 2.53, 3.81): ledge(P, -L/2, L/2, v, .08, .086, 'b78b51')
            # The lower apron of thatch wraps the square footprint before rounding off.
            def thatch(y, r, exponent):
                def curve(a): return (1 if a >= 0 else -1)*abs(a)**exponent
                return [(x+(w/2+.83)*r*curve(cos(t)), y, z-(d/2+.83)*r*curve(sin(t))) for t in [i*pi/12 for i in range(24)]]
            lo = thatch(3.61, 1, .27)
            face(lo[::-1], '62442a')
            for v, r, power, c in ((3.92, .99, .28, '866036'), (4.88, .88, .41, 'b58a4c'), (4.87, .91, .41, '6a4927'), (5.98, .74, .6, 'bb9356'), (5.97, .77, .6, '76532d'), (6.89, .54, .8, 'b08747'), (7.42, .25, 1, 'c19c5b'), (7.55, .045, 1, 'a87b40')):
                hi = thatch(v, r, power)
                loft([lo, hi], c, False)
                lo = hi
            tube(x, 7.46, z, .34, .44, '775431', .21, 9)
        elif k == 'hill': rock(b, n, ['7f7a62', '8b8569', '6f7352', '77704f'], 1, '5f7540'); [tree(x + a*w*.25, z + a*d*.28, 4.4, y=h - .2) for a in (-1, 1)]
        elif k == 'gapura':
            box(x, 0, z, w, h, d, '984730')
            for P, L in sides(b):
                for y in (.36, h-.42): ledge(P, -L/2, L/2, y, .23, .14, 'c3ad83')
                if L < 3: continue
                for u in rows(L, 1.68, .2):
                    pane(P, u-.73, u+.73, .77, 3.38, .026, '70301f')
                    pane(P, u-.62, u+.62, .88, 3.26, .052, 'ad5737')
                    quad(P(u-.5, 2, .074), P(u, 1.34, .074), P(u+.5, 2, .074), P(u, 2.66, .074), 'd6985a')
                    quad(P(u-.26, 2, .081), P(u, 1.56, .081), P(u+.26, 2, .081), P(u, 2.44, .081), '82321c')
                for u in (-L/2+.3, L/2-.3): slab(P, u-.3, u+.3, 0, h, 0, .19, 'ba5d3d')
            for sign in (-1, 1):
                for i in range(5):
                    u = x+sign*(w/2-1.16-.14*i)
                    y = h+i*.58
                    box(u, y, z, 2.28-i*.42, .45, d-i*.19, 'a34a2b')
                    box(u, y+.45, z, 2.45-i*.42, .13, d+.18-i*.19, 'cdaf7e')
                tube(u, y+.58, z, .24, .66, 'b45431', .03, 5)
        elif k == 'candi':
            box(x, h-.4, z, w, .4, d, '635f57', top='9d9a8e')
            for P, L in sides(b):
                ledge(P, -L/2, L/2, h-.12, .085, .054, '989486')
                for u in rows(L, .7, .12): pane(P, u-.32, u+.32, h-.37, h-.15, .03, '857f72')
        elif k == 'stupa':
            loft([circle(x, v, z, q, 16) for q, v in ((.88, 1.2), (.88, 1.38), (.78, 1.46), (.69, 2.08), (.43, 2.38), (.19, 2.44))], '888476')
            box(x, 2.43, z, .45, .17, .45, '6c685e')
            tube(x, 2.6, z, .17, .71, '9b9683', .028, 8)
            for i in range(16):
                def hole(u, v):
                    a = pi*(i+.5+u)/8
                    r = .8-(v-1.46)*.145
                    return (x+r*cos(a), v, z-r*sin(a))
                quad(hole(-.37, 1.78), hole(0, 1.54), hole(.37, 1.78), hole(0, 2.02), '373531')
        elif k == 'keong':
            for P, L in sides(b):
                openings = [(u-.52, u+.52, .51, 2.43) for u in (-1.77, -.59, .59, 1.77)]
                wall(P, L, 0, 3, 'd4c8ac', openings)
                for q in openings: window(P, q, 'a58344')
                ledge(P, -L/2, L/2, 2.62, .24, .21, 'b48135')
            floor(x, z, w, d, '976937', 3)
            # An elliptical shell. The spiral rib sits on the same surface as the gold panels.
            def shell(a, v):
                return (x+2.16*sin(v), 5.04+2.51*cos(a)*cos(v), z+2.51*sin(a)*cos(v))
            rings = [[shell(i*pi/14, v*pi/16) for i in range(28)] for v in range(-8, 9)]
            loft(rings, 'c9933c', False)
            for side in (-1, 1):
                rib = [shell(i*pi/13, side*i*pi/120) for i in range(61)]
                for p, q in zip(rib, rib[1:]): rod(p, q, .103, 'f3c565', 4)
        elif k == 'perahu': boat(b)
        elif k == 'monas': box(x, 0, z, w, h, d, 'e8e3d6', .08); ring(x, z, .62, .16, 'd9a92f', h + .02, 20); ring(x, z, .28, .28, 'c23b2e', h + .02, 12)
        elif k == 'crates': crates(b)
        elif k == 'barrier':
            box(x, 0, z, w, h - .15, d, 'b5a88a'); box(x, h - .15, z, w + .1, .15, d + .1, '8f4a33')
            for P, L in sides(b): [quad(P(u - .3, .5, .03), P(u, .2, .03), P(u + .3, .5, .03), P(u, .8, .03), '8f4a33' if i % 2 else '2f6f63') for i, u in enumerate(rows(L, .7, .2))]
        elif k == 'deck':
            rock(b, n, ['7f7a62', '8b8569', '77704f'], top='64783f', level=True)
        elif k == 'stair': stairs(b, 'a59f90')
    nosing(m, ('stair',), 'b5a88a')
    def park(at, u, L, i, short):
        x, z = at(u, .35); wd = (L, .7) if short else (.7, L); box(x, 0, z, wd[0], 2.6, wd[1], 'b9b2a0', top='8f4a33')
        b = dict(x=x, z=z, w=wd[0], d=wd[1], h=2.6); P, L2 = list(sides(b))[(1 if z > 0 else 0) if short else (3 if x > 0 else 2)]
        for q in rows(L2, 1.1, .2): quad(P(q - .42, 1.3, .03), P(q, .75, .03), P(q + .42, 1.3, .03), P(q, 1.85, .03), '8f3a2c' if i % 2 else '3f5f52')
        panel(P, -L2/2, L2/2, 0, .4, .08, '9c9689'); panel(P, -L2/2 - .05, -L2/2 + .4, 0, 3.1, .14, '8f4a33')
        for q in (-.3, .2): X, Z = at(u + q*L, 3 + (i % 3)); (palm if i % 3 == 0 else tree)(X, Z, 6.5 + i % 4)
    border(m, park, 7)
    for a in range(24): t = a*2*pi/24; quad((cos(t)*40, -.4, -sin(t)*54), (cos(t)*150, -.4, -sin(t)*150), (cos(t + pi/12)*150, -.4, -sin(t + pi/12)*150), (cos(t + pi/12)*40, -.4, -sin(t + pi/12)*54), '5f7540', True)
    # The real monument, seen over the wall, and the cable cars of the park.
    X, Z = 4, -72; box(X, 0, Z, 13, 3, 13, 'e8e3d6'); loft([[(X + s*q, v, Z + e*q) for s, e in ((-1, 1), (1, 1), (1, -1), (-1, -1))] for q, v in ((2, 3), (1.2, 9), (.9, 30), (2.4, 31.5), (2.4, 32.6))], 'f0ece2'); loft([circle(X, v, Z, q, 10) for q, v in ((1.2, 32.6), (1.7, 34), (1.1, 35.8), (.01, 37.6))], 'e3b13c')
    for s in (-1, 1):
        for z in (-44, 0, 44): rod((s*(W + 5), 0, z), (s*(W + 5), 13, z), .28, '8f9698', 8); box(s*(W + 5), 13, z, 3.2, .3, .5, '8f9698')
        for o in (-1.4, 1.4): rod((s*(W + 5) + o, 13, -60), (s*(W + 5) + o, 13, 60), .04, '33383c', 4)
        for i, z in enumerate((-32, -14, 9, 29)): q = s*(W + 5) + (1.4 if i % 2 else -1.4); rod((q, 11.6, z), (q, 13, z), .05, '33383c', 4); box(q, 9.9, z, 1.5, 1.7, 1.9, ['c23b2e', 'e6b93f', '2f7d8c', '4f8a3f'][i], .25); box(q, 10.6, z, 1.54, .6, 1.5, '22343f')
    for i in range(22): a = i*2.4; q = 88 + (i*13 % 30); w = 20 + i % 5*5; dome(cos(a)*q, -1, sin(a)*(q + 6), w, 9 + (i*7 % 15), ['4f6640', '5b7048', '465c3b'][i % 3], 12, None, 3)

def save(name, build):
    faces.clear(); build(maps[name])
    index, verts, polys, cols, soft = {}, [], [], [], []
    cover = []
    for pts, c, flat, *part in faces:
        ids = []
        many = isinstance(c, list); base = [tone(v) for v in c] if many else tone(c)
        for p in pts:
            k = tuple(round(v, 4) for v in p)
            if k not in index: index[k] = len(verts); verts.append(k)
            ids.append(index[k])
        keep = [i for i in range(len(ids)) if ids[i] != ids[i - 1]]; clean = [ids[i] for i in keep]
        if len(set(clean)) < 3 or len(set(clean)) != len(clean): continue
        # Unused UVs carry the original collider index + 1. Zero stays permanent.
        if name == 'redrock': cover.extend([(part[0] if part else 0)/256, 0] * len(clean))
        polys.append(clean); cols += [[*(base[i] if many else base), 1] for i in keep]; soft += [0 if flat else 1]*len(clean)
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], polys); sc = bpy.context.scene
    if cover: me.uv_layers.new(name='Cover').data.foreach_set('uv', cover)
    me.shade_smooth(); me.set_sharp_from_angle(angle=.65)
    mat = bpy.data.materials.new('field'); mat.use_nodes = True; nt = mat.node_tree; bs = next(q for q in nt.nodes if q.type == 'BSDF_PRINCIPLED'); at = nt.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'Color'
    nt.links.new(at.outputs['Color'], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = .85; mat.use_backface_culling = True; me.materials.append(mat)
    o = bpy.data.objects.new('field-' + name, me); sc.collection.objects.link(o)
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    # Contact shade, traced once here so phones get it for nothing.
    shade = me.color_attributes.new('Shade', 'FLOAT_COLOR', 'CORNER'); me.color_attributes.active_color = shade
    if not sc.world: sc.world = bpy.data.worlds.new('w')
    sc.world.light_settings.distance = 1.8; sc.render.engine = 'CYCLES'; sc.cycles.samples = 24
    bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
    data = [0.]*(len(cols)*4); shade.data.foreach_get('color', data)
    for i, c in enumerate(cols):
        if soft[i]: c[:3] = [v*(.52 + .48*min(1, data[i*4]*1.15)) for v in c[:3]]
    me.color_attributes.remove(shade); attr = me.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER')
    attr.data.foreach_set('color', [v for c in cols for v in c]); me.color_attributes.active_color_index = 0; me.color_attributes.render_color_index = 0
    bpy.ops.export_scene.gltf(filepath=str(OUT / f'field-{name}.glb'), export_format='GLB', export_yup=True, use_selection=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_animations=False)
    print('FIELD', name, 'triangles', sum(len(p) - 2 for p in polys))
    if os.environ.get('SHOT'): shoot(name)
    bpy.data.objects.remove(o)

def shoot(name):
    from mathutils import Vector
    sc = bpy.context.scene; W, D = maps[name]['wall'], maps[name]['depth']
    if not sc.world: sc.world = bpy.data.worlds.new('w')
    sc.world.use_nodes = True; bg = next(q for q in sc.world.node_tree.nodes if q.type == 'BACKGROUND'); bg.inputs[0].default_value = (.55, .72, .9, 1); bg.inputs[1].default_value = .8
    if 'sun' not in bpy.data.objects:
        l = bpy.data.lights.new('sun', 'SUN'); l.energy = 3.2; s = bpy.data.objects.new('sun', l); s.rotation_euler = (.7, .25, .6); sc.collection.objects.link(s)
        c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); c.data.clip_end = 400; sc.collection.objects.link(c); sc.camera = c
    c = sc.camera; sc.render.engine = 'CYCLES'; sc.cycles.samples = 12; sc.cycles.use_denoising = True; sc.render.resolution_x, sc.render.resolution_y = 960, 540
    for tag, eye, to, lens in (('top', (W*1.1, 66, D*1.25), (0, 0, 4), 30), ('street', (-4, 1.6, D - 4), (0, 1.8, 0), 22), ('site', (18, 3.4, 16), (27, 1.4, -8), 20)):
        a, b = (Vector((p[0], -p[2], p[1])) for p in (eye, to)); c.location = a; c.rotation_euler = (b - a).to_track_quat('-Z', 'Y').to_euler(); c.data.lens = lens
        sc.render.filepath = f"{os.environ['SHOT']}/{name}-{tag}.png"; bpy.ops.render.render(write_still=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
for name, build in dict(downtown=downtown, redrock=redrock, crackdown=crackdown, nusantara=nusantara, luxville=luxville, oldtown=oldtown, burninghall=burninghall, **{f'cawang{n}': cawang for n in range(1, 6)}).items():
    if os.environ.get('ONLY', name) == name: save(name, build)
