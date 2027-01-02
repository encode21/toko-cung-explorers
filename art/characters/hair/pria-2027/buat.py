"""Rambut pria / Toko Cung. Run inside Blender. Guides in millimetres,
local to Head on the male production rig. +Z is forward in the game.
Shared borders run from the part to the first fork. After the fork,
both sides of each tapered lock meet at a single vertex. Free silhouette
accents use transported frames along cubic guides.
"""

import bpy, sys, json, math, struct, zlib, os
from pathlib import Path
from math import sin, cos, pi, sqrt, exp, radians, atan2
from mathutils import Vector as V
import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = Path.cwd()
args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
OUT = ROOT / "glb"
OUT.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.unit_settings.system = "METRIC"
sc.view_settings.view_transform = "Standard"
sc.render.resolution_x = 1200
sc.render.resolution_y = 1200
sc.render.resolution_percentage = 100
sc.render.film_transparent = True
sc.world = bpy.data.worlds.new("Studio")
sc.world.color = (0.8, 0.8, 0.8)
slugs = [
    "midnight-shag",
    "chestnut-curtains",
    "silver-crop",
    "copper-wolf-cut",
    "teal-top-knot",
    "champagne-quiff",
]
# shadow, body, crest, glints, undercut, hairline
palette = [
    ["1d1329", "4b354f", "785578", "bf92aa", "201829", "38263f"],
    ["361d1b", "784a3c", "a36c58", "edb391", "381e1b", "51312d"],
    ["565875", "b7bcd2", "e0e0f1", "fff9ff", "2d2c40", "bd9b93"],
    ["471b21", "a84934", "df704b", "ffb977", "4d2320", "813626"],
    ["09141e", "233f49", "426675", "9fc4ce", "28232e", "b39485"],
    ["593b36", "c2a18f", "ebcbb7", "fff0d5", "704f46", "977667"],
]


def rgb(s):
    return np.array(list(bytes.fromhex(s)), dtype=float)


def mix(a, b, x):
    return a + (b - a) * x


def clamp(x):
    return min(1, max(0, x))


def smooth(a, b, x):
    t = clamp((x - a) / (b - a))
    return t * t * (3 - 2 * t)


def colmix(a, b, t):
    return mix(a, b, np.clip(t, 0, 1)[..., None])


def bump(x, w):
    return np.exp(-((x / w) ** 2))


def png(data):
    def chunk(typ, d):
        return struct.pack(">I", len(d)) + typ + d + struct.pack(">I", zlib.crc32(typ + d))

    h, w, c = data.shape
    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0))
        + chunk(b"IDAT", zlib.compress(b"".join(b"\0" + row.tobytes() for row in data), 9))
        + chunk(b"IEND", b"")
    )


