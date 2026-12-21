import {
  fixture,
  glow,
  cyl,
  shape,
  orb,
  band,
  rod,
  path,
  star,
  circle,
  sides,
  gold,
  coal,
  walnut,
  ivory,
  warm,
  type LampPart,
  type Point,
} from "./lamp-details";

function palm(amber: boolean) {
  const leaf = amber ? "#ffb91b" : "#4faa53",
    bark = amber ? "#80a937" : "#b95730";
  return fixture([0, 1.685, 0], amber ? "#ffc532" : "#d7ff6b", [
    cyl(0, 0.048, 0, 0.589, 0.096, amber ? "#78ab48" : "#b27b50"),
    shape([0, 0.938, 0], [0.236, 1.812, 0.236], bark, "taper", { rx: Math.PI }),
    ...[0.248, 0.592, 0.936, 1.28, 1.624].map((y, i) =>
      cyl(0, y, 0, 0.234 - i * 0.015, 0.029, amber ? "#b1d84b" : "#eb9660"),
    ),
    ...circle(7).flatMap((a, i) => {
      const x = Math.sin(a),
        z = Math.cos(a),
        h = i % 2 ? 2.143 : 2.018;
      return [
        shape(
          [x * 0.314, 1.954 + (i % 2) * 0.078, z * 0.314],
          [0.317, 0.135, 0.757],
          leaf,
          "sphere",
          { ry: a, rx: -0.345 * z, rz: 0.345 * x },
        ),
        ...[0, 1].map((j) =>
          shape(
            [x * (0.54 + j * 0.168), h - 0.058 * j, z * (0.54 + j * 0.168)],
            [0.294 - 0.052 * j, 0.085, 0.294],
            j % 2 ? leaf : amber ? "#ffcf34" : "#68c357",
            "sphere",
            { ry: a, rx: 0.52 * z, rz: -0.52 * x },
          ),
        ),
      ];
    }),
    ...circle(4).map((a) =>
      glow(
        orb(
          0.201 * Math.sin(a),
          1.805,
          0.201 * Math.cos(a),
          0.305,
          amber ? "#f98a27" : "#accc38",
          0.373,
        ),
        amber ? "#fff14c" : "#e6ff95",
      ),
    ),
  ]);
}

