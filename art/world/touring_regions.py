"""blender -b --factory-startup -P art/world/touring_regions.py
Then npm run optimize-glb -- /tmp/touring-regions.glb public/assets/touring/daerah.glb.
One vertex-coloured mesh per instanced prop. Front faces local -Y."""

import bpy
import bmesh
import json
from pathlib import Path
import math
import random
from mathutils import Vector
from mathutils.bvhtree import BVHTree

bpy.ops.wm.read_factory_settings(use_empty=True)
paint = bpy.data.materials.new("Cat")
paint.roughness = 0.84
paint.use_backface_culling = False
rng = random.Random(27)
cream, wood, dark, glass, brass, red = "fff5d9", "975b36", "462e25", "376064", "e7af52", "bb4a32"
vertices, faces, inks = [], [], []


def face(points, c):
    faces.append(list(range(len(vertices), len(vertices) + len(points))))
    vertices.extend(points)
    inks.extend([tuple((k / 255) ** 2.2 for k in bytes.fromhex(c))] * len(points))


def loft(rings, c):
    face(list(reversed(rings[0])), c)
    for bottom, top in zip(rings, rings[1:]):
        for i in range(len(top)):
            face([bottom[i - 1], bottom[i], top[i], top[i - 1]], c)
    face(rings[-1], c)


def block(x, y, z, w, d, h, c, top=1):
    loft(
        [
            [
                (x + i * w * s / 2, y + j * d * s / 2, z + k * h / 2)
                for i, j in [(-1, -1), (1, -1), (1, 1), (-1, 1)]
            ]
            for k, s in [(-1, 1), (1, top)]
        ],
        c,
    )


def roundel(x, y, z, r, h, c, profile=((0, 1), (1, 1)), n=10):
    loft(
        [
            [
                (
                    x + r * k * math.cos(a * math.tau / n),
                    y + r * k * math.sin(a * math.tau / n),
                    z + h * t,
                )
                for a in range(n)
            ]
            for t, k in profile
        ],
        c,
    )


def save(name, smooth=False):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.materials.append(paint)
    colors = mesh.color_attributes.new(name="Color", type="BYTE_COLOR", domain="CORNER")
    bvh = BVHTree.FromPolygons(vertices, faces)
    rays = [
        Vector(p).normalized()
        for p in [
            (1, 1, 1),
            (1, -1, 1),
            (-1, 1, 1),
            (-1, -1, 1),
            (0, 0, 1),
            (0, -1, 0),
            (0, 1, 0),
            (1, 0, 0),
            (-1, 0, 0),
            (0, 0, -1),
        ]
    ]
    for poly in mesh.polygons:
        outward = [r for r in rays if r.dot(poly.normal) > 0.12]
        for i in poly.loop_indices:
            start = Vector(vertices[i]).lerp(poly.center, 0.05) + poly.normal * 0.014
            shade = 1 - 0.73 * sum(
                bvh.ray_cast(start, r, 2.2)[0] is not None for r in outward
            ) / max(1, len(outward))
            colors.data[i].color = (*[ch * shade for ch in inks[i]], 1)
    if smooth:
        # Join the rings for smooth normals, keeping paint on the face corners.
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=0.0001)
        for f in bm.faces:
            f.smooth = True
        for e in bm.edges:
            e.smooth = e.calc_face_angle(0) < math.radians(40)
        bm.to_mesh(mesh)
        bm.free()
    obj = bpy.data.objects.new("GEO-" + name, mesh)
    bpy.context.collection.objects.link(obj)
    vertices.clear()
    faces.clear()
    inks.clear()


# Kayutangan shopfronts. Recessed timber doors, fanlights, stepped parapets.
def window(x, y, z, w, h):
    block(x, y, z, w + 0.27, 0.23, h + 0.28, cream)
    block(x, y - 0.14, z, w, 0.12, h, glass)
    for dx in [-0.45, 0, 0.45]:
        block(x + w * dx, y - 0.2, z, 0.077, 0.11, h, dark)
    for dz in [-0.46, 0.25]:
        block(x, y - 0.21, z + h * dz, w, 0.1, 0.09, wood)
    block(x, y - 0.17, z - h / 2, w + 0.36, 0.45, 0.15, "c4b796")


