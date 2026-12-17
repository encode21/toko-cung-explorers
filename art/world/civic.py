"""Blender -b --factory-startup -P art/world/civic.py -- /tmp/civic
Compress exports with gltf-transform meshopt --level high --quantize-position 16.
"""

import sys
from math import cos, pi, sin, tau
from pathlib import Path

import bpy

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).parent))
from venue_landmarks import Mesh, shrub

stone, ashlar, cream = "b29c85", "d5c4a9", "f2e7cd"
iron, roof, brass = "839198", "47525b", "d5ad60"
glass, wood, shade = "293e4c", "693b25", "373638"


def circle(m, x, y, z, radius, color, tube=0, n=24):
    points = [(x + radius * cos(tau * i / n), y + radius * sin(tau * i / n), z) for i in range(n)]
    if tube:
        m.pipe(points + [points[0]], tube, color, 5)
    else:
        m.add(points, [range(n)], color)


def lancet(m, x, y, z, r, h, color, rim):
    # Two intersecting circular arcs meet at the apex.
    n = 3 if m.low else 7
    top = [
        (x + s * r * (2 * cos(pi * i / (3 * n)) - 1), y + h + 2 * r * sin(pi * i / (3 * n)), z)
        for s in (1, -1)
        for i in (range(n + 1) if s > 0 else range(n - 1, -1, -1))
    ]
    points = [(x + r, y, z)] + top + [(x - r, y, z)]
    m.add(points, [range(len(points))], color)
    if not m.low:
        m.pipe(points, rim, cream, 5)


def cross(m, x, y, z, size):
    m.block(x, y, z, 0.1 * size, 1.85 * size, 0.12 * size, brass)
    m.block(x, y + 0.29 * size, z, 1.12 * size, 0.1 * size, 0.12 * size, brass)


def lattice(m, x, y, z, r, height, n, levels):
    def at(i, j):
        a = tau * (i + 0.5) / n
        w = r * (1 - 0.96 * j / levels)
        return (x + w * sin(a), y + height * j / levels, z + w * cos(a))

    if m.low:
        m.loft([[at(i, j) for i in range(n)] for j in (0, levels)], iron)
        return
    for i in range(n):
        m.pipe([at(i, 0), at(i, levels)], [0.105, 0.037], "d4d8d3", 5)
        for j in range(levels):
            m.pipe([at(i, j), at(i + 1, j)], 0.058, "ced0c8", 4)
            for t in (0, 1):
                m.pipe([at(i + t, j), at(i + 1 - t, j + 1)], 0.038, iron, 4)


def garden(m, x, z, length):
    m.block(x, 0.19, z, length, 0.38, 1.5, "a59a86", 0.045)
    m.block(x, 0.43, z, length - 0.16, 0.22, 1.35, "597049", 0.05)
    if not m.low:
        for i in range(int(length)):
            shrub(m, x - length / 2 + 0.5 + i, 0.5, z, 0.53)


