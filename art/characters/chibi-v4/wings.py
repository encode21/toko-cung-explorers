"""Right wing in hinge space. The exporter mirrors the complete panel for the left."""

from math import cos, pi, sin

from mathutils import Vector

FEATHERED = ("seraph", "small-wings", "prism", "turbo", "phoenix")
STYLES = (*FEATHERED, "nightfall", "monarch", "sylvan")


def sculpt(col, api, style):
    # Bake light along the quill and shade overlaps into the vertices. The game
    # needs no alpha cards or per-feather draw calls, even viewed from behind.
    parts = {}

    def piece(name, layer, rows):
        if layer not in parts:
            mat = api["paint"](layer, "ffffff", 0.61)
            parts[layer] = (mat, [])
        mat, meshes = parts[layer]
        rings = [[point for point, tint in row] for row in rows]
        obj = api["shell"](name, col, mat, rings, smooth=0)
        colors = iter([tint for row in rows for _, tint in row])
        api["tint"](obj, lambda *_: next(colors))
        meshes.append(obj)

    def shade(color, light):
        return tuple(min(1, c * light) for c in color[:3]) + (1,)

    def sweep(name, start, joint, tip, width, depth, ramp, layer="WingDye", profile=None, sides=6):
        a, b, c = map(Vector, (start, joint, tip))

        rows = []
        for j, weight in enumerate(profile):
            t = j / (len(profile) - 1)
            p = a * (1 - t) ** 2 + b * (2 * t * (1 - t)) + c * t**2
            tangent = (b - a).lerp(c - b, t).normalized()
            normal = Vector((-tangent.y, tangent.x, 0)).normalized()
            out = tangent.cross(normal)
            color = api["blend"](ramp[0], ramp[1], min(1, t * 2))
            fade = max(0, (t - 0.35) / 0.65) ** 0.52 if style == "prism" else max(0, 2 * t - 1)
            color = api["blend"](color, ramp[2], fade)
            row = []
            for i in range(sides):
                phi = 2 * pi * i / sides
                u, v = cos(phi), sin(phi)
                # Both faces have a raised shaft and turned-down trailing edge.
                point = (
                    p + normal * (width * weight * u) + out * (depth * weight**0.62 * v * (1 - 0.43 * abs(u)))
                )
                light = 1 - 0.49 * abs(u) ** 2 + 0.115 * u
                row.append((point, shade(color, light)))
            rows.append(row)
        piece(name, layer, rows)

    def colors(*values):
        return tuple(api["rgb"](value) for value in values)

    ivory = colors("998fa1", "fff6de", "fffdf5")
    pearl = colors("928da5", "f8f7ff", "fffdf5")
    gold = colors("835534", "ffdd97", "fff2bc")
    # A curved, padded root reaches into the back at every hinge angle.
    sweep(
        "Root",
        (-0.053, 0, 0.15),
        (0.047, -0.025, -0.021),
        (0.397, 0.154, -0.026),
        0.111,
        0.095,
        pearl,
        profile=(0.63, 1, 1, 0.86, 0.41),
    )
    if style in FEATHERED:
        # Primaries follow the outer silhouette. Two shorter rows of coverts
        # rise above them on both sides, hugging the curve of the leading edge.
        if style == "prism":
            # Hawk with a steep shoulder, barred umber tips and a long trailing edge.
            tips = [
                (1.98, -0.33),
                (1.93, -0.565),
                (1.80, -0.763),
                (1.655, -0.901),
                (1.49, -0.934),
                (1.338, -0.859),
                (1.17, -0.777),
                (0.992, -0.709),
                (0.835, -0.616),
                (0.69, -0.53),
                (0.53, -0.46),
                (0.38, -0.36),
            ]
            flight = colors("796358", "eed6a8", "472e2d")
            mantle = colors("856d5e", "faf0d8", "c09d78")
        elif style == "small-wings":
            tips = [
                (1.57, 0.039),
                (1.482, -0.194),
                (1.38, -0.406),
                (1.281, -0.572),
                (1.171, -0.728),
                (1.035, -0.82),
                (0.895, -0.83),
                (0.745, -0.763),
                (0.596, -0.655),
                (0.463, -0.528),
                (0.335, -0.409),
            ]
            flight = colors("d38da5", "fffcfa", "fc8aad")
            mantle = colors("f0b1c4", "fffafa", "ffd6e6")
        elif style == "phoenix":
            tips = [
                (1.84, 1.42),
                (2.06, 1.055),
                (1.904, 0.89),
                (2.122, 0.594),
                (1.764, 0.478),
                (1.945, 0.247),
                (1.71, 0.106),
                (1.46, -0.023),
                (1.31, -0.154),
                (1.202, -0.392),
                (0.96, -0.325),
                (0.857, -0.525),
                (0.562, -0.42),
            ]
            flight = colors("c43445", "ffdc66", "ff5236")
            mantle = colors("bc344b", "ff9455", "fff1a5")
        elif style == "turbo":
            tips = [
                (2.017, 1.342),
                (1.94, 1.009),
                (1.838, 0.805),
                (2.053, 0.628),
                (1.785, 0.454),
                (1.864, 0.282),
                (1.64, 0.116),
                (1.486, -0.039),
                (1.251, -0.159),
                (1.143, -0.34),
                (0.888, -0.37),
                (0.694, -0.449),
                (0.473, -0.413),
            ]
            flight = colors("537aca", "c0f6ff", "fcffff")
            mantle = colors("6079be", "b4dfff", "f5fdff")
        else:
            tips = [
                (2.045, 1.232),
                (2.018, 0.969),
                (1.982, 0.734),
                (1.9, 0.493),
                (1.802, 0.291),
                (1.706, 0.109),
                (1.562, -0.021),
                (1.402, -0.141),
                (1.225, -0.241),
                (1.064, -0.315),
                (0.902, -0.368),
                (0.746, -0.406),
                (0.576, -0.406),
                (0.421, -0.355),
            ]
            flight = colors("9299ba", "f3f4ff", "fffdf7")
            mantle = colors("a7aaca", "fffffd", "edf1ff")

        falling = style in ("small-wings", "prism")

        def shoulder(u):
            if falling:
                return 0.034 + 0.87 * u, 0.047 + 0.701 * sin(1.8 * u) - 0.195 * u**4
            return 0.029 + 1.23 * u, 0.067 + 0.79 * u - 0.028 * sin(pi * u)

        def feather(row, u, point, width, thickness, palette, layer):
            x, y = shoulder(u)
            tx, ty = point
            # Camber varies gradually across the fan. The outermost feathers
            # curl upward in flight and down on the folded rose and hawk cuts.
            bow = (-0.28 if not falling else 0.086) * u + 0.038 * sin(6 * u)
            z = -0.11 * x
            end_z = -0.11 * tx + 0.022 * sin(11 * u)
            start = (x - 0.065, y - 0.023, z)
            mid = (
                (x + tx) * 0.5 + (0.17 if falling else 0.06) * u,
                (y + ty) * 0.5 + bow,
                (z + end_z) * 0.5 + 0.032,
            )
            tip = (tx, ty, end_z)
            profile = (0.41, 0.954, 1, 0.903, 0.573, 0.03) if row == 0 else (0.57, 1, 0.8, 0.024)
            sweep(
                ("Flight", "Median", "Lesser")[row],
                start,
                mid,
                tip,
                width,
                thickness,
                palette,
                layer,
                profile,
                6,
            )

        for i, tip in enumerate(tips):
            u = 1 - i / (len(tips) - 1)
            layer = "WingDye"
            if style in ("turbo", "phoenix") and i % 3 == 0:
                layer = "WingSilk"
            feather(0, u, tip, 0.121 + 0.073 * u, 0.039, flight, layer)
        for row, count in [(1, 11), (2, 8)]:
            for i in range(count):
                u = (i + 0.31) / count
                x, y = shoulder(u)
                length = (0.49 if row == 1 else 0.293) * (0.695 + 0.36 * u)
                dx = (0.213 + 0.238 * u if not falling else 0.227 + 0.08 * u) * (1 if row == 1 else 0.603)
                if style in ("turbo", "phoenix"):
                    dx *= 1.17 + 0.21 * sin(4 * i)
                    length *= 1.09 + 0.22 * cos(3 * i)
                target = (x + dx, y - length * (1 - 0.36 * u if not falling else 1) + 0.02 * sin(5 * i))
                palette = mantle if row == 1 or style == "turbo" else pearl
                if style == "phoenix" and row == 2:
                    palette = gold
                if style == "prism" and row == 2:
                    palette = ivory
                feather(
                    row,
                    u,
                    target,
                    0.117 if row == 1 else 0.115,
                    0.089 if row == 1 else 0.126,
                    palette,
                    "WingDye" if row == 1 else "WingSilk",
                )
        # The crest joins the inner vanes into a gently arched shoulder.
        x, y = shoulder(1)
        sweep(
            "Crest",
            (0.012, 0.006, 0),
            (0.48, 0.814 if falling else 0.361, -0.053),
            (x + 0.078, y - 0.027, -0.15),
            0.069,
            0.055,
            mantle,
            "WingSilk",
            (0.5, 1, 1, 0.935, 0.71, 0.34, 0.03),
            6,
        )

    else:
        # Follow a curved bone or a silk vein with a smoothly changing radius.
        def stem(a, b, c, w, palette, layer="WingSilk"):
            sweep(
                "Vein",
                (*a, 0),
                (*b, -0.078),
                (*c, -0.146),
                w,
                w,
                palette,
                layer,
                (0.92, 1, 0.9, 0.77, 0.56, 0.38, 0.075),
            )

        def cabochon(x, y, z, r, palette, layer="WingSilk"):
            sweep(
                "Dew", (x, y - r, z), (x, y, z), (x, y + r, z), r, 0.68 * r, palette, layer, (0.1, 1, 0.1), 4
            )

        if style == "nightfall":
            # The outer arm leads to a hooked thumb. Each membrane has an
            # independent catenary between fingers, visible from either side.
            joint = (0.881, 0.824)
            ends = [
                (0.242, -0.291),
                (0.644, -0.533),
                (1.189, -0.584),
                (1.691, -0.344),
                (2.052, -0.13),
                (1.771, 0.522),
            ]
            bends = [
                (0.405, 0.595),
                (0.498, 0.069),
                (1.07, 0.217),
                (1.588, 0.373),
                (1.874, 0.719),
                (1.441, 0.935),
            ]
            bone = colors("312a49", "544466", "181d3b")
            azure = colors("5592be", "afefff", "559ac8")

            def rib(i, t):
                return (
                    Vector((*joint, 0)) * (1 - t) ** 2
                    + Vector((*bends[i], -0.078)) * (2 * t * (1 - t))
                    + Vector((*ends[i], -0.146)) * t * t
                )

            for i in range(len(ends) - 1):
                rows = []
                for j in range(6):
                    t = 0.058 + 0.942 * j / 5
                    ring = []
                    for k in range(12):
                        u = k / 6 if k <= 6 else (12 - k) / 6
                        drape = sin(pi * u)
                        p = rib(i, t).lerp(rib(i + 1, t), u)
                        p.y += drape * t**3 * (0.268 if i < 4 else 0.073)
                        p.z -= drape * 0.077 * t
                        p.z += (1 if k < 6 else -1) * 0.016 * drape
                        tint = api["blend"](azure[0], azure[1], min(1, 0.22 + t * 0.53 + drape * 0.26))
                        ring.append((p, shade(tint, 0.62 + 0.36 * drape + 0.08 * sin(15 * t + 6 * u))))
                    rows.append(ring)
                piece("Sail", "WingDye", rows)
            for i, tip in enumerate(ends):
                stem(joint, bends[i], tip, 0.039 if i not in (0, 5) else 0.061, bone)
                if i == len(ends) - 1:
                    continue
                x, y = tip
                sweep(
                    "Talon",
                    (x, y + 0.065, -0.138),
                    (x + 0.018, y - 0.036, -0.146),
                    (x - 0.033, y - 0.116, -0.15),
                    0.03,
                    0.03,
                    ivory,
                    "WingSilk",
                    (0.68, 1, 0.7, 0.045),
                    4,
                )
            sweep(
                "Arm",
                (0.008, -0.031, 0),
                (0.339, 0.173, 0),
                (*joint, 0),
                0.096,
                0.064,
                bone,
                "WingSilk",
                (0.84, 1, 0.876, 0.88, 0.81, 0.48),
            )
            stem((0.8, 0.701), (0.842, 0.998), (0.611, 1.214), 0.071, bone)
            stem(joint, (1.453, 1.017), (1.941, 0.355), 0.061, bone)
            for x, y, r in [(0.866, 0.784, 0.087), (1.315, 0.802, 0.043), (1.653, 0.644, 0.034)]:
                cabochon(x, y, -0.042, r, azure, "WingGlow")
        else:
            butterfly = style == "monarch"
            # Rounded swallowtail lobes versus narrow, windblown willow leaves.
            if butterfly:
                petals = [
                    ((1.909, 1.136), (1.431, 0.205), 0.428),
                    ((1.444, 0.021), (1.24, -0.15), 0.274),
                    ((1.537, -0.719), (1.021, -0.246), 0.337),
                ]
                iris = colors("853868", "fff6ea", "ef80b1")
                border = colors("582756", "a84273", "622759")
            else:
                petals = [
                    ((1.617, 1.32), (0.974, 0.226), 0.23),
                    ((2.037, 0.724), (1.269, 0.111), 0.221),
                    ((1.779, 0.004), (1.113, 0.141), 0.166),
                    ((1.611, -0.64), (0.9, -0.141), 0.184),
                    ((1.075, -0.892), (0.747, -0.181), 0.124),
                ]
                iris = colors("bdf1de", "fffdeb", "9cf3e3")
                border = colors("397866", "75c4a4", "e2dbae")
            for (x, y), (u, v), w in petals:
                ramp = (
                    (0.024, 0.31, 0.664, 0.931, 1, 0.974, 0.827, 0.178)
                    if butterfly
                    else (0.03, 0.64, 0.96, 1, 0.729, 0.358, 0.01)
                )
                sweep(
                    "Border",
                    (0.024, 0.025, 0),
                    (u, v, -0.078),
                    (x, y, -0.146),
                    w,
                    0.048,
                    border,
                    "WingSilk",
                    ramp,
                    6,
                )
                sweep(
                    "Petal",
                    (0.065, 0.044, 0),
                    (u * 0.951, v * 0.964, -0.078),
                    (x * 0.936, y * 0.906, -0.146),
                    w * 0.834,
                    0.088,
                    iris,
                    "WingDye",
                    ramp,
                    6,
                )
                for side in (-1, 1):
                    sweep(
                        "Filament",
                        (0.045, 0.026, side * 0.036),
                        (u, v, -0.079 + side * 0.126),
                        (x * 0.905, y * 0.924, -0.146 + side * 0.037),
                        0.012,
                        0.012,
                        ivory,
                        "WingSilk",
                        (0.6, 1, 0.71, 0.1),
                        4,
                    )
                for j in (-1, 0, 1):
                    t = 0.825 - 0.074 * abs(j)
                    p = (
                        Vector((0.024, 0.025)) * (1 - t) ** 2
                        + Vector((u, v)) * (2 * t * (1 - t))
                        + Vector((x, y)) * t * t
                    )
                    p += Vector((-y, x)).normalized() * w * 0.56 * j
                    for side in (-1, 1):
                        cabochon(p.x, p.y, -0.146 * t + 0.065 * side, 0.039 if j == 0 else 0.025, ivory)
            stem((0.03, 0.077), (0.923, 1.088), (1.804, 1.218), 0.022, gold)
            stem((0.228, -0.104), (0.707, -1.204), (1.319, -0.948), 0.017, gold)
            for x, y in [(1.806, 1.216), (1.316, -0.942)]:
                cabochon(x, y, -0.146, 0.041, ivory, "WingGlow")

    return {layer: api["pack"](objects, colored=True) for layer, (_, objects) in parts.items()}
