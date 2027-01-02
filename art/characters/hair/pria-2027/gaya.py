# X points right in the front view. Radius is the descent angle from
# the crown. Each sector is bounded by two rails, not a tube centreline.
def layout():
    global part, bend, angles, rim, ends, RX, RY, RZ, volume, cols, rows, tips, lining, N, UVsplit
    RX, RY, RZ, volume = [
        (126, 151, 139, 9),
        (119, 149, 139, 6),
        (118, 146, 139, 7),
        (126, 156, 137, 9),
        (115, 149, 137, 5),
        (117, 150, 135, 7),
    ][i]
    part, bend = [
        ((10, 24, 3, -12), 3),
        ((0, 36, 0, -27), 1),
        ((17, 15, 17, 15), 0),
        ((11, 36, 2, -24), 3),
        ((0, -31, 0, -31), 0),
        ((21, 34, 13, -31), 2),
    ][i]
    cols, rows, tips, lining, UVsplit = [
        (4, 11, 6, 3, 0.63),
        (5, 12, 6, 3, 0.69),
        (4, 11, 5, 4, 0.64),
        (4, 11, 6, 3, 0.63),
        (5, 15, 3, 4, 0.78),
        (4, 13, 6, 3, 0.72),
    ][i]
    # Values per tip are tangent sweep, descent, lift, leading-edge curvature.
    if i == 0:
        angles = [
            -9,
            14,
            34,
            54,
            73,
            95,
            117,
            142,
            161,
            183,
            206,
            225,
            244,
            266,
            288,
            307,
            325,
            337,
            351,
        ]
        rim = [68, 64, 69, 82, 77, 82, 98, 107, 110, 116, 109, 108, 95, 83, 77, 81, 68, 61]
        ends = [
            (-10, 43, 6, 5),
            (-4, 25, 7, 2),
            (-9, 32, 4, 0),
            (-9, 27, 1, -3),
            (12, 18, 9, 0),
            (7, 28, 13, -1),
            (9, 29, 12, 1),
            (5, 24, 13, 3),
            (8, 31, 12, 0),
            (-2, 32, 10, -4),
            (-3, 27, 12, -3),
            (-9, 30, 10, -1),
            (-8, 23, 9, -2),
            (-10, 18, 19, 3),
            (8, 31, -1, 3),
            (6, 29, 3, 2),
            (4, 27, 4, -2),
            (-3, 34, 7, 3),
        ]
    elif i == 1:
        angles = [0, 23, 44, 70, 95, 120, 143, 163, 180, 198, 217, 240, 265, 290, 316, 337, 360]
        rim = [64, 74, 83, 80, 79, 93, 104, 109, 111, 108, 103, 94, 79, 80, 83, 75]
        ends = [
            (17, 22, -1, -2),
            (13, 17, 9, -1),
            (17, 9, 7, -1),
            (18, 11, 6, -2),
            (16, 21, 5, -2),
            (14, 23, 6, -2),
            (10, 20, 6, 1),
            (4, 18, 5, 1),
            (-4, 18, 5, -1),
            (-9, 22, 5, 0),
            (-14, 24, 4, 2),
            (-16, 21, 6, 1),
            (-18, 11, 6, 3),
            (-17, 9, 7, 2),
            (-13, 17, 9, 2),
            (-17, 22, -1, 2),
        ]
    elif i == 2:
        angles = [
            0,
            14,
            30,
            48,
            67,
            86,
            104,
            123,
            143,
            159,
            181,
            203,
            225,
            242,
            258,
            277,
            296,
            315,
            331,
            346,
            360,
        ]
        rim = [64, 63, 65, 67, 67, 66, 72, 77, 82, 85, 87, 83, 81, 79, 71, 67, 66, 65, 64, 65]
        ends = [
            (-9 - 3 * cos(k * 2), 16 - 3.3 * sin(k * 4), 3 + 4 * sin(k * 1.4), 1.3) for k in range(20)
        ]
    elif i == 3:
        angles = [0, 21, 40, 59, 80, 103, 122, 144, 163, 186, 211, 233, 251, 279, 300, 320, 341, 360]
        angles.insert(10, 198)
        rim = [60, 64, 72, 79, 83, 93, 108, 113, 117, 120, 117, 114, 106, 97, 82, 82, 70, 65]
        ends = [
            (16, 19, 9, 2),
            (17, 23, 13, 1),
            (14, 22, 13, -4),
            (4, 30, 9, -3),
            (12, 34, 26, 4),
            (9, 31, 24, 3),
            (1, 33, 29, -4),
            (3, 32, 28, -4),
            (-2, 29, 34, -4),
            (-5, 29, 32, -5),
            (-6, 38, 30, -2),
            (-11, 33, 30, 1),
            (-10, 34, 26, 4),
            (-11, 29, 23, 0),
            (-5, 33, 10, 3),
            (-10, 24, 14, 4),
            (-12, 27, 14, 3),
            (-16, 22, 12, -1),
        ]
    elif i == 4:
        angles = [0, 24, 46, 69, 94, 116, 140, 160, 180, 201, 222, 245, 266, 291, 315, 338, 360]
        rim = [67, 62, 63, 68, 75, 80, 85, 89, 93, 89, 85, 80, 75, 68, 63, 62]
        ends = [(0, 1.5 + 0.15 * cos(k), -2, 0) for k in range(16)]
    else:
        angles = [
            23,
            44,
            64,
            83,
            102,
            123,
            143,
            162,
            181,
            198,
            214,
            231,
            250,
            268,
            291,
            315,
            339,
            359,
            383,
        ]
        rim = [62, 66, 76, 84, 92, 102, 111, 119, 125, 121, 116, 109, 97, 83, 75, 69, 64, 61]
        ends = [
            (9, 17, 1, 0),
            (14, 18, 2, 4),
            (18, 16, 1, 2),
            (18, 17, -1, 1),
            (17, 21, 0, 1),
            (16, 21, 4, 0),
            (13, 21, 6, 0),
            (10, 19, 7, 0),
            (5, 18, 8, 1),
            (0, 20, 7, 1),
            (-8, 19, 6, -1),
            (-10, 21, 5, -1),
            (-14, 19, 3, -1),
            (-14, 18, 3, 2),
            (-18, 16, 4, 4),
            (-20, 15, 6, 5),
            (-18, 10, 7, 3),
            (-18, 6, 6, 3),
        ]
    N = len(ends)
    assert N == len(rim) == len(angles) - 1 and N % 2 == 0