for tower in (False, True):
    block(0, 0, 3.1, 18.8, 13, 8.6, "eedfc8")
    block(0, 0, 8, 19.3, 13.4, 1.45, "a54c35", 0.65)
    for x in [-7.4, -3.7, 0, 3.7, 7.4]:
        window(x, -6.58, 5.8, 2.49, 1.98)
        window(x, -6.57, 1.56, 3.12, 2.78)
        block(x, -6.82, 0.33, 3.23, 0.25, 0.58, "516e67")
    for x in [-9.1, -5.55, -1.84, 1.84, 5.55, 9.1]:
        block(x, -7.75, 1.65, 0.29, 0.38, 3.3, "f9e5c8")
        block(x, -7.75, 0.47, 0.57, 0.6, 0.95, "5f8885")
    for h, d, c in [
        (3.26, 2.24, "4b7169"),
        (3.54, 2.45, cream),
        (7.3, 1.06, cream),
        (7.6, 0.88, "64877c"),
    ]:
        block(0, -6.91, h, 19.6, d, 0.24, c)
    if tower:
        block(0, -5.7, 8.25, 5.75, 3.26, 3.65, "f2e3c4")
        for dx in [-1.2, -0.6, 0, 0.6, 1.2]:
            block(dx, -7.44, 8.15, 0.27, 0.44, 3.85, "6b9087")
        for k in range(3):
            block(0, -5.7, 10 + k * 0.26, 6.5 - k * 1.3, 4, 0.27, cream)
    else:
        for x in [-8.95, 8.95]:
            block(x, -6.88, 6.24, 0.6, 0.7, 4.9, cream)
        for k in range(2):
            block(0, -6.66, 8 + k * 0.3, 18.6, 0.32, 0.17, cream)
    save("TokoMenara" if tower else "Toko")

# Twin minarets and the low, tiered roof, seen across Alun-alun Merdeka.
block(0, 0, 3.6, 31, 24, 10, cream)
for x in range(-12, 13, 4):
    block(x, -12.25, 3, 3.15, 0.6, 6, glass)
    for dx in [-1.76, 1.76]:
        roundel(x + dx, -14.2, 0, 0.25, 7.8, cream)
    for j in range(10):
        a, b = math.pi * j / 10, math.pi * (j + 1) / 10
        face(
            [
                (x + r * math.cos(t), -14.23, 5 + r * math.sin(t))
                for t, r in [(a, 1.58), (a, 1.99), (b, 1.99), (b, 1.58)]
            ],
            brass,
        )
block(0, -13, 7.9, 32, 5, 0.56, cream)
for j in range(3):
    block(0, 0, 10 + j * 3, 34 - 9 * j, 29 - 8 * j, 3.6, "544639", 0.51)
dome = ((0, 0.79), (0.31, 1), (0.59, 0.82), (0.84, 0.39), (1, 0.07))
for x in [-15, 15]:
    roundel(x, -11, -2, 2.21, 23, "fff0cf")
    for h in [6, 13, 19.7]:
        roundel(x, -11, h, 2.78, 0.7, "628776")
        roundel(x, -11, h + 0.7, 2.68, 0.38, brass)
    roundel(x, -11, 21, 1.96, 4.1, cream)
    for i in range(8):
        a = i * math.pi / 4
        roundel(x + 1.98 * math.cos(a), -11 + 1.98 * math.sin(a), 21.65, 0.46, 2.5, glass)
    roundel(x, -11, 25, 2.44, 4, "78a29b", dome, 16)
    roundel(x, -11, 28.7, 0.12, 2.34, brass)
roundel(0, 0, 17.8, 0.19, 3.2, brass)
save("Jami")

# A passenger launch with a rising bow, open cockpit and canvas canopy.
# Blender -Y points forward (+Z in game). Keep the origin on the waterline.
def hull_ring(scale, height):
    half = [
        (0, -5.36), (0.24, -5.01), (0.53, -4.58), (0.82, -4.03),
        (1.04, -3.4), (1.16, -2.6), (1.21, -1.35), (1.2, 0.75),
        (1.13, 2.9), (1.04, 3.92), (0.97, 4.19), (0.84, 4.31), (0, 4.36),
    ]
    outline = half + [(-x, y) for x, y in reversed(half[1:-1])]
    return [
        (x * scale, y * (0.93 + 0.07 * scale), height + (0.53 if y < 0 else 0.2) * (y / 5.36) ** 4)
        for x, y in outline
    ]


