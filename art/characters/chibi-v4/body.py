"""Sculpt garment cages in Explorer's Y-up bind pose using Blender."""

import itertools
import runpy
from math import cos, exp, pi, sin
from pathlib import Path

import bpy
from mathutils import Vector

api = runpy.run_path(str(Path(__file__).with_name("head.py")))
shell, paint, pack = (api[k] for k in ("shell", "paint", "pack"))
TAU = 2 * pi


def signed(t, p):
    return abs(t) ** p if t >= 0 else -(abs(t) ** p)


def loft(group, name, material, rows, sides=24):
    # Height, half-width, half-depth, centre x, centre z.
    rings = [
        [(x + w * sin(TAU * i / sides), y, z + d * cos(TAU * i / sides)) for i in range(sides)]
        for y, w, d, x, z in rows
    ]
    return shell(name, group, material, rings)


def tube(group, name, material, points, width, sides=7):
    rings = []
    pts = [Vector(p) for p in points]
    for i, c in enumerate(pts):
        axis = (pts[min(i + 1, len(pts) - 1)] - pts[max(0, i - 1)]).normalized()
        side = axis.cross(Vector((0, 1, 0)) if abs(axis.y) < 0.9 else Vector((1, 0, 0))).normalized()
        out = side.cross(axis)
        rings.append(
            [c + width * (sin(TAU * j / sides) * side + cos(TAU * j / sides) * out) for j in range(sides)]
        )
    return shell(name, group, material, rings, smooth=1)