def sculpt(c, a, t, ang, r, k, u):
    w = sin(pi * t)
    f = cos(a)
    s = sin(a)
    h = -5 * (1 - smooth(0, 0.19, t))
    if i == 0:
        c.x += 5 * sin(t * pi * 1.65) * w - 4 * s * w
        c.y -= 7 * s * w
        h += 5 * w
    elif i == 1:
        c.x += 9 * s * w
        c.y += 6 * w
        h += 6 * w + 5 * max(f, 0) * sin(pi * t) ** 0.5
    elif i == 2:
        # A displaced spiral. Rotate the chart about the whorl, maintaining
        # the order of its rails at every transverse station.
        theta = radians(38 * (1 - t))
        d = c - V((17, 15))
        c = V((17 + d.x * cos(theta) + d.y * sin(theta), 15 + d.y * cos(theta) - d.x * sin(theta)))
        h += 4 * w
    elif i == 3:
        c.x += sin(2.35 * pi * t) * w * 5 + 4 * s * w
        c.y += 5 * w
        h += 7 * w + 2 * w * sin(3 * a + 8 * t)
    elif i == 4:
        c.x += 7 * w * sin(pi * 1.65 * t)
        c.y += 10 * s * s * w
        h += 5 * w
    else:
        c.x -= w * (8 + 2 * f)
        c.y += w * (6 + 2 * s)
        h += 7 * w + 9 * max(0, f) * w
    return c, h


def shape_end(p, k, u, t, a):
    # A lifted or turned tip keeps its own tangent clear of the backing.
    r = radians(a)
    if i in (0, 1, 5):
        p.y -= t**2 * max(0, -cos(r)) * (1 if i == 0 else 2)
    if i == 3:
        p.y += t**2 * (4 + 2 * max(0, -cos(r)))
        p.x += t**3 * sin(r) * (15 + max(0, -cos(r)) * 35) + 12 * t * t * max(0, -cos(r))
        p.z += t**2 * max(0, -cos(r)) * 24
    if i == 4:
        p.y += 0.2 * t * t
    if i == 5:
        p.z += t**1.8 * max(0, -cos(r)) * 25
    if i == 0:
        p.z += t**1.5 * max(0, -cos(r)) * 39
        p.x -= t * t * sin(r) * max(0, -cos(r)) * 13
    if i == 1:
        p.z += t**1.5 * max(0, -cos(r)) * 18
    return p


