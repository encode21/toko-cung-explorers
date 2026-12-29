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
def wheel(x, y, z, r, w, along, c='1b1d21'):
    a, b = ((x - w/2, y, z), (x + w/2, y, z)) if along == 'x' else ((x, y, z - w/2), (x, y, z + w/2))
    rod(a, b, r, c, 12); hub = .06
    a2, b2 = ((x - w/2 - hub, y, z), (x + w/2 + hub, y, z)) if along == 'x' else ((x, y, z - w/2 - hub), (x, y, z + w/2 + hub))
    rod(a2, b2, r * .5, 'a9adb2', 8)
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
def casement(P, q, trim, side, glass=GLASS, deep=.17, bars=1, far=False):
    u0, u1, v0, v1 = q; m = (u0 + u1)/2; e = -deep + .035
    if far: recess(P, u0, u1, v0, v1, deep, side, glass); pane(P, m - .04, m + .04, v0, v1, e, trim); pane(P, u0 - .1, u1 + .1, v0 - .1, v0, .03, trim); return
    recess(P, u0, u1, v0, v1, deep, side, glass)
    for a, b, c, d in ((u0, u0 + .07, v0, v1), (u1 - .07, u1, v0, v1), (u0, u1, v0, v0 + .07), (u0, u1, v1 - .07, v1), (m - .03, m + .03, v0, v1), *([(u0, u1, v0 + (v1 - v0)*.62, v0 + (v1 - v0)*.62 + .05)] if bars else [])): pane(P, a, b, c, d, e, trim)
    slab(P, u0 - .1, u1 + .1, v0 - .1, v0, 0, .13, trim)
def shutter(P, q, c, side):
    u0, u1, v0, v1 = q; recess(P, u0, u1, v0, v1, .2, side, None); n = max(3, int((v1 - v0)/.22)); s = (v1 - v0)/n
    for i in range(n):
        a = v0 + i*s
        face([P(u0, a, -.2), P(u1, a, -.2), P(u1, a + s*.6, -.13), P(u0, a + s*.6, -.13)], c); face([P(u0, a + s*.6, -.13), P(u1, a + s*.6, -.13), P(u1, a + s, -.2), P(u0, a + s, -.2)], c)
def leaf(P, q, c, side, trim):
    u0, u1, v0, v1 = q; recess(P, u0, u1, v0, v1, .14, side, c); w = u1 - u0
    for a, b in ((.08, .46), (.54, .92)): slab(P, u0 + w*.14, u1 - w*.14, v0 + (v1 - v0)*a, v0 + (v1 - v0)*b, -.14, -.1, tone(c, 1.25))
    slab(P, u1 - w*.13, u1 - w*.06, v0 + 1, v0 + 1.14, -.14, -.06, 'b9a06a')
    slab(P, u0 - .1, u0, v0, v1 + .1, 0, .05, trim); slab(P, u1, u1 + .1, v0, v1 + .1, 0, .05, trim); slab(P, u0, u1, v1, v1 + .1, 0, .05, trim)
def cooler(P, u, v):
    """An outdoor air conditioner with its fan, bracket and pipe."""
    slab(P, u - .42, u + .42, v, v + .56, .06, .38, 'c9c7bf', True)
    n = 10; face([P(u - .12 + .22*cos(2*pi*i/n), v + .28 + .22*sin(2*pi*i/n), .385) for i in range(n)], '3a3d40')
    for s in (-.3, .3): slab(P, u + s - .02, u + s + .02, v - .06, v, 0, .36, '55585a')
def spout(P, u, y0, y1, c='8b8d8a'): rod(P(u, y0, .09), P(u, y1, .09), .055, c, 6)
def shell(b, skin, trim, seed=0, base='stone', step=2.3, storey=3, roof='4a4a4a', flat=False, only=None):
    """A building: plinth, ground floor, cut windows, cornice, plant. flat leaves the roof clear to walk on."""
    x, z, w, d, h = (b[k] for k in 'xzwdh'); r = random.Random(seed or int(abs(x)*31 + abs(z)*7 + w)); dark = tone(skin, .8); shop = base not in ('stone', 'house')
    for k, (P, L) in enumerate(sides(b)):
        if only is not None and k != only: continue
        holes, dress = [], []
        top = h - .45; ground = 3.1 if h > 4.6 else h
        n = rows(L, 2.9 if shop else step, .7)
        for i, u in enumerate(n):
            if shop:
                q = (u - 1.2, u + 1.2, .12, 2.45); holes.append(q)
                dress.append((shutter, (P, q, r.choice(('8d9294', '6f8590', '9a8f7d')), dark)) if (i + k) % 3 == 1 else ('glass', q))
            elif i == len(n)//2 and L > 3: q = (u - .6, u + .6, .02, 2.2); holes.append(q); dress.append((leaf, (P, q, r.choice(('5a4030', '3f5560', '5d6a4c')), dark, trim)))
            elif ground > 2.6 and L > 2: q = (u - .5, u + .5, 1.05, 2.3); holes.append(q); dress.append((casement, (P, q, trim, dark)))
        v = ground + .75
        while v + 1.5 < top:
            for i, u in enumerate(rows(L, step, .7)):
                q = (u - .55, u + .55, v, v + 1.45); holes.append(q); dress.append((casement, (P, q, trim, dark, GLASS, .17, 1, only is not None)))
                if r.random() < .16 and v - .75 > 2.6: dress.append((cooler, (P, u, v - .74)))
            v += storey
        wall(P, L, .5, h, skin, holes, (1.4, ground, h - 1)); wall(P, L, 0, .5, '6d6962', holes)
        slab(P, -L/2, L/2, .5, .56, 0, .05, '7c776e') if not shop else None
        for f, q in dress:
            if f == 'glass':
                recess(P, *q, .22, dark, GLASS); u0, u1, v0, v1 = q
                for a, c, e, g in ((u0, u1, v0, v0 + .3), (u0, u0 + .08, v0, v1), (u1 - .08, u1, v0, v1), (u0, u1, v1 - .5, v1 - .44), ((u0 + u1)/2 - .03, (u0 + u1)/2 + .03, v0, v1)): slab(P, a, c, e, g, -.22, -.15, trim)
            else: f(*q)
        if h > 4.6: slab(P, -L/2 - .06, L/2 + .06, ground, ground + .2, 0, .1, trim)
        if shop:
            slab(P, -L/2 + .2, L/2 - .2, 2.55, 3.05, 0, .12, base)
            m = max(3, int(L/.55))
            for i in range(m):
                a, e = -L/2 + L*i/m, -L/2 + L*(i + 1)/m; c = base if i % 2 else 'd9d0bd'; q = [P(a, 2.38, .78), P(e, 2.38, .78), P(e, 2.95, .13), P(a, 2.95, .13)]
                face(q, c); face(q[::-1], '5a544b'); g = [P(a, 2.2, .79), P((a + e)/2, 2.14, .79), P(e, 2.2, .79), P(e, 2.38, .78), P(a, 2.38, .78)]; face(g, c); face(g[::-1], c)
        slab(P, -L/2 - .1, L/2 + .1, h - .32, h - .12, 0, .16, trim); slab(P, -L/2 - .05, L/2 + .05, h - .45, h - .32, 0, .08, trim)
        spout(P, L/2 - .22, .1, h - .4); 
        if not flat: slab(P, -L/2 - .02, L/2 + .02, h - .12, h + .6, -.2, .02, skin, True); slab(P, -L/2 - .06, L/2 + .06, h + .6, h + .68, -.24, .08, trim, True)
        else: slab(P, -L/2 - .1, L/2 + .1, h - .12, h, 0, .16, trim)
    face([(x - w/2, h, z + d/2), (x + w/2, h, z + d/2), (x + w/2, h, z - d/2), (x - w/2, h, z - d/2)], roof)
    if flat or only is not None: return
    box(x - w*.2, h, z + d*.15, 1.7, 1.2, 1.4, '9b9c98', .06); rod((x - w*.2, h + 1.2, z + d*.15), (x - w*.2, h + 1.24, z + d*.15), .5, '3a3d40', 12)
    q = x + w*.22, z - d*.2; [rod((q[0] + i*.5, h, q[1] + j*.5), (q[0] + i*.45, h + .8, q[1] + j*.45), .05, '55585a', 5) for i in (-1, 1) for j in (-1, 1)]; tube(q[0], h + .8, q[1], .72, 1.25, 'b06a3c', n=14); tube(q[0], h + 2.05, q[1], .76, .22, '8f5530', .1, 14)
    rod((x + w*.1, h, z + d*.3), (x + w*.1, h + 2.8, z + d*.3), .03, '5b6066', 5); [rod((x + w*.1 - .5 + i*.12, h + 2.1 + i*.22, z + d*.3), (x + w*.1 + .5 - i*.12, h + 2.1 + i*.22, z + d*.3), .012, '5b6066', 4) for i in range(3)]

