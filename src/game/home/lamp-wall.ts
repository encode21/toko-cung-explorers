import {
  fixture,
  glow,
  cyl,
  shape,
  orb,
  band,
  path,
  rod,
  star,
  circle,
  sides,
  coal,
  ivory,
  warm,
  gold,
  walnut,
  type Point,
} from "./lamp-details";

// A short arm lets pendant lights hang freely while remaining anchored to a wall.
function hanger(d: number, y: number, c: string) {
  const rear = -d / 2;
  return [
    shape([0, y - 0.042, rear + 0.024], [0.123, 0.151, 0.048], c, "bevel"),
    shape([0, y, rear / 2 + 0.036], [0.036, 0.036, d / 2 + 0.064], c),
    rod([0, y - 0.112, rear + 0.03], [0, y, rear + 0.152], 0.022, c),
  ];
}
function pendant(c: string, shine: string) {
  const cord: Point[] = Array.from({ length: 16 }, (_, i) => [
    0.073 * Math.sin(i * 0.56),
    0.29 + i * 0.056,
    0.041 * Math.cos(i * 0.56),
  ]);
  return fixture(
    [0, 0.108, 0.062],
    c,
    [
      ...hanger(0.64, 1.154, coal),
      cyl(0, 0.713, 0, 0.016, 0.872, coal),
      ...path(cord, 0.011, "#565668", "box"),
      cyl(0, 0.271, 0, 0.073, 0.086, coal),
      glow(shape([0, 0.051, 0], [0.448, 0.424, 0.448], c, "dome"), shine),
      cyl(0, 0.048, 0, 0.451, 0.032, c),
      glow(orb(0, 0.082, 0, 0.144, ivory, 0.164)),
    ],
    { power: 3.3 },
  );
}
const cane = "#be7741";
const leaf = "#619846";
export const wallLamps = {
  potlampuhitam: fixture(
    [0, 0.716, 0.08],
    warm,
    [
      shape([0, 0.42, -0.17], [1.1, 0.84, 0.04], coal),
      shape([0, 0.8, 0], [1.1, 0.08, 0.38], coal),
      glow(shape([0, 0.744, 0.012], [0.95, 0.032, 0.23], ivory)),
      shape([0, 0.1, 0], [1.1, 0.2, 0.38], coal),
      shape([0, 0.2, 0.01], [1.04, 0.012, 0.31], walnut),
      ...Array.from({ length: 31 }, (_, i) =>
        shape(
          [
            ((i % 11) - 5) * 0.087,
            0.33 + 0.038 * Math.sin(i * 1.9),
            0.11 - 0.09 * Math.floor(i / 11),
          ],
          [0.089, 0.44 + 0.063 * Math.cos(i * 2), 0.084],
          ["#9aca45", "#52a054", "#418544"][i % 3]!,
          "cone",
          { rz: 0.26 * Math.sin(i * 2.4) },
        ),
      ),
    ],
    { power: 2 },
  ),
  gantungbiru: pendant("#488ecc", "#a8eaff"),
  gantungpink: pendant("#ef73ab", "#ffd0ef"),
  gantungkuning: pendant("#f2af33", "#ffeca3"),
  romantis: fixture([0, 0.105, 0.115], warm, [
    shape([0, 0.408, -0.276], [0.163, 0.287, 0.058], gold, "bevel"),
    orb(0, 0.409, -0.243, 0.122, "#fcda71", 0.195, 0.068),
    ...path(
      [
        [0, 0.407, -0.23],
        [0, 0.354, -0.16],
        [0, 0.373, -0.095],
        [0, 0.519, -0.039],
        [0, 0.583, 0.047],
        [0, 0.569, 0.136],
        [0, 0.517, 0.169],
        [0, 0.462, 0.154],
        [0, 0.443, 0.087],
        [0, 0.373, 0.087],
      ],
      0.032,
      gold,
    ),
    cyl(0, 0.368, 0.087, 0.099, 0.085, gold),
    shape([0, 0.313, 0.087], [0.182, 0.08, 0.182], gold, "dome"),
    glow(shape([0, 0.175, 0.087], [0.337, 0.27, 0.337], ivory, "cone")),
    ...circle(8).flatMap((a) => {
      const x = Math.sin(a),
        z = Math.cos(a);
      return [
        glow(orb(0.133 * x, 0.073, 0.087 + 0.133 * z, 0.13, "#ffeabd", 0.146)),
        rod(
          [0.052 * x, 0.293, 0.087 + 0.052 * z],
          [0.18 * x, 0.069, 0.087 + 0.18 * z],
          0.011,
          gold,
        ),
      ];
    }),
    band(0, 0.052, 0.087, 0.376, gold, 0.36),
  ]),
  liontin: fixture([0, 0.292, 0], warm, [
    ...hanger(0.398, 1.178, walnut),
    cyl(0, 0.868, 0, 0.014, 0.608, walnut),
    cyl(0, 0.416, 0, 0.051, 0.31, "#92663f"),
    glow(orb(0, 0.274, 0, 0.174, ivory)),
    ...sides.flatMap((s) => star(0, 0.27, 0.073 * s, 0.321, cane)),
    ...circle(5).map((a) =>
      rod(
        [0.321 * Math.sin(a), 0.27 + 0.321 * Math.cos(a), -0.073],
        [0.321 * Math.sin(a), 0.27 + 0.321 * Math.cos(a), 0.073],
        0.02,
        gold,
      ),
    ),
  ]),
  kayugantung: fixture([0, 0.45, 0.035], warm, [
    ...hanger(0.723, 1.129, walnut),
    cyl(0, 0.898, 0, 0.016, 0.456, walnut),
    cyl(0, 0.675, 0, 0.154, 0.068, walnut),
    glow(orb(0, 0.458, 0, 0.194, ivory, 0.238)),
    cyl(0, 0.608, 0, 0.096, 0.14, coal),
    ...circle(15).flatMap((a) => {
      const x = Math.sin(a),
        z = Math.cos(a);
      return path(
        [
          [x * 0.262, 0.03, z * 0.262],
          [x * 0.245, 0.353, z * 0.245],
          [x * 0.076, 0.691, z * 0.076],
        ],
        0.013,
        cane,
        "box",
      );
    }),
    ...[0.015, 0.083, 0.263, 0.411, 0.594].map((y, i) =>
      band(0, y, 0, [0.556, 0.551, 0.532, 0.452, 0.266][i]!, cane, 0.68),
    ),
    ...circle(7).flatMap((a, i) => {
      const x = Math.sin(a),
        z = Math.cos(a),
        r = 0.13 + i * 0.012;
      return [
        rod([0.029 * x, 0.703, 0.029 * z], [x * r, 0.535 - i * 0.02, z * r], 0.01, leaf),
        shape(
          [r * x, 0.545 - i * 0.019, r * z],
          [0.065, 0.121, 0.033],
          i % 2 ? leaf : "#8bb943",
          "sphere",
          { rz: a },
        ),
      ];
    }),
  ]),
  sulurlamp: fixture(
    [0, 0.228, 0.014],
    warm,
    [
      shape([-0.503, 0.598, -0.1475], [0.174, 0.155, 0.048], walnut, "bevel"),
      ...path(
        [
          [-0.503, 0.598, -0.131],
          [-0.546, 0.571, 0],
          [-0.18, 0.597, 0.006],
          [0.09, 0.662, -0.002],
          [0.381, 0.797, 0.027],
          [0.591, 0.82, 0],
        ],
        0.103,
        cane,
        "taper",
      ),
      rod([0.267, 0.747, 0.014], [0.583, 0.698, 0.032], 0.047, cane),
      ...[-0.347, 0.022, 0.389].flatMap((x, i) => {
        const bottom = [0.074, 0.278, 0.129][i]!,
          top = [0.59, 0.665, 0.792][i]!;
        return [
          rod([x, bottom + 0.083, 0.029], [x, top, 0.029], 0.017, leaf),
          cyl(x, bottom + 0.082, 0.029, 0.059, 0.069, coal),
          glow(orb(x, bottom, 0.029, 0.14, ivory, 0.148)),
        ];
      }),
      ...Array.from({ length: 13 }, (_, i) => {
        const x = i * 0.073 - 0.428;
        return shape(
          [x, 0.678 + x * 0.302 + 0.066 * Math.sin(i * 2), 0.076],
          [0.073, 0.151, 0.041],
          i % 2 ? leaf : "#90c647",
          "sphere",
          { rz: i % 2 ? 0.76 : -0.92 },
        );
      }),
    ],
    { bulbGlow: 1.1 },
  ),
};