def footwear(group, style, m):
    """One right shoe. The opposite last is reflected across the sagittal plane."""
    boot, slip = style == "boots", style == "slip-on"
    x0 = 0.126
    leather, details, accents = [], [], []

    def last(label, mat, rows, sole=False):
        rings = []
        for heel, toe, w, back, front in rows:
            row = []
            for j in range(32):
                a = TAU * j / 32
                u, v = signed(sin(a), 0.79), signed(cos(a), 0.80)
                z = (front + back + (front - back) * v) / 2
                # Narrow the arch and round the forefoot. Toe spring leaves
                # a broad, common ground contact patch for every outsole.
                arch = exp(-(((z - 0.015) / 0.061) ** 2))
                x = x0 + u * w * (1 - arch * (0.095 - 0.046 * u)) - 0.008 * (z / 0.24) ** 2
                spring = 0.022 * max(0, (z - 0.147) / 0.098) ** 2 if sole else 0
                row.append((x, heel + (toe - heel) * (0.5 + 0.5 * v) + spring, z))
            rings.append(row)
        return shell(label, group, mat, rings)

    rubber = m["outsole"] if boot else m["foam"]
    details.append(
        last(
            "Tread",
            m["outsole"],
            [
                (0.036, 0.036, 0.091, -0.114, 0.224),
                (0.036, 0.036, 0.101, -0.124, 0.232),
                (0.042, 0.042, 0.105, -0.128, 0.237),
                (0.052, 0.052, 0.106, -0.128, 0.238),
            ],
            True,
        )
    )
    details.append(
        last(
            "Midsole",
            rubber,
            [
                (0.048, 0.048, 0.105, -0.127, 0.237),
                (0.052, 0.052, 0.109, -0.131, 0.24),
                (0.077, 0.070, 0.109, -0.131, 0.24),
                (0.092, 0.075, 0.105, -0.127, 0.237),
                (0.095, 0.076, 0.098, -0.12, 0.233),
            ],
            True,
        )
    )
    if boot:
        # Shallow welt, a higher ankle and a padded collar.
        details.append(
            last(
                "Welt",
                m["stitch"],
                [
                    (0.085, 0.07, 0.107, -0.13, 0.239),
                    (0.094, 0.077, 0.107, -0.13, 0.239),
                    (0.095, 0.077, 0.1, -0.12, 0.232),
                ],
                True,
            )
        )
    collar = 0.331 if boot else 0.211 if slip else 0.243
    upper = [
        (0.075, 0.08, 0.092, -0.112, 0.229),
        (0.096, 0.094, 0.101, -0.119, 0.234),
        (0.134, 0.109, 0.102, -0.116, 0.231),
        (0.168, 0.131, 0.1, -0.112, 0.215),
        (0.181, 0.142, 0.097, -0.108, 0.181),
        (0.197, 0.154, 0.093, -0.101, 0.139),
        (0.202, 0.173, 0.091, -0.097, 0.108),
        (collar - 0.018, collar - 0.026, 0.092, -0.098, 0.087),
        (collar, collar, 0.095, -0.099, 0.084),
        (collar + 0.006, collar + 0.006, 0.086, -0.09, 0.079),
        (collar - 0.014, collar - 0.014, 0.068, -0.076, 0.066),
    ]
    leather.append(last("Upper", m["leather"], upper))
    leather.append(
        last(
            "Collar",
            m["leather"],
            [
                (collar - 0.042, collar - 0.038, 0.091, -0.099, 0.092),
                (collar - 0.03, collar - 0.029, 0.099, -0.104, 0.094),
                (collar, collar, 0.098, -0.102, 0.088),
                (collar + 0.007, collar + 0.005, 0.082, -0.092, 0.079),
                (collar - 0.009, collar - 0.013, 0.069, -0.078, 0.068),
            ],
        )
    )
    if slip:
        leather.append(
            tube(
                group,
                "Gore",
                m["leather"],
                [
                    (x0 - 0.073, 0.149, 0.115),
                    (x0 - 0.05, 0.166, 0.117),
                    (x0, 0.175, 0.118),
                    (x0 + 0.05, 0.166, 0.117),
                    (x0 + 0.073, 0.149, 0.115),
                ],
                0.014,
            )
        )
        accents.append(
            tube(
                group,
                "Vamp seam",
                m["foam"],
                [
                    (x0 + 0.079 * sin(a), 0.139 + 0.017 * abs(sin(a)), 0.111 + 0.092 * cos(a))
                    for a in [-1.6 + i * 0.2 for i in range(17)]
                ],
                0.003,
            )
        )
    else:
        # Eyelets and flat crossing rows follow the instep instead of a flat box.
        line = [(0.163, 0.147), (0.139, 0.162), (0.111, 0.181), (0.096, 0.21)]
        line.extend([(0.094, 0.245), (0.093, 0.279), (0.09, 0.311)] if boot else [(0.087, 0.233)])
        for (z0, y0), (z1, y1) in itertools.pairwise(line):
            for sign in [-1, 1]:
                points = [
                    (
                        x0 + 0.042 * sign * (2 * t - 1),
                        y0 + (y1 - y0) * t + 0.005 * sin(pi * t),
                        z0 + (z1 - z0) * t + 0.005 * sin(pi * t),
                    )
                    for t in (0, 0.25, 0.5, 0.75, 1)
                ]
                accents.append(tube(group, "Lace", m["cord"] if boot else m["foam"], points, 0.005))
        for sign in [-1, 1]:
            leather.append(
                tube(
                    group,
                    "Eyestay",
                    m["leather"],
                    [(x0 + 0.045 * sign, y - 0.006, z - 0.005) for z, y in line],
                    0.013,
                )
            )
        if not boot:
            for k in range(2):
                accents.append(
                    tube(
                        group,
                        "Quarter stripe",
                        m["cord"],
                        [
                            (x0 + 0.097, 0.099, 0.08 - k * 0.037),
                            (x0 + 0.094, 0.121, 0.056 - k * 0.037),
                            (x0 + 0.088, 0.17, 0.002 - k * 0.037),
                        ],
                        0.007,
                    )
                )
        else:
            leather.append(
                tube(
                    group,
                    "Pull tab",
                    m["leather"],
                    [(x0, 0.293, -0.099), (x0, 0.34, -0.115), (x0, 0.361, -0.099), (x0, 0.32, -0.086)],
                    0.012,
                )
            )
    return {"upper": pack(leather), "detail": pack(details, colored=True), "laces": pack(accents)}