def cubic(keys, t):
    x = clamp(t) * (len(keys) - 1)
    k = min(len(keys) - 2, int(x))
    u = x - k
    a, b, c, d = [keys[min(len(keys) - 1, max(0, j))] for j in (k - 1, k, k + 1, k + 2)]
    return (
        b
        + ((c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u**3) * 0.5
    )


def xy(v):
    return V((v[0], -v[2], v[1])) * 0.001


def unit(v):
    return v.normalized()


def add(p, uv):
    verts.append(xy(p))
    tex.append(uv)
    return len(verts) - 1


def stitch(a, b, flip=False):
    for j in range(max(len(a), len(b)) - 1):
        z = [a[j] if len(a) > 1 else a[0]]
        if len(a) > 1:
            z.append(a[j + 1])
        if len(b) > 1:
            z.append(b[j + 1])
        z.append(b[j] if len(b) > 1 else b[0])
        faces.append(z[::-1] if flip else z)


def group(label, start):
    groups.append((label + " %02d" % len(groups), range(start, len(verts))))


def normal(p):
    return unit(V((p.x * 1.35, p.y - 141, p.z - 7)))


# Longitudinal colour is carried through the common edge of the fork.
# Avoid narrow black bands on either side of a shared seam.
def paint(i):
    dark, mid, light, glint, low, fade = map(rgb, palette[i])
    v, u = (np.indices((512, 512)) + 0.5) / 512
    h = 2 * pi * (u / 0.314 * 27 + 0.075 * np.sin(v * 7 + u * 48) + 0.32 * np.sin(14 * u))
    t = np.clip((v - 0.46) / 0.54, 0, 1)
    if i in (2, 4):
        b = colmix(low, fade, np.clip(t**2.15 + 0.048 * np.cos(h * 2.71) * t**3, 0, 1))
        b = b * (
            1 + (0.047 * np.cos(h * 4) + 0.024 * np.sin(13 * h) + 0.021 * np.sin(h * 8.65))[..., None]
        )
    else:
        b = colmix(low, mid, 0.42 - 0.31 * t + 0.09 * np.cos(h) + 0.06 * np.cos(2.12 * h))
    for j in range(5):
        x = np.clip((u - 0.32) / 0.126 - j, 0, 1)
        sp = 2 * j + v * 4
        f = x + 0.048 * np.sin(sp) * np.sin(pi * x)
        a = np.maximum(0, np.sin(pi * f)) ** 0.76
        y = (
            v
            - [0.36, 0.42, 0.46, 0.38, 0.30][j]
            - 0.038 * np.sin(5 * f + j * 2)
            - 0.02 * np.cos(8 * f + sp)
        )
        s = 0.094 * np.sin(14 * f + sp) + 0.048 * np.cos(35 * f + sp) + 0.026 * np.cos(76 * f - 2 * v)
        p = colmix(dark, mid, 0.26 + 0.72 * a - 0.14 * bump(v, 0.12) - 0.25 * v**4 + s * a)
        p = colmix(p, light, a * (0.12 + 0.28 * np.sin(pi * v) + s + 0.18 * bump(y, 0.23)))
        for k in range(3):
            d = f - (0.17 + 0.337 * k + 0.08 * np.sin(6 * v + k + 2 * j))
            env = np.clip(1 - abs(v - 0.28 - k * 0.19) / 0.36, 0, 1)
            p = colmix(p, dark, (0.44 * bump(d, 0.019 * env + 0.008) + 0.13 * bump(d, 0.074)) * env)
            p = colmix(p, glint, 0.12 * bump(d + 0.037, 0.014) * env)
        shine = (
            (0.38 * bump(y, 0.115) + 0.20 * bump(y, 0.018)) * a * (0.75 + 0.25 * np.cos(32 * f + sp))
        )
        p = colmix(p, glint, shine)
        stroke = f - 0.66 + 0.09 * np.sin(v * 4 + j) - 0.27 * (v - 0.6)
        p = colmix(
            p,
            dark,
            0.49 * bump(stroke, 0.026) * bump(v - 0.52, 0.30)
            + 0.44 * np.clip((0.105 - f) * 14, 0, 1) * np.sin(pi * v),
        )
        p = colmix(p, glint, 0.30 * bump(stroke - 0.058, 0.019) * bump(v - 0.43, 0.26))
        p = colmix(
            p, dark, 0.15 * np.clip((v - 0.54 + 0.27 * f) * 14, 0, 1) * np.clip(2.5 - 4 * f, 0, 1)
        )
        p = colmix(p, dark, 0.24 * np.clip((0.15 - f + 0.1 * v) * 18, 0, 1) * np.sin(pi * v))
        if j == 4:
            p = colmix(p, low, 0.4 if i != 2 else 0.12)
        if i == 2:
            p = colmix(p, dark, 0.26 * v**2)
        p = colmix(p, dark, (0.48 if i in (0, 3) else 0.3) * bump(v, 0.21))
        b = np.where(((u >= 0.32 + 0.126 * j) & (u < 0.32 + 0.126 * (j + 1)))[..., None], p, b)
    b = np.where(
        (u > 0.958)[..., None],
        colmix(rgb("671930"), rgb("ea6872"), 0.25 + 0.42 * np.sin(u * 338) + 0.12 * np.sin(v * 22)),
        b,
    )
    return png(np.clip(b, 0, 255).astype(np.uint8))


def point(p, u, v, key=None):
    ix = add(p, (u, v))
    if key is not None:
        weld[ix] = key
        if key in lookup:
            other = lookup[key]
            assert (verts[ix] - verts[other]).length < 0.000003, (key, p, verts[other])
            assert abs(tex[other][1] - v) < 1e-6
        else:
            lookup[key] = ix
    return ix


def UV(k, u):
    return 0.32 + 0.126 * ((k % 5) + 0.042 + 0.916 * u)


def radial(theta, r):
    return V((sin(theta) * r, cos(theta) * r))


def dome(chart, h=0):
    x, z = chart
    a = atan2(x, z) if chart.length > 0.0001 else 0
    r = chart.length
    # Comb back over the ears. Apply the same field to the shared station,
    # each split edge and its lining to keep longitudinal tangents coherent.
    side = sin(a)
    if i == 1:
        a += radians(-16 * side * sin(pi * r / 89))
    if i == 0:
        a += radians(-12 * side * sin(pi * r / 90))
    if i == 3:
        a += radians(-14 * side * sin(pi * r / 95) + 7 * sin(r * pi / 45) * smooth(35, 76, r))
    if i == 5:
        a += radians(-27 * side * sin(pi * r / 97) - 9 * sin(r * pi / 56))
    if i == 4:
        a += radians(-23 * side * sin(pi * r / 100))
    t = radians(chart.length)
    y = 144 + RY * cos(t)
    dx = sin(a)
    dz = cos(a)
    ss = sin(t)
    f = smooth(0.08, 0.83, dz)
    z = 7 + (RZ + 9 * f) * ss * dz
    x = RX * ss * dx
    # Let the front fall vertically just beyond the brow.
    z += f * (6 * smooth(26, 68, chart.length) + -0.42 * max(0, chart.length - 76))
    # Shaped hairline, narrow nape and continuous S-bend.
    if i == 1:
        z += 7 * smooth(0.3, 0.95, dz) * exp(-(((r - 52) / 25) ** 2))
        x *= 1 - 0.05 * smooth(90, 126, r)
        y += 16 * smooth(83, 121, r)
    if i == 3:
        x += 7 * sin(r * pi / 42) * smooth(0, 75, r) * smooth(163, 130, r)
        x *= 1 - 0.18 * smooth(100, 140, r)
        z += 7 * max(0, -dz) * sin(r * pi / 38)
    if i == 0:
        x *= 1 - 0.15 * smooth(94, 133, r)
        y += 2 * smooth(90, 137, r)
    if i == 4:
        x += 5 * dx * exp(-(((r - 70) / 24) ** 2))
        z += 6 * dz * exp(-(((r - 68) / 24) ** 2))
    if i in (1, 4, 5):
        x += 4 * dx * exp(-(((r - 60) / 25) ** 2))
    if i == 5:
        y += 13 * max(0, dz) * smooth(30, 65, r)
        x *= 1 - 0.07 * smooth(95, 134, r)
    if i == 2:
        y += 3 * smooth(50, 85, r)
    p = V((x, y, z))
    return p + normal(p) * h


def ridge(u, k):
    return max(0, sin(pi * u)) ** 0.84 * (1 + 0.42 * (u - 0.5) * cos(k * 4.0))


def rail(k, u, t):
    # The two sides of the part use exactly the same positions and edges.
    # Curved boundaries live on a polar chart, in degrees about the vertex.
    a = (k + u) / N * 2 * pi
    g = min(k + u, N - k - u) / (N / 2)
    x0, z0, x1, z1 = part
    origin = V((mix(x0, x1, g) + sin(pi * g) * bend, mix(z0, z1, g)))
    ang = mix(angles[k], angles[k + 1], u)
    r = mix(rim[k], rim[(k + 1) % N], u)
    target = radial(radians(ang), r)
    c = origin.lerp(target, t)
    return sculpt(c, a, t, ang, r, k, u)


def body(k, u, t):
    chart, h = rail(k, u, t)
    return dome(chart, h + ridge(u, k) * volume * (1 + 0.18 * cos(k * 2.45)) * smooth(0.0, 0.37, t))


def fork(k, u, v):
    # Continue both borders from their last crown station. The cross-section
    # flattens into a lens at the split, with both edges meeting at the end.
    angle = mix(angles[k], angles[k + 1], u)
    r = mix(rim[k], rim[(k + 1) % N], u)
    delta, extent, raise_, curve = ends[k]
    ca = (angles[k] + angles[k + 1]) * 0.5
    cr = (rim[k] + rim[(k + 1) % N]) * 0.5
    x = 1 - v
    narrow = x**0.98
    lead = curve * sin(pi * v) * v * 0.50
    ang = ca + (angle - ca) * narrow + delta * v**1.72 + lead
    r1 = cr + (r - cr) * narrow + extent * v
    c, h = rail(k, u, 1)
    ang += ((math.degrees(atan2(c.x, c.y)) - angle + 180) % 360 - 180) * (1 - v)
    r1 += (c.length - r) * (1 - v)
    base = dome(radial(radians(ang), r1), h * (1 - v) + raise_ * v**1.6)
    return shape_end(base, k, u, v, ang)


def woven():
    # Approx. 2,700 triangles for the crown + its two-sided tips.
    total = N * cols
    for k in range(N):
        start = len(verts)
        j = (k * 3 + k // 4) % 4
        for inside in (False, True):
            prev = None
            for m in range((-lining if inside else -rows), tips + 1):
                row = []
                for q in range(cols + 1 if m < tips else 1):
                    u = q / cols if m < tips else 0.5
                    b = (k * cols + q) % total
                    key = ("inner" if inside else "outer", b, m)
                    if m <= 0:
                        t = 1 + m / (lining if inside else rows)
                        v = 0.008 + UVsplit * t
                        if inside:
                            target, h = rail(k, u, 1)
                            p = dome(
                                target * t, h * t - 13 * (1 - t) - smooth(0.5, 1, t) * ridge(u, k) * 3
                            )
                            if m == -lining:
                                key = ("inner pole",)
                        else:
                            p = body(k, u, t)
                            if m == -rows:
                                key = ("part", min(b, total - b) if part[1] != part[3] else 0)
                        if m == 0 and (q == 0 or q == cols):
                            key = ("fork", b)
                    else:
                        t = m / tips
                        v = 0.008 + UVsplit + (0.984 - UVsplit) * t
                        p = fork(k, u, t)
                        if m == tips:
                            key = ("end", k)
                        elif q == 0 or q == cols:
                            key = ("edge", k, q, m)
                        thick = -3 if inside else volume * (1 + 0.18 * cos(k * 2.45))
                        p += normal(p) * ridge(u, k) * thick * (1 - t) ** 0.83
                    row.append(point(p, UV(j, u) if not inside else UV(4, u), v, key))
                if prev:
                    stitch(prev, row, not inside)
                prev = row
        group("Alur %02d • belahan ke ujung" % (k + 1), start)


# Only silhouette accents have their own closed cross-section. The two
# borders reunite in single points at both ends, never a planar cut.
def sweep(label, guide, kind=0, depth=0.36, steps=12, hint=None, roll=0, slim=False):
    from mathutils.bvhtree import BVHTree

    # Read the previously laid surfaces. Clearance is solved per station
    # on the normal of the parent, with a smooth departure at the root.
    tree = BVHTree.FromPolygons(verts, faces)
    keys = [V(q) for q in guide]

    def at(t):
        return cubic(keys, t).xyz

    start = len(verts)
    prev = None
    axis = None
    samples = np.linspace(0, 1, 91)
    ps = [at(float(t)) for t in samples]
    move = [b - a for a, b in zip(ps, ps[1:])]
    arc = np.r_[0, np.cumsum([x.length for x in move])]
    turn = np.r_[0, 0, np.cumsum([(unit(a) - unit(b)).length for a, b in zip(move, move[1:])])]
    cost = arc + 18 * turn
    stations = []
    for j in range(steps + 1):
        t = float(np.interp(j / steps, cost / cost[-1], samples))
        p = at(t)
        f = unit(at(t + 0.002) - at(t - 0.002))
        h = normal(p) if hint is None else unit(V(hint))
        w = cubic(keys, t).w
        ahead = at(t + 0.036) - p
        behind = p - at(t - 0.036)
        angle = (unit(ahead) - unit(behind)).length
        if j and j < steps and angle > 0.001:
            radius = 0.5 * (ahead.length + behind.length) / angle
            w = min(w, 0.67 * radius)
        w *= 0.42 + 0.58 * smooth(0.02, 0.31, t)
        across = unit(f.cross(h))
        if axis is None:
            axis = across
        else:
            carried = old.rotation_difference(f) @ axis
            axis = unit(carried.lerp(across if across.dot(carried) > 0 else -across, 0.32))
        old = f
        theta = radians(roll) * (t - 0.37)
        face = axis.cross(f)
        a = axis * cos(theta) + face * sin(theta)
        n = face * cos(theta) - axis * sin(theta)
        profile = [(-1, 0), (-0.4, 0.8), (0.19, 1), (0.72, 0.53), (1, 0), (0.15, -0.51)]
        if slim:
            profile = [(-1, 0), (-0.22, 1), (0.54, 0.72), (1, 0), (0, -0.5)]
        if j == steps or j == 0:
            profile = [(0, 0)]
        drift = normal(p)

        def offset(q):
            pt = tree.ray_cast(xy(q + drift * 60), -xy(drift) * 1000, 0.095)[0]
            return 60 - (pt - xy(q + drift * 60)).length * 1000 if pt else -40

        gap = max(offset(p + a * w * s) for s in (-0.72, 0, 0.72))
        # Crop separates early at the whorl. Quiff and curtains stay
        # closer to their parent so the front opening keeps its shape.
        lo, hi, limit = {
            0: (0.02, 0.21, 19),
            1: (0.03, 0.36, 10),
            2: (0.01, 0.155, 19),
            5: (0.05, 0.33, 12),
        }.get(i, (0.03, 0.36, 19))
        dist = min(limit, max(0, gap + w * depth * 0.46 + 0.85)) * smooth(lo, hi, t)
        stations.append((p, drift, a, n, w, t, profile, dist))
    heights = [s[-1] for s in stations]
    for _ in range(3):
        heights = (
            [0]
            + [
                max(heights[k], (heights[k - 1] + 2 * heights[k] + heights[k + 1]) * 0.25)
                for k in range(1, steps)
            ]
            + [heights[-1]]
        )
    for j, (p, drift, a, n, w, t, profile, dist) in enumerate(stations):
        p = p + drift * heights[j]
        row = []
        for x, z in profile:
            width = w * (1 - 0.29 * smooth(0.51, 1, t))
            pt = p + a * (width * x) + n * (width * depth * z)
            row.append(
                add(
                    pt,
                    (
                        UV(kind, 0.5 + x * 0.5),
                        0.008 + 0.984 * float(np.interp(t, samples, arc / arc[-1])),
                    ),
                )
            )
        if len(row) > 1:
            row.append(row[0])
        if prev:
            stitch(prev, row)
        prev = row
    group(label, start)


# The occipital shell turns under behind the ears and reaches into the
# neck. There is no second frontal plaque underneath the bangs.
def cap(i):
    start = len(verts)
    top = [271, 270, 267, 275, 264, 271][i]
    edge = [194, 214, 202, 210, 204, 211][i]
    low = [20, 23, 42, 24, 36, 23][i]
    arc = 48
    rows = 7
    prev = None
    for j in range(rows + 1):
        row = []
        for k in range(arc + 1):
            t = j / rows
            a = (k / arc - 0.5) * 2 * pi
            q = abs(a)
            f = cos(a)
            s = sin(a)
            yy = edge + 6 * sin(5 * q) ** 2 - 7 * exp(-((a / 0.17) ** 2))
            if i in (1, 3):
                yy = mix(yy, 157, smooth(0.33, 0.88, q))
            if i in (1, 3, 4):
                yy = mix(yy, 130 if i != 4 else 129, smooth(0.37, 1.14 if i == 4 else 0.96, q))
            elif i == 5:
                yy = mix(yy, 142, smooth(0.39, 0.99, q))
            else:
                yy = mix(yy, 155, smooth(0.68, 1.07, q))
            yy = mix(yy, 117, smooth(0.96, 1.19, q))
            yy = mix(yy, 137, smooth(1.20, 1.46, q))
            if i in (2, 4):
                yy = mix(
                    yy, 167 - 48 * smooth(0.75, 1.13, q), smooth(0.5, 0.88, q) * smooth(1.48, 1.21, q)
                )
            yy = mix(yy, low + 15, smooth(1.38, 1.92, q))
            yy = mix(yy, low, smooth(2.16, 3.14, q))
            yy += (2.3 + 1.1 * smooth(1, 2, q)) * sin(31 * a + 0.5) + 1.5 * sin(19 * a + 1.1)
            polar = math.acos(max(-0.99, min(0.99, (yy - 141) / (top - 141)))) * t
            y = 141 + (top - 141) * cos(polar)
            ss = sin(polar)
            r = ss * (
                1 + 0.048 * smooth(102, 156, y) + 0.014 * sin(12 * a + 0.54 * sin(polar * 4)) * ss
            )
            x = (105 if i in (2, 4) else 106) * s * r
            z = 7 + (139 if f >= 0 else 125) * f * r
            # Cover the temples above both ears without moving the ear or face.
            extra = ss * exp(-(((y - 193) / 40) ** 2)) * smooth(0.46, 0.92, q) * smooth(1.68, 1.36, q)
            x += 6 * extra * s
            z += 6 * extra * f
            # The production head has a broad forehead above the brows.
            roll = 0.37 if i != 2 else 0.32
            lift = smooth(0.08, 0.71, f) * smooth(163, 246, y)
            x *= 1 + 0.085 * lift
            z += f * lift * 141 * (ss ** (roll * 2) - ss + 0.062 * ss)
            x += s * ss * smooth(0.63, 0.97, q) * smooth(1.8, 1.41, q) * smooth(177, 243, y) * 9
            if i in (2, 4):
                lift = ss * smooth(0.40, 0.64, q) * smooth(1.2, 0.85, q) * smooth(156, 197, y)
                z += 6 * lift * f
                x += 4 * lift * s
            if i == 4:
                # Round off the return just inside the pulled-back hairline.
                pad = (
                    ss * exp(-(((y - 213) / 31) ** 2)) * smooth(0.33, 0.58, q) * smooth(1.5, 1.09, q)
                )
                x += 4 * pad * s
                z += 4 * pad * f
            if i == 5:
                support = ss * exp(-(((y - 247) / 31) ** 2) - ((a - 0.71) / 0.43) ** 2)
                x += 6 * support
                z += 12 * support
            if y < 143 and q > 1.34:
                # Inset over the ear rim, then converge to the nape.
                x *= 1 - 0.175 * exp(-(((q - 1.5) / 0.31) ** 2)) * smooth(153, 98, y)
                tuck = smooth(112, low + 3, y) * smooth(1.35, 1.99, q)
                x = mix(x, 45 * s, tuck)
                z = mix(z, 8 + 38 * f, tuck)
                z += smooth(1.9, 2.9, q) * smooth(73, low, y) * 6
            if y < 183 and f > 0.05:
                z += 7 * smooth(186, 130, y) * smooth(0.1, 0.68, f)
            if i in (1, 2, 3, 4, 5) and f > 0.31:
                z -= smooth(0.76, 1, t) * smooth(0.31, 0.85, f) * (4 if i == 4 else 2)
                if i == 4:
                    y -= 4 * smooth(0.6, 0.92, t) * exp(-((q / 0.22) ** 2))
            row.append(
                add(
                    (x, y, z),
                    (
                        0.004 + 0.303 * k / arc,
                        0.005
                        + 0.99
                        * t
                        * (1 - (0.02 if i == 4 else 0.06 if i == 2 else 0) * smooth(0.47, 0.72, f)),
                    ),
                )
            )
        if prev:
            stitch(prev, row, True)
        prev = row
    # close the rim behind the head, inset into the temples without protruding
    for m in (1, 2):
        row = []
        for k, h in enumerate(prev):
            p = verts[h]
            x, y, z = p.x * 1000, p.z * 1000, -p.y * 1000
            amt = 0.17 if m == 1 else 0.44
            row.append(
                add(
                    (x * (1 - amt), y + (1 if m == 1 else 14), z * (1 - amt)),
                    (0.004 + 0.303 * k / arc, tex[h][1]),
                )
            )
        stitch(prev, row, True)
        prev = row
    pole = add((0, 139, 2), (0.14, 0.99))
    for a, b in zip(prev, prev[1:]):
        faces.append([b, a, pole])
    group("Kontur", start)


exec((HERE / "gaya.py").read_text())
exec((HERE / "ekspor.py").read_text())
models = []
for i in [int(a) - 1 for a in args if a.isdigit()] or range(6):
    verts = []
    faces = []
    tex = []
    groups = []
    weld = {}
    lookup = {}
    layout()
    woven()
    cap(i)
    extras()
    models.append((i, finish(i)))
if "--scene" in args:
    exec((HERE / "studio.py").read_text())
