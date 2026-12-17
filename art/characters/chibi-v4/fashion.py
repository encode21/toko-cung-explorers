"""Modular outfits, wing panels and orbit ornaments. All sizes in Y-up bind space."""

import itertools
import runpy
from math import cos, pi, sin
from pathlib import Path

import bpy

TAU = 2 * pi
TOPS = {
    "sailor": "tshirt",
    "academy": "varsity",
    "idol": "varsity",
    "racer": "hoodie",
    "heart-tee": "tshirt",
    "storm": "hoodie",
    "baseball": "tshirt",
    "argyle": "varsity",
    "kimono": "overshirt",
    "priest": "hoodie",
    "paladin": "varsity",
    "rogue": "hoodie",
    "royal": "overshirt",
    "mariner": "tshirt",
    "ribbon": "varsity",
    "vinyl": "tshirt",
}
SKIRTS = {
    "tennis": (0.725, 0.326, 16),
    "tutu": (0.732, 0.387, 11),
    "starlit": (0.689, 0.348, 0),
    "gothic": (0.673, 0.342, 14),
    "sakura": (0.71, 0.35, 8),
    "parade": (0.722, 0.316, 6),
}
PANTS = ["sprint", "skater", "jogger", "ranger", "knight", "flare"]
SHOES = {
    "mary-jane": "slip-on",
    "speed": "sneakers",
    "moon-boots": "boots",
    "petal-shoes": "slip-on",
    "high-tops": "sneakers",
    "greaves": "boots",
}
PINS = ["luna-pin", "cherry-pin", "butterfly-pin", "bolt-pin", "daisy-chain", "music-pin"]
NECK = ["crystal-pendant", "pearl-strand", "star-tie"]
AURAS = ["orbit", "moonrise", "sakura-rain", "stardust", "tempo", "frost"]