def limbs(group, m):
    def limb(name, mat, rows):
        return loft(group, name, m[mat], rows, 20)

    def leg(name, mat, rows):
        return limb(name, mat, [(y, w, d, 0.126, z) for y, w, d, z in rows])

    sleeve = limb(
        "Sleeve",
        "cloth",
        [
            (1.017, 0.056, 0.057, 0.328, 0),
            (1.036, 0.066, 0.068, 0.327, 0),
            (1.058, 0.083, 0.086, 0.326, 0),
            (1.088, 0.088, 0.09, 0.326, 0.003),
            (1.14, 0.085, 0.087, 0.323, 0.005),
            (1.2, 0.081, 0.084, 0.316, 0),
            (1.226, 0.082, 0.084, 0.31, -0.003),
            (1.258, 0.088, 0.09, 0.306, 0),
            (1.342, 0.096, 0.099, 0.3, 0),
            (1.43, 0.107, 0.111, 0.284, 0),
            (1.493, 0.116, 0.118, 0.269, 0),
            (1.541, 0.108, 0.113, 0.254, 0),
            (1.576, 0.082, 0.087, 0.235, 0),
            (1.592, 0.043, 0.049, 0.212, 0),
        ],
    )
    cuff = limb(
        "Rib cuff",
        "rib",
        [
            (0.98, 0.064, 0.063, 0.33, 0),
            (0.989, 0.069, 0.069, 0.329, 0),
            (1.033, 0.079, 0.08, 0.327, 0),
            (1.044, 0.08, 0.08, 0.327, 0),
            (1.05, 0.066, 0.068, 0.326, 0),
        ],
    )
    arm = limb(
        "Arm",
        "skin",
        [
            (0.967, 0.039, 0.045, 0.331, 0),
            (0.995, 0.049, 0.05, 0.328, 0),
            (1.039, 0.05, 0.053, 0.325, 0),
            (1.118, 0.064, 0.064, 0.32, 0.004),
            (1.181, 0.069, 0.07, 0.314, 0.004),
            (1.216, 0.062, 0.062, 0.311, 0),
            (1.23, 0.062, 0.064, 0.31, -0.003),
            (1.247, 0.065, 0.065, 0.308, 0),
            (1.306, 0.078, 0.074, 0.304, 0),
            (1.399, 0.083, 0.081, 0.292, 0),
            (1.459, 0.079, 0.078, 0.285, 0),
        ],
    )
    tee = limb(
        "Short sleeve",
        "cloth",
        [
            (1.318, 0.088, 0.09, 0.305, 0),
            (1.324, 0.1, 0.101, 0.305, 0),
            (1.354, 0.102, 0.106, 0.302, 0),
            (1.426, 0.107, 0.11, 0.285, 0),
            (1.493, 0.112, 0.116, 0.269, 0),
            (1.55, 0.097, 0.097, 0.253, 0),
            (1.585, 0.061, 0.058, 0.228, 0),
            (1.592, 0.023, 0.028, 0.21, 0),
        ],
    )
    calf = leg(
        "Bare leg",
        "skin",
        [
            (0.175, 0.054, 0.056, 0),
            (0.239, 0.059, 0.061, -0.001),
            (0.308, 0.064, 0.069, -0.006),
            (0.398, 0.076, 0.085, -0.01),
            (0.47, 0.083, 0.089, -0.009),
            (0.518, 0.077, 0.078, -0.003),
            (0.552, 0.072, 0.074, 0.002),
            (0.576, 0.075, 0.077, 0.005),
            (0.606, 0.077, 0.078, 0.002),
            (0.686, 0.09, 0.093, -0.001),
            (0.756, 0.1, 0.105, -0.002),
            (0.799, 0.098, 0.102, 0),
        ],
    )
    sock = leg(
        "Crew sock",
        "knit",
        [
            (0.145, 0.056, 0.058, 0.008),
            (0.185, 0.068, 0.069, 0.003),
            (0.239, 0.069, 0.071, -0.002),
            (0.278, 0.07, 0.075, -0.005),
            (0.308, 0.073, 0.077, -0.006),
            (0.35, 0.081, 0.084, -0.008),
            (0.37, 0.08, 0.087, -0.009),
            (0.377, 0.085, 0.091, -0.009),
            (0.398, 0.084, 0.092, -0.009),
            (0.405, 0.076, 0.082, -0.009),
        ],
    )
    socks = [sock]
    for y in [0.366, 0.385]:
        socks.append(
            leg(
                "Sock stripe",
                "stripe",
                [
                    (y, 0.082, 0.09, -0.009),
                    (y + 0.002, 0.087, 0.094, -0.009),
                    (y + 0.009, 0.087, 0.094, -0.009),
                    (y + 0.011, 0.082, 0.09, -0.009),
                ],
            )
        )
    torso = limb(
        "Shirt",
        "cloth",
        [
            (0.978, 0.232, 0.161, 0, 0),
            (1.006, 0.249, 0.175, 0, 0),
            (1.034, 0.254, 0.181, 0, 0.003),
            (1.108, 0.24, 0.174, 0, 0.005),
            (1.24, 0.226, 0.165, 0, 0),
            (1.355, 0.244, 0.182, 0, 0.004),
            (1.46, 0.267, 0.185, 0, 0.004),
            (1.513, 0.269, 0.168, 0, 0),
            (1.564, 0.234, 0.142, 0, 0),
            (1.595, 0.176, 0.128, 0, 0),
            (1.619, 0.104, 0.1, 0, 0),
        ],
    )
    bpy.context.view_layer.update()
    graph = bpy.context.evaluated_depsgraph_get()

    def smooth(part):
        return pack([part.evaluated_get(graph)])

    return {
        "sleeve": smooth(sleeve),
        "cuff": pack([cuff]),
        "arm": smooth(arm),
        "tee": smooth(tee),
        "calf": smooth(calf),
        "sock": pack(socks, colored=True),
        "torso": smooth(torso),
    }