def cathedral(m):
    b = m.block
    # Side aisles and high central nave, with lead-covered ridges.
    b(0, 5.6, -0.25, 9, 11.2, 21.5, stone)
    b(0, 3.35, -2.3, 13, 6.7, 17.4, ashlar)
    m.loft([[(x, y, z) for x, y in [(-4.72, 11), (4.72, 11), (0, 15.96)]] for z in (-11.26, 10.68)], roof)
    m.add([(-4.64, 11, 10.7), (4.64, 11, 10.7), (0, 16, 10.7)], [(0, 1, 2)], stone)
    cross(m, 0, 16.64, 10.75, 1.1)
    for side in (-1, 1):
        x = 5.5 * side
        b(x, 7.6, 8.7, 3.8, 15.2, 4.6, ashlar, 0.09)
        b(x, 15.32, 8.7, 4.25, 0.42, 4.95, cream, 0.07)
        lattice(m, x, 15.5, 8.7, 2.24, 13.8, 8, 8)
        cross(m, x, 29.94, 8.7, 0.97)
        b(side * 5.5, 6.84, -2.3, 2.6, 0.32, 17.9, cream)
        m.loft(
            [[(side * u, y, z) for u, y in [(4.5, 6.99), (6.87, 6.99), (4.5, 8.12)]] for z in (-11.2, 6.5)],
            roof,
        )
        for y in (0.46, 5.55, 10.52, 14.68):
            b(x, y, 8.7, 4.08, 0.32, 4.82, cream, 0.065)
        for u in (-1, 1):
            for y, h in [(1, 3.15), (6.35, 2.52), (11.21, 2.26)]:
                lancet(m, x + u * 0.57, y, 11.05, 0.424, h, glass, 0.072)
                if not m.low:
                    b(x + u * 0.57, y + h / 2, 11.1, 0.056, h, 0.11, ashlar)
                    b(side * 7.415, y + h / 2, 8.7 + u * 0.65, 0.08, h, 0.85, glass)
            if not m.low:
                for z in (6.68, 10.87):
                    b(x + u * 1.66, 7.6, z, 0.53, 15.2, 0.68, cream, 0.06)
                    m.pipe(
                        [(x + u * 1.66, 15.5, z), (x + u * 1.66, 16, z), (x + u * 1.66, 18.15, z)],
                        [0.35, 0.35, 0.018],
                        cream,
                        6,
                    )
        for i in range(5):
            z = -9.33 + i * 3.45
            b(side * 6.51, 3.55, z, 0.12, 4.46, 1.8, glass)
            b(side * 4.51, 9.55, z, 0.11, 2.12, 1.54, glass)
            if not m.low:
                b(side * 6.63, 3.48, z - 1.6, 0.8, 6.96, 0.52, cream, 0.08)
                b(side * 6.6, 3.56, z, 0.12, 4.47, 0.1, cream)
                b(side * 4.62, 9.54, z, 0.13, 2.15, 0.08, cream)
                m.pipe([(side * 4.53, 10.45, z - 1.6), (side * 6.65, 7.04, z - 1.6)], 0.235, ashlar, 4)
        if not m.low:
            m.pipe([(0, 16.04, 10.77), (side * 4.7, 11.02, 10.77)], 0.17, cream, 6)
            for j in range(17):
                z = -11.15 + 1.35 * j
                m.pipe([(0, 16, z), (side * 4.7, 11.06, z)], 0.044, "809198", 4)
            for j in range(7):
                b(side * (0.23 + 0.45 * j), 12.44 - 0.14 * j, 10.74, 0.19, 1.96 - 0.26 * j, 0.17, cream)
        garden(m, side * 8.95, 12.85, 5)
    for i in range(3) if not m.low else [2]:
        lancet(m, 0, 0.06, 10.64 + i * 0.16, 2.88 - i * 0.42, 3.1, [shade, stone, wood][i], 0.174)
    circle(m, 0, 9.05, 10.71, 2.4, glass)
    if m.low:
        return
    for j in range(12):
        u, v = sin(tau * j / 12), cos(tau * j / 12)
        x, y = 1.74 * u, 9.05 + 1.74 * v
        circle(m, x, y, 10.76, 0.425, ("b4493f", "4285aa", "d9ab56")[j % 3], n=12)
        circle(m, x, y, 10.8, 0.425, cream, 0.049, 12)
        m.pipe([(0.4 * u, 9.05 + 0.4 * v, 10.84), (1.31 * u, 9.05 + 1.31 * v, 10.84)], 0.05, ashlar, 5)
    for r, t in [(2.43, 0.135), (2.23, 0.065), (0.65, 0.08)]:
        circle(m, 0, 9.05, 10.83, r, cream, t, 40)
    circle(m, 0, 9.05, 10.82, 0.45, "c79647")
    for x in [-1.84, -1, -0.08, 0.08, 1, 1.84]:
        b(x, 1.52, 11.02, 0.07, 2.94, 0.11, "ab7441")
    for y in (0.24, 1.43, 2.88):
        b(0, y, 11.02, 3.74, 0.09, 0.12, "a97a51")
    b(0, 3.37, 11.06, 3.91, 0.55, 0.14, "392d28", 0.05)
    m.label("GEREJA KATEDRAL", 3.37, 11.15, 3.56, "ffe6ac")