function fairyTree() {
  const limbs: LampPart[] = [
    shape([0, 0.53, 0], [0.156, 1.06, 0.156], "#472d34", "taper", { rx: Math.PI }),
  ];
  for (const [i, a] of circle(6).entries()) {
    const height = 0.982 + i * 0.117,
      dir = i % 2 ? 1 : -1;
    const start: Point = [0, 0.484 + i * 0.097, 0],
      fork: Point = [dir * 0.283, height - 0.096, Math.sin(a) * 0.21];
    limbs.push(rod(start, fork, 0.065, "#452932"));
    for (const k of [-1, 0, 1]) {
      const tip: Point = [
        dir * (0.42 + 0.142 * k - 0.033 * i),
        height + 0.118 - k * 0.137,
        0.401 * Math.sin(a + k * 0.683),
      ];
      const color = (i + k + 1) % 3;
      limbs.push(
        rod(fork, tip, 0.036, "#452932"),
        glow(
          orb(...tip, 0.14, ["#9255e7", "#60ccc7", "#668fed"][color]!),
          ["#e9baff", "#9ffff4", "#9abaff"][color]!,
        ),
      );
    }
  }
  return fixture([0, 1.22, 0], "#8cdfff", limbs, { bulbGlow: 0.84 });
}
function dragon() {
  const red = "#c32b39",
    orange = "#ec5726",
    yellow = "#ffb632";
  const line: Point[] = Array.from({ length: 32 }, (_, i) => {
    const t = i / 31;
    return [-0.99 + 2.343 * t, 0.698 + 0.36 * Math.cos(2.79 * Math.PI * t + 0.243), 0];
  });
  const parts: LampPart[] = [
    ...[-0.5, 0.542].map((x) =>
      shape([x, x < 0 ? 0.438 : 0.984, -0.146], [0.199, 0.127, 0.148], walnut),
    ),
    ...path(line, 0.232, red),
    ...path(
      line.map(([x, y]) => [x, y - 0.061, 0.059] as Point),
      0.123,
      orange,
      "box",
    ).map((p) => glow(p, "#ff9132")),
    ...line
      .filter((_, i) => i % 3 === 0)
      .map(([x, y]) =>
        shape([x + 0.069, y + 0.128, 0], [0.139, 0.216, 0.061], red, "cone", { rz: -0.85 }),
      ),
    ...line
      .filter((_, i) => i % 4 === 1)
      .flatMap(([x, y]) =>
        sides.map((s) =>
          shape([x + 0.044 * s, y + 0.038, 0.111], [0.101, 0.018, 0.019], gold, "box", {
            rz: 0.31 * s,
          }),
        ),
      ),
    ...[-0.32, 1.115].flatMap((x) => [
      rod([x, 0.358, 0], [x - 0.153, 0.11, 0.027], 0.076, yellow),
      shape([x - 0.166, 0.056, 0.027], [0.263, 0.112, 0.117], yellow, "bevel"),
      ...sides.map((s) =>
        rod([x - 0.228, 0.056, 0.027], [x - 0.357, 0.068, 0.027 + s * 0.097], 0.042, red, "cone"),
      ),
    ]),
    glow(orb(-1.129, 1.009, 0.026, 0.439, orange, 0.331, 0.319), "#ff6736"),
    shape([-1.386, 0.941, 0.035], [0.398, 0.157, 0.28], yellow, "coach"),
    shape([-1.392, 0.926, 0.173], [0.286, 0.026, 0.018], red),
    ...sides.flatMap((s) => [
      glow(orb(-1.239, 1.046, 0.026 + s * 0.131, 0.089, ivory), "#ffffcb"),
      orb(-1.247, 1.049, 0.026 + s * 0.168, 0.043, coal),
      ...path(
        [
          [-1.194, 1.12, s * 0.069],
          [-1.049, 1.265, s * 0.117],
          [-0.839, 1.26, s * 0.136],
        ],
        0.046,
        yellow,
      ),
      rod([-1.4, 0.955, s * 0.121], [-1.594, 1.035, s * 0.169], 0.017, gold),
    ]),
    ...path(
      [
        [1.338, 0.356, 0],
        [1.495, 0.49, 0],
        [1.507, 0.792, 0],
      ],
      0.112,
      red,
    ),
    glow(orb(1.503, 0.861, 0, 0.232, orange, 0.376), "#ffb134"),
    glow(
      shape([1.525, 0.988, 0.004], [0.157, 0.277, 0.151], yellow, "cone", { rz: -0.29 }),
      "#fff569",
    ),
  ];
  return fixture([0, 0.706, 0.16], "#ff6526", parts);
}

function flamingo() {
  const outline: Point[] = [
    [-0.036, 0.063, 0],
    [-0.036, 0.207, 0],
    [-0.143, 0.192, 0],
    [-0.183, 0.175, 0],
    [-0.172, 0.235, 0],
    [-0.131, 0.294, 0],
    [-0.055, 0.319, 0],
    [0.023, 0.315, 0],
    [0.092, 0.272, 0],
    [0.11, 0.299, 0],
    [0.039, 0.396, 0],
    [0.044, 0.457, 0],
    [0.081, 0.496, 0],
    [0.131, 0.507, 0],
    [0.182, 0.482, 0],
    [0.199, 0.418, 0],
    [0.145, 0.44, 0],
    [0.106, 0.428, 0],
    [0.107, 0.41, 0],
    [0.166, 0.329, 0],
    [0.169, 0.28, 0],
    [0.132, 0.233, 0],
    [0.084, 0.212, 0],
    [-0.036, 0.207, 0],
    [0.064, 0.143, 0],
    [0.015, 0.113, 0],
  ];
  return fixture(
    [0, 0.284, 0],
    "#ff49ba",
    [
      cyl(0, 0.022, 0, 0.232, 0.044, "#61358e"),
      cyl(0, 0.055, 0, 0.137, 0.03, "#372258"),
      ...path(outline, 0.029, "#cb319b").map((p) => glow(p, "#ff4fc8")),
      ...path(
        outline.map(([x, y]) => [x, y, 0.014] as Point),
        0.009,
        "#ffb7ef",
      ).map((p) => glow(p, "#ffeffe")),
    ],
    { power: 1.73 },
  );
}

