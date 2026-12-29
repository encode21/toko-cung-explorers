"""The four gun maps fought on foot. Colliders come from relay/arena-maps.mjs, this only dresses them.

Game metres: x to the right of blue, y up, z towards the blue spawn. One GLB per map.
Runs headless from build.sh. ONLY=downtown builds a single map, SHOT=dir also renders previews.
"""
import bpy, json, os, random, subprocess
from math import pi, sin, cos, hypot
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(os.environ.get('OUT') or ROOT / 'public/assets/arena')
maps = json.loads(subprocess.check_output([os.environ.get('NODE', 'node'), '-e',
    "import('./relay/arena-maps.mjs').then(m => console.log(JSON.stringify(m.fields)))"], cwd=ROOT))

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
def window(P, u, v, w, h, frame, glass, sill=True):
    panel(P, u - w/2 - .09, u + w/2 + .09, v - .09, v + h + .09, .04, frame)
    panel(P, u - w/2, u + w/2, v, v + h, .1, glass)
    panel(P, u - .03, u + .03, v, v + h, .15, frame)
    if sill: panel(P, u - w/2 - .16, u + w/2 + .16, v - .2, v - .08, .17, frame)
def rows(width, step, edge=.8):
    n = max(1, int((width - edge) / step)); return [(i - (n - 1) / 2) * step for i in range(n)]

# Scenery that has no collider belongs outside the walls or well overhead.
def facade(b, wall, trim, glass='2c3d4c', shop=None, roof='4c4f55', step=2.2, storey=2.9):
    x, z, w, d, h = (b[k] for k in 'xzwdh')
    box(x, 0, z, w, h, d, wall, top=roof)
    for P, L in sides(b):
        base = 0
        if shop:
            base = 3
            panel(P, -L/2, L/2, 0, .45, .07, '3a3d44')
            for u in rows(L, 2.9, .4):
                panel(P, u - 1.25, u + 1.25, .55, 2.25, .05, '22303c')
                panel(P, u - 1.25, u + 1.25, 1.35, 1.41, .08, trim)
                for s in (-1.3, 1.3): panel(P, u + s - .08, u + s + .08, .45, 2.4, .1, trim)
            # The awning hangs above head height.
            n = max(2, int(L / .7))
            for i in range(n):
                a, e = -L/2 + L*i/n, -L/2 + L*(i+1)/n
                col = shop if i % 2 else 'efe6d6'
                quad(P(a, 2.45, .75), P(e, 2.45, .75), P(e, 2.95, .02), P(a, 2.95, .02), col)
                quad(P(a, 2.27, .75), P(e, 2.27, .75), P(e, 2.45, .75), P(a, 2.45, .75), col)
                quad(P(a, 2.95, .02), P(e, 2.95, .02), P(e, 2.45, .75), P(a, 2.45, .75), '6a6258')
        v = base + .85
        while v + 1.6 < h - .4:
            for u in rows(L, step): window(P, u, v, 1.15, 1.5, trim, glass)
            v += storey
            if v + 1.6 < h: panel(P, -L/2 - .05, L/2 + .05, v - .62, v - .45, .09, trim)
        panel(P, -L/2 - .12, L/2 + .12, h - .3, h + .55, .14, trim)
    box(x, h, z, w - .1, .3, d - .1, roof)
    # Tanks and plant on the roof.
    box(x - w*.2, h + .3, z + d*.15, 1.8, 1.1, 1.5, 'a5a9ab', .1); tube(x + w*.22, h + .3, z - d*.2, .75, 1.5, 'c56b3f', n=12)
    rod((x + w*.1, h, z + d*.3), (x + w*.1, h + 3, z + d*.3), .04, '5b6066')

