"""Editable chibi head. Model in Y-up head space, convert to Blender Z-up at the mesh boundary."""

from math import cos, exp, pi, radians, sin, sqrt
from pathlib import Path

import bpy
from mathutils import Vector

TAU = 2 * pi
PROFILE = [  # height, half width, depth, fore/aft centre
    (-0.232, 0.025, 0.026, 0.071),
    (-0.229, 0.099, 0.111, 0.068),
    (-0.207, 0.196, 0.191, 0.043),
    (-0.162, 0.271, 0.25, 0.022),
    (-0.108, 0.311, 0.282, 0.006),
    (-0.055, 0.33, 0.3, -0.005),
    (0.012, 0.337, 0.31, -0.012),
    (0.101, 0.338, 0.316, -0.016),
    (0.19, 0.337, 0.312, -0.016),
    (0.273, 0.322, 0.298, -0.016),
    (0.354, 0.286, 0.265, -0.016),
    (0.42, 0.23, 0.218, -0.016),
    (0.47, 0.156, 0.151, -0.016),
    (0.499, 0.078, 0.073, -0.016),
    (0.505, 0.021, 0.02, -0.016),
]


def xyz(p):
    return (p[0], -p[2], p[1])


def rgb(hex_value):
    return tuple(((int(hex_value[i : i + 2], 16) / 255 + 0.055) / 1.055) ** 2.4 for i in (0, 2, 4)) + (1,)


def paint(name, color, rough=0.48):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = rgb(color)
    node = mat.node_tree.nodes.get("Principled BSDF")
    node.inputs["Base Color"].default_value = mat.diffuse_color
    node.inputs["Roughness"].default_value = rough
    return mat


