import {
  fixture,
  glow,
  cyl,
  shape,
  orb,
  band,
  path,
  rod,
  circle,
  sides,
  coal,
  steel,
  ivory,
  warm,
  gold,
  walnut,
} from "./lamp-details";

const snow = "#eef7ff",
  green = "#779f40";
function post(c: string, h: number, z = 0) {
  return [
    cyl(0, 0.031, z, 0.213, 0.062, c),
    cyl(0, 0.255, z, 0.161, 0.439, c),
    shape([0, 0.491, z], [0.165, 0.117, 0.165], c, "cone"),
    cyl(0, h / 2 + 0.22, z, 0.072, h - 0.44, c),
    cyl(0, h - 0.096, z, 0.094, 0.047, c),
  ];
}
function streetHead(y: number, z: number, trim: string, ice = false) {
  return [
    glow(
      shape([0, y, z], [0.305, 0.322, 0.305], ice ? "#288dd5" : ivory, "taper"),
      ice ? "#bafaff" : "#fff9dc",
    ),
    cyl(0, y - 0.176, z, 0.242, 0.042, trim),
    ...circle(6).flatMap((a) => {
      const x = Math.cos(a),
        v = Math.sin(a);
      return [
        rod(
          [x * 0.102, y - 0.161, z + v * 0.102],
          [x * 0.167, y + 0.164, z + v * 0.167],
          0.021,
          trim,
        ),
        ...(ice
          ? [
              rod(
                [x * 0.105, y - 0.16, z + v * 0.105],
                [0.167 * Math.cos(a + 1), y + 0.164, z + 0.167 * Math.sin(a + 1)],
                0.016,
                snow,
              ),
            ]
          : []),
      ];
    }),
    cyl(0, y + 0.158, z, 0.357, 0.038, trim),
    shape([0, y + 0.267, z], [0.383, 0.194, 0.383], trim, "cone"),
    orb(0, y + 0.374, z, 0.083, trim),
  ];
}
function dessert(pudding: boolean) {
  if (!pudding)
    return fixture(
      [0, 0.297, 0],
      warm,
      [
        shape([0, 0.105, 0], [0.208, 0.21, 0.208], "#c5793d", "taper"),
        ...circle(9).flatMap((a) =>
          sides.map((s) =>
            rod(
              [0.069 * Math.cos(a), 0.01, 0.069 * Math.sin(a)],
              [0.108 * Math.cos(a + s * 0.799), 0.19, 0.108 * Math.sin(a + s * 0.799)],
              0.014,
              "#edaf62",
              "box",
            ),
          ),
        ),
        cyl(0, 0.19, 0, 0.23, 0.044, "#edb468"),
        ...[0.269, 0.226, 0.151].map((w, i) =>
          glow(orb(i === 1 ? -0.009 : 0.006, 0.242 + 0.069 * i, 0, w, ivory, 0.146), "#fffddd"),
        ),
      ],
      { power: 1.55 },
    );
  return fixture(
    [0, 0.292, 0],
    warm,
    [
      cyl(0, 0.021, 0, 0.155, 0.042, walnut),
      shape([0, 0.04, 0], [0.151, 0.106, 0.151], walnut, "dome"),
      cyl(0, 0.155, 0, 0.031, 0.206, walnut),
      glow(
        shape([0, 0.291, 0], [0.226, 0.155, 0.226], "#f5b763", "taper", { rx: Math.PI }),
        "#ffdc7c",
      ),
      cyl(0, 0.371, 0, 0.157, 0.057, "#7f3725"),
      orb(0, 0.409, 0, 0.113, "#ffcbca", 0.054),
      orb(0, 0.458, 0, 0.089, "#e72747"),
      rod([0, 0.482, 0], [0.031, 0.528, 0], 0.01, walnut),
      ...circle(11).map((a) =>
        glow(
          shape(
            [0.09 * Math.sin(a), 0.289, 0.09 * Math.cos(a)],
            [0.121, 0.148, 0.121],
            "#edb456",
            "taper",
            { rx: Math.PI },
          ),
          "#ffe398",
        ),
      ),
    ],
    { power: 1.7 },
  );
}
function tableShade(striped: boolean) {
  const trim = striped ? green : ivory;
  return fixture(
    [0, 0.286, 0],
    striped ? "#d9ff74" : warm,
    [
      ...(striped
        ? [shape([0, 0.015, 0], [0.258, 0.03, 0.258], "#b6d776", "bevel")]
        : [cyl(0, 0.018, 0, 0.19, 0.036, trim), orb(0, 0.063, 0, 0.167, trim, 0.097)]),
      cyl(0, 0.137, 0, 0.037, 0.224, trim),
      shape([0, 0.161, 0], [0.092, 0.109, 0.092], trim, "taper"),
      glow(
        shape([0, 0.316, 0], [0.29, 0.233, 0.29], striped ? "#b4d961" : "#ffa54f", "taper", {
          rx: Math.PI,
        }),
        striped ? "#e7ffab" : "#ffda80",
      ),
      band(0, 0.207, 0, 0.293, trim),
      band(0, 0.432, 0, 0.19, trim),
      ...(striped
        ? circle(14).map((a) =>
            rod(
              [0.142 * Math.cos(a), 0.205, 0.142 * Math.sin(a)],
              [0.092 * Math.cos(a), 0.431, 0.092 * Math.sin(a)],
              0.021,
              "#47804c",
              "box",
            ),
          )
        : []),
    ],
    { power: 1.85 },
  );
}
function classic(white: boolean) {
  const stem = white ? walnut : steel;
  return fixture([0, 1.344, 0], warm, [
    cyl(0, 0.028, 0, 0.328, 0.056, stem),
    cyl(0, 0.708, 0, white ? 0.057 : 0.026, 1.354, stem),
    ...(white
      ? [
          orb(0, 0.088, 0, 0.274, walnut, 0.129),
          orb(0, 0.249, 0, 0.107, stem),
          orb(0, 0.369, 0, 0.112, stem, 0.167),
          cyl(0, 0.198, 0, 0.121, 0.024, gold),
          glow(cyl(0, 1.409, 0, 0.542, 0.398, ivory)),
          band(0, 1.209, 0, 0.556, "#eddaaf"),
        ]
      : [
          glow(shape([0, 1.412, 0], [0.45, 0.4, 0.45], ivory, "taper", { rx: Math.PI })),
          cyl(0, 1.343, 0, 0.419, 0.027, "#8a92a7"),
          band(0, 1.219, 0, 0.46, "#8a92a7"),
        ]),
  ]);
}
export const standingLamps = {
  saljukemah: fixture([0, 1.741, 0.202], warm, [
    ...post("#48545a", 1.939, -0.243),
    cyl(0, 0.52, -0.243, 0.16, 0.052, snow),
    ...path(
      [
        [0, 1.916, -0.243],
        [0, 2.082, -0.2],
        [0, 2.16, -0.079],
        [0, 2.155, 0.103],
        [0, 2.072, 0.202],
        [0, 1.949, 0.202],
      ],
      0.052,
      "#48545a",
    ),
    glow(orb(0, 1.77, 0.202, 0.406, ivory, 0.392)),
    cyl(0, 1.943, 0.202, 0.39, 0.067, coal),
    shape([0, 1.967, 0.202], [0.358, 0.117, 0.358], snow, "dome"),
    orb(0.107, 1.995, 0.213, 0.13, snow, 0.082),
  ]),
  lampupuding: dessert(true),
  eskrimlamp: dessert(false),
  persegi: fixture([0, 0.391, 0], warm, [
    shape([0, 0.048, 0], [0.377, 0.096, 0.377], snow, "bevel"),
    shape([0, 0.739, 0], [0.377, 0.071, 0.377], snow, "bevel"),
    shape([0, 0.792, 0], [0.294, 0.046, 0.294], snow, "bevel"),
    ...sides.flatMap((s) =>
      sides.map((t) => shape([s * 0.129, 0.397, t * 0.129], [0.033, 0.63, 0.033], snow)),
    ),
    glow(shape([0, 0.396, 0], [0.249, 0.611, 0.249], "#abc3c7"), "#fff5d7"),
  ]),
  mejahijau: tableShade(true),
  mejajingga: tableShade(false),
  rakmini: fixture([0, 1.391, 0], warm, [
    band(0, 0.0205, 0, 0.545, coal, 0.936),
    ...circle(3).map((a) =>
      rod(
        [0.25 * Math.sin(a), 0.014, 0.25 * Math.cos(a)],
        [0.161 * Math.sin(a), 0.723, 0.161 * Math.cos(a)],
        0.039,
        coal,
      ),
    ),
    cyl(0, 0.743, 0, 0.451, 0.049, walnut),
    ...path(
      [
        [0, 0.726, -0.193],
        [0, 1.727, -0.193],
        [0, 1.727, 0.036],
        [0, 1.63, 0.036],
      ],
      0.028,
      coal,
    ),
    shape([0, 1.532, 0.036], [0.416, 0.284, 0.416], coal, "taper", { rx: Math.PI }),
    glow(cyl(0, 1.391, 0.036, 0.385, 0.023, "#cfaa80")),
    glow(orb(0, 1.39, 0.036, 0.089, ivory)),
  ]),
  jalan1: fixture([0, 1.831, 0], warm, [...post(coal, 1.709), ...streetHead(1.844, 0, coal)]),
  jalan2: fixture(
    [0, 1.973, 0],
    warm,
    [
      ...post(coal, 2.192),
      orb(0, 2.194, 0, 0.116, coal),
      ...sides.flatMap((s) => [
        ...path(
          [
            [0, 1.899, 0],
            [0.124 * s, 2.146, 0],
            [s * 0.275, 2.257, 0],
            [s * 0.481, 2.257, 0],
            [s * 0.481, 2.168, 0],
          ],
          0.029,
          coal,
        ),
        glow(orb(s * 0.481, 1.962, 0, 0.324, ivory)),
        shape([s * 0.481, 2.014, 0], [0.356, 0.337, 0.356], coal, "dome"),
        cyl(s * 0.481, 2.023, 0, 0.361, 0.036, coal),
      ]),
    ],
    { power: 6.4, bulbGlow: 1.85 },
  ),
  jalan3: fixture([0, 2.353, 0.47], warm, [
    ...post("#87929d", 2.633, -0.553),
    rod([0, 2.491, -0.553], [0, 2.491, 0.483], 0.057, steel),
    ...path(
      [
        [0, 1.989, -0.553],
        [0, 2.279, -0.273],
        [0, 2.491, 0.273],
      ],
      0.027,
      steel,
    ),
    glow(orb(0, 2.449, 0.49, 0.307, ivory, 0.136, 0.371)),
    shape([0, 2.47, 0.49], [0.383, 0.18, 0.467], "#72828d", "dome"),
  ]),
  festivales: fixture([0, 1.793, 0], "#50deff", [
    ...post("#54d5ed", 1.648),
    ...streetHead(1.81, 0, "#66deee", true),
    ...[0.227, 1.521].map((y) => glow(cyl(0, y, 0, 0.166, 0.071, "#c3f6fc"), "#dcffff")),
  ]),
  lantaiwhite: classic(true),
  lantaisimpel: classic(false),
  minimalhitam: fixture([0, 1.336, 0.149], warm, [
    cyl(0, 0.042, -0.171, 0.349, 0.084, coal),
    ...path(
      [
        [0, 0.064, -0.171],
        [0, 1.461, -0.171],
        [0, 1.548, -0.141],
        [0, 1.601, -0.031],
        [0, 1.601, 0.136],
        [0, 1.521, 0.164],
      ],
      0.031,
      coal,
    ),
    shape([0, 1.406, 0.176], [0.371, 0.374, 0.371], coal, "dome", { rx: -0.26 }),
    glow(shape([0, 1.401, 0.176], [0.354, 0.022, 0.354], "#ecdec3", "cylinder", { rx: -0.26 })),
    glow(orb(0, 1.399, 0.172, 0.101, ivory)),
    shape([0, 1.596, 0.112], [0.092, 0.118, 0.092], coal, "cylinder", { rx: -0.26 }),
  ]),
  lamputanam: fixture(
    [0, 0.081, 0],
    warm,
    [
      cyl(0, 0.033, 0, 0.348, 0.066, coal),
      cyl(0, 0.067, 0, 0.288, 0.018, steel),
      glow(cyl(0, 0.073, 0, 0.223, 0.017, ivory)),
    ],
    { power: 1.35 },
  ),
};