def car(b, paint):
    x, z, w, d, h = (b[k] for k in 'xzwdh'); lie = w > d; L, W = max(w, d), min(w, d)
    S = lambda u, v, o: (x + u, v, z + o) if lie else (x + o, v, z - u)
    def slab(u, v, l, t, wd, c, taper=0):
        lo = [S(u + s*l/2, v, q*wd/2) for s, q in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
        hi = [S(u + s*(l/2 - taper), v + t, q*(wd/2 - taper*.25)) for s, q in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
        for i in range(4): j = (i + 1) % 4; face([lo[i], lo[j], hi[j], hi[i]], c)
        face(hi, c)
    slab(0, .28, L, .22, W, '24272c'); slab(0, .46, L - .06, .4, W - .04, paint, .12)
    slab(-.15, .84, L*.55, h - .84, W - .22, '1d2933', .42); slab(-.15, h - .07, L*.55 - .84, .08, W - .42, paint)
    for s in (-1, 1):
        for q in (-1, 1): p = S(s*L*.31, .34, q*(W/2 - .13)); wheel(*p, .34, .24, 'z' if lie else 'x')
        for q in (-.32, .32): 
            p = S(s*(L/2 - .02), .62, q*W); box(p[0], p[1], p[2], *((.07, .14, .34) if lie else (.34, .14, .07)), 'fff1c9' if s > 0 else 'c9302a')

def bus(b, paint):
    x, z, w, d, h = (b[k] for k in 'xzwdh')
    box(x, .35, z, w, h - .35, d, paint, .16, top='e9e6dd'); box(x, .16, z, w - .1, .3, d - .2, '23262b')
    for P, L in list(sides(b)):
        if L < 4: panel(P, -L/2 + .2, L/2 - .2, 1.35, 2.75, .03, '1f2c37'); panel(P, -L/2 + .2, L/2 - .2, .5, .62, .06, 'f3d77c')
        else:
            for u in rows(L, 1.25, .5): panel(P, u - .54, u + .54, 1.4, 2.5, .03, '1f2c37')
            panel(P, -L/2 + .2, L/2 - .2, .95, 1.12, .025, 'f2ede0')
    for s in (-1, 1):
        for q in (-1, 1): wheel(x + q*(w/2 - .16), .46, z + s*d*.31, .46, .3, 'x')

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

def container(b, c, levels=1):
    x, z, w, d, h = (b[k] for k in 'xzwdh'); t = h / levels
    for i in range(levels):
        y, k = i*t, c[i % len(c)]
        box(x, y, z, w - .1, t - .02, d - .1, k)
        for P, L in sides(b):
            for u in (-L/2 + .09, L/2 - .09): panel(P, u - .09, u + .09, y, y + t, .0, '39424b')
            for v in (y, y + t - .16): panel(P, -L/2, L/2, v, v + .16, .0, '39424b')
            if L > 3:
                for u in rows(L, .42, .4): panel(P, u - .1, u + .1, y + .16, y + t - .16, -.005, k)
                panel(P, -1.0, 1.0, y + t*.5, y + t*.68, .012, 'e9e2cf')
            else:
                for u in (-.62, -.2, .2, .62): panel(P, u - .03, u + .03, y + .1, y + t - .1, .02, 'c9ccc8')
                panel(P, -.02, .02, y + .1, y + t - .1, .01, '20242a')

def barrier(b, paint='e8e4da'):
    x, z, w, d, h = (b[k] for k in 'xzwdh'); lie = w > d; L = max(w, d); n = max(1, round(L / 1.9)); s = L / n
    for i in range(n):
        o = -L/2 + s*(i + .5); X, Z = (x + o, z) if lie else (x, z + o)
        box(X, 0, Z, *((s - .05, .32, d) if lie else (w, .32, s - .05)), 'aaa79e', .05)
        box(X, .3, Z, *((s - .05, h - .3, d*.62) if lie else (w*.62, h - .3, s - .05)), paint, .07)
        for q in (-1, 1):
            for k in (-1, 0, 1):
                u = k * s * .3; e = min(w, d) * .31 + .012
                pts = [(u - .24, .58), (u + .02, .58), (u + .24, .92), (u - .02, .92)]
                f = [(X + a, v, Z + q*e) if lie else (X + q*e, v, Z + a) for a, v in pts]
                face(f if (q > 0) == lie else f[::-1], 'd0452b', True)

def slats(b, wall, post, step=.5):
    x, z, w, d, h = (b[k] for k in 'xzwdh'); box(x, 0, z, w, h, d, wall)
    for P, L in sides(b):
        n = max(2, int(h / step))
        for i in range(1, n): panel(P, -L/2, L/2, h*i/n - .02, h*i/n + .02, .03, post)
        for u in (-L/2 + .12, L/2 - .12): panel(P, u - .12, u + .12, 0, h, .07, post)
def door(P, u, w, h, c, frame): panel(P, u - w/2 - .13, u + w/2 + .13, 0, h + .13, .07, frame); panel(P, u - w/2, u + w/2, 0, h, .09, c); panel(P, u + w*.3, u + w*.38, h*.46, h*.52, .14, 'd9b55b')

STRATA = ['a05740', 'b0694b', 'bd7c58', '96513b', 'c98d66', 'aa6147']
def rock(b, seed=0, cols=STRATA, step=1.05, over=0, seg=2.1):
    """Layered sandstone. The outline stays within a hand of the collider."""
    x, z, w, d, h = (b[k] for k in 'xzwdh'); r = random.Random(seed or int(abs(x)*91 + abs(z)*37 + w)); y = 0; n = max(2, round(h / step))
    big = max(w, d)
    def outline(inset, wob):
        pts = []
        for ax, s in ((0, 1), (1, 1), (0, -1), (1, -1)):
            L = w if ax == 0 else d; k = max(2, round(L / seg))
            for i in range(k):
                t = i / k - .5 + .5 / k
                o = wob[(len(pts)) % len(wob)] - inset
                pts.append((x + s*t*(L - .5), z + s*(d/2 + o)) if ax == 0 else (x + s*(w/2 + o), z - s*t*(L - .5)))
        return pts
    under = []
    for i in range(n):
        t = h * (1 if i == n - 1 else (.75 + .5*r.random())) / n; t = min(t, h - y) if i < n - 1 else h - y
        wob = [r.uniform(-.16, .1) for _ in range(23)]; k = r.uniform(0, .16); c = cols[(i + int(abs(x))) % len(cols)]
        lo, hi = outline(k, wob), outline(k + .07, wob)
        # Joined to the layer below, so an overhang has an underside.
        loft(under + [[(p, y, q) for p, q in lo], [(p, y + t*.86, q) for p, q in lo], [(p, y + t, q) for p, q in hi]], c)
        under = [[(p, y + t, q) for p, q in hi]]
        y += t
        if y >= h - .01: break
    if h > 4 and over:
        for i in range(over): dome(x + r.uniform(-.3, .3)*w, h - .1, z + r.uniform(-.3, .3)*d, r.uniform(.12, .3)*w, r.uniform(.5, 1.4), cols[i % len(cols)], 9, None, 3)
def boulder(x, z, r, c, seed, sq=.6, y=-.1):
    q = random.Random(seed); n = 9; k = [q.uniform(.8, 1.15) for _ in range(n)]
    loft([[(x + r*m*k[i]*cos(2*pi*i/n), y + r*sq*v, z - r*m*k[(i+2) % n]*sin(2*pi*i/n)) for i in range(n)] for m, v in ((1, 0), (1.03, .35), (.8, .78), (.4, 1))], c)
def tree(x, z, h, leaf='4f8a3f', leaf2='6ba24a', y=0):
    tube(x, y, z, .24, h*.55, '6e4c31', .15, 7)
    for i, (a, b, k) in enumerate(((0, 0, 1), (.7, .4, .72), (-.6, .5, .76), (.1, -.75, .7))):
        r = h*.27*k; Y = y + h*(.5 + .07*i)
        loft([circle(x + a*h*.2, Y + r*(1 + sin(t)) * .9, z + b*h*.2, max(.02, r*cos(t)), 9) for t in (-1.2, -.6, 0, .6, 1.1, 1.57)], leaf2 if i % 2 else leaf)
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
        for n, L, at in ((round(2*W/step), 2*W, lambda u, o: (u, s*(D + o))), (round(2*D/step), 2*D, lambda u, o: (s*(W + o), u))):
            for k in range(n): fn(at, -L/2 + L*(k + .5)/n, L/n, i, L == 2*W); i += 1

def downtown(m):
    W, D = m['wall'], m['depth']; r = random.Random(4)
    floor(0, 0, 2*W + 2, 2*D + 2, '55585c', 0)
    for x, w in ((0, 13), (-24, 12), (24, 12)):
        floor(x, 0, w, 2*D, '43474d', .018)
        for i in range(int(D*2/5)): floor(x, -D + 2 + i*5, .16, 2.4, 'eadfbf', .036)
        for s in (-1, 1): floor(x + s*(w/2 - .3), 0, .14, 2*D, 'd9b24a', .036)
    floor(0, 0, 2*W, 12, '43474d', .027)
    for x in (0, -24, 24):
        for s in (-1, 1):
            for i in range(9): floor(x - 4.4 + i*1.1, s*7.6, .6, 2.6, 'e9e6dc', .045)
    for i in range(26): x, z = r.uniform(-W, W), r.uniform(-D, D); ring(x, z, .42, .42, '33363b', .05, 10)
    zones(m, .055)
    walls = [('b7644c', 'e7d9c2'), ('d7c39b', '6c5a48'), ('7f93a6', 'e3e6e6'), ('a9553f', 'd9c6a8'), ('c9a27a', '5b4639'), ('8b8f97', 'd5d2c9')]
    n = 0
    for b in m['boxes']:
        k = b['kind']; x, z, w, d, h = (b[q] for q in 'xzwdh')
        if k == 'office': facade(b, *walls[n % 6], roof='54575d'); n += 1
        elif k == 'shop': facade(b, *walls[(n + 3) % 6], shop=['c8402f', '2f7d8c', '3f8a55', 'd4902d'][n % 4]); n += 1
        elif k == 'bus': bus(b, 'c0392f' if z > 0 else '2d6fa3')
        elif k == 'car': car(b, ['c9a227', '3f6fa0', 'b23b32', 'dcdcd6', '4b7f5d'][int(abs(x*3 + z)) % 5])
        elif k == 'barrier': barrier(b)
        elif k == 'gate':
            box(x, 0, z, w, h, d, '6b7078', .1)
            for P, L in sides(b):
                if L > 3:
                    for u in rows(L, 1.5, .3): panel(P, u - .6, u + .6, .5, h - .9, .04, '8a4b36' if z > 0 else '39607c')
                    panel(P, -L/2 + .2, L/2 - .2, h - .7, h - .2, .06, 'e5b63f')
        elif k == 'kiosk':
            box(x, 0, z, w, h - .5, d, '2f7a6b' if z > 0 else 'b5673a', .1)
            for P, L in sides(b): panel(P, -1.1, 1.1, 1.1, 2.1, .04, '22303a'); panel(P, -1.2, 1.2, .95, 1.08, .28, 'e8dcc0')
            loft([[(x + s*(w/2 + .3), h - .5, z + q*(d/2 + .3)) for s, q in ((-1, 1), (1, 1), (1, -1), (-1, -1))], [(x + s*.3, h + .5, z + q*.3) for s, q in ((-1, 1), (1, 1), (1, -1), (-1, -1))]], 'e8c15a')
        elif k == 'deck':
            box(x, 0, z, w, h, d, '7c8188', top='9ea1a2')
            for P, L in sides(b): panel(P, -L/2, L/2, h - .3, h, .05, 'e0a93a')
            # A station canopy, high over the platform.
            s = 1 if x > 0 else -1
            for q in (-2.4, 2.4): rod((x + s*3, h, z + q), (x + s*3, h + 3.4, z + q), .1, '3c4650')
            box(x + s*.6, h + 3.4, z, 5.6, .18, 6.4, '2f6f80'); box(x - s*2.2, h + 3.0, z, .12, .55, 4, 'e9e4d5')
        elif k == 'stair': stairs(b, '8b8f93')
        elif k == 'rail':
            box(x, 0, z, w, 2.4, d, '7c8188'); box(x, 2.4, z, w, h - 2.4, d, '3f5a68', .05); box(x, h - .1, z, w + .04, .1, d + .04, 'd9dcda')
    nosing(m, ('stair',), 'e0a93a')
    def house(at, u, L, i, short):
        h = 9 + (i*7 % 9); x, z = at(u, 3); wd = (L - .1, 6) if short else (6, L - .1)
        c, t = walls[(i*5 + 1) % 6]; b = dict(x=x, z=z, w=wd[0], d=wd[1], h=h); box(x, 0, z, wd[0], h, wd[1], c, top='54575d')
        P, L2 = list(sides(b))[(1 if z > 0 else 0) if short else (3 if x > 0 else 2)]
        for v in range(1, int(h / 3)):
            for q in rows(L2, 2.3, .6): window(P, q, v*3 + .7, 1.2, 1.6, t, '2c3d4c', False)
        panel(P, -L2/2, L2/2, 2.9, 3.25, .2, t); panel(P, -L2/2, L2/2, h - .4, h + .5, .2, t)
        for q in rows(L2, 2.8, .4): panel(P, q - 1.2, q + 1.2, .4, 2.6, .05, '28343f' if i % 3 else '8e9196')
    border(m, house, 8.2)
    for i in range(34):
        a = i*2.4; q = 66 + (i*13 % 34); h = 16 + (i*19 % 34); x, z = cos(a)*q, sin(a)*(q + 8); b = dict(x=x, z=z, w=9 + i % 5, d=9 + i % 4, h=h)
        box(x, 0, z, b['w'], h, b['d'], ['7f97ab', '93a5b2', '6f879d'][i % 3])
        for P, L in sides(b):
            for v in range(2, int(h/2.4)): panel(P, -L/2 + .4, L/2 - .4, v*2.4, v*2.4 + 1.3, .03, '4d6980')
    # Lamps hang flush from the blocks, above head height.
    for b in m['boxes']:
        if b['kind'] in ('office', 'shop') and abs(b['x']) == 12.5:
            q = -1 if b['x'] > 0 else 1; X = b['x'] + q*(b['w']/2 + .1)
            rod((X, 3.4, b['z']), (X + q*1.3, 4.1, b['z']), .05, '2f3338'); box(X + q*1.3, 3.95, b['z'], .5, .12, .3, 'ffe9b0')
    for z in (-26, 0, 26): rod((-W, 9.5, z), (W, 9.5, z), .03, '26292d', 4)

def redrock(m):
    W, D = m['wall'], m['depth']; r = random.Random(9)
    floor(0, 0, 2*W + 8, 2*D + 8, 'c98f5e', 0)
    for i in range(70):
        x, z = r.uniform(-W, W), r.uniform(-D, D); q = r.uniform(.8, 3.4); n = 9; c = ['bd8152', 'd49d6b', 'c18757'][i % 3]
        face([(x + q*r.uniform(.7, 1.1)*cos(2*pi*k/n), .012 + .0006*i, z - q*.7*r.uniform(.8, 1.1)*sin(2*pi*k/n)) for k in range(n)], c, True)
    for s in (-1, 1):
        for o in (-.75, .75): floor(s*23.5 + o, 0, .34, 2*D - 8, 'a56d43', .062)
        for o in (-.72, .72): floor(o, s*29, .13, 32, '6f6a66', .09)
        for i in range(30): floor(0, s*(14 + i*1.05), 2.1, .3, '7a5636', .075)
    zones(m, .1); n = 0
    for b in m['boxes']:
        k = b['kind']; x, z, w, d, h = (b[q] for q in 'xzwdh'); n += 1
        if k == 'rock': rock(b, over=0 if d < 3 else 3)
        elif k == 'ledge':
            if h > 2.5: rock(b); box(x, h - .03, z, w - .3, .04, d - .3, 'd99a68')
            else: box(x, 0, z, w, h, d, STRATA[int(h/.4) % 6], .05, top='d99a68')
        elif k == 'saloon':
            slats(b, 'a9713f', '7b4d2b', .36)
            for P, L in sides(b):
                door(P, 0, 1.3, 2.3, '6b3c22', 'e2c793')
                for u in (-L/2 + 1.25, L/2 - 1.25): window(P, u, 1.1, .9, 1.2, 'e2c793', '2e3a40')
                panel(P, -L/2, L/2, 2.85, 3.0, .5, '7b4d2b')
            # A false front with a gable behind it.
            s = 1 if z > 0 else -1; box(x, h, z - s*(d/2 - .1), w, 1.5, .2, 'c08a52'); box(x, h + 1.4, z - s*(d/2 - .1), w + .3, .18, .34, '7b4d2b'); box(x, h + .35, z - s*(d/2 + .02), w*.72, .75, .06, 'e9d3a0')
            for q in (-1, 1): 
                f = [(x - q*w/2, h, z + d/2), (x - q*w/2, h, z - d/2), (x, h + 1.3, z - d/2), (x, h + 1.3, z + d/2)]; face(f if q < 0 else f[::-1], '8d4631')
        elif k == 'mine':
            slats(b, '8a6a4a', '5d452f', .55); box(x, h, z, w + .3, .2, d + .3, '6f675d')
            for P, L in sides(b):
                panel(P, -1.25, 1.25, 0, 2.6, .05, '17130f')
                for u in (-1.35, 1.35): panel(P, u - .14, u + .14, 0, 2.75, .13, '5d452f')
                panel(P, -1.6, 1.6, 2.6, 2.9, .16, '5d452f')
            for sx in (-1, 1):
                for sz in (-1, 1): rod((x + sx*1.6, h, z + sz*1.6), (x + sx*.35, h + 5.4, z + sz*.35), .11, '6b4a2e')
            for v in (1.7, 3.4): 
                q = 1.6 - 1.25*v/5.4
                for a, b2 in (((-q, -q), (q, -q)), ((q, -q), (q, q)), ((q, q), (-q, q)), ((-q, q), (-q, -q))): rod((x + a[0], h + v, z + a[1]), (x + b2[0], h + v, z + b2[1]), .07, '6b4a2e')
            wheel(x, h + 5.6, z, .85, .16, 'x', '4b4540')
        elif k == 'crates': crates(b)
        elif k == 'wagon':
            lie = w > d; L = max(w, d); box(x, .5, z, w - (0 if lie else .3), h - .5, d - (.3 if lie else 0), '8b5a33', .04)
            for q in (-1, 1):
                for e in (-1, 1): p = (x + q*L*.3, .42, z + e*(d/2 - .1)) if lie else (x + e*(w/2 - .1), .42, z + q*L*.3); wheel(*p, .42, .14, 'z' if lie else 'x', '4a3524')
            for i in range(5): o = (i - 2)*L*.2; box(x + (o if lie else 0), .5, z + (0 if lie else o), *((.1, h - .46, d - .22) if lie else (w - .22, h - .46, .1)), '5f3c20')
            for i in range(6): boulder(x + ((i - 2.5)*L*.13 if lie else (i % 2 - .5)*.6), z + ((i % 2 - .5)*.6 if lie else (i - 2.5)*L*.13), .42, ['6f5a4c', 'c98a3c', '7d675a'][i % 3], i, .55, h - .15)
        elif k == 'watertower':
            for sx in (-1, 1):
                for sz in (-1, 1): rod((x + sx*.9, 0, z + sz*.9), (x + sx*.8, 4.6, z + sz*.8), .12, '6b4a2e')
            box(x, 0, z, 1.5, 4.5, 1.5, '7a5a3b'); 
            for v in (.9, 2.1, 3.3): box(x, v, z, 1.9, .14, 1.9, '5d452f')
            tube(x, 4.6, z, 1.35, 2.4, '94643a', n=14); tube(x, 7, z, 1.55, 1.1, '6f3f2a', 0, 14)
            for v in (5, 6.4): tube(x, v, z, 1.39, .1, '3f3a36', n=14)
    nosing(m, ('ledge',), 'e8b27e')
    def cliff(at, u, L, i, short):
        x, z = at(u, 2.6 + (i % 3)*.5); h = 10 + (i*5 % 9)
        rock(dict(x=x, z=z, w=L + 1.2 if short else 6 + i % 3, d=6 + i % 3 if short else L + 1.2, h=h), i + 1, step=2.2, over=1, seg=3.4)
        x, z = at(u, .55); boulder(x, z, .55 + .1*(i % 4), STRATA[i % 6], i)
    border(m, cliff, 9)
    for i in range(16):
        a = i*2*pi/16 + .2; q = 82 + (i*17 % 26); w = 13 + i % 4*4; rock(dict(x=cos(a)*q, z=sin(a)*(q + 8), w=w, d=w, h=20 + (i*11 % 17)), i + 60, step=4, over=1, seg=6)
    for i in range(18):
        a = i*2.4; x, z = cos(a)*(W + 1), sin(a)*(D + 1)
        X = max(-W + .3, min(W - .3, x)); Z = max(-D + .3, min(D - .3, z)); tube(X, 0, Z, .3, .35, '93853f', .05, 6)

def crackdown(m):
    W, D = m['wall'], m['depth']; r = random.Random(3)
    floor(0, 0, 2*W + 4, 2*D + 4, '7d7f7c', 0)
    for i in range(-int(W/6), int(W/6) + 1): floor(i*6, 0, .06, 2*D, '666865', .02)
    for i in range(-int(D/6), int(D/6) + 1): floor(0, i*6, 2*W, .06, '666865', .02)
    floor(0, 0, 16.6, 2*D - 16, '6b6460', .034)
    for s in (-1, 1): 
        floor(s*7.6, 0, .18, 2*D - 18, 'd9a72f', .05)
        for i in range(12): floor(s*(15 + i*1.4), s*6.4, .7, .25, 'd9a72f', .05)
    for i in range(34):
        x, z, q = r.uniform(-W, W), r.uniform(-D, D), r.uniform(.5, 2); face([(x + q*r.uniform(.6, 1.1)*cos(2*pi*k/10), .058 + .0004*i, z - q*r.uniform(.6, 1.1)*sin(2*pi*k/10)) for k in range(10)], ['595a58', '64584b'][i % 2], True)
    zones(m, .08); paint = ['a8452f', '2f6b80', '51714a', 'b5832f', '6a5c74']; n = 0
    def brick(b, c='8f5a45', t='b9a98f'):
        x, z, w, d, h = (b[q] for q in 'xzwdh'); box(x, 0, z, w, h, d, c, top='55504a')
        for P, L in sides(b):
            panel(P, -L/2, L/2, 0, .7, .06, '6e6a64'); panel(P, -L/2, L/2, h - .3, h, .12, t)
            if L > 3:
                for u in rows(L, 4, 0): panel(P, u + 1.7, u + 2.1, .7, h - .3, .1, '7b4c3a')
                for u in rows(L, 4, 0):
                    panel(P, u - 1.35, u + 1.35, 2.6, h - .9, .04, t); panel(P, u - 1.22, u + 1.22, 2.7, h - 1, .1, '3b5058')
                    for k in (-.6, 0, .6): panel(P, u + k - .035, u + k + .035, 2.7, h - 1, .15, t)
                    panel(P, u - 1.22, u + 1.22, (h + 1.6)/2, (h + 1.7)/2, .15, t)
    for b in m['boxes']:
        k = b['kind']; x, z, w, d, h = (b[q] for q in 'xzwdh'); n += 1
        if k == 'factory': brick(b)
        elif k == 'office':
            brick(b, 'a39a88', '5f6a70')
            for P, L in sides(b): door(P, 0, 1.2, 2.2, '3f5a66', 'c9a53d')
        elif k == 'crates': crates(b, '8d8a72' if n % 2 else 'a97b46', '5b5a48' if n % 2 else '7a5531')
        elif k == 'container': container(b, [paint[n % 5]])
        elif k == 'stack': container(b, [paint[n % 5], paint[(n + 2) % 5]], 2)
        elif k == 'barrier': barrier(b)
        elif k == 'steel':
            lie = w > d; L, T = max(w, d), min(w, d)
            rows_n = int(h / .42)
            box(x, 0, z, w*(.96), h - .02, d*(.96), '4c5157')
            for i in range(rows_n):
                for j in range(int(T/.44)):
                    o = -T/2 + .22 + j*.44; v = .2 + i*.42
                    a, e = ((x - L/2, v, z + o), (x + L/2, v, z + o)) if lie else ((x + o, v, z - L/2), (x + o, v, z + L/2))
                    if j in (0, int(T/.44) - 1) or i == rows_n - 1: rod(a, e, .2, ['8a5a3a', '9a9d9f', 'a5673c'][(i + j) % 3], 7)
            for q in (-.32, .32): box(x + (q*L if lie else 0), 0, z + (0 if lie else q*L), *((.18, h + .06, d + .06) if lie else (w + .06, h + .06, .18)), 'c9982e')
        elif k == 'pipes':
            lie = w > d; L = max(w, d); box(x, 0, z, w*.94, h*.94, d*.94, '53585c')
            for i in range(3):
                for j in range(3 - (i == 2)):
                    o = (j - (1 if i < 2 else .5))*.84; v = .43 + i*.86*.98; a, e = ((x - L/2, v, z + o), (x + L/2, v, z + o)) if lie else ((x + o, v, z - L/2), (x + o, v, z + L/2)); rod(a, e, .43, '8d9b98' if (i + j) % 2 else 'a5552f', 12)
                    for q in (a, e): rod(q, tuple(q[t] + (.02 if q == e else -.02)*(lie if t == 0 else not lie if t == 2 else 0) for t in range(3)), .33, '1f2224', 12)
        elif k == 'crane':
            box(x, 0, z, w, 1, d, '6b6e6e', .06); box(x, 1, z, w - .1, h - 1, d - .1, 'd99a27', .1)
            for P, L in sides(b): 
                for i in range(3): panel(P, -L/2 + .15, L/2 - .15, 1.5 + i*1.2, 1.62 + i*1.2, .06, '2c2f33')
                panel(P, -.9, .9, 2.3, 3.5, .05, '27343c')
            # Mast and jib reach over the yard, out of play.
            for sx in (-1, 1):
                for sz in (-1, 1): rod((x + sx*.8, h, z + sz*.8), (x + sx*.8, h + 11, z + sz*.8), .1, 'e0a431')
            for i in range(9):
                v = h + i*1.2; rod((x - .8, v, z - .8), (x + .8, v + 1.2, z - .8), .05, 'c78c22'); rod((x - .8, v, z + .8), (x + .8, v + 1.2, z + .8), .05, 'c78c22'); rod((x - .8, v, z - .8), (x - .8, v + 1.2, z + .8), .05, 'c78c22'); rod((x + .8, v, z - .8), (x + .8, v + 1.2, z + .8), .05, 'c78c22')
            Y = h + 11; box(x, Y, z, 2.2, 2, 2.2, 'd99a27', .1)
            for q in (-.6, .6): rod((x, Y + 1, z - 8), (x, Y + 1, z + 17), .12, 'e0a431') if q < 0 else rod((x + q, Y + .2, z - 8), (x + q, Y + .2, z + 17), .1, 'e0a431')
            for i in range(16): rod((x, Y + 1, z - 7 + i*1.5), (x + .6, Y + .2, z - 6.2 + i*1.5), .05, 'c78c22')
            box(x, Y - .8, z - 7, 1.6, 1.8, 2.2, '7a7d7d'); rod((x + .3, Y + .2, z + 13), (x + .3, Y - 6, z + 13), .03, '26292d'); box(x + .3, Y - 6.6, z + 13, .4, .6, .4, 'c9982e')
        elif k == 'deck':
            box(x, 0, z, w, h, d, '8a7f73', top='8f9293')
            for P, L in sides(b):
                panel(P, -L/2, L/2, h - .25, h, .05, 'd9a72f'); door(P, -L/4, 1.1, 2.1, '4a5b62', '6f7c80')
                window(P, L/4, 1, 1.4, 1, '6f7c80', '27343c')
        elif k == 'stair': stairs(b, '74797c')
        elif k == 'rail': box(x, 0, z, w, 2.8, d, '8a7f73'); box(x, 2.8, z, w, h - 2.8, d, 'c9982e', .04); [panel(P, u - .3, u + .1, 2.9, h - .1, .015, '2c2f33') for P, L in sides(b) if L > 2 for u in rows(L, .9, .2)]
    nosing(m, ('stair',), 'd9a72f')
    # Open roof trusses over the long hall.
    for i in range(-5, 6):
        z = i*6.4; Y = 9
        if abs(z) > 5: rod((-9, Y, z), (9, Y, z), .12, '4c5157'); rod((-9, Y, z), (0, Y + 2.6, z), .1, '4c5157'); rod((9, Y, z), (0, Y + 2.6, z), .1, '4c5157'); [rod((s*4.5, Y, z), (s*4.5, Y + 1.3, z), .07, '4c5157') for s in (-1, 1)]; [rod((s*9, 5.8, z), (s*9, Y, z), .14, '4c5157') for s in (-1, 1)]
    for x in (-9, 0, 9): 
        for s in (-1, 1): rod((x, 9 + (2.6 if x == 0 else 0), s*6.4), (x, 9 + (2.6 if x == 0 else 0), s*32), .09, '565c61')
    def hall(at, u, L, i, short):
        h = 8 + (i*5 % 5); x, z = at(u, 2.6); wd = (L, 5) if short else (5, L); b = dict(x=x, z=z, w=wd[0], d=wd[1], h=h)
        c = ['8f5a45', '7f8a8c', '9b6a4d', '77817a'][i % 4]; box(x, 0, z, wd[0], h, wd[1], c, top='55504a')
        P, L2 = list(sides(b))[(1 if z > 0 else 0) if short else (3 if x > 0 else 2)]
        if i % 4 in (1, 3):
            for q in rows(L2, .55, 0): panel(P, q - .08, q + .08, .6, h, .06, c)
            if i % 3 == 0: panel(P, -2, 2, 0, 3.8, .1, '5c6a70'); [panel(P, -2, 2, v*.6, v*.6 + .05, .13, '3c474c') for v in range(1, 7)]
        else:
            for q in rows(L2, 3, .4): panel(P, q - 1.15, q + 1.15, 3, h - 1, .05, 'b9a98f'); panel(P, q - 1.02, q + 1.02, 3.12, h - 1.12, .1, '3b5058'); [panel(P, q + k - .03, q + k + .03, 3.12, h - 1.12, .15, 'b9a98f') for k in (-.5, 0, .5)]
        panel(P, -L2/2, L2/2, 0, .6, .12, '6e6a64'); panel(P, -L2/2, L2/2, h - .3, h, .15, 'b9a98f')
        if i % 5 == 2: a = P(-L2/2, 2.4, .3); e = P(L2/2, 2.4, .3); rod(a, e, .16, 'a5552f', 8)
    border(m, hall, 8.5)
    for i, (x, z) in enumerate(((-52, -30), (-48, 34), (50, -36), (54, 26), (10, 64), (-14, -62))):
        h = 26 + i*3 % 9; tube(x, 0, z, 2.6, h, 'a0604a', 1.7, 14); [tube(x, h - 2 - k*3, z, 2.05 + k*.1, 1.2, 'e6ddcb', 2.0 + k*.1, 14) for k in range(2)]
        box(x + 11, 0, z + 5, 16, 12 + i % 3*3, 13, '7f8a8c'); [box(x + 5 + k*5, 12 + i % 3*3, z + 5, 4.6, 2.4, 13, '6b767b', yaw=0) for k in range(3)]
    for s in (-1, 1): tube(s*48, 0, s*6, 6.5, 13, '9aa3a3', n=20); dome(s*48, 13, s*6, 6.5, 2.4, '868f90', 20, None, 3)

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
    floor(0, 0, 2*W + 6, 2*D + 6, '4b8fa5', 0)
    for i in range(60): x, z = r.uniform(-W, W), r.uniform(-D, D); floor(x, z, r.uniform(1, 3.4), .09, '79b3c0', .012)
    def place(lon, lat): return ((-(lat + 2.6))*3.85, (118.2 - lon)*2.02)
    for name, pts in ISLES.items():
        p = [place(*q) for q in pts]; n = len(p)
        for i in range(n):
            # A beach along every shore, under the grass.
            a, b = p[i], p[(i + 1) % n]; L = hypot(b[0]-a[0], b[1]-a[1]); u = ((b[0]-a[0])/L*.5, (b[1]-a[1])/L*.5); y = .02 + .0004*i
            q = [(a[0]-u[0]-u[1], a[1]-u[1]+u[0]), (b[0]+u[0]-u[1], b[1]+u[1]+u[0]), (b[0]+u[0]+u[1], b[1]+u[1]-u[0]), (a[0]-u[0]+u[1], a[1]-u[1]-u[0])]
            face([(v[0], y, v[1]) for v in q], 'ecd9a0', True)
        for tri in tessellate_polygon([[Vector((q[0], q[1], 0)) for q in p]]):
            f = [(p[i][0], .042, p[i][1]) for i in tri]; u, v, w = f
            up = (v[2]-u[2])*(w[0]-u[0]) - (v[0]-u[0])*(w[2]-u[2]); face(f if up > 0 else f[::-1], '78ad57', True)
    # Boardwalks join the islands.
    for x, z, w, d in ((0, 0, 2.4, 92), (0, 0, 60, 2.4), (0, 25, 50, 2), (0, -25, 50, 2)):
        floor(x, z, w, d, 'b98a58', .058 if w > d else .064)
        n = int(max(w, d)/1.2)
        for i in range(n): o = -max(w, d)/2 + i*1.2; floor(x + (o if w > d else 0), z + (0 if w > d else o), *((.07, d) if w > d else (w, .07)), '94693f', .072)
    zones(m, .09); n = 0
    def walls(b, c, post, glass='3c2c22'):
        x, z, w, d, h = (b[q] for q in 'xzwdh'); slats(b, c, post, .75)
        for P, L in sides(b):
            panel(P, -L/2, L/2, 0, .5, .1, '9c9689'); door(P, 0, 1.4, 2.4, '6b3c22', 'd9b04a')
            for u in (-L/2 + 1.5, L/2 - 1.5): window(P, u, 1.3, 1.1, 1.4, 'd9b04a', glass)
            for i in range(int(L/.8)): u = -L/2 + .4 + i*.8; quad(P(u - .25, 3.9, .045), P(u, 3.6, .045), P(u + .25, 3.9, .045), P(u, 4.2, .045), ['c23b2e', 'e6b93f', '2f6f63'][i % 3])
            panel(P, -L/2, L/2, 3.3, 3.42, .06, 'd9b04a'); panel(P, -L/2, L/2, 4.35, 4.47, .06, 'd9b04a')
    def saddle(x, y, z, w, d, rise, horn, c, over=.8, trim='d9b04a'):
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
        if k == 'gadang': walls(b, '9a5330', '6b3820'); saddle(x, h, z, w, d*.95, 1.7, 2.6, '4a3a30', .6); saddle(x, h + .9, z, w*.55, d*.6, 1.9, 2.6, '4a3a30', .3)
        elif k == 'tongkonan': walls(b, '7c3a28', '3a2620'); saddle(x, h, z, w, d*.8, 2.5, 3.1, '8a5a36', 1.7)
        elif k == 'joglo': walls(b, 'b07a45', '7a4d2a'); hip(x, h, z, w, d, 1.3, 'b5553a', .9, .5); hip(x, h + 1.25, z, w*.52, d*.52, 2.4, 'a3452f', .1, .1)
        elif k == 'melayu': walls(b, 'e3c25a', '3f7d5b'); hip(x, h, z, w, d, 2.6, '3f7d5b', .8, .12); [rod((x + s*w*.17, h + 2.3, z), (x + s*(w*.17 + .7), h + 3.6, z), .09, 'e3c25a') for s in (-1, 1)]
        elif k == 'honai':
            slats(b, '8a6238', '5f4125', .6)
            for P, L in sides(b): door(P, 0, 1.3, 1.9, '2d1f15', 'b08a52'); [panel(P, u - .09, u + .09, 0, h, .06, '6f4c2b') for u in rows(L, .8, 0)]
            dome(x, h - .25, z, w/2 + 1.0, 3.3, 'b8934f', 18, d/2 + 1.0, 6); face(circle(x, h - .25, z, w/2 + 1, 18, d/2 + 1)[::-1], '6b4d2a')
            for v in (.35, .62): q = cos(pi/2*v); loft([circle(x, h - .25 + 3.3*sin(pi/2*v), z, (w/2 + 1)*q + .06, 18, (d/2 + 1)*q + .06), circle(x, h - .05 + 3.3*sin(pi/2*v), z, (w/2 + 1)*q + .02, 18, (d/2 + 1)*q + .02)], '94733a')
        elif k == 'hill': rock(b, cols=['6f8f4d', '7d9a55', '66814a', '8a8460'], over=2); [tree(x + a*w*.25, z + a*d*.28, 4.4, y=h - .2) for a in (-1, 1)]
        elif k == 'gapura':
            # A split gate, red brick with pale trim.
            box(x, 0, z, w, h, d, 'a8512f')
            for P, L in sides(b):
                for v in (.5, 1.5, 2.6, 3.5): panel(P, -L/2, L/2, v, v + .16, .08, 'd8c7a2')
                if L > 3: [panel(P, u - .5, u + .5, .9, 3.1, .05, 'c77a4c') for u in rows(L, 1.8, .4)]
            for s in (-1, 1):
                for i in range(5): box(x + s*(w/2 - .9 - i*.0), h + i*.62, z, 1.7 - i*.3, .5, d - i*.18, 'a8512f' if i % 2 else 'bf6a42'); box(x + s*(w/2 - .9), h + i*.62 + .5, z, 1.95 - i*.3, .12, d + .16 - i*.18, 'd8c7a2')
        elif k == 'candi':
            box(x, 0 if h < .5 else h - .4, z, w, .4 if h > .5 else h, d, '8f8c86', top='a5a29a')
            for P, L in sides(b): [panel(P, u - .22, u + .22, h - .32, h - .1, .025, '7a7771') for u in rows(L, .7, .2)]
        elif k == 'stupa': loft([circle(x, v, z, q, 14) for q, v in ((.8, 1.2), (.8, 1.4), (.76, 1.5), (.74, 2), (.5, 2.4), (.2, 2.55), (.16, 2.7), (.1, 3.3), (.01, 3.5))], '9a978f'); [box(x + .74*cos(a*pi/4), 1.6, z + .74*sin(a*pi/4), .16, .34, .16, '5f5c57') for a in range(8)]
        elif k == 'keong':
            box(x, 0, z, w, 3.1, d, 'e9e2cd', .15)
            for P, L in sides(b): panel(P, -L/2 + .2, L/2 - .2, .8, 2.2, .04, '33505c'); [panel(P, u - .06, u + .06, .8, 2.2, .07, 'e9e2cd') for u in rows(L, .8, .3)]
            for i, (q, X, Y, Z) in enumerate(((2.55, 0, 3, 0), (1.9, .7, 4.5, .6), (1.3, 1.1, 5.7, 1), (.8, 1.3, 6.7, 1.2), (.4, 1.4, 7.4, 1.3))): dome(x + X, Y, z + Z, q, q*.95, 'e3b13c' if i % 2 == 0 else 'd39c2c', 18, None, 5)
        elif k == 'perahu':
            lie = w > d; L, T = max(w, d), min(w, d); P = lambda u, v, o: (x + u, v, z + o) if lie else (x + o, v, z - u)
            S = [(-.5, .55, .1), (-.38, .1, .36), (0, 0, .5), (.38, .1, .36), (.5, .55, .1)]
            for (a, y0, q), (e, y1, t) in zip(S, S[1:]):
                for s in (1, -1):
                    f = [P(a*L, y0, s*q*T*.6), P(e*L, y1, s*t*T*.6), P(e*L, h, s*t*T), P(a*L, h, s*q*T)]; face(f if s > 0 else f[::-1], 'b5452f' if s > 0 else '2f6f80')
                    f = [P(a*L, h - .22, s*(q*T + .01)), P(e*L, h - .22, s*(t*T + .01)), P(e*L, h, s*(t*T + .01)), P(a*L, h, s*(q*T + .01))]; face(f if s > 0 else f[::-1], 'f0e2bd')
                f = [P(a*L, h - .05, q*T), P(e*L, h - .05, t*T), P(e*L, h - .05, -t*T), P(a*L, h - .05, -q*T)]; face(f, '9b6b3e')
            for s in (-1, 1): f = [P(s*.5*L, .55, s*.06*T), P(s*.5*L, .55, -s*.06*T), P(s*.5*L, h, -s*.1*T), P(s*.5*L, h, s*.1*T)]; face(f, 'f0e2bd')
            box(x, 0, z, *((L*.66, .5, T*.62) if lie else (T*.62, .5, L*.66)), '7a5531')
        elif k == 'monas': box(x, 0, z, w, h, d, 'e8e3d6', .08); ring(x, z, .62, .16, 'd9a92f', h + .02, 20); ring(x, z, .28, .28, 'c23b2e', h + .02, 12)
        elif k == 'crates': crates(b)
        elif k == 'barrier':
            box(x, 0, z, w, h - .15, d, 'd8c7a2'); box(x, h - .15, z, w + .1, .15, d + .1, 'a8512f')
            for P, L in sides(b): [quad(P(u - .3, .5, .03), P(u, .2, .03), P(u + .3, .5, .03), P(u, .8, .03), 'a8512f' if i % 2 else '2f6f63') for i, u in enumerate(rows(L, .7, .2))]
        elif k == 'deck':
            rock(b, cols=['7d9a55', '8f8a63', '6f8f4d']); box(x, h - .04, z, w - .3, .05, d - .3, '86b35e')
        elif k == 'stair': stairs(b, 'a59f90')
    nosing(m, ('stair',), 'd8c7a2')
    def park(at, u, L, i, short):
        x, z = at(u, .35); wd = (L, .7) if short else (.7, L); box(x, 0, z, wd[0], 2.6, wd[1], 'efe8d8', top='b5553a')
        b = dict(x=x, z=z, w=wd[0], d=wd[1], h=2.6); P, L2 = list(sides(b))[(1 if z > 0 else 0) if short else (3 if x > 0 else 2)]
        for q in rows(L2, 1.1, .2): quad(P(q - .42, 1.3, .03), P(q, .75, .03), P(q + .42, 1.3, .03), P(q, 1.85, .03), 'c23b2e' if i % 2 else '2f6f63')
        panel(P, -L2/2, L2/2, 0, .4, .08, '9c9689'); panel(P, -L2/2 - .05, -L2/2 + .4, 0, 3.1, .14, 'a8512f')
        for q in (-.3, .2): X, Z = at(u + q*L, 3 + (i % 3)); (palm if i % 3 == 0 else tree)(X, Z, 6.5 + i % 4)
    border(m, park, 7)
    for a in range(24): t = a*2*pi/24; quad((cos(t)*40, -.4, -sin(t)*54), (cos(t)*150, -.4, -sin(t)*150), (cos(t + pi/12)*150, -.4, -sin(t + pi/12)*150), (cos(t + pi/12)*40, -.4, -sin(t + pi/12)*54), '6f9f55', True)
    # The real monument, seen over the wall, and the cable cars of the park.
    X, Z = 4, -72; box(X, 0, Z, 13, 3, 13, 'e8e3d6'); loft([[(X + s*q, v, Z + e*q) for s, e in ((-1, 1), (1, 1), (1, -1), (-1, -1))] for q, v in ((2, 3), (1.2, 9), (.9, 30), (2.4, 31.5), (2.4, 32.6))], 'f0ece2'); loft([circle(X, v, Z, q, 10) for q, v in ((1.2, 32.6), (1.7, 34), (1.1, 35.8), (.01, 37.6))], 'e3b13c')
    for s in (-1, 1):
        for z in (-44, 0, 44): rod((s*(W + 5), 0, z), (s*(W + 5), 13, z), .28, '8f9698', 8); box(s*(W + 5), 13, z, 3.2, .3, .5, '8f9698')
        for o in (-1.4, 1.4): rod((s*(W + 5) + o, 13, -60), (s*(W + 5) + o, 13, 60), .04, '33383c', 4)
        for i, z in enumerate((-32, -14, 9, 29)): q = s*(W + 5) + (1.4 if i % 2 else -1.4); rod((q, 11.6, z), (q, 13, z), .05, '33383c', 4); box(q, 9.9, z, 1.5, 1.7, 1.9, ['c23b2e', 'e6b93f', '2f7d8c', '4f8a3f'][i], .25); box(q, 10.6, z, 1.54, .6, 1.5, '22343f')
    for i in range(22): a = i*2.4; q = 88 + (i*13 % 30); w = 20 + i % 5*5; dome(cos(a)*q, -1, sin(a)*(q + 6), w, 9 + (i*7 % 15), ['5f8a4c', '6d9654', '557d49'][i % 3], 12, None, 3)

def save(name, build):
    faces.clear(); build(maps[name])
    index, verts, polys, cols = {}, [], [], []
    for pts, c, flat in faces:
        ids = []
        base = rgb(c)
        for p in pts:
            k = tuple(round(v, 4) for v in p)
            if k not in index: index[k] = len(verts); verts.append(k)
            ids.append(index[k])
        clean = [v for i, v in enumerate(ids) if v != ids[i - 1]]
        if len(set(clean)) < 3 or len(set(clean)) != len(clean): continue
        polys.append(clean)
        # Contact shade: everything darkens slightly towards the ground.
        cols += [[v * (1 if flat else .74 + .26 * min(1, max(0, verts[i][2]) / 2.6)) for v in base] + [1] for i in clean]
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], polys); attr = me.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER')
    attr.data.foreach_set('color', [v for c in cols for v in c]); me.color_attributes.active_color_index = 0; me.color_attributes.render_color_index = 0
    mat = bpy.data.materials.new('field'); mat.use_nodes = True; nt = mat.node_tree; bs = next(q for q in nt.nodes if q.type == 'BSDF_PRINCIPLED'); at = nt.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'Color'
    nt.links.new(at.outputs['Color'], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = .85; mat.use_backface_culling = True; me.materials.append(mat)
    o = bpy.data.objects.new('field-' + name, me); bpy.context.scene.collection.objects.link(o)
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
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
for name, build in dict(downtown=downtown, redrock=redrock, crackdown=crackdown, nusantara=nusantara).items():
    if os.environ.get('ONLY', name) == name: save(name, build)