def mesh(name, group, mat, points, faces, smooth=0, uv=None):
    data = bpy.data.meshes.new(name)
    data.from_pydata([xyz(p) for p in points], [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    group.objects.link(obj)
    data.materials.append(mat)
    for f in data.polygons:
        f.use_smooth = True
    if uv:
        layer = data.uv_layers.new(name="Root to tip")
        for loop in data.loops:
            layer.data[loop.index].uv = uv[loop.vertex_index]
    if smooth:
        sub = obj.modifiers.new("Polish", "SUBSURF")
        sub.levels = 1
        sub.render_levels = smooth
    return obj


def shell(name, group, mat, rings, closed=True, smooth=2, uv=None):
    cols = len(rings[0])
    faces = []
    for i in range(len(rings) - 1):
        for j in range(cols if closed else cols - 1):
            a = i * cols + j
            b = i * cols + (j + 1) % cols
            faces.append((a, b, b + cols, a + cols))
    if closed:
        faces.append(tuple(reversed(range(cols))))
        faces.append(tuple(range((len(rings) - 1) * cols, len(rings) * cols)))
    return mesh(name, group, mat, [point for ring in rings for point in ring], faces, smooth, uv)


def oval(name, group, mat, centre, radii):
    cx, cy, cz = centre
    rx, ry, rz = radii
    rings = []
    for i in range(11):
        p = -1.53 + 3.06 * i / 10
        rings.append(
            [
                (cx + rx * cos(p) * sin(TAU * j / 20), cy + ry * sin(p), cz + rz * cos(p) * cos(TAU * j / 20))
                for j in range(20)
            ]
        )
    return shell(name, group, mat, rings, smooth=1)


def sculpt(group, skin):
    rings = []
    for y, w, d, z in PROFILE:
        row = []
        for j in range(48):
            a = TAU * j / 48
            x = w * sin(a)
            depth = z + d * cos(a)
            if cos(a) > 0:
                # Broad cheeks blending into a small chin. The back remains round.
                depth += 0.025 * exp(-(((y + 0.04) / 0.172) ** 2)) * sin(2 * a) ** 2
            row.append((x, y, depth))
        rings.append(row)
    skull = shell("Head", group, skin, rings)
    pieces = [skull]
    for s in [-1, 1]:
        pieces.append(oval("Ear", group, skin, (s * 0.334, 0.001, -0.005), (0.055, 0.069, 0.043)))
    pieces.append(oval("Nose", group, skin, (0, -0.04, 0.294), (0.013, 0.009, 0.008)))
    return pieces


def hair_material(style):
    mat = paint("Hair " + style, STYLES[style][1], 0.52)
    nodes, link = mat.node_tree.nodes, mat.node_tree.links.new
    bsdf = nodes.get("Principled BSDF")
    uv = nodes.new("ShaderNodeTexCoord")
    uv.location = (-1070, 160)
    scale = nodes.new("ShaderNodeVectorMath")
    scale.operation = "MULTIPLY"
    scale.inputs[1].default_value = (123, 3, 1)
    scale.location = (-875, 160)
    link(uv.outputs["UV"], scale.inputs[0])
    noise = nodes.new("ShaderNodeTexNoise")
    noise.location = (-670, 160)
    noise.inputs["Scale"].default_value = 1
    noise.inputs["Detail"].default_value = 2
    link(scale.outputs[0], noise.inputs[0])
    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.location = (-440, 190)
    for stop, c, pos in zip(ramp.color_ramp.elements, STYLES[style], (0.28, 0.73)):
        stop.position = pos
        stop.color = rgb(c)
    link(noise.outputs[0], ramp.inputs[0])
    link(ramp.outputs[0], bsdf.inputs["Base Color"])
    bump = nodes.new("ShaderNodeBump")
    bump.location = (-390, -110)
    bump.inputs["Strength"].default_value = 0.12
    bump.inputs["Distance"].default_value = 0.0016
    link(noise.outputs[0], bump.inputs["Height"])
    link(bump.outputs[0], bsdf.inputs["Normal"])
    return mat


# Each style has its own scene, part and sculpted silhouette. The same face
# and studio are linked into each scene so edits to them stay in sync.
STYLES = {
    "short": ("191a23", "40414b"),
    "sidepart": ("26162c", "774d61"),
    "spiky": ("4b271d", "a96139"),
    "buzz": ("26202a", "524350"),
    "bob": ("11293b", "387283"),
    "ponytail": ("4e1824", "b64b4b"),
    "buns": ("6c2c45", "ef839f"),
    "twintails": ("35214e", "936ba9"),
    "waves": ("724225", "edc28b"),
    "braids": ("2c1815", "865039"),
    "curtains": ("382321", "946444"),
    "pixie": ("502d46", "db7093"),
    "curls": ("2b1914", "824221"),
    "hime": ("221f38", "594a97"),
    "topknot": ("141828", "416a82"),
    "sidetail": ("542035", "be566b"),
}


def cut(group, mat, style):
    locks, wisps = [], []

    def sweep(name, spine, radius, rows=10, depth=0.52, flow=0.14, fine=False, tied=False, dye_start=0):
        # A closed, editable quad cage for each lock. Its UV runs root to tip.
        sides = 6
        rings, uv = [], []
        last = None
        for i in range(rows + 1):
            t = i / rows
            centre, out = spine(t)
            tangent = (spine(min(t + 0.001, 1))[0] - spine(max(t - 0.001, 0))[0]).normalized()
            across = tangent.cross(out).normalized()
            if last and last.dot(across) < 0:
                across.negate()
            last = across
            out = across.cross(tangent).normalized()
            w = radius(t)
            row = []
            for j in range(sides):
                phi = TAU * (j / sides - 0.5)
                row.append(centre + across * (w * sin(phi)) + out * (w * depth * cos(phi)))
                uv.append((j / sides, dye_start + (1 - dye_start) * t))
            rings.append(row)
        obj = shell(name, group, mat, rings, uv=uv)
        obj["dye_start"] = dye_start
        obj["flow"] = flow
        obj["tied"] = tied
        (wisps if fine else locks).append(obj)

    long = style in ("bob", "waves", "hime")
    part = {
        "curtains": 0,
        "pixie": 0.118,
        "hime": 0,
        "topknot": -0.045,
        "sidetail": 0.108,
        "sidepart": -0.129,
        "bob": 0.096,
        "waves": -0.046,
        "braids": 0,
        "buns": 0.012,
        "twintails": 0.019,
        "spiky": -0.092,
        "ponytail": -0.104,
    }.get(style, 0.059)

    def lock(az, end, width, bend, volume, layer, offset=0):
        angle = radians(az)
        fringe = layer in ("Fringe", "Outer fringe")
        fine = layer == "Flyaway"
        draped = long and (layer in ("Temple", "Nape") or (fine and abs(az) > 72))
        pointy = style == "spiky"
        close = style == "buzz"
        if close:
            end = 1.58 - 0.30 * cos(angle) + 0.087 * sin(2 * angle) ** 2 + 0.026 * sin(offset)
            volume *= 0.26
        elif pointy:
            # Wind the fringe out of a low asymmetric part. Keep the forehead
            # covered at the temples, lifting only the ends past the ears.
            if fringe or (fine and abs(az) <= 66):
                end = 1.57 + 0.103 * sin(angle * 4.8) + 0.224 * abs(sin(angle)) ** 3
                bend = -0.84 if az > -30 else 0.32
            elif layer == "Temple":
                end += 0.17
            else:
                end += 0.046
            volume *= 0.78
        elif fringe or (fine and abs(az) < 66):
            if style == "curtains":
                bend = -0.85 if az > 0 else 0.85
                end = 1.32 + 0.55 * sin(angle * 1.34) ** 2
            elif style in ("pixie", "sidetail"):
                bend = 0.87 if az < 38 else -0.43
                end = 1.45 - 0.22 * sin(3 * angle) + 0.32 * abs(sin(angle)) ** 4
            elif style == "hime":
                end = 1.6 + 0.045 * sin(4 * angle) ** 2
                bend *= 0.35
            elif style == "topknot":
                bend = -0.47 * sin(angle)
                end = 1.36 + 0.42 * sin(angle) ** 2
            elif style == "sidepart":
                bend = -0.84 if az > -36 else 0.25
                end = 1.53 + 0.156 * sin(angle * 3) + 0.23 * (abs(az) > 52)
            elif style == "ponytail":
                end = 1.51 + 0.14 * sin(3.8 * angle + 0.2) + 0.29 * sin(angle) ** 2
                bend = -0.94 if az > -24 else 0.48
            elif style in ("waves", "braids"):
                end += 0.174 - 0.332 * exp(-((az / 29) ** 2))
                bend = -0.64 if az > 0 else 0.64
                if style == "waves":
                    bend *= 1.18
            elif style in ("bob", "buns", "twintails"):
                end += 0.046 * cos(angle * 5) - 0.04
                bend *= 0.48

        def spine(t):
            u = min(1, t / 0.54) if draped else t
            p = -0.015 + u * ((1.51 if draped else end) + 0.015)
            a = angle + bend * (1 - u) ** 1.45 + 0.145 * sin(u * pi * 1.6 + offset) * (1 - u)
            radius = volume * sin(u * pi) ** 0.75 - 0.012 * (1 - u) ** 6
            if draped:
                radius += 0.034 * u * u
            if pointy:
                lift = 0.009 if fringe or layer == "Temple" else 0.038
                radius += lift * (0.78 + 0.5 * cos(7 * angle + offset)) * u**5
            elif style == "ponytail" and not fringe:
                radius *= 0.72
            nx, ny, nz = sin(p) * sin(a), cos(p), sin(p) * cos(a)
            centre = Vector(
                (
                    (0.355 + radius) * nx + part * (1 - u) ** 3,
                    0.128 + (0.401 + radius) * ny,
                    -0.016 + (0.333 + radius) * nz + 0.022 * (1 - u) ** 3,
                )
            )
            centre.x += 0.029 * sin(u * pi * 1.65 + offset) * u * u
            if style == "curls":
                # Short ringlets follow the head rather than hanging over the eyes.
                phase = t * 3.5 * pi + offset
                centre += Vector((cos(a), 0, -sin(a))) * (0.048 * sin(phase) * t)
                centre += Vector((nx, ny, nz)) * (0.065 + 0.043 * cos(phase)) * t
            elif style == "curtains" and fringe:
                centre.x += (0.062 if az > 0 else -0.062) * t**4
                centre.z += 0.037 * sin(pi * t)
            elif style == "pixie" and fringe:
                centre.x -= 0.09 * cos(angle) * t**3
                centre.z += 0.035 * t * t
            elif draped and style == "hime":
                # Two cheek-length side panels, then a straight curtain down the back.
                v = max(0, (t - 0.54) / 0.46)
                centre.y -= (0.35 if layer == "Temple" else 0.76) * v
                centre.x += 0.029 * sin(angle) * v
                centre.z += (0.069 if layer == "Temple" else -0.157) * v**2
            elif draped:
                v = max(0, (t - 0.54) / 0.46)
                bob = style == "bob"
                drop = (0.409 if bob else 0.71) + 0.038 * sin(offset * 3)
                wave = -0.055 * v**3 if bob else 0.072 * sin(2.65 * pi * v + offset * 0.18) * v
                centre.x += sin(angle) * wave
                centre.y -= drop * v
                centre.z += (0.055 if bob else -0.1) * v * v
                if not bob:
                    centre.z -= 0.036 * v * sin(v * 9 + angle * 3)
                    centre.x -= 0.04 * sin(v * 6) * v
                    centre.z -= 0.06 * v
            elif pointy:
                centre.x += (0.045 + 0.036 * cos(4 * angle)) * cos(angle) * t**3
                centre.y += 0.032 * sin(offset * 4.5) * t**4
                if fringe:
                    centre.z -= 0.011 * t**6
            elif not close:
                if fringe:
                    centre.x += (0.039 * sin(angle * 3 - 1.2) + 0.036 * cos(6 * angle + 0.1) * t * t) * t**4
                    centre.z -= 0.012 * t**5
                    if style == "sidepart":
                        centre.x += 0.067 * cos(angle) * t**3
                    if style == "ponytail":
                        centre.x += 0.042 * cos(angle) * t**3
                    if style in ("braids", "waves"):
                        centre.x += 0.055 * sin(angle * 3) * t * t
                        if style == "waves":
                            centre.x += 0.054 * sin(4 * angle) * t**2
                if fine:
                    centre.x += 0.032 * sin(angle * 4) * t**4
                    centre += Vector((nx, ny, nz)) * (0.023 * t**6)
                if layer == "Nape":
                    centre.x += 0.039 * cos(angle * 3.3 + offset) * t**5
            return centre, Vector((nx, ny, nz))

        def radius(t):
            taper = 9 if draped or close else (6 if style in ("ponytail", "spiky") else 4)
            if style == "hime":
                taper = 16
            width_scale = 1 + 0.35 * sin(3 * pi * t) ** 2 if style == "curls" else 1
            return width_scale * width * (0.36 + 0.64 * sin(t * pi * 0.72) ** 0.95) * max(0.012, 1 - t**taper) ** 0.97

        flow = 0 if close else (0.45 if draped else 0.14)
        sweep(layer, spine, radius, 18 if draped else 10, flow=flow, fine=fine)

    if style == "buzz":
        for i in range(32):
            lock(i * 11.25, 0, 0.073, -0.27, 0.029, "Crop", i * 0.53)
        return locks, wisps

    for i, (az, end, width, bend) in enumerate(
        [
            (-69, 1.87, 0.078, 0.48),
            (-56, 1.67, 0.073, 0.38),
            (-39, 1.52, 0.078, 0.33),
            (-23, 1.60, 0.078, 0.33),
            (-6, 1.65, 0.068, 0.20),
            (12, 1.56, 0.081, -0.08),
            (28, 1.61, 0.074, -0.13),
            (44, 1.50, 0.077, -0.25),
            (60, 1.69, 0.071, -0.24),
            (73, 1.84, 0.069, -0.31),
        ]
    ):
        lock(az, end, width, bend, 0.035 + 0.007 * cos(i * 2), "Fringe", i * 0.57)
    for s in [-1, 1]:
        lock(s * 79, 1.77, 0.081, -0.1 * s, 0.014, "Temple", 1.2)
        lock(s * 87, 1.68, 0.067, -0.3 * s, 0.031, "Temple", 2.1)
    for i in range(17):
        az = 85 + i * 11.9
        lock(
            az,
            1.71 - 0.44 * cos(radians(az)) + 0.093 * sin(i * 5),
            0.077,
            0.22 * sin(radians(az)),
            0.019 + 0.006 * cos(i * 3),
            "Nape",
            i * 0.76,
        )
    for i, az in enumerate([-63, -47, -32, -15, 1, 21, 36, 53, 66]):
        lock(
            az,
            1.40 + 0.12 * sin(i * 2),
            0.042 + 0.009 * sin(i),
            0.37 if az < 8 else -0.27,
            0.066 + 0.005 * cos(i * 4),
            "Outer fringe",
            i * 0.41,
        )
    for i, az in enumerate([82, 110, 146, 184, 221, 258, 281]):
        lock(az, 1.68 + 0.21 * sin(i), 0.05, -0.29, 0.047, "Outer crown", i)
    for i, az in enumerate([-79, -59, -39, -22, -6, 16, 34, 48, 67, 85, 103, 132, 156, 175, 206, 241, 261]):
        lock(
            az,
            1.86 - 0.36 * cos(radians(az)) + 0.101 * sin(i * 2),
            0.024,
            -0.23 if az > 0 else 0.23,
            0.064 + 0.011 * cos(i),
            "Flyaway",
            i * 0.68,
        )

    if style in ("curtains", "topknot"):
        lock(0, 1.42, 0.093, 0.13, 0.038, "Centre part", 1.45)
    if style in ("waves", "braids", "curtains"):
        # Comb the sides back into the part instead of filling the scalp.
        for s in [-1, 1]:
            lock(s * 72, 1.71, 0.078, -s * 0.36, 0.034, "Sweep", 0.15 * s)
            lock(s * 13, 1.39, 0.066, -s * 0.21, 0.038, "Sweep", 0.8 * s)
    if style in ("spiky", "ponytail"):
        for side in [-1, 1]:
            for i in range(3):
                lock(side * (53 + 9 * i), 1.77 + 0.092 * i, 0.079, -side * 0.47, 0.021, "Sweep", i * 0.8)
    if style == "spiky":
        # Short swept tufts share the surface tangent of the crown.
        for i in range(9):

            def spike(t, i=i):
                a = -0.95 + 0.128 * i + 1.02 * t
                p = 0.32 + 0.065 * i + 0.082 * sin(3 * i)
                lift = (0.087 + 0.035 * sin(i * 4)) * t**3
                n = Vector((sin(a), cos(a) * cos(p - 0.55), -cos(a) * sin(p - 0.55)))
                return Vector((0.376 * n.x, 0.128 + 0.429 * n.y, -0.038 + 0.358 * n.z)) + n * lift, n

            sweep("Tuft", spike, lambda t: 0.068 * (1 - t**3) + 0.001, 10, 0.5)
    if style in ("braids", "buns", "twintails", "ponytail", "waves", "topknot", "sidetail"):
        for s in [-1, 1]:
            for i in range(3):

                def tendril(t, s=s, i=i):
                    length = 0.54 if style in ("waves", "braids") else 0.438
                    x = s * (0.224 + 0.1 * t + 0.044 * sin(t * 5) + i * 0.018)
                    if style == "ponytail":
                        x = s * (0.181 + 0.129 * sin(t * 2.43) + i * 0.017 + 0.029 * t)
                        length = 0.506 - 0.056 * i
                    z = 0.212 + 0.019 * sin(t * 5) - i * 0.034
                    y = (0.358 if style == "ponytail" else 0.274) - (length + 0.017 * i) * t
                    return Vector((x, y, z)), Vector((s * 0.5, 0, 1))

                sweep(
                    "Curl",
                    tendril,
                    lambda t: 0.036 * (1 - 0.99 * t**3),
                    12,
                    0.74,
                    0.32,
                    i == 2,
                    dye_start=0.58 if style == "ponytail" else 0,
                )
    if style in ("buns", "topknot"):
        for s in ([0] if style == "topknot" else [-1, 1]):
            for i in range(10):

                def coil(t, s=s, i=i):
                    if style == "topknot":
                        a = TAU * i / 10 + 2.84 * t
                        radial = Vector((cos(a), 0, sin(a)))
                        centre = Vector((0, 0.418 + 0.271 * t, -0.079))
                        return centre + radial * (0.124 * sin(pi * t)), radial
                    a = TAU * i / 10 + s * 2.3 * t
                    r = 0.115 * sin(pi * t)
                    radial = Vector((cos(a), sin(a), 0))
                    return Vector((s * 0.33, 0.381, -0.131 + 0.258 * (t - 0.5))) + radial * r, radial

                sweep("Coil", coil, lambda t: 0.018 + 0.047 * sin(pi * t), 14, 0.8, 0.025, tied=True)

    if style in ("ponytail", "twintails", "sidetail"):
        single = style != "twintails"
        for s in [1] if single else [-1, 1]:
            for i in range(11):

                def cascade(t, s=s, i=i):
                    a = TAU * i / 11 + 0.73 * sin(t * 6)
                    r = 0.033 + 0.056 * sin(pi * t) + 0.018 * t
                    radial = Vector((cos(a), 0, sin(a)))
                    if single:
                        x = 0.456 * t + 0.061 * sin(6 * t)
                        z = -0.185 - 0.294 * sin(pi * t * 0.84)
                    else:
                        x = s * (0.294 + 0.175 * sin(2.41 * t) + 0.058 * sin(7 * t))
                        z = -0.16 - 0.044 * sin(t * pi)
                    y = 0.356 + 0.095 * sin(5.6 * t) - (0.791 + 0.042 * sin(i * 5)) * t**1.55
                    if single:
                        y += 0.124 * (1 - t) ** 2
                    if style == "sidetail":
                        x = 0.254 + 0.205 * sin(pi * t * 0.8) + 0.055 * sin(7 * t)
                        z = -0.077 + 0.27 * t**2
                        y = 0.353 + 0.127 * sin(pi * t * 2) - (0.72 + 0.047 * sin(i)) * t
                    return Vector((x, y, z)) + r * radial, radial

                sweep("Tail", cascade, lambda t: 0.061 * (1 - 0.99 * t**4), 19, 0.86, 0.91, i >= 9, tied=True)

    if style == "braids":
        for s in [-1, 1]:
            for i in range(3):

                def plait(t, s=s, i=i):
                    a = TAU * (i / 3 + 3.25 * t)
                    x = s * (0.323 + 0.048 * sin(4 * t) + 0.046 * sin(a))
                    z = -0.053 + 0.258 * sin(t * 1.63) + 0.023 * cos(2 * a)
                    return Vector((x, 0.168 - 0.66 * t, z)), Vector((0, 0, 1))

                sweep("Plait", plait, lambda t: 0.051 * (1 - 0.38 * t), 38, 0.84, 0.49)
            for i in range(5):

                def tassel(t, s=s, i=i):
                    a = TAU * i / 5
                    return Vector(
                        (s * (0.286 - 0.066 * t + 0.021 * sin(a)), -0.447 - 0.133 * t, 0.201 + 0.029 * cos(a))
                    ), Vector((0, 0, 1))

                sweep("Tassel", tassel, lambda t: 0.032 * (1 - 0.985 * t**3), 7, 0.83, 0.56)
    return locks, wisps


def tint(obj, color):
    mat = obj.data.materials[0]
    nodes = mat.node_tree.nodes
    if not nodes.get("Tint"):
        attr = nodes.new("ShaderNodeVertexColor")
        attr.name = attr.layer_name = "Tint"
        attr.location = (-320, 150)
        mat.node_tree.links.new(attr.outputs["Color"], nodes.get("Principled BSDF").inputs["Base Color"])
    values = obj.data.color_attributes.new(name="Tint", type="FLOAT_COLOR", domain="POINT")
    for vertex in obj.data.vertices:
        x, z, y = vertex.co
        values.data[vertex.index].color = color(x, y, -z)


def blend(a, b, t):
    return tuple(v + (w - v) * t for v, w in zip(a, b))


def expression(group, parts):
    base, pink = rgb("ffdfca"), rgb("fa8b86")
    for part in parts:
        tint(
            part,
            lambda x, y, z: blend(
                base,
                pink,
                0.72 * exp(-(((abs(x) - 0.205) / 0.068) ** 2) - ((y + 0.055) / 0.039) ** 2)
                if z > 0.1
                else 0.12,
            ),
        )
    bpy.context.view_layer.update()
    head = parts[0].evaluated_get(bpy.context.evaluated_depsgraph_get())

    def surface(x, y, lift):
        hit, pt, *_ = head.ray_cast((x, -1, y), (0, 1, 0))
        assert hit
        return x, y, lift - pt[1]

    ink = paint("Lash", "241821", 0.6)
    white = paint("Pearl", "fffbfa")
    iris = paint("Amber", "703d32", 0.31)
    pupil = paint("Pupil", "1d1120", 0.29)
    for mat in (pupil, iris, ink):
        mat.node_tree.nodes.get("Principled BSDF").inputs["Specular IOR Level"].default_value = 0.16
    spark = paint("Catchlight", "ffffff")
    node = spark.node_tree.nodes.get("Principled BSDF")
    node.inputs["Emission Color"].default_value = (1, 1, 1, 1)
    node.inputs["Emission Strength"].default_value = 0.65
    brow = paint("Brow", "463037")
    lip = paint("Rose", "924941")
    inner = paint("Concha", "f1ae9e")

    def arc(u):
        return sqrt(max(0, 1 - u * u))

    def panel(name, mat, x, y, width, lo, hi, lift, curve=0):
        rings = []
        for i in range(7):
            row = []
            for j in range(33):
                u = -cos(pi * j / 32) * 0.9999
                v = i / 6
                h = lo(u) * (1 - v) + hi(u) * v
                row.append(surface(x + width * u, y + h, lift + curve * arc(u) ** 2 * v * (1 - v) * 4))
            rings.append(row)
        return shell(name, group, mat, rings, closed=False, smooth=0)

    eyes = {}
    for s in [-1, 1]:
        oval("Inner ear", group, inner, (s * 0.355, 0.002, 0.027), (0.021, 0.036, 0.006))
        x, y = s * 0.133, 0.023

        def top(u, s=s):
            return 0.052 * arc(u) ** 0.84 + s * 0.010 * u

        def bottom(u, s=s):
            return -0.064 * arc(u) + s * 0.010 * u

        sclera = panel("Sclera", white, x, y, 0.095, bottom, top, 0.00095, 0.0004)

        def disc(name, mat, w, h, dy, lift, curve, x=x, y=y):
            return panel(name, mat, x, y + dy, w, lambda u: -h * arc(u), lambda u: h * arc(u), lift, curve)

        rim = disc("Limbus", ink, 0.068, 0.061, -0.001, 0.0016, 0.0006)
        eye = disc("Iris", iris, 0.062, 0.057, -0.001, 0.0024, 0.0006)
        tint(eye, lambda _, h, z: blend(rgb("291821"), rgb("d1814d"), ((0.08 - h) / 0.115) ** 2))
        centre = disc("Pupil", pupil, 0.034, 0.039, 0.009, 0.0034, 0.0005)
        upper = panel(
            "Upper lash",
            ink,
            x,
            y,
            0.095,
            lambda u: top(u) - 0.005 * arc(u),
            lambda u, s=s: top(u) + (0.021 + 0.008 * s * u) * arc(u),
            0.0036,
        )
        lower = panel(
            "Lower lash",
            brow,
            x,
            y,
            0.095,
            lambda u: bottom(u) - 0.002 * arc(u),
            lambda u: bottom(u) + 0.001 * arc(u),
            0.0012,
        )
        lights = []
        for dx, dy, r in [(-0.026, 0.019, 0.0125), (0.031, -0.03, 0.005)]:
            lights.append(
                panel(
                    "Glint",
                    spark,
                    x + dx,
                    y + dy,
                    r,
                    lambda u, r=r: -r * arc(u),
                    lambda u, r=r: r * arc(u),
                    0.0044,
                )
            )
        eyebrow = panel(
            "Brow",
            brow,
            x,
            0.119,
            0.071,
            lambda u, s=s: 0.017 * (1 - u * u) + s * 0.008 * u,
            lambda u, s=s: 0.017 * (1 - u * u) + s * 0.008 * u + 0.014 * arc(u),
            0.003,
        )
        eyes[s] = {
            "sclera": pack([sclera]),
            "iris": pack([rim, eye, centre, upper, lower], colored=True),
            "lights": pack(lights),
            "brow": pack([eyebrow]),
        }
    panel(
        "Smile",
        lip,
        0,
        -0.109,
        0.037,
        lambda u: 0.009 * u * u - 0.004 * arc(u),
        lambda u: 0.009 * u * u + 0.003 * arc(u),
        0.002,
    )
    return eyes


def studio(scene):
    def aim(obj, pos):
        obj.location = pos
        obj.rotation_euler = (Vector((0, 0, 0.15)) - obj.location).to_track_quat("-Z", "Y").to_euler()

    scene.world = bpy.data.worlds.new("Slate")
    world = scene.world
    nodes, link = world.node_tree.nodes, world.node_tree.links.new
    path = nodes.new("ShaderNodeLightPath")
    path.location = (-680, 200)
    mix = nodes.new("ShaderNodeMixRGB")
    mix.location = (-360, 240)
    mix.inputs[1].default_value = (0.27, 0.265, 0.27, 1)
    mix.inputs[2].default_value = rgb("4b5063")
    link(path.outputs["Is Camera Ray"], mix.inputs[0])
    link(mix.outputs[0], nodes.get("Background").inputs[0])
    for name, pos, power, size, color in [
        ("Key", (-2.2, -3, 3.2), 198, 3.5, "fff5ec"),
        ("Fill", (2.2, -2, 0.8), 89, 3.2, "f1f6ff"),
        ("Rim", (1, 1.5, 2.7), 205, 2.3, "e7edff"),
    ]:
        data = bpy.data.lights.new(name, "AREA")
        data.energy, data.size, data.color = power, size, rgb(color)[:3]
        obj = bpy.data.objects.new(name, data)
        scene.collection.objects.link(obj)
        aim(obj, pos)
    data = bpy.data.cameras.new("Portrait")
    data.type = "ORTHO"
    data.ortho_scale = 1.03
    scene.camera = bpy.data.objects.new("Portrait", data)
    scene.collection.objects.link(scene.camera)
    aim(scene.camera, (1.8, -4, 0.66))
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 32
    scene.cycles.use_denoising = True
    scene.render.resolution_x = scene.render.resolution_y = 1080
    scene.render.resolution_percentage = 100
    scene.view_settings.look = "AgX - Medium High Contrast"
    for area in bpy.context.screen.areas:
        if area.type == "VIEW_3D":
            area.spaces.active.region_3d.view_perspective = "CAMERA"
            area.spaces.active.region_3d.view_camera_zoom = 15
            area.spaces.active.overlay.show_overlays = False
            area.spaces.active.shading.color_type = "MATERIAL"


def pack(parts, colored=False, hair=False, hat=False):
    """Join control meshes by material. Keep the UV root weight for secondary motion."""
    result = {"vertices": [], "indices": []}
    if colored:
        result["colors"] = []
    if hair:
        result["uv"] = []
        result["flow"] = []
    for obj in parts:
        if hat and obj["tied"]:
            continue
        data = obj.data
        if hair:
            uvs = {loop.vertex_index: data.uv_layers.active.data[loop.index].uv[:] for loop in data.loops}
        if colored:
            tint_attr = data.color_attributes.get("Tint")
            color = data.materials[0].diffuse_color
        indices = {}
        for tri in data.loop_triangles:
            if hat and all(data.vertices[i].co.z > 0.215 for i in tri.vertices):
                continue
            for i in tri.vertices:
                if i not in indices:
                    indices[i] = len(result["vertices"]) // 3
                    x, z, y = data.vertices[i].co
                    # Tuck the roots under a full hat, leaving the tips loose.
                    if hat:
                        tuck = min(1, max(0, (y - 0.112) / 0.082))
                        r = sqrt((x / 0.351) ** 2 + ((z - 0.01) / 0.316) ** 2)
                        scale = 1 - tuck * (1 - 1 / max(1, r))
                        x *= scale
                        z = 0.01 + (z - 0.01) * scale
                        y = min(y, 0.226)
                    result["vertices"].extend((x, y, -z))
                    if colored:
                        result["colors"].extend(tint_attr.data[i].color[:3] if tint_attr else color[:3])
                    if hair:
                        result["uv"].extend(uvs[i])
                        start = obj["dye_start"]
                        weight = obj["flow"] * ((uvs[i][1] - start) / (1 - start)) ** 2
                        result["flow"].append(weight * (1 - tuck if hat else 1))
                result["indices"].append(indices[i])
    return result


def build(out):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene

    def group(name):
        child = bpy.data.collections.new(name)
        scene.collection.children.link(child)
        return child

    parts = sculpt(group("01 Head"), paint("Peach", "ffdfca", 0.55))
    eyes = expression(group("02 Face"), parts)
    studio(scene)
    scenes = [scene] + [scene.copy() for _ in range(len(STYLES) - 1)]
    hair = {}
    for n, (style, view) in enumerate(zip(STYLES, scenes), 1):
        view.name = f"{n:02} {style}"
        view.use_fake_user = True
        if view != scene:
            view.collection.objects.unlink(view.camera)
            view.camera = scene.camera.copy()
            view.camera.data = scene.camera.data.copy()
            view.collection.objects.link(view.camera)
        if style in ("waves", "braids", "twintails", "ponytail", "hime", "sidetail"):
            view.camera.data.ortho_scale = 1.42
            view.camera.location.z -= 0.171
        elif style in ("spiky", "topknot"):
            view.camera.data.ortho_scale = 1.22
        elif style != "short":
            view.camera.data.ortho_scale = 1.18
        group_hair = bpy.data.collections.new(style)
        view.collection.children.link(group_hair)
        mat = hair_material(style)
        locks, wisps = cut(group_hair, mat, style)
        hair[style] = {
            "locks": pack(locks, hair=True),
            "wisps": pack(wisps, hair=True),
            "brim": pack(locks, hair=True, hat=True),
            "tips": pack(wisps, hair=True, hat=True),
        }
    bpy.ops.wm.save_as_mainfile(filepath=str(out / "Toko-Cung-Head.blend"))
    parts[0] = parts[0].evaluated_get(bpy.context.evaluated_depsgraph_get())
    return {"skin": pack(parts), "eyes": eyes, "hair": hair}


if __name__ == "__main__":
    import sys

    folder = Path(sys.argv[-1])
    build(folder)
    for view in bpy.data.scenes:
        view.render.filepath = str(folder / (view.name + ".png"))
        bpy.ops.render.render(write_still=True, scene=view.name)
