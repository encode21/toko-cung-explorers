"""Blender -b --factory-startup -P art/world/busway.py -- ~/Downloads /tmp/brt
Source credits and adaptation notes in public/assets/world/{busway,bundaran-hi}.txt.
Compress with gltf-transform meshopt --level high --quantize-position 16.
"""

import sys
from math import acos, asin, cos, sin, tau
from pathlib import Path

import bmesh
import bpy

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).parent))
from venue_landmarks import Mesh, shrub

blue, azure, steel, iron, tactile = "0a639d", "1093d3", "d0d7da", "48515a", "f2c247"


def extract(filename, select):
    """Only retain the needed triangles, in Blender world coordinates."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(inputs / filename))
    groups = {}
    for obj in bpy.context.scene.objects:
        if obj.type != "MESH" or not obj.name.startswith("Object_"):
            continue
        index = int(obj.name.split("_")[1])
        coords = [obj.matrix_world @ v.co for v in obj.data.vertices]
        for face in obj.data.polygons:
            vs = [coords[i] for i in face.vertices]
            key = select(index, vs)
            if key:
                points, faces = groups.setdefault(key, ([], []))
                faces.append(tuple(range(len(points), len(points) + len(vs))))
                points.extend(vs)
    return groups


def reduced(m, source, transform, color, ratio):
    vertices, faces = source
    data = bpy.data.meshes.new("part")
    data.from_pydata([transform(*v) for v in vertices], [], faces)
    bm = bmesh.new()
    bm.from_mesh(data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=0.00025)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges[:], dist=0.0001)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(data)
    bm.free()
    obj = bpy.data.objects.new("part", data)
    bpy.context.scene.collection.objects.link(obj)
    if ratio < 1:
        obj.modifiers.new("Simplify", "DECIMATE").ratio = ratio
    view = obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    m.add([tuple(v.co) for v in view.vertices], [tuple(f.vertices) for f in view.polygons], color)
    bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.meshes.remove(data)


def station_part(index, vs):
    if index in (2, 8, 12, 3) and min(v.z for v in vs) >= 4.0:
        return "canopy"
    if index == 7:
        return "glass"
    if index in (16, 17, 18, 19) and min(v.z for v in vs) > 4:
        return "ribs"


def fit_station(u, v, h):
    # Map the source's longitudinal bays to the platform and its covered staircase.
    if u < 0:
        z = -4.15 + u * 2.15 / 16
    elif u <= 40.5:
        z = -4.15 + u * 10.45 / 40.5
    else:
        z = 6.3 + (u - 40.5) * 6 / 16.77
    return (4 - v) * 0.33, 0.64 + (h - 1) * 0.92 + max(0, z - 6.3) * 5.06 / 8.5, z


def landmark_part(index, vs):
    if not (34 <= index <= 44) or not all(14 <= v.x <= 22 and -326 <= v.y <= -321 for v in vs):
        return None
    return "figures" if min(v.z for v in vs) > 50.6 else "pier"


def circle(m, profile, color, start=0, end=tau, segments=None):
    n = segments or (48 if m.low else 112)
    angles = [start + (end - start) * i / n for i in range(n + 1)]
    m.loft([[(r * cos(a), h, r * sin(a)) for r, h in profile] for a in angles], color, cap=False)


def verges(m):
    # Sweep the two sidewalk edges into each of the four existing street mouths.
    for sx in (-1, 1):
        for sz in (-1, 1):

            def edge(radius, h, i, sx=sx, sz=sz):
                start = asin(((12.4 if sz < 0 else 8.4) if sx > 0 else 3.2) / radius)
                end = acos((12.4 if sx < 0 and sz > 0 else 9.6) / radius)
                a = start + (end - start) * i / 24
                return (sx * radius * cos(a), h, sz * radius * sin(a))

            def paving(profile, color, indices):
                m.loft([[edge(r, h, i) for r, h in profile] for i in indices], color, cap=False)

            paving([(22.5, -0.03), (22.5, 0.084), (25.5, 0.084), (25.5, -0.03)], "b6a994", range(25))
            paving([(23.26, 0.084), (23.26, 0.091), (23.51, 0.091), (23.51, 0.084)], "f2c656", range(25))
            for i in range(24):
                paving(
                    [(22.45, 0.04), (22.45, 0.15), (22.62, 0.15), (22.62, 0.084)],
                    "efece6" if i % 2 else "343639",
                    [i, i + 1],
                )
            if m.low:
                continue
            for i in (6, 12, 18):
                x, _, z = edge(24.93, 0.084, i)
                m.pipe([(x, 0.084, z), (x, 0.5, z)], 0.42, "998e7e")
                shrub(m, x, 0.46, z, 0.59)
            for i in (2, 22):
                x, _, z = edge(24.92, 0.084, i)
                m.pipe([(x, 0.084, z), (x, 0.84, z), (x, 4.2, z)], [0.143, 0.094, 0.068], "465057")
                m.pipe([(x, 4.2, z), (x, 4.3, z)], [0.23, 0.34], "354051")
                m.pipe([(x, 4.07, z), (x, 4.19, z)], 0.22, "ffede0")


def monument(m):
    verges(m)
    # Pool coping, patterned pedestrian apron and central platform.
    for h, r, tint in [
        (0.18, 11.5, "d2c2ad"),
        (0.29, 10.32, "776956"),
        (0.4, 9.64, "e7daca"),
        (0.42, 9.12, "327d88"),
        (0.63, 3.2, "b0a493"),
        (0.85, 2.86, "e7d6b5"),
        (1.08, 2.52, "615446"),
    ]:
        m.pipe([(0, 0.04, 0), (0, h, 0)], r, tint, 96)
    circle(m, [(9.03, 0.42), (9.03, 0.59), (9.4, 0.59), (9.4, 0.4)], "fff1d5")
    circle(m, [(3.18, 0.55), (3.18, 0.62), (3.26, 0.62), (3.26, 0.43)], "b39054")
    for i in range(64):
        circle(
            m,
            [(11.53, 0.045), (11.53, 0.26), (11.24, 0.26), (11.24, 0.17)],
            "f1ece3" if i % 2 else "343639",
            i * tau / 64,
            (i + 1) * tau / 64,
            2,
        )

    def pier(x, y, z):
        return (x - 17.865) * 0.48, 1.06 + (z - 18.42) * 0.42, (-y - 323.595) * 0.48

    def statue(x, y, z):
        return (x - 17.865) * 0.78, 14.55 + (z - 50.65) * 0.78, (-y - 323.595) * 0.78

    reduced(m, hi["pier"], pier, "c4aa85", 1)
    reduced(m, hi["figures"], statue, "664d37", 0.052 if m.low else 0.23)
    m.block(0, 14.51, 0, 3.64, 0.26, 1.59, "8a6e52", 0.06)
    for s in [-1, 1]:
        m.block(s * 1.4, 1.26, 0, 0.98, 0.38, 1.72, "ac8a59", 0.03)
    if m.low:
        return
    for i in range(48):
        a = i * tau / 48
        circle(
            m,
            [(9.73, 0.291), (10.23, 0.291), (10.23, 0.34), (9.73, 0.34)],
            "738349" if i % 2 else "466447",
            a,
            a + tau / 48 - 0.014,
            4,
        )
        circle(m, [(10.35, 0.18), (11.23, 0.18), (11.23, 0.19), (10.35, 0.19)], "958775", a, a + 0.004, 1)
        if i % 3 == 0:
            x, z = 9.99 * cos(a), 9.99 * sin(a)
            m.pipe([(x, 0.33, z), (x, 0.47, z)], 0.18, "434039")
            m.pipe([(x, 0.47, z), (x, 0.54, z)], 0.16, "ffdc88")
    for s in [-1, 1]:
        m.block(0, 1.61, s * 0.83, 3.54, 0.72, 0.08, "504637", 0.025)
    # Small individual nozzles feeding the concentric spray.
    for i in range(32):
        a = i * tau / 32
        x, z = 8.45 * cos(a), 8.45 * sin(a)
        m.pipe([(x, 0.42, z), (x, 0.51, z)], 0.103, "987957")


def footbridge(m):
    # The span crosses both carriageways. Each outer flight leaves space behind the kerb.
    b = m.block
    pearl = "e2e9ee"
    b(-1.35, 5.51, 15.90, 27.54, 0.38, 2.2, pearl, 0.06)
    b(-1.35, 5.702, 15.90, 27.36, 0.012, 2.08, "82919d")
    b(-1.35, 5.717, 15.90, 25.7, 0.014, 0.23, tactile)
    for side in (-1, 1):
        extra = 2.7 if side < 0 else 0
        x = side * (11.47 + extra)
        b(x, 0.042, 9.55, 2.12, 0.084, 15.3, "b8ad9e")
        # Flared support on the sidewalk.
        m.pipe(
            [(x, 0.08, 15.9), (x, 1.0, 15.9), (x, 4.5, 15.9), (x, 5.38, 15.9)],
            [0.69, 0.42, 0.39, 0.88],
            pearl,
            12,
        )
        m.loft(
            [
                [(x + dx, h + y, z) for dx, y in [(-0.94, -0.26), (0.94, -0.26), (0.94, 0), (-0.94, 0)]]
                for h, z in [(0.08, 4.0), (5.7, 14.8)]
            ],
            "b1bec8",
        )
        for i in range(0, 32, 4 if m.low else 1):
            t = i / 32
            z = 4 + t * 10.8
            y = 0.08 + 5.62 * t
            if not m.low:
                b(x, y + 0.03, z + 0.17, 1.79, 0.27, 0.34, "87929b")
                b(x, y + 0.17, z + 0.013, 1.78, 0.017, 0.026, "f7d969")
            for q in [-0.89, 0.89]:
                b(x + q, y + 0.51, z, 0.05, 1.07, 0.05, "bac9d4")
        for q in (-0.89, 0.89):
            for height, radius, tint in ((0.14, 0.112, pearl), (1.04, 0.072, pearl), (0.79, 0.032, "91adbf")):
                m.pipe([(x + q, 0.08 + height, 4), (x + q, 5.7 + height, 14.8)], radius, tint, 6)
        for z, start, end in [(17, 0, 12.34), (14.81, 1.12, 10.56)]:
            end += extra
            mid = side * (start + end) / 2
            for h in [0.14, 0.76, 1.05]:
                b(mid, 5.7 + h, z, end - start, 0.09, 0.10, pearl)
            n = 6 if m.low else 28
            for i in range(n + 1):
                b(side * (start + (end - start) * i / n), 6.24, z, 0.045, 1.06, 0.05, "bbccd5")
        b(side * (12.36 + extra), 6.25, 15.9, 0.09, 1.1, 2.2, pearl)
    # Undulating white fins around the span, with a clear opening at the station stairs.
    for i in range(-18, 15):
        x = i * 0.72
        sweep = 0.55 * sin(x * 0.69)
        a = (x, 5.39, 14.72)
        b1 = (x, 8.68 + sweep * 0.52, 14.39 - sweep)
        b2 = (x, 8.68 - sweep * 0.52, 17.41 - sweep)
        c = (x, 5.39, 17.08)
        m.pipe(([a] if abs(i) > 2 else []) + [b1, b2, c], 0.11, pearl, 6)
        if not m.low:
            m.pipe([c, (x, 5.19, 15.9), a], 0.105, steel, 6)


def station(m):
    footbridge(m)
    # Centreline along Z. Both long sides have two openings aligned with the bus doors.
    b = m.block
    b(0, 0.31, 0, 3, 0.62, 12.6, "82878a", 0.04)
    b(0, 0.608, 0, 3, 0.064, 12.6, "535353")
    reduced(m, halte["canopy"], fit_station, "f3f5f6", 0.13 if m.low else 0.8)
    reduced(m, halte["glass"], fit_station, "357487", 1)
    if not m.low:
        reduced(m, halte["ribs"], fit_station, "8b9fa7", 0.15)
    b(0, 3.61, 1.075, 3.08, 0.12, 10.45, "e8edef")
    b(0, 3.78, 1.075, 3.1, 0.23, 10.45, "87999c")
    b(0, 0.64, -5.2, 2.52, 0.1, 2.16, "37596a")
    b(0, 1.94, -4.17, 2.62, 2.6, 0.08, "476673")
    b(0, 1.14, -4.12, 2.6, 0.13, 0.09, azure)
    # Complete the glazed rear bay beneath the imported curved canopy.
    b(0, 2.43, -6.15, 2.7, 1.85, 0.09, "39718b")
    b(0, 3.55, -5.13, 2.91, 0.17, 2.23, "ced7dc")
    b(0, 3.31, -6.17, 2.92, 0.5, 0.12, blue)
    if not m.low:
        for x in (-0.73, 0, 0.73):
            b(x, 2.32, -6.215, 0.045, 1.64, 0.055, steel)
    for side in (-1, 1):
        b(side * 1.38, 2.4, -5.13, 0.07, 1.94, 2.09, "39718b")
        if not m.low:
            m.pipe([(side * 1.071, 3.67, 6.28), (side * 1.071, 7.29, 12.34)], 0.06, steel)
        for z in (7.55, 11.25):
            b(side * 1.075, 2.18 + 5.06 * (z - 6.3) / 8.5, z, 0.09, 3.17, 0.09, "bfcbd2")
    # Continuous centre flight from the bus platform to the bridge.
    m.loft(
        [
            [(-1.14, y - 0.14, z), (1.14, y - 0.14, z), (1.14, y, z), (-1.14, y, z)]
            for y, z in [(0.64, 6.3), (5.7, 14.8)]
        ],
        "747778",
    )
    if not m.low:
        for i in range(28):
            b(
                0,
                0.64 + (i + 1) * 5.06 / 28 - 0.105,
                6.3 + (i + 0.5) * 8.5 / 28,
                2.10,
                0.21,
                8.5 / 28,
                "83919a",
            )
            b(0, 0.64 + (i + 1) * 5.06 / 28 + 0.008, 6.3 + (i + 0.05) * 8.5 / 28, 2.1, 0.014, 0.03, "ecd986")
    for s in [-1, 1]:
        x = s * 1.405
        b(s * 0.99, 0.65, 0, 0.28, 0.02, 12.39, tactile)
        b(x, 0.46, 0, 0.15, 0.29, 12.61, blue)
        b(x, 3.45, 0, 0.15, 0.2, 12.55, "c3d2db")
        for z in [-6.16, -4.05, -2.08, -0.17, 1.71, 3.74, 5.62, 6.16]:
            b(x, 2.04, z, 0.135, 2.84, 0.145, blue, 0.017)
            if not m.low:
                b(x, 1.02, z, 0.185, 0.75, 0.19, azure)
        for start, end in [(-6.23, -0.17), (1.71, 3.74), (5.62, 6.23)]:
            mid = (start + end) / 2
            b(x, 0.81, mid, 0.125, 0.34, end - start, blue)
            b(x, 1.04, mid, 0.14, 0.07, end - start, azure)
            b(x, 1.53, mid, 0.11, 0.06, end - start, steel)
            if not m.low:
                for y in (1.22, 1.37, 2.81, 2.96, 3.11, 3.26):
                    b(x, y, mid, 0.07, 0.045, end - start, "a6b5bd")
        for z in [0.765, 4.67]:
            b(x, 3.1, z, 0.13, 0.49, 1.78, blue)
            b(x, 2.81, z, 0.15, 0.075, 1.78, tactile)
        for h in [0.08, 0.94]:
            m.pipe([(s * 1.08, h + 0.64, 6.28), (s * 1.08, h + 5.7, 14.8)], 0.036, steel, 6)
        for i in range(0, 25, 4 if m.low else 1):
            b(s * 1.08, 1.11 + i * 5.06 / 24, 6.3 + i * 8.5 / 24, 0.04, 0.96, 0.04, steel)
        if not m.low:
            for i in range(3):
                b(s * 1.55, 3.7 + i * 0.064, 1.075, 0.055, 0.026, 10.45, "4c565a")
            for z in [-5.5, -3.1, -0.5, 2.1, 4.7]:
                b(s * 0.73, 3.52, z, 0.16, 0.055, 1.7, "fffbe1")
            b(s * 0.94, 1.1, -3, 0.45, 0.12, 2.15, "718c9e", 0.04)
            b(s * 1.15, 1.39, -3, 0.095, 0.53, 2.15, "5183a5")
            for z in [-5.27, -3.77, -2.27]:
                b(s * 0.94, 0.86, z, 0.29, 0.44, 0.115, iron)
    b(0, 1.49, -6.15, 2.7, 0.06, 0.13, steel)
    b(0, 0.87, -6.15, 2.7, 0.45, 0.12, blue)
    if not m.low:
        for i in range(25):
            b(0, 0.644, i * 0.5 - 6, 0.8, 0.008, 0.018, "737371")
        for z in (-4.1, 6.12):
            b(0, 3.24, z, 2.82, 0.52, 0.1, blue)


inputs = Path(sys.argv[-2])
out = Path(sys.argv[-1])
out.mkdir(parents=True, exist_ok=True)
hi = extract("bundaran_halte.glb", landmark_part)
halte = extract("halte_trans_jakarta.glb", station_part)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
for asset, build in [("bundaran-hi", monument), ("busway", station)]:
    for low in (True, False):
        mesh = Mesh(low)
        build(mesh)
        obj = mesh.export(asset + ("-lite" if low else ""), out)
        obj.hide_set(low)
        obj.hide_render = low
        if asset == "busway":
            obj.location.x = 27
for area in bpy.context.screen.areas:
    if area.type == "VIEW_3D":
        area.spaces.active.region_3d.view_distance = 38
        area.spaces.active.region_3d.view_location = (4, 0, 6)
        area.spaces.active.shading.color_type = "VERTEX"
bpy.ops.wm.save_as_mainfile(filepath=str(Path(__file__).with_name("Busway.blend")), compress=True)