def plume(a, b, r, w, flick=0, height=19, j=0, steps=11, start=None, side=0):
    # A floating end departs from its combed parent along the same tangent.
    # Tilt the final stations away from the silhouette, not into the scalp.
    path = []
    origin = V(start or part[:2])
    for t, width in [(0, 0), (0.2, 0.54), (0.43, 1), (0.67, 0.92), (0.86, 0.49), (1, 0)]:
        theta = radians(mix(a, b, t**1.4))
        c = origin.lerp(radial(theta, r + flick * (1 - t)), t)
        d = -7 * (1 - smooth(0, 0.17, t)) + height * smooth(0.02, 0.40, t) + side * t**4
        if i in (2, 5):
            d = -8 * (1 - smooth(0, 0.21, t)) + height * smooth(0.03, 0.43, t) + side * t**4
        path.append((*dome(c, d), w * width))
    sweep("Sapuan lepas", path, j, 0.31, steps, roll=(b - a) * 0.27, slim=steps < 11)


def shag():
    sweep(
        "Jambul",
        [
            (22, 272, 64, 0),
            (29, 303, 65, 11),
            (14, 334, 39, 11),
            (-18, 340, 11, 8),
            (-53, 326, -7, 0),
        ],
        1,
        0.67,
        14,
        (0, 0, 1),
    )
    for s in (-1, 1):
        sweep(
            "Sapuan pelipis",
            [
                (s * x, y, z, w)
                for x, y, z, w in [
                    (22, 273, 56, 0),
                    (48, 265, 121, 19),
                    (79, 221, 146, 26),
                    (111, 187, 122, 19),
                    (143, 183, 89, 10),
                    (161, 201, 66, 0),
                ]
            ],
            0 if s < 0 else 2,
            0.32,
            13,
            roll=18 * s,
        )
        plume(39 * s, 84 * s, 61, 24, 66, 21, 1, 12, (9, 8), 25)
        plume(65 * s, 102 * s, 77, 22, 49, 18, 3, 10, (5, -8), 13)
        plume(97 * s, 142 * s, 97, 24, 12, 17, 1, 10, (3, -10))
    sweep(
        "Silang",
        [
            (23, 277, 57, 0),
            (24, 260, 120, 13),
            (5, 228, 160, 21),
            (-33, 207, 172, 19),
            (-78, 227, 164, 0),
        ],
        2,
        0.3,
        15,
    )
    plume(164, 202, 96, 31, 17, 18, 2, 12, (3, -8))
    plume(208, 232, 80, 25, 28, 25, 1, 10, (0, -9), 6)


def curtains():
    for s in (-1, 1):
        # C shaped, turning back around the temple beyond the brow.
        def ccurve(coords):
            return [(x * s, y, z, w) for x, y, z, w in coords]

        sweep(
            "Poni tirai",
            ccurve(
                [
                    (2, 229, 114, 0),
                    (14, 248, 138, 10),
                    (35, 237, 151, 21),
                    (54, 179, 152, 27),
                    (80, 149, 134, 26),
                    (108, 138, 94, 20),
                    (119, 148, 41, 0),
                ]
            ),
            1,
            0.35,
            18,
            roll=s * 21,
        )
        sweep(
            "Lengkung atas",
            ccurve(
                [
                    (2, 255, 76, 0),
                    (23, 269, 107, 16),
                    (51, 249, 133, 24),
                    (82, 199, 136, 28),
                    (103, 165, 107, 25),
                    (116, 156, 65, 16),
                    (125, 164, 19, 0),
                ]
            ),
            0,
            0.34,
            16,
            roll=s * 17,
        )


def crop():
    for k in range(10):
        a = k * 36
        plume(
            a + 14,
            a - 22,
            59 - 9 * cos(radians(a)) + 5 * cos(k * 3),
            21 + 3 * sin(k * 2),
            12,
            17,
            k % 4,
            10,
            (17, 15),
            4,
        )
    for k in (0, 1, 3):
        a = 95 + k * 47
        plume(a + 29, a - 14, 77 + 4 * cos(k * 2), 20, 7, 13, k % 3, 9, (17, 15), 2)