def collection(group, api, tube):
    swatches = {
        "jacket": "42578b",
        "trim": "ffc978",
        "shirt": "fff4de",
        "pants": "47456c",
        "hem": "f8c989",
        "laces": "f5e9ca",
        "shoes": "423554",
        "accessory": "eab458",
        "backpack": "a299f4",
        "glow": "63e4fb",
    }
    materials = {key: api["paint"]("Dye " + key, value) for key, value in swatches.items()}
    results = {}

    def start(code, slot, base=None):
        nonlocal col
        col = group(code)
        results[code] = {"slot": slot, "base": base}

    def line(mat, points, width):
        tube(col, "Piping", materials[mat], points, width, 6)

    def loft(mat, rows, n=24, pleats=0, scallop=0):
        rings = []
        for y, w, d, *rest in rows:
            x, z = rest or (0, 0)
            ring = []
            for i in range(n):
                a = TAU * i / n
                fold = cos(pleats * a) if pleats else 0
                taper = min(1, max(0, (1.035 - y) / 0.26))
                k = 1 + 0.051 * fold * taper
                ring.append((x + w * k * sin(a), y + scallop * fold * taper, z + d * k * cos(a)))
            rings.append(ring)
        api["shell"]("Fabric", col, materials[mat], rings, smooth=1)

    def bead(mat, x, y, z, r, h=None, d=None):
        loft(
            mat,
            [
                (y + (h or r) * sin(a), r * cos(a), (d or r) * cos(a), x, z)
                for a in [-1.47, -0.78, 0, 0.78, 1.47]
            ],
            10,
        )

    def plate(mat, points, z, depth=0.009):
        # Bevel a two-dimensional motif into an editable raised patch.
        x0 = sum(p[0] for p in points) / len(points)
        y0 = sum(p[1] for p in points) / len(points)
        rings = [
            [
                (x0 + (x - x0) * k, y0 + (y - y0) * k, z(x, y) + dz if callable(z) else z + dz)
                for x, y in points
            ]
            for k, dz in [(0.91, -depth), (1, 0), (0.89, depth)]
        ]
        # Shell advances along +Z. Keep the front cap facing the viewer on both wings.
        if sum(x * y2 - x2 * y for (x, y), (x2, y2) in zip(points, points[1:] + points[:1])) < 0:
            for row in rings:
                row.reverse()
        api["shell"]("Applique", col, materials[mat], rings, smooth=0)

    def star(mat, x, y, z, r, n=5):
        plate(
            mat,
            [
                (
                    x + sin(pi * i / n) * r * (0.43 if i % 2 else 1),
                    y + cos(pi * i / n) * r * (0.43 if i % 2 else 1),
                )
                for i in range(n * 2)
            ],
            z,
            0.007,
        )

    def flower(mat, x, y, z, r):
        for i in range(5):
            a = TAU * i / 5
            bead(mat, x + r * 0.56 * sin(a), y + r * 0.56 * cos(a), z, 0.45 * r, d=0.21 * r)
        bead("shirt", x, y, z + 0.012, r * 0.32)

    def bow(mat, x, y, z, r):
        for side in [-1, 1]:
            bead(mat, x + side * r * 0.66, y + 0.01, z + 0.004, r * 0.51, r * 0.437, r * 0.23)
            plate(mat, [(x, y), (x + side * r, y + r * 0.52), (x + side * r * 0.89, y - r * 0.44)], z, 0.015)
            plate(
                mat,
                [(x, y), (x + side * r * 0.12, y - r * 1.2), (x + side * r * 0.57, y - r * 0.96)],
                z - 0.006,
            )
        bead("shirt", x, y, z + 0.014, 0.24 * r)

    def bolt(mat, x, y, z, r):
        plate(
            mat,
            [
                (x + u * r, y + v * r)
                for u, v in [(0.56, 1), (-0.68, -0.1), (-0.09, -0.1), (-0.4, -1), (0.72, 0.23), (0.05, 0.23)]
            ],
            z,
        )

    def note(mat, x, y, z, r):
        bead(mat, x - r * 0.3, y - r * 0.54, z, r * 0.39, r * 0.29, r * 0.15)
        line(mat, [(x, y - r * 0.58, z), (x, y + r * 0.78, z), (x + 0.56 * r, y + r * 0.45, z)], 0.103 * r)

    def moon(mat, x, y, z, r):
        # A crescent with a continuous tapered cross section, including on low LOD.
        rings = []
        for i in range(19):
            a = 0.88 + 4.52 * i / 18
            w = r * (0.018 + 0.269 * sin(pi * i / 18))
            rings.append(
                [
                    (
                        x + (0.77 * r + w * cos(b)) * cos(a),
                        y + (0.77 * r + w * cos(b)) * sin(a),
                        z - w * sin(b),
                    )
                    for b in (TAU * j / 8 for j in range(8))
                ]
            )
        api["shell"]("Moon", col, materials[mat], rings, smooth=1)
        star("shirt", x + r * 0.53, y + 0.18 * r, z + 0.015, r * 0.32, 4)

    col = None
    for code, sleeve in TOPS.items():
        start(code, "top", sleeve)
        hem = 0.957 if code in ("kimono", "royal", "priest", "baseball") else 1.007
        waist = 0.216 if code in ("ribbon", "idol", "sailor", "kimono", "academy") else 0.247
        width = 0.268 if code in ("storm", "racer", "paladin", "priest") else 0.25
        profile = [
            (hem, 0.253, 0.186),
            (hem + 0.022, width + 0.008, 0.193),
            (1.105, width, 0.18),
            (1.247, waist, 0.169),
            (1.36, 0.245, 0.181),
            (1.456, 0.267, 0.19),
            (1.515, 0.267, 0.171),
            (1.568, 0.226, 0.143),
            (1.607, 0.158, 0.12),
            (1.617, 0.098, 0.098),
        ]
        loft("jacket", profile, 32)

        def front(x, y, profile=profile):
            for (y0, w0, d0), (y1, w1, d1) in itertools.pairwise(profile):
                if y <= y1:
                    t = max(0, (y - y0) / (y1 - y0))
                    w = w0 + (w1 - w0) * t
                    return (d0 + (d1 - d0) * t) * max(0.02, 1 - (x / w) ** 2) ** 0.5 + 0.008
            return 0.104

        def piping(mat, points, r=0.011):
            path = []
            for (x, y), (u, v) in itertools.pairwise(points):
                for i in range(6):
                    a = x + (u - x) * i / 6
                    b = y + (v - y) * i / 6
                    path.append((a, b, front(a, b)))
            x, y = points[-1]
            line(mat, [*path, (x, y, front(x, y))], r)

        def band(y, h, mat="trim", profile=profile):
            w, d = min(profile, key=lambda p: abs(p[0] - y))[1:]
            loft(mat, [(y - h / 2, w + 0.009, d + 0.01), (y + h / 2, w + 0.009, d + 0.01)])

        if code in ("sailor", "academy", "idol", "royal", "kimono", "rogue", "priest", "ribbon"):
            for s in (-1, 1):
                piping(
                    "shirt" if code in ("sailor", "academy", "ribbon") else "trim",
                    [(s * 0.172, 1.57), (s * 0.119, 1.498), (0, 1.367 if code != "kimono" else 1.35)],
                    0.032 if code in ("kimono", "sailor", "academy") else 0.021,
                )
            if code in ("sailor", "ribbon"):
                bow("trim", 0, 1.392, 0.233, 0.126 if code == "ribbon" else 0.105)
            if code in ("royal", "academy", "idol", "priest"):
                for y in [1.306, 1.214, 1.12]:
                    for s in [-1, 1]:
                        x = s * (0.083 if code == "royal" else 0.047)
                        bead("trim", x, y, front(x, y), 0.018)
            if code in ("kimono", "rogue"):
                piping("trim", [(0, 1.35), (-0.185, 1.111)], 0.028)
                band(1.132, 0.118, "shirt")
                band(1.13, 0.025)
                if code == "kimono":
                    flower("trim", 0.089, 1.145, 0.197, 0.062)
            elif code == "royal":
                for s in [-1, 1]:
                    piping("trim", [(s * 0.205, 1.56), (s * 0.184, 1.47), (s * 0.118, 1.43)], 0.03)
                band(1.006, 0.051)
            elif code == "priest":
                loft("trim", [(1.53, 0.188, 0.166), (1.63, 0.158, 0.143)])
                star("shirt", 0, 1.388, 0.207, 0.066, 4)
            elif code == "idol":
                star("trim", 0.125, 1.408, 0.188, 0.074)
                band(1.046, 0.049)
            elif code == "academy":
                plate(
                    "trim",
                    [(-0.033, 1.55), (0.033, 1.55), (0.026, 1.392), (0, 1.363), (-0.026, 1.392)],
                    front,
                )
                piping("trim", [(0, 1.333), (0, 1.01)])
            elif code == "sailor":
                band(1.037, 0.022)
        elif code in ("racer", "baseball", "storm"):
            piping("trim", [(0, hem), (0, 1.594)], 0.014)
            band(hem + 0.036, 0.052)
            if code == "racer":
                for s in [-1, 1]:
                    piping("trim", [(s * 0.199, 1.528), (s * 0.076, 1.375), (s * 0.186, 1.182)], 0.033)
                    piping("shirt", [(s * 0.205, 1.447), (s * 0.119, 1.371)], 0.012)
            if code == "storm":
                bolt("trim", -0.114, 1.4, 0.18, 0.09)
                for s in [-1, 1]:
                    piping("shirt", [(s * 0.101, 1.117), (s * 0.193, 1.227)], 0.015)
            if code == "baseball":
                for i in [-3, -2, -1, 1, 2, 3]:
                    piping("shirt", [(i * 0.06, hem + 0.06), (i * 0.06, 1.54)], 0.005)
                star("trim", 0.13, 1.413, 0.184, 0.071)
        elif code == "paladin":
            for i in range(3):
                y = 1.168 + i * 0.077
                for s in [-1, 1]:
                    piping("trim", [(0, y - 0.061), (s * 0.176, y)], 0.023)
            for s in [-1, 1]:
                bead("trim", s * 0.214, 1.505, 0.083, 0.102, 0.074, 0.085)
            star("shirt", 0, 1.438, 0.201, 0.091, 4)
        elif code == "mariner":
            for y in [1.049, 1.121, 1.25, 1.356, 1.444, 1.51]:
                band(y, 0.039)
        elif code == "heart-tee":
            plate(
                "trim",
                [
                    (
                        0.119 * sin(a) ** 3,
                        1.36 + 0.007 * (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a)),
                    )
                    for a in [i * TAU / 36 for i in range(36)]
                ],
                0.188,
            )
            star("shirt", 0.067, 1.389, 0.2, 0.039, 4)
        elif code == "argyle":
            for i in range(-1, 2):
                for j in range(2):
                    x, y = i * 0.12, 1.235 + j * 0.155
                    plate(
                        "trim" if (i + j) % 2 else "shirt",
                        [(x - 0.058, y), (x, y + 0.077), (x + 0.058, y), (x, y - 0.077)],
                        front,
                    )
            for s in [-1, 1]:
                piping("trim", [(s * 0.157, 1.57), (0, 1.468)], 0.018)
        elif code == "vinyl":
            bead("shirt", 0, 1.362, 0.182, 0.131, d=0.024)
            bead("trim", 0, 1.362, 0.203, 0.092, d=0.013)
            note("jacket", 0.013, 1.355, 0.219, 0.074)
    for code, (y, r, k) in SKIRTS.items():
        start(code, "bottom", "tights")
        scallop = 0.032 if code == "sakura" else 0
        n = 4 * k if k else 36

        def skirt(mat, y, r, h, k=k, n=n, scallop=scallop):
            loft(
                mat,
                [
                    (y, r, r * 0.79),
                    (y + 0.012, r + 0.002, r * 0.79 + 0.001),
                    (y + h, r - (r - 0.25) * h / (1.057 - y), 0.79 * (r - (r - 0.25) * h / (1.057 - y))),
                ],
                n,
                k,
                scallop,
            )

        skirt("pants", y, r, 1.054 - y)
        if code in ("tutu", "gothic", "sakura"):
            skirt("hem", y + 0.055, r - 0.004, 0.15)
            skirt("pants", y + 0.099, r - 0.012, 0.18)
        if code in ("tennis", "parade", "gothic"):
            skirt("hem", y + 0.018, r + 0.004, 0.031)
            if code == "tennis":
                skirt("hem", y + 0.068, r - 0.011, 0.014)
        if code == "starlit":
            for i in range(-3, 4):
                x = 0.089 * i
                star(
                    "hem",
                    x,
                    y + 0.066 + 0.026 * (i % 2),
                    0.276 * (1 - (x / 0.338) ** 2) ** 0.5,
                    0.032 + 0.014 * (i % 2),
                    4,
                )
        if code == "parade":
            for x in [-0.09, 0.09]:
                for j in range(3):
                    bead("hem", x, 0.83 + 0.063 * j, 0.237 - 0.013 * j, 0.019)
        if code == "tutu":
            bow("hem", 0.09, 0.967, 0.235, 0.085)
        if code == "sakura":
            flower("hem", -0.124, 0.908, 0.234, 0.054)
    for code in PANTS:
        start(code, "bottom", "shorts" if code in ("sprint", "skater") else "trousers")
        for s in [-1, 1]:
            x = s * 0.126
            if code in ("sprint", "skater"):
                loft("hem", [(0.649, 0.119, 0.125, x, 0), (0.687, 0.119, 0.126, x, 0)])
                if code == "sprint":
                    line(
                        "hem",
                        [(s * 0.226, 0.659, 0.07), (s * 0.219, 0.836, 0.099), (s * 0.207, 1, 0.115)],
                        0.016,
                    )
                else:
                    bead("hem", s * 0.216, 0.787, 0.076, 0.067, 0.061, 0.052)
                    bead("shirt", s * 0.231, 0.8, 0.121, 0.013)
            elif code == "knight":
                bead("hem", x, 0.562, 0.089, 0.103, 0.114, 0.052)
                star("shirt", x, 0.565, 0.146, 0.059, 4)
                for y in (0.301, 0.364):
                    loft("hem", [(y, 0.095, 0.106, x, -0.009), (y + 0.024, 0.097, 0.108, x, -0.009)])
            elif code == "ranger":
                for y in (0.685, 0.804):
                    loft("hem", [(y, 0.118, 0.131, x, 0), (y + 0.031, 0.12, 0.136, x, 0)])
                bead("pants", s * 0.234, 0.759, 0.024, 0.056, 0.085, 0.086)
                bead("hem", s * 0.251, 0.785, 0.09, 0.023)
            elif code == "jogger":
                for d in [-0.016, 0.016]:
                    line(
                        "hem",
                        [
                            (s * w, y, z + d)
                            for w, y, z in [
                                (0.198, 0.238, 0.039),
                                (0.225, 0.415, 0.042),
                                (0.216, 0.57, 0.059),
                                (0.233, 0.74, 0.059),
                                (0.222, 0.969, 0.086),
                            ]
                        ],
                        0.012,
                    )
            else:
                loft(
                    "pants",
                    [
                        (0.187, 0.133, 0.139, x, 0),
                        (0.215, 0.137, 0.141, x, 0),
                        (0.445, 0.101, 0.108, x, -0.012),
                        (0.545, 0.087, 0.099, x, 0),
                    ],
                )
                loft("hem", [(0.206, 0.139, 0.145, x, 0), (0.236, 0.136, 0.142, x, 0)])
                star("hem", x, 0.318, 0.127, 0.045, 4)
    for code, base in SHOES.items():
        start(code, "footwear", base)
        if code == "mary-jane":
            line(
                "laces",
                [
                    (0.052, 0.135, 0.082),
                    (0.078, 0.186, 0.084),
                    (0.125, 0.204, 0.085),
                    (0.178, 0.19, 0.084),
                    (0.213, 0.141, 0.078),
                ],
                0.019,
            )
            bead("accessory", 0.209, 0.16, 0.093, 0.022)
        if code == "petal-shoes":
            flower("laces", 0.126, 0.18, 0.147, 0.045)
        if code == "speed":
            for y in [0.124, 0.165]:
                line("laces", [(0.214, y, 0.136), (0.227, y + 0.012, 0.079), (0.219, y + 0.05, -0.01)], 0.012)
            bolt("laces", 0.126, 0.156, 0.184, 0.035)
        if code == "high-tops":
            loft("shoes", [(0.198, 0.095, 0.093, 0.126, 0), (0.284, 0.096, 0.098, 0.126, 0)])
            loft("laces", [(0.236, 0.098, 0.103, 0.126, 0), (0.26, 0.099, 0.104, 0.126, 0)])
            star("laces", 0.126, 0.249, 0.109, 0.039)
        if code in ("greaves", "moon-boots"):
            y = 0.459 if code == "greaves" else 0.365
            loft("shoes", [(0.284, 0.101, 0.105, 0.126, 0), (y, 0.109, 0.124, 0.126, -0.009)])
            loft("laces", [(y - 0.049, 0.113, 0.126, 0.126, -0.009), (y, 0.119, 0.132, 0.126, -0.009)])
            if code == "greaves":
                star("accessory", 0.126, 0.375, 0.127, 0.063, 4)
            else:
                moon("accessory", 0.127, 0.254, 0.124, 0.051)
    for code in PINS:
        start(code, "hairDecoration")
        x, y, z = -0.227, 0.253, 0.309
        if code == "luna-pin":
            moon("accessory", x, y, z, 0.087)
        if code == "bolt-pin":
            bolt("accessory", x, y, z, 0.103)
        if code == "music-pin":
            note("accessory", x, y, z, 0.1)
        if code == "daisy-chain":
            for i in range(-1, 2):
                flower("accessory", x + i * 0.063, y + i * 0.043, z, 0.049)
        if code == "cherry-pin":
            for s in [-1, 1]:
                line("shirt", [(x, y + 0.077, z), (x + s * 0.041, y - 0.023, z)], 0.006)
                bead("accessory", x + s * 0.041, y - 0.041, z, 0.043)
        if code == "butterfly-pin":
            for s in [-1, 1]:
                bead("accessory", x + s * 0.056, y + 0.032, z, 0.05, 0.065, 0.021)
                bead("accessory", x + s * 0.039, y - 0.037, z, 0.033, 0.043, 0.017)
            bead("shirt", x, y, z + 0.021, 0.017, 0.065, 0.018)
    for code in NECK:
        start(code, "neck")
        if code == "star-tie":
            plate("accessory", [(0, 1.54), (-0.052, 1.293), (0, 1.232), (0.052, 1.293)], 0.211)
            star("shirt", 0, 1.459, 0.229, 0.049)
        else:
            for s in [-1, 1]:
                coords = [
                    (s * 0.158 * t, 1.358 + 0.232 * t * t, 0.214 - 0.087 * t**3)
                    for t in [j / 9 for j in range(10)]
                ]
                line("accessory", coords, 0.008)
                if code == "pearl-strand":
                    for xyz in coords:
                        bead("shirt", *xyz, 0.017)
            if code == "crystal-pendant":
                star("glow", 0, 1.3, 0.226, 0.068, 4)
    # Thin paths orbit below the knees. Larger ornaments stay clear of the face.
    for code in AURAS:
        start(code, "aura")
        for j in range(2 if code in ("orbit", "tempo", "moonrise") else 1):
            r = 0.599 + 0.093 * j
            line(
                "glow",
                [
                    (r * cos(a), 0.083 + 0.034 * j + 0.035 * sin(3 * a + j * pi), r * sin(a))
                    for a in [i * TAU / 56 for i in range(57)]
                ],
                0.011,
            )
        for i in range(12):
            a = i * TAU / 12
            r = 0.646 + 0.076 * sin(3 * a)
            x, z = r * cos(a), r * sin(a)
            y = 0.186 + 0.278 * (i % 3) + 0.117 * cos(5 * a)
            if code == "tempo" and i % 2 == 0:
                note("glow", x, y, z, 0.083)
            elif code == "sakura-rain" and i % 2 == 0:
                flower("glow", x, y, z, 0.069)
            elif code == "moonrise" and i % 3 == 0:
                moon("glow", x, y, z, 0.087)
            elif code == "frost" and i % 2 == 0:
                star("glow", x, y, z, 0.079, 6)
            elif code == "orbit":
                bead("glow" if i % 2 else "shirt", x, y, z, 0.024 + 0.011 * (i % 3))
            else:
                star("glow" if i % 3 else "shirt", x, y, z, 0.046 + 0.019 * (i % 3), 4)
    for code, row in results.items():
        c = bpy.data.collections[code]
        row["layers"] = {
            name: api["pack"](parts)
            for name, mat in materials.items()
            if (parts := [obj for obj in c.objects if obj.data.materials[0] == mat])
        }
        c.hide_render = c.hide_viewport = True
    wings = runpy.run_path(str(Path(__file__).with_name("wings.py")))
    for code in wings["STYLES"]:
        start(code, "back")
        results[code]["layers"] = wings["sculpt"](col, api, code)
        col.hide_render = col.hide_viewport = True
    return results