def life_ring(x):
    def section(a):
        return [
            (x + 0.067 * math.sin(b), 1.95 + r * math.cos(a), 0.84 + r * math.sin(a))
            for b in [j * math.tau / 6 for j in range(6)]
            for r in [0.274 + 0.067 * math.cos(b)]
        ]

    for i in range(24):
        a, b = section(i * math.tau / 24), section((i + 1) * math.tau / 24)
        for j in range(6):
            face([a[j - 1], b[j - 1], b[j], a[j]], cream if i % 6 < 2 else "ff5922")


def roof(j, end, h=0):
    t = j / 7
    return (1.29 * t, end * (3.29 - 0.28 * t ** 8), 2.66 - 0.286 * t ** 2 + h)


for tint, name in [("cf3930", "Merah"), ("138a9b", "Biru")]:
    rings = [
        (0.4, -0.48, "253940"), (0.77, -0.13, tint), (0.91, 0.23, cream),
        (0.95, 0.345, tint), (0.99, 0.55, brass), (1, 0.60, dark),
        (1.015, 0.665, cream), (0.91, 0.665, wood), (0.80, 0.27, wood),
    ]
    previous = None
    for scale, height, color in rings:
        ring = hull_ring(scale, height)
        if previous:
            for i in range(len(ring)):
                face([previous[i - 1], previous[i], ring[i], ring[i - 1]], paint_color)
        else:
            face(ring[::-1], color)
        previous, paint_color = ring, color
    face(ring, wood)
    # Raised foredeck and a short aft deck. Each plank follows the sheer.
    rim = hull_ring(0.92, 0.66)
    for i in [0, 1, 2, 3, 9, 10, 11]:
        strip = [rim[i], rim[i + 1], rim[-i - 1], rim[-i]]
        if i == 0:
            strip.pop()
        if i == 11:
            strip.pop(2)
        face(strip, "d29659" if i % 2 else "bd7741")
    roundel(0, -4.55, 0.91, 0.066, 0.19, dark, [(0, 1), (0.7, 1), (0.8, 1.65), (1, 1.65)])
    for y in [-2.6, -1.3, 0, 1.3, 2.6]:
        for x in [-0.72, 0.72]:
            block(x, y, 0.53, 0.095, 0.33, 0.43, dark)
        for j in [-1, 0, 1]:
            block(0, y + j * 0.16, 0.75, 1.94, 0.147, 0.085, "e3ad6b" if j else "c38854")
        for x in [-0.85, 0.85]:
            block(x, y + 0.19, 0.96, 0.054, 0.056, 0.48, dark)
        block(0, y + 0.19, 1.105, 1.85, 0.075, 0.21, cream)
    for side in [-1, 1]:
        for y in [-2.8, -0.85, 0.85, 2.8]:
            roundel(side * 1.04, y, 0.57, 0.036, 1.89, "b7c3ba", n=8)
            roundel(side * 1.04, y, 0.65, 0.054, 0.14, dark, n=8)
            roundel(side * 1.04, y, 2.39, 0.049, 0.07, dark, n=8)
        life_ring(side * 1.19)
    # Arched roof with rounded corners, a light valance and narrow edge piping.
    for i in range(-7, 7):
        face([roof(i, -1), roof(i + 1, -1), roof(i + 1, 1), roof(i, 1)],
             cream if i in [-6, 5] else tint)
        for end in [-1, 1]:
            face([roof(i, end), roof(i + 1, end), roof(i + 1, end, -0.085), roof(i, end, -0.085)], cream)
    for side in [-1, 1]:
        for h, color in [(0, tint), (-0.08, cream)]:
            face([roof(side * 7, y, dz) for y, dz in [(-1, h), (1, h), (1, h - 0.08), (-1, h - 0.08)]], color)
    # Outboard shaft, rounded cowling and accent band.
    roundel(0, 4.57, -0.34, 0.13, 1.02, "283842")
    for low, high, color in [(0.48, 0.82, "31424e"), (0.82, 0.88, red), (0.88, 1.18, "354b5a")]:
        profile = [(low, 1), (high, 1)] if high < 1 else [(low, 1), (1.07, 0.95), (high, 0.69)]
        loft([[(0.32 * r * math.cos(a), 4.56 + 0.425 * r * math.sin(a), h)
               for a in [j * math.tau / 12 for j in range(12)]] for h, r in profile], color)
    save("Kapal" + name, smooth=True)

for j in range(16):
    block(0, -3.75 + j * 0.5, 0.81, 3.6, 0.48, 0.24, wood if j % 3 else "b48057")