def trousers(group, m, style):
    # Bridge both leg tubes into one waistband. The inner leg vertices meet
    # at the crotch and share an edge through the front and back of the rise.
    shorts = style == "shorts"
    tights = style == "tights"
    leg = (
        [
            (0.645, 0.108, 0.116, 0),
            (0.653, 0.117, 0.122, 0),
            (0.687, 0.117, 0.122, 0),
            (0.697, 0.111, 0.12, 0),
            (0.754, 0.114, 0.12, 0),
        ]
        if shorts
        else [
            (0.174, 0.073, 0.073, 0),
            (0.21, 0.077, 0.08, 0),
            (0.247, 0.082, 0.086, 0),
            (0.262, 0.09, 0.092, -0.003),
            (0.286, 0.089, 0.095, -0.006),
            (0.325, 0.085, 0.092, -0.008),
            (0.407, 0.095, 0.101, -0.012),
            (0.468, 0.098, 0.104, -0.011),
            (0.525, 0.091, 0.093, -0.002),
            (0.558, 0.089, 0.091, 0.004),
            (0.573, 0.09, 0.096, 0.006),
            (0.602, 0.094, 0.097, 0.004),
            (0.65, 0.103, 0.108, 0.002),
            (0.765, 0.113, 0.119, 0),
        ]
    )
    rows = leg + [(0.816, 0.126, 0.126, 0)]
    upper = [
        (0.86, 0.24, 0.132),
        (0.906, 0.239, 0.149),
        (0.963, 0.235, 0.158),
        (1.014, 0.228, 0.155),
        (1.074, 0.214, 0.146),
    ]
    sides = 24
    points, faces, seam = [], [], {}
    for sign in [-1, 1]:
        rings = []

        def vertex(x, y, z, sign=sign):
            if abs(x) < 1e-6:
                key = (y, round(z, 5))
                if key in seam:
                    return seam[key]
                seam[key] = len(points)
            points.append((sign * x, y, z))
            return len(points) - 1

        for y, w, d, z in rows:
            scale = 1 if not tights else min(1, 0.818 + 0.2 * max(0, (y - 0.55) / 0.266))
            row = []
            for j in range(sides):
                a = -pi / 2 + TAU * j / sides
                row.append(vertex(0.126 + w * sin(a) * scale, y, z + d * cos(a) * scale))
            rings.append(row + [row[0]])
        for y, w, d in upper:
            rings.append(
                [vertex(w * sin(pi * j / sides), y, d * cos(pi * j / sides)) for j in range(sides + 1)]
            )
        for lo, hi in itertools.pairwise(rings):
            for j in range(sides):
                face = (lo[j], lo[j + 1], hi[j + 1], hi[j])
                faces.append(face[::sign])
        faces.append(tuple(rings[0][:-1][::-sign]))
        faces.append(tuple(rings[-1][::sign]))
    return api["mesh"](style, group, m["denim"], points, faces, smooth=2)