export const natureLamps = {
  peribuah: fairyTree(),
  palema: palm(false),
  palemb: palm(true),
  lenteranaga: dragon(),
  flamingoneon: flamingo(),
  bulansuci: fixture([0, 0.286, 0], warm, [
    shape([0, 0.034, 0], [0.315, 0.068, 0.163], walnut, "bevel"),
    ...Array.from({ length: 19 }, (_, i) => {
      const a = i * 0.264 - 0.194;
      const r = 0.048 * Math.sin((i * Math.PI) / 18) + 0.008;
      return glow(
        shape(
          [0.014 - 0.204 * Math.sin(a), 0.302 + 0.204 * Math.cos(a), 0],
          [0.071, r * 1.713, 0.074],
          "#d5a568",
          "bevel",
          { rz: a },
        ),
        "#ffdc87",
      );
    }),
    rod([0.043, 0.509, 0], [0.043, 0.433, 0], 0.009, gold),
    ...star(0.043, 0.355, 0, 0.088, gold).map((p) => glow(p, "#fff6b6")),
    ...[0.75, 1.1, 1.45, 1.8, 2.15, 2.5, 2.85, 3.2, 3.55, 3.9].map((a) =>
      orb(0.014 - 0.204 * Math.sin(a), 0.302 + 0.204 * Math.cos(a), 0.041, 0.021, walnut),
    ),
  ]),
  bakung: fixture(
    [-0.062, 0.417, 0],
    warm,
    [
      cyl(0.085, 0.017, 0, 0.139, 0.034, "#558144"),
      shape([0.134, 0.268, 0], [0.112, 0.563, 0.071], "#3e8c47", "sphere", { rz: -0.31 }),
      shape([0.026, 0.194, -0.023], [0.096, 0.37, 0.078], "#5cab4c", "sphere", { rz: 0.413 }),
      ...path(
        [
          [0.086, 0.02, 0],
          [0.087, 0.344, 0],
          [0.049, 0.509, 0],
          [-0.011, 0.581, 0],
          [-0.115, 0.604, 0],
          [-0.222, 0.574, 0],
        ],
        0.012,
        "#88b947",
      ),
      ...[-0.204, -0.121, -0.042, 0.032, 0.083].flatMap((x, i) => {
        const y = [0.463, 0.475, 0.451, 0.387, 0.302][i]!;
        return [
          rod([x, y + 0.066, 0], [x, y + 0.122, 0], 0.009, "#8bbb46"),
          glow(orb(x, y + 0.032, 0, 0.078, ivory, 0.103), "#fffed7"),
          ...sides.map((s) => glow(orb(x + 0.028 * s, y, 0, 0.042, ivory), "#fffed7")),
          orb(x, y - 0.013, 0, 0.029, gold),
        ];
      }),
    ],
    { power: 1.85 },
  ),
  pohontua: fixture([0, 1.359, 0], "#63ff9e", [
    cyl(0, 0.048, 0, 0.188, 0.096, walnut),
    ...circle(3).flatMap((a) =>
      path(
        Array.from(
          { length: 7 },
          (_, i) => [0.035 * Math.cos(a + i), 0.047 + i * 0.159, 0.035 * Math.sin(a + i)] as Point,
        ),
        0.068,
        walnut,
        "box",
      ),
    ),
    ...sides.flatMap((s) =>
      path(
        [
          [0, 0.986, 0],
          [s * 0.148, 1.131, 0],
          [s * 0.053, 1.375, 0],
          [s * 0.182, 1.481, 0],
          [s * 0.144, 1.789, 0],
          [0, 1.963, 0],
        ],
        0.06,
        walnut,
      ),
    ),
    shape([0, 1.407, 0], [0.437, 0.153, 0.347], walnut, "taper"),
    glow(orb(0, 1.202, 0, 0.165, "#4aba6b", 0.268), "#74ff85"),
    glow(orb(0, 1.662, 0, 0.237, "#569c93", 0.336), "#80ffdd"),
    band(0, 1.49, 0, 0.429, gold),
  ]),
};