def corrugated(P, L, y0, y1, c, p=.36):
    n = max(3, round(L/p)); s = L/n
    for i in range(n):
        a = -L/2 + i*s; e = [(a, 0), (a + s*.3, 0), (a + s*.45, -.05), (a + s*.85, -.05), (a + s, 0)]
        for (u, o), (t, q) in zip(e, e[1:]): face([P(u, y0, o), P(t, y0, q), P(t, y1, q), P(u, y1, o)], c)
def container(b, paints, levels=1, far=False):
    x, z, w, d, h = (b[k] for k in 'xzwdh'); t = h/levels;
    if far:
        for i in range(levels):
            box(x, i*t, z, w, t - .04, d, paints[i % len(paints)])
            for P, L in sides(b): [pane(P, u - .06, u + .06, i*t + .15, i*t + t - .2, .02, tone(paints[i % len(paints)], .7)) for u in rows(L, .6, .3)]
        return
    r = random.Random(int(abs(x)*13 + abs(z)*5))
    for i in range(levels):
        y, c = i*t, paints[i % len(paints)]; lo, hi = tone(c, .62), tone(c, .82)
        inner = dict(b, w=w - .06, d=d - .06); B = dict(b)
        for k, (P, L) in enumerate(sides(B)):
            long = L > 3
            for u in (-L/2 + .082, L/2 - .082): slab(P, u - .08, u + .08, y + .02, y + t - .02, -.08, 0, lo)
            for v, g in ((y, .17), (y + t - .13, .13)): slab(P, -L/2 + .002, L/2 - .002, v, v + g, -.08, 0, lo)
            for u in (-L/2 + .1, L/2 - .1):
                for v in (y, y + t - .13): slab(P, u - .1, u + .1, v, v + .13, 0, .012, '4a4c4d')
            Q = lambda u, v, o, P=P: P(u, v, o - .03)
            if long: corrugated(Q, L - .32, y + .17, y + t - .13, c); slab(P, L/2 - 1.6, L/2 - .7, y + t*.62, y + t*.74, -.03, -.02, 'cfc9b8')
            elif k in (0, 3):
                # The door end: two leaves, four locking bars, hinges and seals.
                for s in (-1, 1): slab(P, min(s*.02, s*(L/2 - .17)), max(s*.02, s*(L/2 - .17)), y + .19, y + t - .15, -.07, -.035, c); [slab(P, s*(L/2 - .2) - .05, s*(L/2 - .2) + .05, y + v*t, y + v*t + .09, -.035, .005, '3d3f40') for v in (.14, .38, .62, .84)]
                for u in (-.82, -.32, .32, .82): rod(P(u, y + .1, .01), P(u, y + t - .08, .01), .022, 'b3b4af', 6); slab(P, u - .05, u + .05, y + .95, y + 1.03, -.03, .03, '6d6f6e'); slab(P, u, u + .3, y + .97, y + 1.01, .01, .035, 'b3b4af')
                pane(P, -.02, .02, y + .19, y + t - .15, -.034, '161819')
            else: corrugated(Q, L - .32, y + .17, y + t - .13, c)
        if i == levels - 1:
            face([(x - w/2, h - .03, z + d/2), (x + w/2, h - .03, z + d/2), (x + w/2, h - .03, z - d/2), (x - w/2, h - .03, z - d/2)], hi); lie = w > d; L = max(w, d); m = int(L/.55)
            for j in range(m): o = -L/2 + L*(j + .5)/m; box(x + (o if lie else 0), h - .03, z + (0 if lie else o), *((.2, .03, d - .3) if lie else (w - .3, .03, .2)), hi)

def tyre(p, r, w, along, flat=0):
    x, y, z = p; wheel(x, y - flat, z, r, w, along, '1a1b1c')
