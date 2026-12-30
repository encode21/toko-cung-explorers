"""Run python3 art/world/touring_houses.py from repo root. Requires Pillow and Blender."""

import math
import random
import sys
from pathlib import Path


# One shared atlas for four instanced roadside models, including painted shop boards.
def atlas(path):
    from PIL import Image, ImageDraw, ImageFont

    random.seed(517)
    img = Image.new("RGB", (1024, 1024), "white")
    draw = ImageDraw.Draw(img)
    for y in range(0, 512, 24):
        for x in range(0, 512, 16):
            g = random.randrange(162, 224)
            draw.rectangle((x, y, x + 15, y + 23), (g,) * 3)
            draw.rectangle((x, y, x + 3, y + 23), (g - 46,) * 3)
            draw.rectangle((x + 4, y, x + 6, y + 22), (g + 30,) * 3)
            draw.line((x, y + 23, x + 16, y + 23), (83,) * 3, 3)
    for row in range(14):
        for x in range(480, 1024, 63):
            y = 256 + row * 20
            x += 31 * (row % 2)
            draw.rounded_rectangle(
                (max(512, x), y, x + 60, y + 18), 4, (random.randrange(110, 210),) * 3
            )
    for i in range(1024):
        x = random.randint(513, 1023)
        draw.line((x, 0, x, 254), (random.randint(145, 245),) * 3)
    for y in range(512, 768):
        t = (y - 512) / 256
        draw.line((0, y, 511, y), (int(51 - 30 * t), int(86 - 46 * t), int(91 - 46 * t)))
    for x in range(0, 512, 8):
        h = 710 + 25 * random.random() + 22 * math.sin(x / 51)
        draw.polygon([(x - 50, 768), (x, h - 18), (x + 30, 768)], fill=(26, 40, 38))
    for x in range(0, 512, 165):
        draw.polygon([(x, 512), (x + 54, 512), (x - 42, 714), (x - 96, 714)], (61, 85, 86))
    for i in range(32000):
        x, y = random.randrange(514, 1024), random.randrange(514, 768)
        draw.point((x, y), (random.randint(145, 245),) * 3)
    for i, (text, sub, bg, fg) in enumerate(
        [
            ("WARUNG KOPI", "MIE REBUS  •  PISANG GORENG", "#8f2b18", "#fff0bd"),
            ("SATE MARANGGI", "NASI TIMBEL   •   SOP IGA", "#f7d884", "#71311a"),
            ("VILA CEMARA", "PENGINAPAN   •   KAMAR KELUARGA", "#244e42", "#f8ecc7"),
            ("KEDAI TEH", "TEH HANGAT   •   JAGUNG BAKAR", "#425228", "#ffe4ac"),
        ]
    ):
        x, y = i % 2 * 512, 768 + i // 2 * 128
        draw.rectangle((x, y, x + 511, y + 127), bg)
        draw.rectangle((x + 7, y + 7, x + 504, y + 120), outline=fg, width=2)
        for label, dy, size in [(text, 49, 59), (sub, 93, 21)]:
            font = ImageFont.truetype(
                "/System/Library/Fonts/Supplemental/Arial Narrow Bold.ttf", size
            )
            draw.text((x + 256, y + dy), label, fill=fg, anchor="mm", font=font)
    img.save(path, quality=91)


if "bpy" not in sys.modules and "--" not in sys.argv:
    import os, subprocess, tempfile

    with tempfile.TemporaryDirectory() as temp:
        path = Path(temp) / "facades.jpg"
        atlas(path)
        blender = os.getenv("BLENDER", "/Applications/Blender.app/Contents/MacOS/Blender")
        subprocess.run(
            [
                blender,
                "-b",
                "--factory-startup",
                "--python-exit-code",
                "1",
                "-P",
                __file__,
                "--",
                str(path),
            ],
            check=True,
        )
    sys.exit()

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