for y in [-4, 0]:
    for x in [-1.55, 1.55]:
        roundel(x, y, -3, 0.17, 5.1, dark, n=6)
        roundel(x, y, 2, 0.19, 0.27, cream, n=6)
for x in [-1.55, 1.55]:
    block(x, 0, 1.93, 0.17, 8, 0.15, wood)
save("Dermaga")

# Patenggang. The origin is the entrance at the level of the paved terrace.
# Blender -Y runs along world +X. Keep the landward end open.
for j in range(112):
    block(0, -0.25 - j * 0.5, -0.1, 3.6, 0.485, 0.2, ("a8724b", "b48057", wood, "a16b43")[j % 4])
for x in [-1.55, 1.55]:
    block(x, -28, -0.29, 0.21, 56, 0.23, dark)
    for j in range(15):
        roundel(x, -4 * j, -5, 0.13, 6.13, dark, n=10)
        roundel(x, -4 * j, 1.11, 0.15, 0.12, cream, ((0, 1), (0.7, 1), (1, 0.75)))
    for h in [0.48, 1.02]:
        block(x, -28, h, 0.15, 56, 0.12, wood)
for h in [0.48, 1.02]:
    block(0, -56, h, 3.1, 0.15, 0.12, wood)
save("DermagaSitu")

# Balekambang island courtyard, split entrance gate and tiered meru.
block(0, 0, 0.3, 21, 19, 0.6, "998877")
for side in [-1, 1]:
    block(side * 10, 0, 1.2, 0.9, 19, 1.78, "814733")
    block(side * 6, -9, 1.2, 8, 0.83, 1.78, "814733")
    for j in range(8):
        block(
            side * (3.6 - 0.14 * j),
            -9,
            1.05 + j * 0.84,
            3.9 - j * 0.39,
            2.4 - j * 0.19,
            0.86,
            "98452e",
        )
        block(
            side * (3.6 - 0.14 * j),
            -9,
            1.4 + j * 0.84,
            4.14 - j * 0.39,
            2.7 - j * 0.19,
            0.24,
            "554238",
        )
for x, y, tiers in [(0, 3, 5), (-6, -2, 3), (6, -2, 3)]:
    block(x, y, 1.5, 4.68, 4.68, 2.4, "6a4b39")
    block(x, y, 3.8, 2.8, 2.8, 2.2, "c28145")
    for j in range(tiers):
        w = 6.6 - j * 0.88
        block(x, y, 5 + j * 1.67, w, w, 1.72, "312f2b", 0.33)
        block(x, y, 4.1 + j * 1.67, w, w, 0.14, "815333")
    roundel(x, y, 4.37 + tiers * 1.67, 0.26, 1.75, brass, ((0, 1), (1, 0.04)))
save("Pura")

# Fruit stall, awning, crates and a ribbed plastic growing tunnel.
for x in [-3.2, 3.2]:
    for y in [-1.7, 1.7]:
        block(x, y, 0.85, 0.18, 0.18, 4.28, wood)
block(0, 1.55, 1.14, 6.47, 0.18, 3.63, "79472c")
for i in range(12):
    x = (i - 5.5) * 0.64
    tint = red if i % 2 else cream
    block(x, 0, 3.1, 0.64, 5, 0.18, tint)
    block(x, -2.45, 2.86, 0.64, 0.15, 0.44, tint)