def hijab(group, mat):
    # The face opening, chin and flared hem are rows on the same cloth.
    # The angle of the opening shrinks to zero both above and under the face.
    rows = [
        (-0.437, 0.325, 0.196, 0),
        (-0.426, 0.332, 0.207, 0),
        (-0.39, 0.323, 0.221, 0),
        (-0.344, 0.294, 0.217, 0),
        (-0.313, 0.274, 0.187, 0),
        (-0.284, 0.234, 0.182, 0),
        (-0.255, 0.256, 0.208, 0),
        (-0.231, 0.288, 0.23, 0),
        (-0.212, 0.309, 0.252, 0.22),
        (-0.178, 0.339, 0.28, 0.56),
        (-0.123, 0.372, 0.313, 0.752),
        (-0.066, 0.396, 0.336, 0.806),
        (0.005, 0.408, 0.35, 0.806),
        (0.09, 0.407, 0.355, 0.772),
        (0.169, 0.395, 0.352, 0.731),
        (0.218, 0.38, 0.343, 0.641),
        (0.253, 0.368, 0.337, 0.491),
        (0.276, 0.36, 0.329, 0.305),
        (0.291, 0.354, 0.326, 0),
        (0.322, 0.342, 0.318, 0),
        (0.376, 0.31, 0.295, 0),
        (0.442, 0.263, 0.25, 0),
        (0.497, 0.192, 0.189, 0),
        (0.53, 0.119, 0.12, 0),
        (0.544, 0.052, 0.053, 0),
        (0.546, 0.008, 0.008, 0),
    ]
    points, faces, rings = [], [], []
    count = 44
    for y, w, d, opening in rows:
        row = []
        for i in range(count + int(opening > 0)):
            a = opening + (TAU - 2 * opening) * i / count
            flare = max(0, min(1, (-y - 0.249) / 0.17))
            # A bias fold crosses under the chin and softens at the temples.
            # The seam stays on the original face opening and shoulder fit.
            bias = y + 0.214 + 0.047 * sin(a) + 0.056 * cos(a)
            drape = exp(-((bias / 0.034) ** 2)) + 0.65 * exp(-(((bias + 0.084) / 0.031) ** 2))
            pleat = sin(5 * a - 3.6 * y) + 0.45 * sin(8 * a + 3.4 * y)
            fold = 0.018 * drape + 0.012 * pleat * exp(-(((y + 0.16) / 0.35) ** 2))
            fold += flare * (0.012 * sin(6 * a + 0.8) + 0.008 * sin(10 * a + 1.2))
            h = y + flare * (0.084 * sin(a) ** 2 - 0.016 * max(0, cos(a)) ** 6 + 0.012 * sin(3 * a - 0.5))
            x = (w + fold) * sin(a)
            z = (d + fold) * cos(a) - 0.014 + flare * 0.035
            # Ease the fold under a cap without changing the cheek opening.
            z -= 0.015 * exp(-(((y - 0.344) / 0.097) ** 2)) * max(0, cos(a)) ** 2
            # Keep the fabric off the placket as the chin dips during a wave.
            clearance = max(0, 1 - abs(y + 0.295) / 0.092)
            z += 0.035 * clearance * max(0, cos(a)) ** 3
            if opening and i in (0, count):
                # Roll the opening over the temples to meet the cheek.
                x *= 0.96
                z += 0.006
            row.append(len(points))
            points.append((x, h, z))
        rings.append(row if opening else row + [row[0]])
    for lo, hi in itertools.pairwise(rings):
        for i in range(count):
            faces.append((lo[i], lo[i + 1], hi[i + 1], hi[i]))
    faces.append(tuple(rings[-1][:-1]))
    # Fold the open edges inward to form a stitched hem.
    rim = [row[0] for row in rings[7:19]] + [row[-1] for row in rings[17:7:-1]]
    for loop, inset in [(rim, 0.023), (rings[0][:-1][::-1], 0.014)]:
        for i, n in enumerate(loop):
            x, y, z = points[n]
            points.append((x * 0.975, y + 0.009 * (1 if y < 0 else -1), z * (1 - inset * 4)))
        start = len(points) - len(loop)
        for i, n in enumerate(loop):
            j = (i + 1) % len(loop)
            faces.append((n, loop[j], start + j, start + i))
    cloth = api["mesh"]("Draped hijab", group, mat, points, faces, smooth=0)
    return cloth