def dome(m, x, y, z, r):
    n = 14 if m.low else 48
    rows = 5 if m.low else 14
    m.pipe([(x, y - 0.96, z), (x, y, z)], r * 1.02, "c2b9a4", n)

    def at(i, j, extra=0):
        a, t = tau * i / n, 1.566 * j / rows
        return (
            x + (r + extra) * cos(t) * sin(a),
            y + (r + extra) * sin(t),
            z + (r + extra) * cos(t) * cos(a),
        )

    m.loft(
        [[at(i, j) for i in range(n)] for j in range(rows + 1)],
        "f1f2ee",
        [0.83 + 0.25 * sin(1.57 * j / rows) for j in range(rows + 1)],
    )
    if not m.low:
        for i in range(0, n, 2):
            m.pipe([at(i, j, 0.014) for j in range(rows + 1)], 0.026, "c1cbcd", 4)
    m.pipe([(x, y + r - 0.08, z), (x, y + r + 0.99, z)], [0.09, 0.035], brass)
    if r > 3:
        m.pipe(
            [
                (x + 0.44 * cos(0.79 + 4.7 * i / 22), y + r + 1.35 + 0.44 * sin(0.79 + 4.7 * i / 22), z)
                for i in range(23)
            ],
            [0.013 + 0.083 * sin(pi * i / 22) for i in range(23)],
            brass,
        )


def mosque(m):
    b = m.block
    b(0, -0.08, 0, 22, 0.24, 24, "bfad93")
    b(0, 6.36, -3.1, 18.5, 12.64, 14.6, "385450")
    for y in [2.84, 5.26, 7.68, 10.1, 12.52]:
        b(0, y, -3.1, 19.59, 0.32, 15.52, "f3eddf", 0.05)
    b(0, 12.87, -3.1, 19.83, 0.36, 15.74, cream, 0.08)
    for side in (-1, 1):
        for i in range(-8, 9, 2 if m.low else 1):
            b(i * 1.16, 6.48, -3.1 + side * 7.59, 0.34, 12.9, 0.62, "e6dec9", 0.04)
            if not m.low:
                for y in [3.06, 5.48, 7.9, 10.32]:
                    b(i * 1.16, y, -3.1 + side * 7.72, 1.15, 0.09, 0.08, brass)
        for i in range(-6, 7, 2 if m.low else 1):
            b(side * 9.56, 6.48, -3.1 + i * 1.18, 0.61, 12.9, 0.32, cream, 0.04)
        b(side * 8.75, 4.16, 8.05, 3.49, 0.38, 7.86, cream, 0.06)
        for z in (5.3, 8.35, 11.4):
            for x in (7.47, 10.1):
                b(side * x, 2.02, z, 0.41, 4.03, 0.41, "ebe6d7", 0.06)
        b(side * 3.17, 2.28, 7.05, 0.53, 4.56, 0.53, cream, 0.07)
        garden(m, side * 10.57, 13.78, 6.25)
    b(0, 4.64, 6, 7.74, 0.58, 3.98, cream, 0.1)
    b(0, 1.76, 4.58, 5.51, 3.43, 0.18, "1c3932")
    dome(m, 0, 14, -3.1, 6.6)
    dome(m, 0, 5.6, 6, 1.91)
    # Tapered fluted shaft, glazed gallery and an open steel crown.
    x, z = -9, 8.6
    m.pipe([(x, 0.04, z), (x, 0.9, z), (x, 1.32, z), (x, 21.2, z)], [1.24, 1.24, 0.91, 0.66], "e3dfd6", 20)
    m.pipe([(x, 20.75, z), (x, 21.18, z), (x, 21.4, z)], [0.7, 1.24, 1.24], cream, 20)
    m.pipe([(x, 21.4, z), (x, 23.5, z)], 0.79, glass, 16)
    m.pipe([(x, 23.5, z), (x, 23.77, z)], 1.14, cream, 20)
    lattice(m, x, 23.77, z, 0.88, 6.7, 6, 5)
    if m.low:
        return
    for i in range(12):
        u, v = sin(tau * i / 12), cos(tau * i / 12)
        for y, h, r, R in [(1.3, 19.55, 0.9, 0.68), (21.4, 2.1, 0.96, 0.96)]:
            m.pipe([(x + r * u, y, z + r * v), (x + R * u, y + h, z + R * v)], 0.067, "fff6df", 5)
    for x in [-2.62, -1.34, 0, 1.34, 2.62]:
        b(x, 1.8, 4.71, 0.09, 3.52, 0.14, brass)
    for i in range(-6, 7):
        b(i, 0.049, 8.36, 0.019, 0.017, 7.22, "958777")
    for i in range(8):
        b(0, 0.049, 4.95 + i, 13, 0.018, 0.019, "958777")
    b(0, 4.63, 8.02, 7.13, 0.8, 0.14, "1a4639", 0.04)
    m.label("MASJID ISTIQLAL", 4.63, 8.11, 5.94, "fff0b3")