def wolf():
    for s in (-1, 1):
        plume(s * 25, s * 55, 80, 26, 50, 24, 0, 14, start=(10, 16), side=20)
        plume(s * 42, s * 84, 65, 22, 58, 21, 1, 12, (11, 17), 22)
        plume(s * 63, s * 104, 82, 24, 51, 18, 2, 11, (8, -5), 21)
        sweep(
            "Tengkuk relevé",
            [
                (s * x, y, z, w)
                for x, y, z, w in [
                    (77, 131, -64, 0),
                    (96, 109, -80, 13),
                    (100, 68, -77, 18),
                    (104, 41, -60, 14),
                    (119, 25, -44, 9),
                    (145, 28, -29, 0),
                ]
            ],
            1,
            0.37,
            12,
            slim=True,
        )
    sweep(
        "Poni S",
        [
            (21, 218, 115, 0),
            (5, 252, 134, 12),
            (-19, 251, 147, 21),
            (-34, 224, 156, 24),
            (-26, 187, 163, 22),
            (-11, 153, 161, 20),
            (-11, 118, 157, 12),
            (-34, 95, 145, 0),
        ],
        1,
        0.41,
        18,
        roll=-12,
    )
    sweep(
        "Koma",
        [
            (26, 216, 126, 0),
            (37, 233, 144, 7),
            (48, 216, 164, 13),
            (45, 184, 173, 9),
            (24, 167, 163, 0),
        ],
        2,
        0.39,
        11,
    )
    plume(137, 171, 96, 29, 12, 18, 2, 12, (9, -4))
    plume(222, 205, 89, 27, 12, 18, 0, 10, (6, -10))


def knot():
    # A single contiguous twisted bun. The tie is a closed torus.
    d = unit(V((0, 0.89, -0.456)))
    right = V((1, 0, 0))
    tangent = right.cross(d)
    base = V((0, 287, -66))

    def around(a):
        return right * cos(a) + tangent * sin(a)

    for k in range(8):
        start = len(verts)
        prev = None
        for m in range(14):
            t = m / 13
            p = pi * t
            row = []
            for q in range(5):
                u = q / 4
                a = (k + u) * pi / 4 + 2 * t
                r = (43 + 6 * ridge(u, k)) * sin(p)
                pos = base + d * (23 - 48 * cos(p) - 10 * smooth(0.82, 1, t)) + around(a) * r
                key = ("coil", m, 0 if m in (0, 13) else (4 * k + q) % 32)
                row.append(point(pos, UV(k % 4, u), 0.01 + 0.39 * t, key))
            if prev:
                stitch(prev, row, True)
            prev = row
        group("Lilitan", start)
    start = len(verts)
    prev = None
    for m in range(29):
        a = m * pi / 14
        row = []
        for q in range(7):
            u = q / 6
            pos = (
                base
                + d * (1.2 + 5.8 * sin(u * 2 * pi) + 1.25 * sin(2 * a))
                + around(a) * (44 + 4 * cos(u * 2 * pi))
            )
            row.append(point(pos, 0.964 + 0.032 * u, 0.32, ("tie", m % 28, q % 6)))
        if prev:
            stitch(prev, row, False)
        prev = row
    group("Ikat marun", start)
    sweep(
        "Helai lepas",
        [
            (-18, 242, 112, 0),
            (-47, 230, 148, 10),
            (-65, 187, 141, 9),
            (-74, 146, 134, 6),
            (-78, 112, 123, 4),
            (-66, 88, 110, 0),
        ],
        0,
        0.49,
        16,
        roll=-9,
    )


def quiff():
    sweep(
        "Jambul penuh",
        [
            (42, 217, 116, 0),
            (32, 252, 152, 18),
            (3, 268, 158, 30),
            (-35, 258, 154, 32),
            (-80, 224, 141, 31),
            (-111, 209, 102, 23),
            (-131, 221, 41, 0),
        ],
        1,
        0.4,
        19,
        roll=-15,
    )
    sweep(
        "Gelombang atas",
        [
            (39, 238, 102, 0),
            (10, 282, 119, 21),
            (-36, 295, 128, 29),
            (-75, 274, 125, 31),
            (-112, 247, 98, 23),
            (-127, 260, 48, 0),
        ],
        0,
        0.39,
        16,
        roll=-25,
    )
    sweep(
        "Gelombang bawah",
        [
            (45, 207, 122, 0),
            (23, 225, 137, 13),
            (-12, 227, 151, 20),
            (-59, 201, 146, 23),
            (-101, 176, 117, 21),
            (-127, 187, 48, 0),
        ],
        2,
        0.35,
        17,
        roll=-24,
    )

    plume(45, 86, 73, 23, 15, 20, 0, 12, (24, 23))
    plume(-56, -129, 85, 24, 13, 16, 0, 12, (18, -7))
    plume(180, 197, 105, 30, 5, 16, 1, 13, (13, -28))


def extras():
    [shag, curtains, crop, wolf, knot, quiff][i]()