def build(out, hand):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.name = "Explorer"

    def group(name):
        col = bpy.data.collections.new(name)
        scene.collection.children.link(col)
        return col

    m = {
        k: paint(k, color)
        for k, color in {
            "skin": "ffdfca",
            "cloth": "81ada5",
            "rib": "f5ecd0",
            "denim": "394e6c",
            "knit": "fff6e8",
            "stripe": "485672",
            "outsole": "393647",
            "foam": "fcf6ed",
            "leather": "3e5277",
            "cord": "d7ab77",
            "stitch": "ae7445",
            "scarf": "855e80",
        }.items()
    }

    def hide(obj):
        obj.hide_viewport = obj.hide_render = True

    def mirror(obj):
        obj.modifiers.new("Opposite side", "MIRROR")

    upper = group("Tops and arms")
    body = limbs(upper, m)
    for obj in upper.objects:
        if obj.name != "Shirt":
            mirror(obj)
        if obj.name in ("Sleeve", "Rib cuff"):
            hide(obj)
    # A folded hood hangs between the shoulder blades, clear of the neckline.
    hood = loft(
        upper,
        "Folded hood",
        m["cloth"],
        [
            (1.242, 0.036, 0.008, 0, -0.175),
            (1.258, 0.095, 0.032, 0, -0.181),
            (1.318, 0.159, 0.049, 0, -0.187),
            (1.377, 0.194, 0.056, 0, -0.177),
            (1.424, 0.212, 0.044, 0, -0.163),
            (1.442, 0.213, 0.065, 0, -0.172),
            (1.477, 0.213, 0.063, 0, -0.161),
            (1.515, 0.202, 0.04, 0, -0.135),
            (1.548, 0.168, 0.03, 0, -0.105),
            (1.553, 0.137, 0.013, 0, -0.1),
        ],
    )
    bpy.context.view_layer.update()
    body["hood"] = pack([hood.evaluated_get(bpy.context.evaluated_depsgraph_get())])
    hide(hood)
    verts = hand["vertices"]
    palm = api["mesh"](
        "Palm",
        upper,
        m["skin"],
        [(x + 0.328, y + 0.998, z) for x, y, z in zip(verts[::3], verts[1::3], verts[2::3])],
        list(zip(*[iter(hand["indices"])] * 3)),
    )
    mirror(palm)
    lower = group("Bottoms")
    for style in ("shorts", "trousers", "tights"):
        item = trousers(lower, m, style)
        bpy.context.view_layer.update()
        body[style] = pack([item.evaluated_get(bpy.context.evaluated_depsgraph_get())])
        if style != "shorts":
            hide(item)
    for style in ("sneakers", "boots", "slip-on"):
        col = group(style)
        body[style] = footwear(col, style, m)
        for obj in col.objects:
            mirror(obj)
        if style != "sneakers":
            col.hide_render = col.hide_viewport = True
    head = group("Head and scarf")
    parts = api["sculpt"](head, paint("Face", "ffdfca"))
    api["expression"](head, parts)
    scarf = hijab(head, m["scarf"])
    bpy.context.view_layer.update()
    body["hijab"] = pack([scarf.evaluated_get(bpy.context.evaluated_depsgraph_get())])
    for obj in head.objects:
        obj.location.z = 1.9
        obj.scale = (1.08,) * 3
    fashion = runpy.run_path(str(Path(__file__).with_name("fashion.py")))
    body["fashion"] = fashion["collection"](group, api, tube)
    api["studio"](scene)
    scene.camera.location.z += 1.105
    scene.camera.data.ortho_scale = 2.86
    for obj in scene.objects:
        if obj.type == "LIGHT":
            obj.location.z += 1.1
    bpy.ops.wm.save_as_mainfile(filepath=str(out / "Toko-Cung-Body.blend"))
    return body