def body(S, W, L, st, c):
    """A pressed steel body from cross sections: place, half width, sill, shoulder."""
    R = [[S(u*L, lo, k*W*.46), S(u*L, lo + (hi - lo)*.3, k*W*.5), S(u*L, lo + (hi - lo)*.72, k*W*.49), S(u*L, hi, k*W*.42), S(u*L, hi, -k*W*.42), S(u*L, lo + (hi - lo)*.72, -k*W*.49), S(u*L, lo + (hi - lo)*.3, -k*W*.5), S(u*L, lo, -k*W*.46)] for u, k, lo, hi in st]
    for a, e in zip(R, R[1:]):
        for i in range(7): face([a[i], e[i], e[i + 1], a[i + 1]], c)
    face(R[0], c); face(R[-1][::-1], c)
def car(b, paint, jeep=False):
    x, z, w, d, h = (b[k] for k in 'xzwdh'); lie = w > d; L, W = max(w, d), min(w, d); al = 'z' if lie else 'x'
    S = lambda u, v, o: (x + u, v, z + o) if lie else (x + o, v, z - u); dark = '1b1c1e'; dim = tone(paint, .7)
    def bar(u, v, o, l, t, q, c): p = S(u, v, o); box(p[0], p[1], p[2], *((l, t, q) if lie else (q, t, l)), c, min(l, t, q)*.25)
    if jeep:
        body(S, W, L, [(-.5, .8, .5, .86), (-.49, .86, .42, .92), (.12, .86, .42, .92), (.14, .8, .44, .98), (.44, .74, .46, .92), (.47, .7, .5, .84)], paint)
        for s in (-1, 1):
            for u in (-.32, .32): bar(u*L, .84, s*(W/2 - .13), .95, .07, .26, dim)
            bar(-.02*L, .3, s*(W/2 - .08), 1.7, .06, .14, dark)
            rod(S(.13*L, .92, s*W*.38), S(.08*L, 1.3, s*W*.36), .025, dark, 6); rod(S(-.2*L, .92, s*W*.38), S(-.22*L, 1.3, s*W*.36), .035, dark, 6)
            p = S(.475*L, .7, s*W*.24); rod(S(.46*L, .7, s*W*.24), S(.485*L, .7, s*W*.24), .1, 'd8d2bd', 10)
            bar(-.12*L, .9, s*W*.2, .5, .16, .5, '3a352c'); bar(-.18*L, 1.02, s*W*.2, .12, .26, .5, '3a352c')
        rod(S(.08*L, 1.3, -W*.36), S(.08*L, 1.3, W*.36), .025, dark, 6); rod(S(-.22*L, 1.3, -W*.36), S(-.22*L, 1.3, W*.36), .035, dark, 6)
        f = [S(.128*L, .95, -W*.36), S(.128*L, .95, W*.36), S(.085*L, 1.27, W*.35), S(.085*L, 1.27, -W*.35)]; face(f, GLASS); face(f[::-1], GLASS)
        T = [[S(u*L, .9, W*.44), S(u*L, v - .12, W*.42), S(u*L, v, W*.3), S(u*L, v, -W*.3), S(u*L, v - .12, -W*.42), S(u*L, .9, -W*.44)] for u, v in ((-.46, 1.24), (-.3, h - .01), (-.05, h - .01), (.07, 1.25))]
        for p, q in zip(T, T[1:]):
            for i in range(5): face([p[i], q[i], q[i + 1], p[i + 1]], '6d6248')
        face(T[0], '5f563f'); face(T[-1][::-1], '3a352c')
        for s in (-1, 1): p = [S(-.02*L, .98, s*W*.445), S(.055*L, .98, s*W*.445), S(.05*L, 1.14, s*W*.43), S(-.02*L, 1.14, s*W*.43)]; face(p if s > 0 else p[::-1], GLASS)
        for i in range(5): bar(.476*L, .58, (i - 2)*.13, .03, .24, .05, dark)
        bar(.49*L, .42, 0, .1, .14, W*.86, dark); bar(-.49*L, .42, 0, .08, .14, W*.86, dark); rod(S(-.5*L, .78, W*.12), S(-.54*L, .78, W*.12), .32, '1a1b1c', 14); wheels = .34
    else:
        body(S, W, L, [(-.5, .84, .42, .72), (-.485, .93, .3, .82), (-.3, 1, .26, .88), (.16, 1, .26, .87), (.44, .96, .28, .76), (.485, .9, .32, .7), (.5, .82, .4, .62)], paint)
        # Glasshouse: raked screens, a separate roof and pillars.
        lo = [S(.2*L, .86, W*.42), S(-.36*L, .86, W*.42), S(-.36*L, .86, -W*.42), S(.2*L, .86, -W*.42)]; hi = [S(.06*L, h - .05, W*.34), S(-.22*L, h - .05, W*.34), S(-.22*L, h - .05, -W*.34), S(.06*L, h - .05, -W*.34)]
        for i in range(4): j = (i + 1) % 4; face([lo[j], lo[i], hi[i], hi[j]], GLASS); rod(lo[i], hi[i], .035, paint, 6)
        for s in (-1, 1): rod(S(-.07*L, .86, s*W*.425), S(-.07*L, h - .05, s*W*.345), .035, paint, 6); [bar(u*L, .74, s*W*.5, .16, .03, .03, 'a5a7a5') for u in (.02, -.2)]; bar(.15*L, .88, s*W*.5, .1, .1, .14, paint)
        bar(-.08*L, h - .06, 0, .3*L, .06, W*.7, paint)
        for s in (-1, 1): bar(.487*L, .52, s*W*.33, .06, .13, .34, 'e8e2c8'); bar(-.487*L, .58, s*W*.35, .05, .13, .28, '8f241c')
        bar(.49*L, .3, 0, .08, .14, W*.88, dark); bar(-.49*L, .32, 0, .08, .14, W*.88, dark); bar(.497*L, .5, 0, .03, .1, W*.32, dark); wheels = .31
    for u in (-wheels, wheels):
        for s in (-1, 1): p = S(u*L, .36, s*(W/2 - .1)); rod(S(u*L, .4, s*(W/2 - .3)), S(u*L, .4, s*(W/2 + .004)), .42, '0f1011', 14); tyre(p, .35, .21, al)