for y in [0, -1.4]:
    block(0, y, 0.41, 6.65, 1.21, 1.02, wood)
    for j in range(7):
        x = (j - 3) * 0.91
        block(x, y, 1, 0.88, 0.93, 0.23, "d2a66b")
        for i in range(4):
            roundel(
                x + (i % 2 - 0.5) * 0.38,
                y + (i // 2 - 0.5) * 0.4,
                1.07,
                0.23,
                0.31,
                ["e64234", "abcd48", "df2c32", "ffa343"][j % 4],
                ((0, 0.66), (0.53, 1), (1, 0.56)),
                5,
            )
save("Buah")
for i in range(10):
    a, b = i * math.pi / 10, (i + 1) * math.pi / 10

    def arc(t, y, r):
        return (r * math.cos(t), y, r * math.sin(t) - 0.4)

    face(
        [arc(a, -8, 4), arc(a, 8, 4), arc(b, 8, 4), arc(b, -8, 4)], "c6dcd4" if i % 2 else "e6ecde"
    )
    for y in range(-8, 9, 2):
        face(
            [
                arc(a, y - 0.08, 4.04),
                arc(a, y + 0.08, 4.04),
                arc(b, y + 0.08, 4.04),
                arc(b, y - 0.08, 4.04),
            ],
            "657477",
        )
    for y in [-8, 8]:
        face([arc(a, y, 4), arc(b, y, 4), (0, y, -0.4)], "86a7a0")
for y in [-8.1, 8.1]:
    block(0, y, 1, 2.12, 0.1, 2.7, "506860")
    block(0, y, 2.37, 2.4, 0.2, 0.15, cream)
save("Sungkup")
# Trunk sections in game coordinates (height, x, z, radius). The ridges
# spread into the ground and soften above the roots.
def trunk(profile, sides=16):
    rings = []
    for i, (height, x, z, radius) in enumerate(profile):
        ring = []
        for j in range(sides):
            a = math.tau * j / sides
            ridge = math.cos(4 * a + 0.29 * i) + 0.52 * math.sin(3 * a + 0.51)
            r = radius * (1 + (0.04 + 0.17 * math.exp(-i)) * ridge)
            ring.append((x + r * math.cos(a), -z + r * math.sin(a), height))
        rings.append(ring)
    loft(rings, wood)


# Meet the existing branch forks and leaf crowns without moving the roots.
trunk([
    (-0.31, 0, 0, 0.45), (0.02, 0, 0, 0.35), (0.28, -0.018, 0.01, 0.25),
    (0.7, -0.048, 0.035, 0.213), (1.22, -0.024, 0.04, 0.186),
    (1.8, 0.059, -0.01, 0.165), (2.12, 0.06, -0.04, 0.179),
    (2.59, 0.008, -0.04, 0.145), (3.47, -0.072, 0.09, 0.109), (4.9, -0.17, 0.16, 0.048),
])
save("Batang", smooth=True)

trunk([
    (-0.065, 0, 0, 0.36), (0, 0, 0, 0.264), (0.05, 0.08, 0, 0.197),
    (0.22, 0.32, -0.02, 0.167), (0.43, 0.49, -0.09, 0.151),
    (0.66, 0.46, -0.11, 0.136), (0.89, 0.19, -0.04, 0.12),
    (0.97, 0.05, 0, 0.164), (1.007, 0, 0, 0.128),
], 12)
save("Palem", smooth=True)

trunk([
    (-0.44, 0, 0, 0.34), (0.15, 0, 0, 0.218), (0.59, -0.018, 0, 0.172),
    (2.7, 0.06, 0.025, 0.117), (6.98, 0, 0, 0.032),
], 10)
save("Pinus", smooth=True)

trunk([
    (-0.8, 0, 0, 0.29), (0.05, 0, 0, 0.215), (0.48, 0.04, -0.05, 0.17),
    (1.12, -0.03, -0.09, 0.14), (2.1, -0.18, 0.06, 0.085),
], 10)
for i in range(5):
    x, y = 1.1 * math.cos(i * 2.4), 1.1 * math.sin(i * 2.4)
    h = 1.08 + 0.95 * rng.random()
    roundel(
        x,
        y,
        h,
        1.25,
        1.87,
        ["5b8029", "91a83a", "698f33"][i % 3],
        ((0, 0.41), (0.52, 1), (1, 0.32)),
        6,
    )
    for r in [-0.27, 0.25]:
        roundel(
            x * 1.83 + r,
            y * 1.83,
            h + 0.51,
            0.155,
            0.31,
            "d94225",
            ((0, 0.45), (0.5, 1), (1, 0.61)),
            4,
        )
save("Apel", smooth=True)
# Follow the mapped islands in local metres. Blender +Y is world -Z.
def islet(name, outline, height, seed):
    rand = random.Random(seed)
    points = [Vector((x, -z)) for x, z in outline]
    if sum(a.x * b.y - b.x * a.y for a, b in zip(points[-1:] + points[:-1], points)) < 0:
        points.reverse()
    # Round off the survey corners, keeping a level terrace for the temple.
    for _ in range(2 if len(points) < 12 else 1):
        points = [a.lerp(b, t) for a, b in zip(points[-1:] + points[:-1], points) for t in (0.22, 0.78)]
    points = [
        a.lerp(b, i / count)
        for a, b in zip(points, points[1:] + points[:1])
        for count in [max(1, math.ceil((b - a).length / 2.5))]
        for i in range(count)
    ]
    n = len(points)
    ridges = [rand.uniform(-1, 1) for _ in points]
    rings = []
    for i, p in enumerate(points):
        along = (points[(i + 1) % n] - points[i - 1]).normalized()
        out = Vector((along.y, -along.x))
        wave = 0.62 * ridges[i] + 0.19 * (ridges[i - 1] + ridges[(i + 1) % n])
        layers = []
        for d, h in [(-3.1, height), (-1.5, height - 0.45 + 0.65 * wave),
                     (-0.12, height * (0.64 + 0.32 * wave)), (0.92, 0.85 + 0.67 * wave),
                     (1.76, 0.08 + 0.34 * wave), (3.7, -1.25)]:
            q = p + out * (d + (0 if not layers else wave * 1.68 + rand.uniform(-0.25, 0.25)))
            layers.append((q.x, q.y, h))
        rings.append(layers)
    face([r[0] for r in rings], "768844")
    for i, right in enumerate(rings):
        left = rings[i - 1]
        for j, palette in enumerate([
            ["687c39", "788d44", "849445"], ["657135", "566337", "797143"],
            ["857764", "746954", "8c7a62"], ["594f44", "655e51", "695e50"],
            ["a6926e", "ad9d7b", "bca47e"],
        ]):
            face([left[j], left[j+1], right[j+1], right[j]], rand.choice(palette))
        # Uneven outcrops break up the waterline. Smaller rocks sit just offshore.
        for j in range(2):
            if rand.random() < (0.12 if j == 0 else 0.56):
                continue
            x, y, z = right[3 + j]
            w = rand.uniform(1.06, 2.38) * (1 if not j else 0.58)
            rock = []
            for t, scale in [(-0.87, 1), (0.04, 0.89), (0.73, 0.45)]:
                ring = []
                for k in range(5):
                    a = math.tau * k / 5 + i
                    r = w * scale * rand.uniform(0.84, 1.18)
                    ring.append((x + r * math.cos(a) + 0.36*t, y + r * math.sin(a), z + w*(t + 0.26*math.cos(a))))
                rock.append(ring)
            loft(rock, rand.choice(["706454", "695d4d", "554e44", "867968"]))
    save(name, smooth=True)


touring = Path(__file__).resolve().parents[2] / "src/game/touring"
for spot, _, shape in json.loads((touring / "regions.json").read_text())["coast"]["islets"]:
    islet("Pulau" + str(spot), shape, 3.94, spot)
lake = json.loads((touring / "roads.json").read_text())["island"][:-1]
islet("PulauSitu", [(x - lake[0][0], z - lake[0][1]) for x, z in lake], 2.34, 8354)

# One tuft, repeated with varying height and yaw. The tips bend progressively.
for i in range(26):
    a = 2.4 * i
    x, y = math.cos(a) * rng.uniform(0.04, 0.46), math.sin(a) * rng.uniform(0.04, 0.46)
    bend, h, width = rng.uniform(0.08, 0.19), rng.uniform(0.48, 1), rng.uniform(0.010, 0.018)
    def blade(t, side):
        w = side * width * (1 - t * t)
        return (x + bend*t*t*math.cos(a) - w*math.sin(a),
                y + bend*t*t*math.sin(a) + w*math.cos(a), h*t - 0.145*(1-t))
    for low, high in [(0, 0.37), (0.37, 0.72), (0.72, 1)]:
        strip = [blade(low, -1), blade(low, 1), blade(high, 1)]
        if high < 1:
            strip.append(blade(high, -1))
        face(strip, "ffffff")
        for j, t in enumerate([low, low, high, high][:len(strip)]):
            inks[j - len(strip)] = (0.32 + 0.59*t, 0.44 + 0.56*t, 0.25 + 0.45*t)
save("Rumput", smooth=True)

# Bury the foot of each stone and keep the clear asphalt side of the patch narrow.
for i in range(7):
    x, y = rng.uniform(-0.32, 0.32), rng.uniform(-0.37, 0.37)
    w = 0.032 + 0.073 * rng.random() ** 2
    h = w * rng.uniform(0.48, 0.86)
    roundel(x, y, -h*0.48, w, h, rng.choice(["837a6d", "a7967c", "665e53", "b3a58b"]),
            ((0, 1), (1, 0.53)), 5)
save("Kerikil", smooth=True)

bpy.ops.export_scene.gltf(
    filepath="/tmp/touring-regions.glb",
    export_format="GLB",
    export_vertex_color="ACTIVE",
    export_animations=False,
)
