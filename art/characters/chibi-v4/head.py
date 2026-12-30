"""Editable chibi head. Model in Y-up head space, convert to Blender Z-up at the mesh boundary."""

from math import cos, exp, pi, radians, sin, sqrt
from pathlib import Path

import bpy
from mathutils import Vector

TAU = 2 * pi
PROFILE = [  # height, half width, depth, fore/aft centre
    (-0.235, 0.022, 0.026, 0.093),
    (-0.229, 0.082, 0.111, 0.081),
    (-0.207, 0.180, 0.194, 0.046),
    (-0.162, 0.261, 0.248, 0.020),
    (-0.108, 0.303, 0.282, 0.006),
    (-0.073, 0.321, 0.295, -0.001),
    (-0.052, 0.330, 0.302, -0.006),
    (-0.014, 0.335, 0.302, -0.011),
    (0.035, 0.336, 0.304, -0.014),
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


def shell(name, group, mat, rings, closed=True, smooth=2, uv=None, open_hem=False):
    cols = len(rings[0])
    faces = []
    for i in range(len(rings) - 1):
        for j in range(cols if closed else cols - 1):
            a = i * cols + j
            b = i * cols + (j + 1) % cols
            faces.append((a, b, b + cols, a + cols))
    if closed:
        faces.append(tuple(reversed(range(cols))))
        if not open_hem:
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


def ear(group, skin, side):
    # One closed shell, with a small recessed concha inside a rolled helix.
    # Its opening faces partly outward so the fold reads in both profiles.
    rows = []
    for radius, depth in [
        (0.09, -0.052), (0.53, -0.047), (0.91, -0.027), (1, 0),
        (0.94, 0.026), (0.77, 0.041), (0.60, 0.043), (0.45, 0.038),
        (0.31, 0.029), (0.09, 0.027),
    ]:
        row = []
        for j in range(20):
            a = TAU * j / 20
            v = radius * sin(a)
            u = 0.052 * radius * cos(a) * (1 + 0.11 * v) + side * 0.009 * v
            fold = depth + 0.009 * max(0, 1 - radius * 1.6) * max(0, -v)
            row.append((side * (0.333 + 0.63 * fold) + 0.777 * u,
                        -0.006 + 0.066 * v, 0.777 * fold - side * 0.63 * u))
        rows.append(row)
    return shell("Ear", group, skin, rows, smooth=1)


def sculpt(group, skin):
    rings = []
    for y, w, d, z in PROFILE:
        row = []
        # Move some meridians to the bridge. Keep the nape and hat fit.
        for j in range(40):
            a = TAU * j / 40
            a -= 0.46 * sin(a) * max(0, cos(a)) ** 2
            x = w * sin(a)
            depth = z + d * cos(a)
            if cos(a) > 0:
                # The eye wraps around a rounded orbit above the fullest
                # part of the cheek. Keep the rim clear in true side view.
                orbit = exp(-(((y - 0.023) / 0.091) ** 2))
                cheek = exp(-(((y + 0.093) / 0.062) ** 2))
                depth += (0.011 * cheek - 0.029 * orbit) * sin(2 * a) ** 2
                depth += 0.004 * exp(-((x / 0.055) ** 2 + ((y + 0.016) / 0.062) ** 2))
                depth += 0.032 * exp(-((x / 0.019) ** 2 + ((y + 0.052) / 0.018) ** 2))
                depth += 0.011 * exp(-((x / 0.037) ** 2 + ((y + 0.114) / 0.034) ** 2))
            row.append((x, y, depth))
        rings.append(row)
    skull = shell("Head", group, skin, rings)
    return [skull, ear(group, skin, -1), ear(group, skin, 1)]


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
        # Flatten the upper face into a ribbon. Preserve the convex shoulders
        # and roll one edge down into the next lock, rather than a round tube.
        sides = 5 if fine else 6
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
            roll = 0.18 * sin(pi * t) if not tied else 0
            row = []
            for j in range(sides):
                phi = TAU * (j / sides - 0.5)
                across_width = sin(phi)
                crown = cos(phi) + 0.18 * across_width**2 + roll * across_width
                row.append(centre + across * (w * across_width) + out * (w * depth * crown))
                uv.append((j / sides, dye_start + (1 - dye_start) * t))
            rings.append(row)
        obj = shell(name, group, mat, rings, uv=uv)
        obj["dye_start"] = dye_start
        obj["flow"] = flow
        obj["tied"] = tied
        (wisps if fine else locks).append(obj)

    # Each entry describes an open or parted forehead, direction of the brush,
    # crest volume, tip rhythm and the end of the back panel in Head space.
    part, brow, comb, volume, lobes, nape = {
        "short": (0.15, .172, .46, .033, 9, -.175),
        "buzz": (.04, .254, .07, .013, 17, -.129),
        "buns": (.03, .166, .19, .032, 10, -.239),
        "sidepart": (-.62, .226, .96, .046, 7, -.185),
        "spiky": (-.39, .184, .68, .054, 11, -.186),
        "bob": (.23, .158, -.46, .046, 9, -.299),
        "hime": (0, .147, .02, .032, 13, -.648),
        "waves": (-.08, .225, .32, .071, 8, -.645),
        "ponytail": (-.45, .208, .72, .029, 7, -.24),
        "twintails": (.12, .166, -.29, .035, 10, -.238),
        "braids": (0, .242, .08, .035, 7, -.242),
        "topknot": (-.15, .258, .17, .024, 8, -.24),
        "sidetail": (.54, .181, -.72, .042, 8, -.24),
        "pixie": (.63, .166, -.89, .051, 9, -.232),
        "curtains": (0, .244, .02, .049, 7, -.235),
        "curls": (-.13, .164, .24, .063, 8, -.234),
    }[style]
    long = style in ("bob", "waves", "hime")
    tied = style in ("buns", "ponytail", "twintails", "braids", "topknot", "sidetail")
    twin = style in ("twintails", "braids", "buns")
    flat = style in ("buzz", "hime")
    parted = style in ("waves", "curtains", "braids", "topknot", "sidepart", "ponytail")
    # Interior start of the taper and remaining density at its edge. A tied
    # cut retains a full nape. A skin fade is reserved for the buzz cut.
    taper_start, edge_density = {
        "buzz": (.51, .012), "short": (.69, .037), "sidepart": (.64, .043),
        "spiky": (.59, .03), "pixie": (.79, .36), "curtains": (.82, .43),
        "curls": (.81, .39), "topknot": (.85, .47), "braids": (.91, .62),
        "buns": (.88, .53), "ponytail": (.86, .57), "twintails": (.91, .61),
        "sidetail": (.89, .58), "waves": (.91, .65), "bob": (.91, .67),
        "hime": (.94, .78),
    }[style]
    cropped = style in ("short", "sidepart", "spiky", "buzz")

    def ease(v):
        t = min(1, max(0, v))
        return t * t * (3 - 2 * t)

    def contour(y):
        # Sample the actual skull at the height of this part of the hem.
        # The nape leaves room for tied hair before rounding under the skull.
        if y < -.14 and not cropped:
            # Turn under in two axes. The lower hair gathers behind the neck
            # instead of leaving squared corners visible beyond the jaw.
            roll = min(1, (-y - .14) / .105)
            return .276 - .174 * roll**1.54, .261 - .132 * roll**1.32, .016
        y = max(-.209, min(y, .503))
        for (y0, w0, d0, z0), (y1, w1, d1, z1) in zip(PROFILE, PROFILE[1:]):
            if y <= y1:
                f = (y - y0) / (y1 - y0)
                return w0 + f * (w1 - w0), d0 + f * (d1 - d0), z0 + f * (z1 - z0)

    # A single surface from the whorl to the turned-in hem. The angular
    # coordinate follows the part or tie, keeping fibre UVs and folds together.
    def path(a, t, lip=0, colors=None):
        side = abs(a)
        front = 1 - ease((side - .76) / .68)
        back = ease((side - 1.39) / .85)
        curtain = ease((side - (1.12 if style == "hime" else .95)) / .51) if long else 0
        groove = lobes * a + .74 * sin(3 * a - comb) + .47 * sin(4 * a + part)
        split = exp(-(((a - part) / .34) ** 2))
        fringe = brow + (.004 if flat else .018) * sin(groove) - .039 * comb * sin(3.2 * a + .33)
        if parted:
            fringe += .041 * split - .065 * sin(1.46 * (a - part)) ** 2
        if style in ("sidetail", "pixie"):
            fringe -= .071 * exp(-(((a + .46) / .32) ** 2))
        if style == "curls":
            fringe += .027 * sin(4 * a)
        # The ear centre is at z=0, just ahead of the scalp meridian.
        # Let the narrow temple point descend in front, then open over it.
        temple = exp(-(((side - 1.245) / .148) ** 2))
        ear = .027 + .063 * exp(-(((side - 1.59) / .225) ** 2))
        ear -= (.041 if cropped else .065) * temple
        ear += .004 * sin(4 * a + comb)
        if style == "curtains":
            fringe -= .035 * split + .075 * sin(a * 1.5) ** 2
        if style in ("bob", "twintails", "buns", "short", "pixie", "hime"):
            fringe += .044 - .018 * sin(4 * a + comb)
        edge = fringe * front + (1 - front) * (ear + back * (nape - ear))
        edge += (.003 if flat or tied else .009) * cos(8 * a + .4) * back
        if not long:
            edge += (.050 if cropped else .027) * back * sin(1.4 * (pi - side))**2
        edge += (.006 if not flat else .002) * front * sin(12 * a + 2.8 * sin(3.4 * a))
        if long:
            ends = (.009 if flat else .022) * sin(groove) + .006 * cos(4 * a + .18)
            edge = edge * (1 - curtain) + (nape + ends) * curtain
        stop = (0.117 - edge) / .416
        arc = t * (pi / 2 + stop)
        latitude = min(pi / 2, arc)
        h = sin(latitude)
        bend = sin(pi * t)
        v = ease(arc / 1.61)
        fan = .26 * sin(a - part) * sin(pi * v) if parted else 0
        rear = sin((2 if twin else 1) * a)
        drift = (.42 * rear * sin(pi * t) if tied else .13 * sin(4.83 * t + .43 * sin(3 * a)))
        drift *= 1 - .92 * ease((t - .67) / .33)
        if tied:
            drift += .24 * sin(a - .39 * comb) * sin(pi * (t - .07)) * back
        angle = a - comb * front * (1 - v) - fan + (1 - front) * drift
        if not tied and not long:
            angle += .23 * comb * (1 - front) * sin(pi * t) * (.76 + .24 * cos(a))
        phase = groove + .65 * sin(3.6 * t + .58 * sin(a))
        relief = cos(phase) + .26 * cos(2 * phase - .26)
        fold = .0013 if style == "buzz" else (.011 if tied else .0125)
        rise = volume * (.88 + .38 * front) * (.73 + .46 * bend) + fold * relief * h
        if parted:
            rise -= .024 * split * front * (.5 + .5 * bend)
        if style == "curls":
            rise += .024 * sin(8 * t + groove) * h
            angle += .12 * sin(8 * t + sin(3 * a)) * h
        if style == "waves":
            rise += curtain * .052 * sin(10.1 * t + 1.54 * sin(a)) * ease((t - .36) / .52)
        if style == "bob":
            rise += curtain * (.021 * bend - .048 * t**8)
        # Match the jaw and turn the underside in before it meets the neck.
        drop = max(0, arc - pi / 2)
        taper = 1 - (1 - curtain) * .38 * ease((drop - .29) / .68)
        # Maintain clearance over the mastoid even at a valley between
        # strands. The roll meets the head only below the occipital curve.
        rise += .025 * (1 - curtain) * ease(drop / .38)
        radius = h * (0.366 + rise - (.052 if long else .158) * lip**1.65) * taper
        x = radius * sin(angle) + part * .17 * (1 - v) ** 2
        z = -.016 + .943 * radius * cos(angle) - .074 * curtain * back * drop**2
        y = .117 + (.416 + rise * .67) * cos(latitude) - .416 * drop - .032 * lip * (1 - lip) + .021 * lip**3
        # The same surface carries the volume, cut line, rolled underside
        # and density mask. Refit the edge in head space before shading it.
        fringe_weight = (1 - front) * (1 - curtain)
        rim = ease((t - .69) / .31)
        close = ease((t - (.36 if cropped else .53)) / (.59 if cropped else .46))
        if style == "buzz":
            close = ease((t - .1) / .57)
            fringe_weight = 1
            y -= .025 * (1 - close)
        width, depth, centre = contour(y)
        slack = (.007 if cropped else .016) + .006 * (1 - rim)
        if style == "buzz":
            slack = .006 + .007 * (1 - rim)
        elif not cropped:
            slack += .018 * (1 - rim) + .01 * back
        slack += (.002 if cropped else .006) * relief * (1 - rim)
        slack -= .042 * lip
        if lip:
            y -= .009 * lip * fringe_weight
        fit = close * fringe_weight
        if not cropped:
            fit = (1 - curtain) * (1 - front) * ease((t - .35) / .64)
        x += ((width + slack) * sin(angle) - x) * fit
        z += (centre + (depth + slack) * cos(angle) - z) * fit
        # Feather overhanging bangs without collapsing their arch or length.
        if style != "buzz":
            tuck = rim * front * (1 - curtain) * (.75 if tied and parted else .39)
            x += tuck * ((width + .015) * sin(angle) - x)
            z += tuck * (centre + (depth + .017) * cos(angle) - z)
        if colors is not None:
            start = taper_start + .047 * sin(4 * a + .7) + .029 * cos(3 * a)
            if style == "buzz":
                start += .23 * front
            weight = ease((t - start) / (1 - start))
            floor = edge_density + (.71 * front if style == "buzz" else 0)
            if not cropped:
                floor = .9 + .1 * floor - .32 * temple
            density = 1 - weight * fringe_weight * (1 - floor)
            if style != "buzz":
                density -= .043 * ease((t - .87) / .13) * front * (1 - curtain)
            if cropped and style != "buzz":
                density = 1 - (1 - density)**1.56
            if cropped:
                density *= 1 - .93 * lip * (1 - front)
            elif tied:
                density *= 1 - .065 * ease((t - .924) / .076) * front
            # Store density and comb direction detail, never the player's tint.
            colors.append((max(0, density), .66 + .22 * relief, .125 if style == "buzz" else .9))
        return Vector((x, y, z)), Vector((sin(angle) * h, cos(latitude), cos(angle) * h))

    cols, rows = (52, 16) if long else (40, 11) if tied else (44, 12) if style == "buzz" else (48, 14)
    rings, uv, density = [], [], []
    for row in range(rows + 3):
        t = max(.008, min(1, row / rows))
        ring = []
        for col in range(cols):
            a = pi - TAU * col / cols
            ring.append(path(a, t, max(0, row - rows) / 2, density)[0])
            # Mirror the periodic fibres at the rear seam instead of
            # interpolating the entire texture across one narrow triangle.
            u = 6 * min(col, cols - col) / cols + .065 * sin(3 * a + 4 * t)
            v = t + .057 * sin(3 * a + comb) * sin(pi * t)
            uv.append((u, v if row else 0))
        rings.append(ring)
    surface = shell("Comb " + style, group, mat, rings, uv=uv, open_hem=True)
    surface["dye_start"], surface["flow"], surface["tied"] = 0, (.48 if long else .039 if tied else .075), False
    mask = surface.data.color_attributes.new(name="Density", type="FLOAT_COLOR", domain="POINT")
    for target, value in zip(mask.data, density):
        target.color = (*value, 1)
    locks.append(surface)
    if style == "buzz":
        return locks, wisps

    # Short wisps have roots tucked into the same ridge. Neither their
    # profile nor their length is used to cover the skin at lower tiers.
    for i, az in enumerate((-.99, -.68, -.37, .015, .39, .69, 1.09)):
        if parted and abs(az - part) < .21:
            continue
        def forelock(t, i=i, az=az):
            side = (1 if az > part else -1) if parted else (1 if comb > 0 else -1)
            flex = sin(pi * t)
            a = az + side * ((.22 + .054 * sin(i * 1.84)) * flex + (.10 + .05 * cos(i)) * t**3)
            if abs(az) > .95:
                a -= .063 * (1 if az > 0 else -1) * t**2
            p, normal = path(a, .18 + .82 * t)
            length = (.041 + .019 * sin(4.1 * i)) if not flat else .012
            if style in ("topknot", "braids", "ponytail"):
                length *= .48
            p.y -= length * t**5
            if abs(az) < .95:
                p.x += side * (.025 + .017 * cos(1.13 * i)) * t**4
            else:
                p.x -= (.011 if az > 0 else -.011) * t**4
                p.z -= .024 * t**3
            p += normal * (.011 * flex - .034 * (1 - t)**4 + .008 * t**5)
            if style == "curls":
                p.x += .053 * sin(8.7 * t + i) * t
                p.y += .022 * sin(8.7 * t + .48 + i) * t
            if style == "curtains":
                p.x += side * .062 * t**2
                p.z += .036 * flex
            return p, normal
        w = (.035 if flat else .056) * (1 + .28 * sin(i * 2.81))
        sweep("Fringe", forelock, lambda t: w * (.16 + .84 * sin(pi * t)**.71) * (1 - .965 * t**6),
              8, .48, .21, fine=True)
    # Fine temple locks follow the main surface toward the ear. They share
    # the high-detail wisp batch, so lower levels keep the fitted hairline.
    for side in (-1, 1):
        for j, base in enumerate((.81, 1.097)):
            def baby(t, side=side, j=j, base=base):
                a = side * (base + (.108 if j else .073) * sin(t * 2.25) + .018 * side)
                p, normal = path(a, .78 + .22 * t)
                p += normal * (.006 * sin(pi * t) - .016 * (1 - t)**3 + .005 * t**4)
                p.y -= (.015 + .007 * sin(side * 4.4 + j)) * t**3
                p.z -= .015 * t**4
                return p, normal
            sweep("Temple", baby, lambda t: (.007 + j * .002) * (1 - .99 * t**1.36),
                  4, .49, .03, fine=True)
    if style in ("curls", "waves", "bob", "curtains", "pixie", "hime"):
        for i, az in enumerate((1.39, 1.97, 2.59, 3.17, 3.83, 4.39, 4.97)):
            def lock(t, i=i, az=az):
                a = az + .13 * sin(5.56 * t + i) * t
                p, normal = path(a if a < pi else a - TAU, .15 + .85 * t)
                p.y -= (.013 + .014 * cos(i * 2)) * t**5
                if style == "hime":
                    p.y += .008 * t**5
                    p -= normal * .014
                p += normal * (.023 * sin(pi * t) - .031 * (1 - t)**4)
                return p, normal
            sweep("Flick", lock, lambda t: (.056 if style == "hime" else .076) * (.16 + .84 * sin(t * pi)**.66) * (1 - .96 * t**5),
                  12, .55, .41 if long else .084, fine=True)

    if style == "curls":
        for i in range(8):
            def ringlet(t, i=i):
                a = -.96 + i * .71
                q = 4.84 * t + i * .64
                p, normal = path(a if a < pi else a - TAU, .27 + .66 * t)
                p += Vector((cos(a), 0, -sin(a))) * (.072 * sin(q) * t)
                p += normal * (.053 * sin(pi * t) - .02 * (1 - t)**3)
                p.y += .077 * cos(q) * t
                return p, normal
            sweep("Ringlet", ringlet, lambda t: .075 * (.23 + .77 * sin(pi * t)**.6) * (1 - .97*t**6),
                  10, .74, .19, fine=True)
    if style == "spiky":
        # Short swept tufts share the surface tangent of the crown.
        for i in range(9):

            def spike(t, i=i):
                a = -0.89 + 0.144 * i + (.69 + .27 * sin(3 * i)) * t + .072 * sin(4 * t + i) * t
                p = 0.10 + 0.113 * i + 0.12 * sin(3 * i) + 0.23 * sin(pi * t) + .19 * t
                lift = (.112 + .044 * sin(i * 4)) * t**2 + .026 * sin(pi * t) - .037 * (1 - t)**3
                n = Vector((sin(a), cos(a) * cos(p - 0.55), -cos(a) * sin(p - 0.55)))
                return Vector((0.376 * n.x, 0.128 + 0.429 * n.y, -0.038 + 0.358 * n.z)) + n * lift, n

            sweep("Tuft", spike, lambda t: (0.063 + .016 * cos(i * 3.1)) * (1 - t**2.35) + 0.001, 10, 0.48)
    if style in ("braids", "buns", "twintails", "ponytail", "waves", "topknot", "sidetail"):
        for s in [-1, 1]:
            for i in range(3):

                def tendril(t, s=s, i=i):
                    length = 0.54 if style in ("waves", "braids") else 0.438
                    x = s * (0.224 + 0.1 * t + 0.044 * sin(t * 5) + i * 0.018)
                    if style == "ponytail":
                        x = s * (0.181 + 0.129 * sin(t * 2.43) + i * 0.017 + 0.029 * t)
                        length = 0.506 - 0.056 * i
                    # Turn the temple locks back in toward the cheek at
                    # staggered lengths. Keep their roots embedded under the part.
                    x += s * (0.017 * sin(5.1 * t + 0.48 * i) - 0.018 * t**4)
                    z = 0.212 + 0.028 * sin(t * 5) - i * 0.034 + 0.023 * t**3
                    x += s * .017 * sin(8.1 * t - i * .57 + s * .41) * t
                    # The braid wisps cross the tip-lag threshold on both sides.
                    length += (.021 if style == "braids" else -.019) * i
                    y = (0.358 if style == "ponytail" else 0.274) - length * t
                    y += .016 * cos(i * 4.7 + s) * t**3
                    return Vector((x, y, z)), Vector((s * 0.5, 0, 1))

                sweep(
                    "Curl",
                    tendril,
                    lambda t: (.032 - .008 * i) * (1 - .99 * t**1.75),
                    9,
                    0.74,
                    0.32,
                    i > 0,
                    dye_start=0.58 if style == "ponytail" else 0,
                )
    if style in ("buns", "topknot"):
        for s in ([0] if style == "topknot" else [-1, 1]):
            for i in range(6):

                def coil(t, s=s, i=i):
                    if style == "topknot":
                        a = TAU * i / 6 + 2.84 * t
                        radial = Vector((cos(a), 0, sin(a)))
                        centre = Vector((0.023 * sin(3.6 * t), 0.418 + 0.271 * t, -0.079 - 0.033 * t))
                        return centre + radial * ((0.124 + 0.012 * cos(3 * a)) * sin(pi * t)), radial
                    a = TAU * i / 6 + s * 2.3 * t
                    r = (0.117 + 0.013 * cos(3 * a + s)) * sin(pi * t)
                    radial = Vector((cos(a), sin(a), 0))
                    return Vector((s * 0.33, 0.381, -0.131 + 0.258 * (t - 0.5))) + radial * r, radial

                sweep("Coil", coil, lambda t: 0.024 + 0.066 * sin(pi * t), 10, 0.74, 0, tied=True)

    if style in ("ponytail", "twintails", "sidetail"):
        single = style != "twintails"
        for s in [1] if single else [-1, 1]:
            for i in range(6):

                def cascade(t, s=s, i=i):
                    a = TAU * i / 6 + s * (0.82 * sin(t * 6) + 0.28 * t)
                    r = 0.032 + (0.066 + 0.008 * cos(3 * a)) * sin(pi * t) + 0.016 * t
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
                    # Offset the ends after the tie, without splitting the
                    # bundle at the root. Each of the three falls has its own arc.
                    wave = sin(pi * t) * sin(6.9 * t + 0.3 * s)
                    if style == "ponytail":
                        x += 0.058 * wave - 0.041 * t**5
                        z += 0.043 * t**4
                    elif style == "twintails":
                        x += s * (0.043 * wave + 0.052 * t**5)
                        z += 0.064 * sin(5 * t) * t
                    else:
                        x += 0.038 * wave - 0.040 * t**5
                        z += 0.056 * t**4
                    x += 0.018 * cos(3 * a) * t**5
                    y += 0.022 * sin(a) * t**3
                    return Vector((x, y, z)) + r * radial, radial

                sweep("Tail", cascade, lambda t: 0.084 * (1 - 0.994 * t**2.72), 13, 0.77, 0.91, i == 5, tied=True)

    if style == "braids":
        for s in [-1, 1]:
            for i in range(3):

                def plait(t, s=s, i=i):
                    a = TAU * (i / 3 + 3.25 * t)
                    x = s * (0.323 + 0.059 * sin(4 * t) + (0.049 - 0.013 * t) * sin(a))
                    z = -0.053 + 0.258 * sin(t * 1.63) + 0.030 * cos(2 * a) + 0.017 * sin(6 * t)
                    return Vector((x, 0.168 - 0.66 * t, z)), Vector((0, 0, 1))

                sweep("Plait", plait, lambda t: 0.051 * (1 - 0.38 * t), 20, 0.84, 0.49)
            for i in range(3):

                def tassel(t, s=s, i=i):
                    a = TAU * i / 3
                    return Vector(
                        (s * (0.283 - 0.057 * t + 0.020 * sin(a) + 0.024 * sin(4.7 * t)),
                         -0.447 - (0.134 + 0.015 * sin(a)) * t, 0.201 + 0.029 * cos(a) + 0.031 * t**3)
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

    def arc(u):
        return sqrt(max(0, 1 - u * u))

    def panel(name, mat, x, y, width, lo, hi, lift, rows=6, columns=24):
        rings = []
        for i in range(rows + 1):
            row = []
            for j in range(columns + 1):
                u = -cos(pi * j / columns) * 0.9999
                v = i / rows
                h = lo(u) * (1 - v) + hi(u) * v
                px, py = x + width * u, y + h
                dome = max(0, 1 - ((abs(px) - 0.134) / 0.086) ** 2 - ((py - 0.024) / 0.075) ** 2)
                row.append(surface(px, py, lift + 0.0022 * dome))
            rings.append(row)
        return shell(name, group, mat, rings, closed=False, smooth=0)

    eyes = {}
    for s in [-1, 1]:
        x, y = s * 0.137, 0.024

        def top(u, s=s):
            return 0.059 * arc(u) ** 0.86 + s * 0.008 * u

        def bottom(u, s=s):
            return -0.066 * arc(u) + s * 0.008 * u

        sclera = panel("Sclera", white, x, y, 0.081, bottom, top, 0.002)

        def disc(name, mat, w, h, dy, lift, x=x, y=y, s=s):
            return panel(name, mat, x - s * 0.0055, y + dy, w,
                         lambda u: -h * arc(u), lambda u: h * arc(u), lift)

        rim = disc("Limbus", ink, 0.059, 0.062, -0.0025, 0.0052)
        eye = disc("Iris", iris, 0.054, 0.057, -0.0025, 0.0065)
        tint(eye, lambda _, h, z: blend(rgb("281521"), rgb("ed9851"), max(0, (0.0785 - h) / 0.114) ** 2.6))
        centre = disc("Pupil", pupil, 0.033, 0.037, 0.0065, 0.0078)
        upper = panel(
            "Upper lash",
            ink,
            x,
            y,
            0.081,
            lambda u: top(u) - 0.005 * arc(u),
            lambda u, s=s: top(u) + (0.020 + 0.009 * s * u) * arc(u),
            0.0091, 2,
        )
        lower = panel(
            "Lower lash",
            brow,
            x,
            y,
            0.081,
            lambda u: bottom(u) - 0.002 * arc(u),
            lambda u: bottom(u) + 0.001 * arc(u),
            0.0065, 1,
        )
        lights = []
        for dx, dy, r in [(-0.029, 0.018, 0.011), (0.027, -0.029, 0.004)]:
            lights.append(
                panel(
                    "Glint",
                    spark,
                    x - s * 0.0055 + dx,
                    y + dy,
                    r,
                    lambda u, r=r: -r * arc(u),
                    lambda u, r=r: r * arc(u),
                    0.0095, 2, 10,
                )
            )
        eyebrow = panel(
            "Brow",
            brow,
            x,
            0.119,
            0.067,
            lambda u, s=s: 0.018 * (1 - u * u) + s * 0.004 * u,
            lambda u, s=s: 0.018 * (1 - u * u) + s * 0.004 * u + 0.018 * arc(u) ** 1.6,
            0.003, 2, 18,
        )
        eyes[s] = {
            "sclera": pack([sclera, upper, lower], colored=True),
            "rimStart": len(sclera.data.vertices),
            "rimEnd": len(sclera.data.vertices) + len(upper.data.vertices),
            "iris": pack([rim, eye, centre], colored=True),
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
        result["colors"] = []
        result["uv"] = []
        result["flow"] = []
    for obj in parts:
        if hat and obj["tied"]:
            continue
        data = obj.data
        if hair:
            mask = data.color_attributes.get("Density")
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
                        density = mask.data[i].color[:3] if mask else (1, .8, 1)
                        result["colors"].extend(density)
                        result["uv"].extend(uvs[i])
                        start = obj["dye_start"]
                        weight = obj["flow"] * ((uvs[i][1] - start) / (1 - start)) ** 2
                        result["flow"].append(weight * density[0] * (1 - tuck if hat else 1))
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