def bus(b, paint):
    x, z, w, d, h = (b[k] for k in 'xzwdh'); lie = w > d; L, W = max(w, d), min(w, d); S = lambda u, v, o: (x + u, v, z + o) if lie else (x + o, v, z - u); al = 'z' if lie else 'x'; pale = 'd6d1c4'
    R = []
    for u, k in ((-.5, .9), (-.488, .98), (.485, .98), (.5, .88)):
        q = k*W/2; R.append([S(u*L, .34, q), S(u*L, 1.25, q), S(u*L, h - .28, q*.97), S(u*L, h - .06, q*.84), S(u*L, h, q*.6), S(u*L, h, -q*.6), S(u*L, h - .06, -q*.84), S(u*L, h - .28, -q*.97), S(u*L, 1.25, -q), S(u*L, .34, -q)])
    for a, e in zip(R, R[1:]):
        for i in range(9): face([a[i], e[i], e[i + 1], a[i + 1]], paint if i in (0, 8) else pale)
    face(R[0], pale); face(R[-1][::-1], pale); body_ = dict(b, w=w*(1 if lie else .98), d=d*(.98 if lie else 1))
    for k, (P, l) in enumerate(sides(body_)):
        if l > 4:
            n = rows(l, 1.18, .7)
            for i, u in enumerate(n):
                if i in (1, len(n) - 2) and k in (0, 2): slab(P, u - .48, u + .48, .42, 2.5, -.02, .012, GLASS); [slab(P, u + q - .03, u + q + .03, .42, 2.5, 0, .03, '2a2c2e') for q in (-.48, 0, .48)]
                else: slab(P, u - .52, u + .52, 1.42, 2.46, -.05, .008, GLASS); slab(P, u - .52, u + .52, 2.14, 2.17, 0, .02, '2a2c2e')
            slab(P, -l/2 + .15, l/2 - .15, 1.12, 1.2, -.02, .012, pale); slab(P, -l/2 + .1, l/2 - .1, .34, .42, -.02, .02, '232527')
        else: slab(P, -l/2 + .2, l/2 - .2, 1.3, 2.62, -.02, .02, GLASS); slab(P, -l/2 + .1, l/2 - .1, .36, .62, 0, .07, '232527'); [slab(P, s*.85 - .17, s*.85 + .17, .78, .98, 0, .03, 'e8e2c8' if k in (0, 2) else '8f241c') for s in (-1, 1)]; slab(P, -.6, .6, 2.68, 2.9, 0, .02, '1a1b1c')
    for s in (-1, 1):
        for u in (-.31, .29): rod(S(u*L, .52, s*(W/2 - .3)), S(u*L, .52, s*(W/2 + .012)), .55, '0f1011', 16); tyre(S(u*L, .46, s*(W/2 - .1)), .46, .24, al)
    for u in (-.25, .15): p = S(u*L, h - .02, 0); box(*p, *((1.5, .24, 1.1) if lie else (1.1, .24, 1.5)), 'bdb9ae', .06)
def barrier(b, paint='c9c5ba'):
    """Cast concrete, wide at the foot, with worn warning stripes."""
    x, z, w, d, h = (b[k] for k in 'xzwdh'); lie = w > d; L, T = max(w, d), min(w, d)/2; n = max(1, round(L/2)); s = L/n; S = lambda u, v, o: (x + u, v, z + o) if lie else (x + o, v, z - u)
    pro = [(T, 0), (T, .16), (T*.55, .42), (T*.38, h - .04), (T*.3, h), (-T*.3, h), (-T*.38, h - .04), (-T*.55, .42), (-T, .16), (-T, 0)]
    for i in range(n):
        a, e = -L/2 + i*s + .02, -L/2 + (i + 1)*s - .02; A, E = [S(a, v, o) for o, v in pro], [S(e, v, o) for o, v in pro]
        for j in range(9): face([A[j], E[j], E[j + 1], A[j + 1]], paint)
        face(A, paint); face(E[::-1], paint)
        for q in (1, -1):
            for k in range(3):
                u = a + s*(.18 + k*.27); f = [S(u - .14, .5, q*(T*.52 + .008)), S(u + .1, .5, q*(T*.52 + .008)), S(u + .26, h - .12, q*(T*.4 + .008)), S(u + .02, h - .12, q*(T*.4 + .008))]; face(f if q > 0 else f[::-1], 'a53a28')

