import {
  fixture,
  glow,
  cyl,
  shape,
  orb,
  band,
  rod,
  circle,
  sides,
  coal,
  steel,
  ivory,
  warm,
  gold,
  walnut,
  front,
  type LampPart,
  type Point,
} from "./lamp-details";
const copper = "#b95d31";

function arabian(d: number, h: number, windows: number) {
  const big = windows === 8;
  const angle = Math.PI / windows;
  // Facets share the same corners all the way from the plinth to the crown.
  const point = (a: number, r: number, y: number): Point => [
    Math.sin(a) * r * d,
    y * h,
    Math.cos(a) * r * d,
  ];
  const panes = circle(windows).flatMap((a) => {
    const rim = (y: number, r: number, height: number, color: string) =>
      shape(
        point(a, r * Math.cos(angle), y),
        [d * r * 2 * Math.sin(angle), h * height, d * 0.035],
        color,
        "box",
        { ry: a },
      );
    return [
      rim(0.046, 0.407, 0.092, coal),
      rim(0.113, 0.467, 0.06, coal),
      glow(rim(0.379, 0.374, 0.482, "#84909b"), "#ffe599"),
      rim(0.63, 0.49, 0.055, coal),
      glow(rim(0.692, 0.427, 0.073, "#8d9baf"), "#ffd381"),
      rim(0.73, 0.426, 0.027, coal),
      glow(rim(0.776, 0.327, 0.083, "#afbbc7"), "#ffdb85"),
      rod(point(a + angle, 0.379, 0.108), point(a + angle, 0.379, 0.636), d * 0.056, coal, "box"),
      rod(point(a + angle, 0.333, 0.724), point(a + angle, 0.333, 0.826), d * 0.057, coal, "box"),
      ...sides.flatMap((s) => [
        rod(
          point(a + s * angle, 0.38, 0.513),
          point(a + s * angle * 0.21, 0.38 * Math.cos(angle), 0.603),
          d * 0.048,
          coal,
          "box",
        ),
        rod(
          point(a + s * angle, 0.457, 0.646),
          point(a, 0.427 * Math.cos(angle), 0.729),
          d * 0.031,
          coal,
          "box",
        ),
        ...(big
          ? [
              rod(
                point(a + s * angle, 0.455, 0.143),
                point(a, 0.398, 0.203),
                d * 0.031,
                coal,
                "box",
              ),
            ]
          : []),
      ]),
    ];
  });
  return fixture(
    [0, h * 0.42, 0],
    warm,
    [
      cyl(0, 0.046 * h, 0, d * 0.526, 0.084 * h, coal),
      cyl(0, 0.125 * h, 0, d * 0.881, 0.041 * h, coal),
      ...panes,
      shape([0, 0.86 * h, 0], [d * 0.756, h * 0.138, d * 0.756], coal, "cone"),
      orb(0, 0.94 * h, 0, d * 0.103, coal, h * 0.068),
      shape([0, 0.971 * h, 0], [d * 0.071, h * 0.052, d * 0.071], coal, "cone"),
    ],
    { power: big ? 4 : 1.9 },
  );
}

function camping(c: string, base = c) {
  return fixture(
    [0, 0.237, 0],
    warm,
    [
      shape([0, 0.071, 0], [0.218, 0.142, 0.218], base, "taper", { rx: Math.PI }),
      cyl(0, 0.014, 0, 0.233, 0.028, base),
      cyl(0, 0.143, 0, 0.158, 0.037, steel),
      shape([0, 0.079, 0.091], [0.055, 0.03, 0.055], gold, "cylinder", front),
      glow(orb(0, 0.223, 0, 0.166, "#bfced3", 0.189)),
      ...circle(5).map((a) =>
        cyl(0.084 * Math.cos(a), 0.225, 0.084 * Math.sin(a), 0.009, 0.194, steel),
      ),
      shape([0, 0.335, 0], [0.318, 0.102, 0.318], c, "taper", { rx: Math.PI }),
      cyl(0, 0.392, 0, 0.142, 0.046, coal),
      shape([0, 0.41, 0], [0.214, 0.114, 0.214], c, "dome"),
      shape([0, 0.457, 0], [0.118, 0.208, 0.121], steel, "rim"),
    ],
    { power: 2.4 },
  );
}