bpy.ops.wm.read_factory_settings(use_empty=True)
material = bpy.data.materials.new("Puncak")
material.use_nodes = True
nodes = material.node_tree.nodes
tex = nodes.new("ShaderNodeTexImage")
tex.image = bpy.data.images.load(sys.argv[-1])
bsdf = nodes.get("Principled BSDF")
material.node_tree.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
bsdf.inputs["Roughness"].default_value = 0.83
rects = [
    (512, 512, 512, 256),
    (0, 0, 512, 512),
    (512, 0, 512, 256),
    (512, 256, 512, 256),
    (0, 512, 512, 256),
]
rects += [(i % 2 * 512, 768 + i // 2 * 128, 512, 128) for i in range(4)]
wood = "704832"
cream = "f3e1bd"
dark = "392c27"
verts, faces, uvs, tints = [], [], [], []


def face(corners, color, tile=0):
    x, y, w, h = rects[tile]
    faces.append(list(range(len(verts), len(verts) + len(corners))))
    verts.extend(corners)
    for u, v in [(0, 1), (1, 1), (1, 0), (0, 0)][: len(corners)]:
        uvs.append(((x + 4 + (w - 8) * u) / 1024, 1 - (y + 4 + (h - 8) * v) / 1024))
        tints.append(tuple((v / 255) ** 2.2 for v in bytes.fromhex(color)))


def box(x, y, z, w, d, h, color, tile=0):
    a, b = x - w / 2, x + w / 2
    c, e = y - d / 2, y + d / 2
    k, j = z - h / 2, z + h / 2
    base = [(a, c), (b, c), (b, e), (a, e)]
    for i, (x, y) in enumerate(base):
        u, v = base[(i + 1) % 4]
        face([(x, y, k), (u, v, k), (u, v, j), (x, y, j)], color, tile)
    face([(x, y, j) for x, y in base], color, tile)
    face([(x, y, k) for x, y in reversed(base)], color, tile)


def window(x, y, z, w, height):
    box(x, y, z, w + 0.2, 0.16, height + 0.2, dark, 2)
    face(
        [
            (x + u * w, y - 0.09, z + v * height)
            for u, v in [(-0.5, -0.5), (0.5, -0.5), (0.5, 0.5), (-0.5, 0.5)]
        ],
        "ffffff",
        4,
    )
    for t in [-0.5, 0, 0.5]:
        box(x + w * t, y - 0.1, z, 0.068, 0.09, height + 0.12, cream)
    box(x, y - 0.1, z + height * 0.27, w, 0.095, 0.067, cream)
    box(x, y - 0.115, z - height * 0.5, w + 0.31, 0.24, 0.1, cream)


def roof(z, tint, hip):
    a, b = 5.25, 4.36
    top = z + 2.2
    for side in [-1, 1]:
        edge = side * b
        ridge = a - hip
        quad = [(-a, edge, z), (a, edge, z), (ridge, 0, top), (-ridge, 0, top)]
        if side > 0:
            quad.reverse()
        face(quad, tint, 1)
        box(0, edge, z - 0.1, a * 2, 0.21, 0.24, dark, 2)
        box(side * a, 0, z - 0.1, 0.18, b * 2, 0.24, dark, 2)
        if hip:
            face(
                [(side * a, -side * b, z), (side * a, side * b, z), (side * ridge, 0, top)], tint, 1
            )
        else:
            face([(side * a, -side * b, z), (side * a, side * b, z), (side * a, 0, top)], wood, 2)
    box(0, 0, z - 0.22, 10.46, 8.7, 0.12, wood, 2)
    box(0, 0, top, 2 * (a - hip) + 0.17, 0.27, 0.22, tint, 2)


def build(name, paint, tint, levels, board):
    inn = name == "Vila"
    stall = name in ["Warung", "Kedai"]
    box(0, 0, -1.18, 9.3, 8.3, 2.75, "948574", 3)
    box(0, -4.55, -0.46, 9.34, 2.2, 1.38, "998f80", 3)
    box(0, -4.59, 0.22, 9.5, 2.2, 0.14, "d4c9b3")
    for i in range(4):
        box(0, -5.76 - i * 0.27, 0.15 - i * 0.19, 3.6, 0.32, 0.22, "b9aa94")
    for floor in range(levels):
        z = 0.27 + floor * 3.15
        front = -1.88 if stall and not floor else -3.22
        box(0, (front + 3.85) / 2, z + 1.56, 9, 3.85 - front, 3.16, paint)
        for x in [-2.9, 0, 2.9]:
            window(
                x,
                front - 0.06,
                z + (1.26 if not x else 1.67),
                2.1 if x else 1.55,
                1.66 if x else 2.5,
            )
        for side in [-1, 1]:
            for dy in [-0.32, 2.14]:
                box(4.51 * side, dy, z + 1.6, 0.11, 1.68, 1.64, wood, 2)
                box(4.58 * side, dy, z + 1.6, 0.055, 1.44, 1.44, "385352")
                box(4.62 * side, dy, z + 1.6, 0.05, 0.08, 1.44, cream)
                box(4.62 * side, dy, z + 0.8, 0.28, 1.92, 0.12, cream)
        for x in [-4.34, -1.47, 1.47, 4.34]:
            box(x, -5.08 if not floor else -4, z + 1.53, 0.2, 0.2, 3.08, wood, 2)
            box(x, -5.08 if not floor else -4, z + 0.36, 0.39, 0.39, 0.72, "968372", 3)
        if floor:
            box(0, -4.06, z - 0.1, 9.5, 1.85, 0.23, cream)
            for i in range(-18, 19):
                box(i * 0.25, -4.9, z + 0.48, 0.064, 0.068, 0.98, wood, 2)
            for h in [0.15, 1]:
                box(0, -4.9, z + h, 9.3, 0.15, 0.13, dark)
    roof(0.52 + levels * 3.15, tint, 3 if inn or name == "Pondok" else 0)
    cloth = "c75d32" if stall else tint
    for i in range(12):
        x = -4.8 + i * 0.8
        face(
            [(x, -5.62, 2.95), (x + 0.8, -5.62, 2.95), (x + 0.8, -2.6, 3.56), (x, -2.6, 3.56)],
            cream if stall and i % 2 else cloth,
        )
    box(0, -5.6, 2.88, 9.68, 0.16, 0.23, cloth)
    if board is not None:
        box(0, -5.64, 3, 5.14, 0.14, 1.24, dark)
        face(
            [(-2.5, -5.72, 2.44), (2.5, -5.72, 2.44), (2.5, -5.72, 3.56), (-2.5, -5.72, 3.56)],
            "ffffff",
            5 + board,
        )
    if stall:
        box(-2.84, -4.24, 0.74, 2.56, 1.2, 0.92, wood, 2)
        box(-2.84, -4.24, 1.59, 2.42, 1, 0.92, "668080")
        for x in [-4, -2.84, -1.68]:
            box(x, -4.74, 1.59, 0.09, 0.1, 1.01, cream)
        for h in [1.13, 1.62, 2.06]:
            box(-2.84, -4.24, h, 2.56, 1.17, 0.09, cream)
        for x in [0, 2.92]:
            box(x, -3.64, 1.04, 2.1, 0.87, 0.1, wood)
            for dx in [-0.84, 0.84]:
                box(x + dx, -3.64, 0.68, 0.09, 0.64, 0.76, dark)
            box(x, -4.6, 0.72, 2.02, 0.46, 0.13, wood)
            for dx in [-0.85, 0.85]:
                box(x + dx, -4.6, 0.51, 0.11, 0.32, 0.47, dark)
            for i in range(3):
                box(
                    x - 0.71 + i * 0.17, -3.62, 1.24, 0.1, 0.1, 0.32, ["a32d15", "d89825", cream][i]
                )
    else:
        for x in [-3, 3]:
            box(x, -5.44, 0.54, 2.62, 0.45, 0.54, "a46b46", 3)
            for i in range(9):
                box(
                    x - 1.1 + i * 0.27,
                    -5.45,
                    0.92,
                    0.32,
                    0.46,
                    0.34,
                    ["62803e", "9b3235", "779849"][i % 3],
                )
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.materials.append(material)
    mesh.uv_layers.new().data.foreach_set("uv", [v for uv in uvs for v in uv])
    colors = mesh.color_attributes.new(name="Color", type="BYTE_COLOR", domain="CORNER")
    tree = BVHTree.FromPolygons(verts, faces)
    rays = [
        Vector((x, y, z)).normalized()
        for x in [-1, 0, 1]
        for y in [-1, 0, 1]
        for z in [-1, 0, 1]
        if x or y or z
    ]
    for f in mesh.polygons:
        outward = [v for v in rays if v.dot(f.normal) > 0.18]
        for i in f.loop_indices:
            start = Vector(verts[i]).lerp(f.center, 0.04) + f.normal * 0.016
            blocked = sum(tree.ray_cast(start, v, 2.8)[0] is not None for v in outward)
            shade = 1 - 0.76 * blocked / len(outward)
            colors.data[i].color = (*[ch * shade for ch in tints[i]], 1)
    obj = bpy.data.objects.new("GEO-" + name, mesh)
    bpy.context.collection.objects.link(obj)
    print(name, len(faces))
    for seq in [verts, faces, uvs, tints]:
        seq.clear()


build("Vila", "f0e4c7", "9a4b35", 2, 2)
build("Pondok", "adbca3", "95412a", 1, None)
build("Warung", "e5c17b", "834530", 1, 0)
build("Kedai", "d6d2b2", "64645e", 2, 1)
build("Teh", "dfc28c", "875135", 1, 3)
bpy.ops.export_scene.gltf(
    filepath=str(Path("public/assets/touring/rumah.glb").resolve()),
    export_format="GLB",
    export_vertex_color="ACTIVE",
    export_animations=False,
)