# ---- Ground, rock and plants.
SAND = ['c79f70', 'b98d5f', 'd2ae80', 'a97d53', 'c39566', 'b4855a']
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
    ys, v = [0], 0
    while v < h - .9: t = r.uniform(.5, 1.25); ys += [v + t*.86, v + t]; v += t
    ys = [y for y in ys if y < h - .25] + [h]
    lines, tints = [], []
    for i, y in enumerate(ys):
        if i % 2 == 0: ledge = r.uniform(0, .7)
        if i == len(ys) - 1: ledge = .1 if level else .6
        col = tone(cols[(i//2 + seed) % len(cols)], 1 if i % 2 else .9); ring, tint = [], []
        for px, pz, nx, nz in pts:
            g = grit(x + px, y*1.4, z + pz, .55); e = most*max(0, min(1, ledge + g*.55)); e = min(e, .12) if level and y == h else e
            ring.append((x + px - nx*e, y if level or y in (0, h) else y + g*.14, z - (-(pz - nz*e)))); k = .84 + .3*grit(x + px, y*3, z + pz, 1.3); tint.append(tuple(min(1, max(0, q*k)) for q in col))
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
    q = random.Random(int(x*13 + z*7)); rod((x, y, z), (x + .15, y + h*.34, z), .19, '57432f', 8); top = (x + .15, y + h*.34, z)
    for i in range(6):
        a = i*2.4 + q.random(); e = h*(.17 if i else .02); p = (top[0] + cos(a)*e, y + h*(.55 + .07*(i % 4)), top[2] + sin(a)*e); rod(top, p, .07, '57432f', 5); r = h*q.uniform(.15, .21)
        R = [[(p[0] + r*cos(t)*(1 + .4*grit(cos(2*pi*k/8)*2 + i, t, sin(2*pi*k/8)*2))*cos(2*pi*k/8), p[1] + r*.8*sin(t), p[2] - r*cos(t)*(1 + .4*grit(cos(2*pi*k/8)*2 + i, t, sin(2*pi*k/8)*2))*sin(2*pi*k/8)) for k in range(8)] for t in (-1.2, -.5, .2, .8, 1.35)]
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
    box(x, 0, z, w - .06, h - .02, d - .06, wood)
    for P, L in sides(b):
        n = max(1, round(L / 1.3)); s = L / n
        for i in range(n):
            a = -L/2 + s*i
            for u0, u1, v0, v1 in ((a, a + .13, 0, h), (a + s - .13, a + s, 0, h), (a, a + s, 0, .13), (a, a + s, h - .13, h)): panel(P, u0, u1, v0, v1, .02, dark)
            quad(P(a + .1, .1, .012), P(a + .26, .1, .012), P(a + s - .1, h - .1, .012), P(a + s - .26, h - .1, .012), dark)
    for i in range(int(w / .4)): box(x - w/2 + .2 + i*.4, h - .02, z, .33, .03, d, dark if i % 3 == 1 else wood)

def slats(b, wall, post, step=.5):
    x, z, w, d, h = (b[k] for k in 'xzwdh'); box(x, 0, z, w, h, d, wall)
    for P, L in sides(b):
        n = max(2, int(h / step))
        for i in range(1, n): panel(P, -L/2, L/2, h*i/n - .02, h*i/n + .02, .03, post)
        for u in (-L/2 + .12, L/2 - .12): panel(P, u - .12, u + .12, 0, h, .07, post)
def door(P, u, w, h, c, frame): panel(P, u - w/2 - .13, u + w/2 + .13, 0, h + .13, .07, frame); panel(P, u - w/2, u + w/2, 0, h, .09, c); panel(P, u + w*.3, u + w*.38, h*.46, h*.52, .14, 'd9b55b')

def palm(x, z, h, y=0):
    p = [(x + .5*(i/5)**2, y + h*i/5, z) for i in range(6)]
    for a, b in zip(p, p[1:]): rod(a, b, .15, '8b6a47', 7)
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
def quarter(m, deep=6, seed=1, low=9, tall=9, width=8.2, off=0):
    """Houses shoulder to shoulder behind the edge of a map. Only the street side is built out."""
    def house(at, u, L, i, short):
        h = low + (i*7 % tall); x, z = at(u, deep/2 + off); wd = (L - .06, deep) if short else (deep, L - .06); b = dict(x=x, z=z, w=wd[0], d=wd[1], h=h); skin, trim = PLASTER[(i*5 + seed) % 6]
        shell(b, skin, trim, i + seed, CLOTH[i % 4] if i % 3 == 0 and not off else 'house', only=(1 if z > 0 else 0) if short else (3 if x > 0 else 2)); box(x, 0, z, *((wd[0], h - .02, wd[1] - .5) if short else (wd[0] - .5, h - .02, wd[1])), skin, top='4a4a4a')
        box(x + (i % 3 - 1), h, z, 1.8, 1.3, 1.6, '8f8f8a', .05)
    border(m, house, width)
def towers(W, D, n, y0=16, near=66):
    """Far blocks with floor bands. The haze does the rest."""
    for i in range(n):
        a = i*2.4; q = near + (i*13 % 34); h = y0 + (i*19 % 34); x, z = cos(a)*q, sin(a)*(q + 8); b = dict(x=x, z=z, w=9 + i % 5, d=9 + i % 4, h=h); c = ['8b98a2', '9c9f9c', '7d8890', 'a39a8b'][i % 4]
        box(x, 0, z, b['w'], h, b['d'], c); box(x, h, z, b['w']*.5, 2.4, b['d']*.5, tone(c, .85))
        for P, L in sides(b):
            for v in range(1, int(h/3.1)): pane(P, -L/2 + .5, L/2 - .5, v*3.1, v*3.1 + 1.7, .04, '3d4f5e')
            for u in rows(L, 2.3, .5): pane(P, u - .12, u + .12, 2, h - .6, .06, c)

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
        if k in ('office', 'shop'): shell(b, *PLASTER[(n if k == 'office' else n + 3) % 6], n + 1, CLOTH[n % 4] if k == 'shop' else 'stone'); n += 1
        elif k == 'bus': bus(b, '9c3a30' if z > 0 else '35617f')
        elif k == 'car': car(b, ['b08a35', '41627f', '8f342c', 'b9b8b1', '4a6b54'][int(abs(x*3 + z)) % 5])
        elif k == 'barrier': barrier(b)
        elif k == 'gate':
            for P, L in sides(b):
                n2 = rows(L, 2.3, .3) if L > 3 else []; wall(P, L, 0, h, '8b867b', [(u - .9, u + .9, .6, h - 1) for u in n2], (1.6,))
                for i, u in enumerate(n2): recess(P, u - .9, u + .9, .6, h - 1, .12, '6f6a60', '7d4a38' if z > 0 else '43606f')
                slab(P, -L/2, L/2, h - .35, h, 0, .1, 'a9a396'); slab(P, -L/2, L/2, 0, .4, 0, .08, '6a665e')
            face([(x - w/2, h, z + d/2), (x + w/2, h, z + d/2), (x + w/2, h, z - d/2), (x - w/2, h, z - d/2)], 'a9a396')
        elif k == 'kiosk':
            c = '3c6a5f' if z > 0 else '93583a'
            for P, L in sides(b):
                q = (-1.15, 1.15, 1.05, 2.15); wall(P, L, 0, h - .5, c, [q], (.4,)); recess(P, *q, .35, tone(c, .7), '20262a'); slab(P, -1.25, 1.25, .95, 1.05, 0, .28, 'bfb5a0', True); slab(P, -L/2, L/2, 0, .22, 0, .06, '4b4d4c')
                for i in range(6): u = -L/2 + L*(i + .5)/6; slab(P, u - .03, u + .03, .22, .92, 0, .03, tone(c, .8))
                slab(P, -1.1, 1.1, 2.25, 2.5, 0, .1, 'd6cdb8')
            loft([[(x + s*(w/2 + .35), h - .5, z + q*(d/2 + .35)) for s, q in ((-1, 1), (1, 1), (1, -1), (-1, -1))], [(x + s*(w/2 + .35), h - .38, z + q*(d/2 + .35)) for s, q in ((-1, 1), (1, 1), (1, -1), (-1, -1))], [(x + s*.3, h + .5, z + q*.3) for s, q in ((-1, 1), (1, 1), (1, -1), (-1, -1))]], '9a7a3c')
        elif k == 'deck':
            for P, L in sides(b): wall(P, L, 0, h, '85837c', (), (.8, 1.6)); slab(P, -L/2, L/2, h - .22, h, 0, .1, 'a5a197'); slab(P, -L/2, L/2, h - .06, h, .1, .12, 'b08d3c')
            face([(x - w/2, h, z + d/2), (x + w/2, h, z + d/2), (x + w/2, h, z - d/2), (x - w/2, h, z - d/2)], '969289'); s = 1 if x > 0 else -1
            for q in (-2.4, 2.4): rod((x + s*3, h, z + q), (x + s*3, h + 3.5, z + q), .09, '454b4e', 8); rod((x + s*3, h + 2.6, z + q), (x + s*1.6, h + 3.4, z + q), .05, '454b4e', 6)
            for i in range(9): box(x + s*.6, h + 3.4, z - 2.9 + i*.72, 5.6, .07, .66, ['4f6a70', '476067'][i % 2])
            for q in (-1.6, 1.6): box(x + s*2.4, h + .34, z + q, .5, .08, 1.5, '6f4c31', .02); box(x + s*2.4, h, z + q, .3, .34, .12, '454b4e')
        elif k == 'stair': stairs(b, '87857d')
        elif k == 'rail':
            box(x, 0, z, w, 2.4, d, '85837c'); box(x, 2.4, z, w, h - 2.5, d, '5a686d'); box(x, h - .1, z, w + .05, .1, d + .05, 'b9b6ac', .03)
    nosing(m, ('stair',), 'b08d3c'); quarter(m); towers(W, D, 34)
    for z in (-26, 0, 26): rod((-W, 9.5, z), (W, 9.5, z), .03, '26292d', 4)

def redrock(m):
    W, D = m['wall'], m['depth']; floor(0, 0, 2*W + 8, 2*D + 8, 'bd9468', 0)
    patches(W, D, ['b48a5e', 'c7a076', 'ad8256', 'ba9063'], 110, 9, .012, (.8, 3.6))
    for s in (-1, 1):
        for o in (-.8, .8): 
            for i in range(24): floor(s*23.5 + o + .25*sin(i*.7), -D + 6 + i*(2*D - 12)/23, .3, 4, '9c774f', .062)
    zones(m, .1)
    for i, b in enumerate(m['boxes']):
        k = b['kind']; x, z, w, d, h = (b[q] for q in 'xzwdh')
        if k == 'rock': rock(b, i + 1, over=0 if min(w, d) < 3 else 2)
        elif k == 'ledge': rock(b, i + 1, top='c9a477', level=True, gap=.8)
        elif k == 'boulder': clump(b)
        elif k == 'jeep': car(b, ['7a6a4c', '6b6f58', '8a6f4a'][i % 3], True)
    ridge(W, D, [(0, 0), (.45, 1.1), (.9, 2.4), (2.1, 2.7), (2.7, 4.6), (3.3, 6.2), (6, 6.6), (6.8, 9.4), (7.5, 11.5), (13, 12.2), (14.5, 16), (16, 18.5), (28, 20), (60, 23)], SAND)
    r = random.Random(12)
    for i in range(46):
        s = 1 if i % 2 else -1; q = r.uniform(.22, .5)
        x, z = (r.uniform(-W, W), s*(D - q*.4)) if i % 4 < 2 else (s*(W - q*.4), r.uniform(-D, D)); boulder(x, z, q, SAND[i % 6], i, y=-.06)
    for i in range(12): a = i*2*pi/12 + .2; q = 74 + (i*17 % 22); w = 15 + i % 4*5; rock(dict(x=cos(a)*q, z=sin(a)*(q + 8), w=w, d=w*.8, h=26 + (i*11 % 15)), i + 60, gap=4)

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
                wall(P, L, 0, h, '8d887c', (), (1.2,)); slab(P, -L/2, L/2, h - .24, h, 0, .08, 'a39d8f'); slab(P, -L/2, L/2, h - .1, h - .02, .08, .1, 'a5803a')
                for u in rows(L, 1.7, .5): slab(P, u - .16, u + .16, .3, h - .3, 0, .11, '2b2c2c')
            face([(x - w/2, h, z + d/2), (x + w/2, h, z + d/2), (x + w/2, h, z - d/2), (x - w/2, h, z - d/2)], '9a9486')
        elif k == 'stair': stairs(b, '8b867a')
    nosing(m, ('stair',), 'a5803a')
    # A cast wall with posts, wire on top and open desert behind it.
    for s in (-1, 1):
        for b, k in ((dict(x=0, z=s*(D + .25), w=2*W + 1, d=.5, h=3), 1 if s > 0 else 0), (dict(x=s*(W + .25), z=0, w=.5, d=2*D + 1, h=3), 3 if s > 0 else 2)):
            P, L = list(sides(b))[k]; wall(P, L, 0, 3, '968f80', (), (.7, 1.9)); slab(P, -L/2, L/2, 0, .35, 0, .1, '7d776b')
            for i, u in enumerate(rows(L, 3.2, 0)): slab(P, u - .17, u + .17, 0, 3.12, 0, .12, 'a49d8e')
            box(b['x'], 3, b['z'], b['w'] + .1, .14, b['d'] + .16, 'a8a192')
    wire(W, D, 3.1)
    ridge(W + .6, D + .6, [(0, 0), (4, .3), (12, 1), (26, 3), (42, 9), (60, 16), (80, 20)], ['a68c69', '9b815f', 'b09674'], gap=5)
    for i in range(16):
        a = i*2.4; q = 9 + (i*7 % 16); s = 1 if i % 2 else -1; x, z = ((i*13 % 60) - 30, s*(D + q)) if i % 4 < 2 else (s*(W + q), (i*17 % 80) - 40); lie = i % 3 == 0
        container(dict(x=x, z=z, w=7 if lie else 2.6, d=2.6 if lie else 7, h=5.2 if i % 3 else 7.8), [paint[i % 6], paint[(i + 2) % 6], paint[(i + 4) % 6]], 2 if i % 3 else 3, True)
    for x, z in ((-W - 12, -20), (W + 12, 22)):
        # A gantry over the far stacks and the masts that light the yard.
        for e in (-5, 5):
            for q in (-3, 3): rod((x + e, 0, z + q), (x + e*.86, 13, z + q*.5), .2, 'a5803a', 6)
            rod((x + e*.93, 6.5, z - 2.3), (x + e*.93, 6.5, z + 2.3), .12, 'a5803a', 6)
        for q in (-1.2, 1.2): box(x, 13, z + q, 17, .9, .45, 'a5803a', .05)
        box(x + 2, 12.2, z, 1.8, .9, 2, '4d5152', .08); [rod((x + 2 + e, 12.2, z), (x + 2 + e, 8, z), .025, '2b2c2c', 4) for e in (-.6, .6)]; box(x + 2, 7.7, z, 2.4, .3, 6, 'a5803a')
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
            shell(b, *PLASTER[(n*2 + (k == 'tower')) % 6], n + 3, 'stone', flat=True, roof='77756e')
            # Painted edges tell a jet pilot where the roof ends.
            for s in (-1, 1): floor(x + s*(w/2 - .22), z, .16, d - .3, 'b99a52', h + .012); floor(x, z + s*(d/2 - .22), w - .3, .16, 'b99a52', h + .014)
        elif k == 'freight': container(b, [['7c4a3a', '45626e', '6d7360'][n % 3] if z > 0 else ['45626e', '7c4a3a', '87795c'][n % 3]])
        elif k == 'crate': crates(b, '8d6b43', '644a2e')
        elif k == 'mast':
            # A concrete lift shaft, open lattice in looks but solid to a bullet.
            box(x, 0, z, w - .1, h - .1, d - .1, '7f7a70')
            for P, L in sides(b):
                for u in (-L/2 + .12, L/2 - .12): slab(P, u - .12, u + .12, 0, h, -.05, .02, '9a9488')
                for i in range(int(h/1.8)): slab(P, -L/2, L/2, i*1.8, i*1.8 + .2, -.05, .04, '9a9488'); slab(P, -L/2 + .3, L/2 - .3, i*1.8 + .5, i*1.8 + 1.5, -.05, -.03, '2b2d2f')
            box(x, h - .2, z, w + .2, .2, d + .2, '6a655c')
    for s in (-1, 1):
        for b, k in ((dict(x=0, z=s*(D + .18), w=2*W + .7, d=.36, h=3.4), 1 if s > 0 else 0), (dict(x=s*(W + .18), z=0, w=.36, d=2*D + .7, h=3.4), 3 if s > 0 else 2)):
            P, L = list(sides(b))[k]; wall(P, L, 0, 3.4, '7d7a73', (), (.8, 2.2)); slab(P, -L/2, L/2, 2.95, 3.12, 0, .05, ('5b8494' if s > 0 else '95594a') if k < 2 else 'a88a48')
            for u in rows(L, 4, 0): slab(P, u - .16, u + .16, 0, 4.6, -.2, .1, '6a6862', True)
            box(b['x'], 3.4, b['z'], b['w'], .1, b['d'] + .1, '94908a')
    quarter(m, 6, 2, 8, 8, 8, .8); towers(W, D, 30, 12, W*1.42 + 16)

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
    def walls(b, c, post, frame='a58440'):
        """Timber walls on a stone plinth, with a carved band under the eaves."""
        x, z, w, d, h = (b[q] for q in 'xzwdh'); dark = tone(c, .7)
        for P, L in sides(b):
            q = (-.75, .75, .05, 2.4); holes = [q, *[(u - .55, u + .55, 1.25, 2.6) for u in (-L/2 + 1.5, L/2 - 1.5)]]; wall(P, L, .5, h, c, holes, (3.2, h - .8)); wall(P, L, 0, .5, '7f7a6e', holes)
            leaf(P, q, '5a3520', dark, frame)
            for q in holes[1:]: casement(P, q, frame, dark, '2a2320')
            slab(P, -L/2, L/2, .42, .56, 0, .09, '8f897b')
            for u in rows(L, 1.45, 0) if L > 5 else (): 
                if all(abs(u - (q[0] + q[1])/2) > .75 for q in holes): slab(P, u - .07, u + .07, .56, h, 0, .05, post)
            for u in (-L/2 + .12, L/2 - .12): slab(P, u - .12, u + .12, .56, h, 0, .07, post)
            for v in (3.25, 4.4): slab(P, -L/2, L/2, v, v + .13, 0, .08, frame)
            for i in range(int(L/.62)): u = -L/2 + .31 + i*.62; f = [P(u - .24, 3.9, .02), P(u, 3.55, .035), P(u + .24, 3.9, .02), P(u, 4.25, .035)]; face(f, ['8f3a2c', 'a58440', '3f5f52'][i % 3])
    def saddle(x, y, z, w, d, rise, horn, c, over=.8, trim='a58440'):
        """A boat roof: the ridge and the eaves sweep up at both ends."""
        N = 12; A = []
        for i in range(N + 1):
            t = 2*i/N - 1; u = x + t*(w/2 + over + .6*abs(t)); k = abs(t)**2.4
            A.append(((u, y + rise + horn*k, z), (u, y + horn*.22*k, z + (d/2 + .55)*(1 - .35*k)), (u, y + horn*.22*k, z - (d/2 + .55)*(1 - .35*k))))
        for i, (p, q) in enumerate(zip(A, A[1:])):
            for s in (1, 2):
                f = [p[s], q[s], q[0], p[0]]; k = c if i % 2 else c2(c); face(f if s == 1 else f[::-1], k)
                g = [tuple((v[0], v[1] - .07, v[2])) for v in f]; face(g[::-1] if s == 1 else g, '5a3a26')
            rod(p[0], q[0], .1, trim, 5)
        for e, s in ((A[0], -1), (A[-1], 1)): f = [e[0], e[1], e[2]]; face(f if s < 0 else f[::-1], 'c23b2e'); f = f[::-1]; face(f if s < 0 else f[::-1], 'c23b2e')
    def c2(c): return ''.join('%02x' % int(int(c[i:i+2], 16)*.86) for i in (0, 2, 4))
    def hip(x, y, z, w, d, h, c, over=.7, top=.12):
        lo = [(x + s*(w/2 + over), y, z + q*(d/2 + over)) for s, q in ((-1, 1), (1, 1), (1, -1), (-1, -1))]; hi = [(x + s*w/2*top*3, y + h, z + q*d/2*top) for s, q in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
        loft([lo, hi], c); face(lo[::-1], '5a3a26')
        for a, b in zip(lo, hi): rod(a, b, .07, c2(c), 5)
    for b in m['boxes']:
        k = b['kind']; x, z, w, d, h = (b[q] for q in 'xzwdh'); n += 1
        if k == 'gadang': walls(b, '7d4a2e', '53301d'); saddle(x, h, z, w, d*.95, 1.7, 2.6, '4a3a30', .6); saddle(x, h + .9, z, w*.55, d*.6, 1.9, 2.6, '4a3a30', .3)
        elif k == 'tongkonan': walls(b, '6d3527', '33231d'); saddle(x, h, z, w, d*.8, 2.5, 3.1, '6d4a30', 1.7)
        elif k == 'joglo': walls(b, '94683f', '5f3f26'); hip(x, h, z, w, d, 1.3, '94492f', .9, .5); hip(x, h + 1.25, z, w*.52, d*.52, 2.4, '86402b', .1, .1)
        elif k == 'melayu': walls(b, 'b9a25a', '3f624c'); hip(x, h, z, w, d, 2.6, '455f50', .8, .12); [rod((x + s*w*.17, h + 2.3, z), (x + s*(w*.17 + .7), h + 3.6, z), .09, 'e3c25a') for s in (-1, 1)]
        elif k == 'honai':
            slats(b, '8a6238', '5f4125', .6)
            for P, L in sides(b): door(P, 0, 1.3, 1.9, '2d1f15', 'b08a52'); [panel(P, u - .09, u + .09, 0, h, .06, '6f4c2b') for u in rows(L, .8, 0)]
            dome(x, h - .25, z, w/2 + 1.0, 3.3, '94794a', 18, d/2 + 1.0, 6); face(circle(x, h - .25, z, w/2 + 1, 18, d/2 + 1)[::-1], '6b4d2a')
            for v in (.35, .62): q = cos(pi/2*v); loft([circle(x, h - .25 + 3.3*sin(pi/2*v), z, (w/2 + 1)*q + .06, 18, (d/2 + 1)*q + .06), circle(x, h - .05 + 3.3*sin(pi/2*v), z, (w/2 + 1)*q + .02, 18, (d/2 + 1)*q + .02)], '755d35')
        elif k == 'hill': rock(b, n, ['7f7a62', '8b8569', '6f7352', '77704f'], 1, '5f7540'); [tree(x + a*w*.25, z + a*d*.28, 4.4, y=h - .2) for a in (-1, 1)]
        elif k == 'gapura':
            # A split gate, red brick with pale trim.
            box(x, 0, z, w, h, d, '8f4a33')
            for P, L in sides(b):
                for v in (.5, 1.5, 2.6, 3.5): panel(P, -L/2, L/2, v, v + .16, .08, 'b5a88a')
                if L > 3: [panel(P, u - .5, u + .5, .9, 3.1, .05, 'a5603f') for u in rows(L, 1.8, .4)]
            for s in (-1, 1):
                for i in range(5): box(x + s*(w/2 - .9 - i*.0), h + i*.62, z, 1.7 - i*.3, .5, d - i*.18, '8f4a33' if i % 2 else '9d573b'); box(x + s*(w/2 - .9), h + i*.62 + .5, z, 1.95 - i*.3, .12, d + .16 - i*.18, 'b5a88a')
        elif k == 'candi':
            box(x, 0 if h < .5 else h - .4, z, w, .4 if h > .5 else h, d, '8f8c86', top='a5a29a')
            for P, L in sides(b): [panel(P, u - .22, u + .22, h - .32, h - .1, .025, '7a7771') for u in rows(L, .7, .2)]
        elif k == 'stupa': loft([circle(x, v, z, q, 14) for q, v in ((.8, 1.2), (.8, 1.4), (.76, 1.5), (.74, 2), (.5, 2.4), (.2, 2.55), (.16, 2.7), (.1, 3.3), (.01, 3.5))], '9a978f'); [box(x + .74*cos(a*pi/4), 1.6, z + .74*sin(a*pi/4), .16, .34, .16, '5f5c57') for a in range(8)]
        elif k == 'keong':
            box(x, 0, z, w, 3.1, d, 'c9c1ac', .15)
            for P, L in sides(b): panel(P, -L/2 + .2, L/2 - .2, .8, 2.2, .04, '33505c'); [panel(P, u - .06, u + .06, .8, 2.2, .07, 'c9c1ac') for u in rows(L, .8, .3)]
            for i, (q, X, Y, Z) in enumerate(((2.55, 0, 3, 0), (1.9, .7, 4.5, .6), (1.3, 1.1, 5.7, 1), (.8, 1.3, 6.7, 1.2), (.4, 1.4, 7.4, 1.3))): dome(x + X, Y, z + Z, q, q*.95, 'b08d3f' if i % 2 == 0 else '9c7a33', 18, None, 5)
        elif k == 'perahu':
            lie = w > d; L, T = max(w, d), min(w, d); P = lambda u, v, o: (x + u, v, z + o) if lie else (x + o, v, z - u)
            S = [(-.5, .55, .1), (-.38, .1, .36), (0, 0, .5), (.38, .1, .36), (.5, .55, .1)]
            for (a, y0, q), (e, y1, t) in zip(S, S[1:]):
                for s in (1, -1):
                    f = [P(a*L, y0, s*q*T*.6), P(e*L, y1, s*t*T*.6), P(e*L, h, s*t*T), P(a*L, h, s*q*T)]; face(f if s > 0 else f[::-1], '85402f' if s > 0 else '3a5f68')
                    f = [P(a*L, h - .22, s*(q*T + .01)), P(e*L, h - .22, s*(t*T + .01)), P(e*L, h, s*(t*T + .01)), P(a*L, h, s*(q*T + .01))]; face(f if s > 0 else f[::-1], 'c9bd9c')
                f = [P(a*L, h - .05, q*T), P(e*L, h - .05, t*T), P(e*L, h - .05, -t*T), P(a*L, h - .05, -q*T)]; face(f, '9b6b3e')
            for s in (-1, 1): f = [P(s*.5*L, .55, s*.06*T), P(s*.5*L, .55, -s*.06*T), P(s*.5*L, h, -s*.1*T), P(s*.5*L, h, s*.1*T)]; face(f, 'c9bd9c')
            box(x, 0, z, *((L*.66, .5, T*.62) if lie else (T*.62, .5, L*.66)), '7a5531')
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
    for pts, c, flat in faces:
        ids = []
        many = isinstance(c, list); base = [tone(v) for v in c] if many else tone(c)
        for p in pts:
            k = tuple(round(v, 4) for v in p)
            if k not in index: index[k] = len(verts); verts.append(k)
            ids.append(index[k])
        keep = [i for i in range(len(ids)) if ids[i] != ids[i - 1]]; clean = [ids[i] for i in keep]
        if len(set(clean)) < 3 or len(set(clean)) != len(clean): continue
        polys.append(clean); cols += [[*(base[i] if many else base), 1] for i in keep]; soft += [0 if flat else 1]*len(clean)
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], polys); sc = bpy.context.scene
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
for name, build in dict(downtown=downtown, redrock=redrock, crackdown=crackdown, nusantara=nusantara, **{f'cawang{n}': cawang for n in range(1, 6)}).items():
    if os.environ.get('ONLY', name) == name: save(name, build)