function brazier(top: number, body: LampPart[], r: number) {
  const source: Point = [0, top + r * 0.59, 0];
  const light = fixture(source, "#ff8738", body, { power: 5.5, motion: "fire", flame: top });
  // Only add fire above the coals while lit, scaling around the mouth of the bowl.
  light.glass = [
    shape([0, r * 0.57, 0], [r * 1.1, r * 1.37, r * 1.1], "#ff8224", "sphere", { rz: -0.22 }),
    ...circle(5).map((a) =>
      shape(
        [r * 0.47 * Math.cos(a), r * 0.336, r * 0.47 * Math.sin(a)],
        [r * 0.57, r * (0.97 + 0.18 * Math.sin(2 * a)), r * 0.56],
        "#ffb836",
        "cone",
        { rz: 0.27 * Math.cos(a) },
      ),
    ),
    orb(0, r * 0.24, r * 0.39, r * 0.626, "#fff199", r * 0.734),
  ];
  return light;
}
export const lanterns = {
  arabbesar: arabian(0.611, 1.426, 8),
  arabsedang: arabian(0.38, 0.679, 6),
  arabkecil: arabian(0.272, 0.458, 4),
  lenterabatu: fixture([0, 0.574, 0], warm, [
    ...sides.map((s) =>
      shape([0, 0, 0], [0.516, 0.912, 0.941], "#a6aaa7", "arch", { ry: s * 0.78 }),
    ),
    cyl(0, 0.409, 0, 0.541, 0.06, "#b7b7b0"),
    glow(shape([0, 0.559, 0], [0.426, 0.253, 0.426], "#ccd3d0", "taper")),
    ...circle(6).map((a) =>
      rod(
        [0.145 * Math.cos(a), 0.407, 0.145 * Math.sin(a)],
        [0.222 * Math.cos(a), 0.693, 0.222 * Math.sin(a)],
        0.039,
        "#a3aba9",
      ),
    ),
    cyl(0, 0.694, 0, 0.697, 0.036, "#b4c0c2"),
    shape([0, 0.793, 0], [0.708, 0.181, 0.708], "#dfdfd4", "cone"),
    cyl(0, 0.883, 0, 0.227, 0.049, "#bfc0be"),
    orb(0, 0.951, 0, 0.123, "#dfdfd4"),
  ]),
  lenterasanto: fixture(
    [0, 0.221, 0],
    warm,
    [
      shape([0, 0.029, 0], [0.247, 0.058, 0.247], coal),
      shape([0, 0.079, 0], [0.316, 0.052, 0.316], walnut),
      glow(shape([0, 0.219, 0], [0.226, 0.251, 0.226], "#b89981"), "#ffd498"),
      ...sides.flatMap((s) =>
        sides.map((t) => shape([s * 0.117, 0.224, t * 0.117], [0.037, 0.254, 0.037], walnut)),
      ),
      ...circle(4).flatMap((a) =>
        sides.map((s) =>
          shape(
            [0.12 * Math.sin(a), 0.223, 0.12 * Math.cos(a)],
            [0.042, 0.276, 0.027],
            walnut,
            "bevel",
            { ry: a, rz: s * 0.771 },
          ),
        ),
      ),
      shape([0, 0.364, 0], [0.279, 0.052, 0.279], walnut),
      shape([0, 0.427, 0], [0.321, 0.126, 0.321], "#64362b", "cone"),
      orb(0, 0.507, 0, 0.049, walnut),
    ],
    { power: 1.85 },
  ),
  lenteramesir: fixture(
    [0, 0.229, 0],
    "#ff9238",
    [
      cyl(0, 0.021, 0, 0.193, 0.042, copper),
      cyl(0, 0.055, 0, 0.093, 0.048, gold),
      glow(orb(0, 0.161, 0, 0.277, copper, 0.206), "#ffae41"),
      glow(
        shape([0, 0.285, 0], [0.277, 0.258, 0.277], "#d87a2a", "taper", { rx: Math.PI }),
        "#ffd16d",
      ),
      cyl(0, 0.171, 0, 0.281, 0.052, "#b52622"),
      band(0, 0.411, 0, 0.196, gold, 0.387),
      cyl(0, 0.416, 0, 0.164, 0.005, "#7d392a"),
    ],
    { power: 1.62 },
  ),
  kemahmerah: camping("#d82037"),
  kemahmint: camping("#22c2ba", "#5b9695"),
  kemahkuning: camping("#ffb914", "#216eaf"),
  obortiki: brazier(
    1.498,
    [
      cyl(0, 0.026, 0, 0.415, 0.052, "#b89565"),
      shape([0, 0.595, 0], [0.152, 1.154, 0.152], walnut, "taper", { rx: Math.PI }),
      ...[0.153, 0.451, 0.852, 1.057].map((y, i) =>
        cyl(0, y, 0, 0.157, i === 0 ? 0.162 : 0.062, ["#179ec8", "#417aad", ivory, gold][i]!),
      ),
      shape([0, 1.162, 0], [0.363, 0.212, 0.363], walnut, "taper"),
      cyl(0, 1.362, 0, 0.289, 0.289, "#98542a"),
      cyl(0, 1.509, 0, 0.318, 0.035, coal),
      ...sides.flatMap((s) => [
        orb(0.069 * s, 1.401, 0.114, 0.121, "#e5ed48", 0.158, 0.057),
        orb(0.069 * s, 1.397, 0.14, 0.057, coal, 0.078, 0.036),
        shape([0.109 * s, 0.182, 0], [0.112, 0.297, 0.092], "#5aba55", "sphere", {
          rz: -s * 0.574,
        }),
      ]),
      orb(0, 1.293, 0.137, 0.171, "#f33666", 0.074, 0.064),
      orb(0, 1.356, 0.154, 0.051, "#1dadd9", 0.074),
    ],
    0.25,
  ),
  tungkuapi: brazier(
    0.728,
    [
      ...circle(3).flatMap((a) => [
        rod(
          [0.31 * Math.cos(a), 0.009, 0.31 * Math.sin(a)],
          [0.12 * Math.cos(a), 0.51, 0.12 * Math.sin(a)],
          0.05,
          copper,
        ),
        rod(
          [0.175 * Math.cos(a), 0.376, 0.175 * Math.sin(a)],
          [0.417 * Math.cos(a), 0.674, 0.417 * Math.sin(a)],
          0.027,
          gold,
        ),
      ]),
      band(0, 0.234, 0, 0.476, copper, 0.922),
      shape([0, 0.575, 0], [0.882, 0.358, 0.882], copper, "basin"),
      band(0, 0.707, 0, 0.881, gold, 1.25),
      band(0, 0.576, 0, 0.798, "#215587", 1.063),
      cyl(0, 0.639, 0, 0.699, 0.084, "#80392c"),
      ...circle(7).map((a) =>
        orb(0.224 * Math.cos(a), 0.69, 0.224 * Math.sin(a), 0.174, "#a67753", 0.12),
      ),
      orb(0, 0.688, 0, 0.279, "#875938", 0.135),
    ],
    0.331,
  ),
};
