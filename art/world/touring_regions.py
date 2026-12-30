"""blender -b --factory-startup -P art/world/touring_regions.py
Then npm run optimize-glb -- /tmp/touring-regions.glb public/assets/touring/daerah.glb.
One vertex-coloured mesh per instanced prop. Front faces local -Y."""

import bpy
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


def save(name):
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

# Launch with flared bows and an awning, plus a planked jetty section.
for tint, name in [("ba3d30", "Merah"), ("168f9e", "Biru")]:
    for z, r, h, c in [
        (-0.38, 0.72, 0.67, tint),
        (0.26, 0.94, 0.14, cream),
        (0.4, 1, 0.14, tint),
        (0.54, 1, 0.08, brass),
    ]:
        loft(
            [
                [
                    (x * k, y, z + dz + 0.27 * (abs(y) / 5) ** 4)
                    for x, y in [
                        (-1, -4),
                        (0, -5.4),
                        (1, -4),
                        (1.21, -2),
                        (1.12, 3),
                        (0.92, 4.38),
                        (-0.92, 4.38),
                        (-1.12, 3),
                        (-1.21, -2),
                    ]
                ]
                for k, dz in [(r, 0), (r + 0.07, h)]
            ],
            c,
        )
    block(0, 0.15, 0.67, 1.92, 7.1, 0.13, wood)
    for y in [-2.6, -1.3, 0, 1.3, 2.6]:
        block(0, y, 0.89, 2.02, 0.44, 0.21, cream)
        for x in [-0.97, 0.97]:
            block(x, y, 1.5, 0.065, 0.067, 1.9, dark)
    for x in [-0.65, 0.65]:
        block(x, 0, 2.44, 1.32, 6.43, 0.18, tint)
        block(x, 0, 2.27, 1.34, 6.41, 0.14, cream)
    block(0, 4.48, 0.66, 0.63, 0.7, 1.05, "232c35")
    save("Kapal" + name)
for j in range(16):
    block(0, -3.75 + j * 0.5, 0.81, 3.6, 0.48, 0.24, wood if j % 3 else "b48057")
for y in [-4, 0]:
    for x in [-1.55, 1.55]:
        roundel(x, y, -3, 0.17, 5.1, dark, n=6)
        roundel(x, y, 2, 0.19, 0.27, cream, n=6)
for x in [-1.55, 1.55]:
    block(x, 0, 1.93, 0.17, 8, 0.15, wood)
save("Dermaga")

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
roundel(0, 0, -0.8, 0.19, 2.9, wood, ((0, 1), (1, 0.59)), 5)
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
save("Apel")
bpy.ops.export_scene.gltf(
    filepath="/tmp/touring-regions.glb",
    export_format="GLB",
    export_vertex_color="ACTIVE",
    export_animations=False,
)