def city_hall(m):
    b = m.block
    b(0, 4, 0, 22, 8, 14, "c4ad96", 0.1)
    b(0, 16, -1, 16, 16, 11, "d2ccbc", 0.09)
    b(0, 25, -1, 8, 2, 11, cream, 0.08)
    for x, y, z, w, d in [(0, 26, -1, 9, 12), (-8, 10.8, 3.6, 5.24, 5.24), (8, 10.8, 3.6, 5.24, 5.24)]:
        if x:
            b(x, 9.4, z, 4.2, 2.8, 4.2, ashlar, 0.08)
            b(x, 9.38, 5.75, 3, 1.69, 0.12, glass)
        m.loft(
            [
                [(x + u * w * r, y + h, z + v * d * r) for u, v in [(1, 1), (1, -1), (-1, -1), (-1, 1)]]
                for r, h in [(0.5, 0), (0.5, 0.21), (0.22, 1.31), (0.21, 1.59), (0.02, 2.25)]
            ],
            "8c4a38",
        )
    b(0, 6.2, 7.62, 22.7, 0.6, 3.8, "ad937d", 0.09)
    for i in range(6):
        y = 9.56 + i * 2.54
        b(0, y + 1.12, -1, 16.56, 0.22, 11.56, cream, 0.045)
        for side in (-1, 1):
            b(0, y, -1 + side * 5.54, 14.62, 1.67, 0.12, "416060")
            b(8.04 * side, y, -1, 0.12, 1.67, 9.82, "416060")
            if not m.low:
                for j in range(-5, 6):
                    b(j * 1.41, y, -1 + side * 5.65, 0.17 if j % 2 else 0.42, 1.87, 0.24, cream)
                for j in range(-3, 4):
                    b(8.13 * side, y, -1 + j * 1.5, 0.22, 1.85, 0.18, cream)
    for x in [-8, -4, 4, 8]:
        b(x, 3, 8.1, 0.56, 6, 1.8, cream, 0.08)
    for side in (-1, 1):
        garden(m, side * 9, 11, 3.2)
        for z in [-4, 0, 4]:
            for y in [1.9, 4.53]:
                b(side * 11.02, y, z, 0.16, 1.8, 2.8, glass)
    b(0, 1.88, 7.08, 4.2, 3.76, 0.19, "233837")
    if m.low:
        return
    for x in [-9.45, -6, -2, 2, 6, 9.45]:
        for y in [1.92, 4.51]:
            b(x, y, 7.12, 2.6, 1.67, 0.2, glass)
            b(x, y, 7.24, 0.09, 1.7, 0.14, cream)
            b(x, y - 0.89, 7.19, 2.8, 0.12, 0.44, cream)
    b(0, 7.22, 7.12, 14, 1.46, 0.24, "665646", 0.08)
    m.label("KANTOR WALI KOTA", 7.22, 7.29, 11.6, "ffe5a1")
    for x in [-1.42, 0, 1.42]:
        b(x, 1.91, 7.27, 0.084, 3.82, 0.13, brass)
    m.pipe([(5.5, 0, 11), (5.5, 8.49, 11)], 0.064, "b3b6b0", 8)
    for y, color in [(7.9, "cf3432"), (7.32, "f6f3ed")]:
        points = [
            (5.5 - i * 0.22, y + h, 11 + 0.13 * sin(i * 0.98)) for i in range(10) for h in (-0.29, 0.29)
        ]
        m.add(points, [(i, i + 2, i + 3, i + 1) for i in range(0, 18, 2)], color)


bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
out = Path(sys.argv[-1])
out.mkdir(parents=True, exist_ok=True)
for name, build, x, z, angle in [
    ("istiqlal", mosque, 6, -1496, pi / 2),
    ("katedral", cathedral, 51, -1502, -pi / 2),
    ("wali-kota", city_hall, 18, -1441.25, pi),
]:
    for low in (True, False):
        model = Mesh(low)
        build(model)
        obj = model.export(name + ("-lite" if low else ""), out)
        obj.location = (x - 28, -z - 1480, 0)
        obj.rotation_euler.z = angle
        obj.hide_set(low)
        obj.hide_render = low
for area in bpy.context.screen.areas:
    if area.type == "VIEW_3D":
        area.spaces.active.region_3d.view_distance = 105
        area.spaces.active.shading.color_type = "VERTEX"
bpy.ops.wm.save_as_mainfile(filepath=str(Path(__file__).with_name("Civic.blend")), compress=True)
