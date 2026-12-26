import type { BedBuilder, BedMesh, Point } from "./bed-mesh";
const { PI, sin, cos } = Math;
const tau = PI * 2;
const sides = [-1, 1];
const cream = "#fff4dd",
  snow = "#f9fcff";
const path = (n: number, fn: (t: number) => Point) =>
  Array.from({ length: n }, (_, i) => fn(i / (n - 1)));

function nest(m: BedMesh) {
  const wood = "#874730",
    dark = "#372b2e",
    y = m.top;
  const rim = (t: number, r: number, h: number): Point => [sin(t) * r, h, -cos(t) * r];
  m.tube(
    path(24, (t) => rim(((t * 23) / 24) * tau, 1.145, 0.033)),
    0.066,
    dark,
    8,
    true,
  );
  m.disc(0, 0.063, -1.132, 0.157, 0.126, 0.157, dark);
  m.tube(
    [
      [0, 0.07, -1.132],
      [0, 0.71, -1.205],
      [0, 1.19, -1.154],
      [0, 1.77, -1.001],
      [0, 2.18, -0.78],
      [0, 2.44, -0.45],
      [0, 2.526, 0],
    ],
    0.077,
    wood,
    8,
  );
  m.rod([0, 2.215, 0], [0, 2.53, 0], 0.031, dark);
  // Basket of tapered alternating strips with three open rails and overlapping bows.
  m.disc(0, 0.207, 0, 1.425, 0.04, 1.425, wood);
  for (let i = 0; i < 24; i++)
    m.surface(
      1,
      3,
      (u, v) => rim((tau * (i + u)) / 24, 0.704 + 0.29 * v ** 0.73, 0.19 + 0.239 * v),
      ["#b96642", "#955139", "#c47c4e"][i % 3]!,
    );
  m.disc(0, 0.425, 0, 2.006, 0.071, 2.006, wood, 24);
  m.disc(0, y - 0.09, 0, 1.92, 0.18, 1.92, cream, 24);
  m.tube(
    path(24, (t) => rim(((t * 23) / 24) * tau, 0.927, y - 0.04)),
    0.088,
    cream,
    6,
    true,
  );
  for (let i = 0; i < 3; i++) {
    const h = 0.519 + 0.097 * i;
    m.tube(
      [
        rim(-2.242, 1, 0.419),
        ...path(19, (t) => rim(4.15 * (t - 0.5), 1, h)),
        rim(2.242, 1, 0.419),
      ],
      0.049,
      wood,
    );
  }
  for (const s of sides) {
    m.tube(
      path(15, (t) => [
        s * 0.92 * cos((t * PI) / 2),
        0.437 + 1.77 * sin((t * PI) / 2),
        0.294 * cos((t * PI) / 2),
      ]),
      0.059,
      wood,
    );
    m.tube(
      path(11, (t) => [
        s * 0.6 * cos((t * PI) / 2),
        0.437 + 1.77 * sin((t * PI) / 2),
        -0.791 * cos((t * PI) / 2),
      ]),
      0.059,
      wood,
    );
  }
  m.tube(
    path(21, (t) => [
      0.934 * cos(t * PI),
      0.465 + 1.067 * sin(t * PI),
      0.332 - 1.068 * sin(t * PI),
    ]),
    0.056,
    wood,
  );
  m.surface(
    10,
    4,
    (u, v) => [
      (u - 0.5) * (0.11 + 0.935 * v),
      2.204 - 0.183 * v - 0.106 * (2 * u - 1) ** 2 * v,
      -0.551 * v + 0.152 * (2 * u - 1) ** 2 * v,
    ],
    "#68362a",
  );
  m.rod([0, 2.18, 0], [0, 2.055, 0], 0.043, dark);
  m.disc(0, 2.04, 0, 0.21, 0.073, 0.21, dark);
  m.oval(0, 1.964, 0, 0.162, 0.181, 0.162, "#ffda50");
  m.pillow(0.126, 0.752, -0.591, 0.86, 0.342, 0.377, "#ffc542");
  for (const s of sides) {
    const a = -s * 0.598;
    for (let i = -3; i <= 3; i++)
      m.box(
        s * 0.471 + i * 0.074 * cos(a),
        0.769,
        -0.469 - i * 0.074 * sin(a),
        0.08,
        0.42 - Math.abs(i) ** 2 * 0.006,
        0.188,
        i % 2 ? "#f55a1d" : "#ffad28",
        0.035,
        [-0.157, a, s * 0.068],
      );
  }
}

function camper(m: BedMesh) {
  const ice = "#aeebfa",
    tint = "#2e3846",
    window = "#465569",
    chrome = "#b4c2cc",
    tyre = "#343745";
  // Raised rear hatch, open berth, snow runners and circular portholes.
  m.box(0, 0.342, -0.199, 1.514, 0.327, 2.071, snow, 0.133);
  m.box(0, 0.486, -1.09, 1.543, 0.442, 0.304, ice, 0.109);
  m.box(0, 0.979, -1.002, 1.473, 0.789, 0.26, ice, 0.115, [-0.144, 0, 0]);
  m.box(0, 1.013, -1.118, 1.356, 0.619, 0.077, tint, 0.038, [-0.144, 0, 0]);
  m.box(0, 1.011, -1.15, 1.283, 0.562, 0.041, window, 0.019, [-0.144, 0, 0]);
  m.box(0, m.top - 0.094, -0.053, 1.331, 0.188, 1.78, "#dcbf9f", 0.081);
  m.pillow(0, m.top + 0.056, -0.658, 0.967, 0.181, 0.4, cream, [0.18, 0, 0]);
  m.box(0, 1.338, -0.133, 1.509, 0.11, 1.73, ice, 0.054);
  m.box(0, 1.386, 0.955, 1.5, 0.067, 0.74, ice, 0.031, [-0.116, 0, 0]);
  m.box(0, 1.425, 0.953, 0.95, 0.021, 0.477, tint, 0.01, [-0.116, 0, 0]);
  m.box(0, 1.353, 0.953, 0.92, 0.011, 0.445, window, 0, [-0.116, 0, 0]);
  m.oval(0, 0.364, -1.226, 0.794, 0.274, 0.17, "#ffcd34");
  m.panel(
    [
      [-0.745, 0.215],
      [0.745, 0.215],
      [0.745, 0.702],
      [0.54, 0.655],
      [0.406, 0.509],
      [-0.406, 0.509],
      [-0.54, 0.655],
      [-0.745, 0.702],
    ],
    0.827,
    0.139,
    snow,
  );
  for (const s of sides) {
    m.box(0.705 * s, 0.489, -0.152, 0.176, 0.419, 2.084, snow, 0.078);
    m.box(0.688 * s, 0.966, -0.128, 0.144, 0.719, 1.779, ice, 0.064);
    m.box(0.76 * s, 1.008, -0.558, 0.035, 0.536, 0.628, tint, 0.017);
    m.box(0.778 * s, 1.008, -0.558, 0.016, 0.474, 0.568, window, 0.007);
    m.rod([s * 0.751, 0.997, 0.331], [s * 0.78, 0.997, 0.331], 0.463, tint, 16);
    m.rod([s * 0.78, 0.997, 0.331], [s * 0.79, 0.997, 0.331], 0.41, window, 16);
    m.box(s * 0.8, 0.611, -0.318, 0.045, 0.049, 0.149, chrome, 0.02);
    m.oval(s * 0.818, 0.727, -0.846, 0.184, 0.161, 0.146, chrome);
    m.rod([s * 0.624, 0.208, 0.538], [s * 0.811, 0.208, 0.538], 0.416, tyre, 16);
    m.rod([s * 0.811, 0.208, 0.538], [s * 0.83, 0.208, 0.538], 0.303, chrome, 16);
    m.rod([s * 0.83, 0.208, 0.538], [s * 0.84, 0.208, 0.538], 0.183, snow, 12);
    m.tube(
      [
        [s * 0.558, 0.278, -0.685],
        [s * 0.558, 0.066, -0.753],
        [s * 0.558, 0.057, -1.073],
        [s * 0.558, 0.134, -1.244],
      ],
      0.093,
      "#ffd53b",
    );
    m.box(s * 0.558, 0.037, -0.884, 0.161, 0.074, 0.622, "#ffcc31", 0.029);
    m.box(s * 0.544, 0.473, -1.117, 0.463, 0.473, 0.311, snow, 0.122);
    for (const z of [-1.257, 0.89]) {
      const n = z < 0 ? -1 : 1;
      const light = (offset: number, width: number, c: string) =>
        m.rod(
          [s * 0.597, 0.424, z + n * offset],
          [s * 0.597, 0.424, z + n * (offset + 0.033)],
          width,
          c,
          12,
        );
      light(0, 0.233, chrome);
      light(0.032, 0.187, n < 0 ? "#ffefbb" : "#e13343");
    }
    m.rod([s * 0.689, 0.702, 0.776], [s * 0.689, 1.339, 1.104], 0.023, tint);
  }
}
function pitcher(m: BedMesh) {
  const green = "#538b30",
    lime = "#90bf3a",
    red = "#dd2946";
  m.disc(0, 0.054, 0, 1.181, 0.108, 1.322, green);
  for (let i = 0; i < 8; i++) {
    const a = (tau * i) / 8;
    m.oval(0.437 * sin(a), 0.096, 0.493 * cos(a), 0.485, 0.158, 0.916, i % 2 ? lime : green, [
      0,
      a,
      0,
    ]);
  }
  m.surface(
    24,
    5,
    (u, v) => [
      (0.466 + 0.421 * v ** 0.72) * sin(tau * u),
      0.081 + 0.398 * v,
      (0.482 + 0.59 * v ** 0.72) * cos(tau * u),
    ],
    "#7e9e37",
  );
  m.disc(0, m.top - 0.073, 0, 1.7, 0.146, 2.02, "#ff943d", 24);
  // Lobed pitcher lip rises behind the sleeper, leaving the foot open.
  m.surface(
    32,
    7,
    (u, v) => {
      const a = tau * u,
        t = v * tau,
        r = 0.839 + 0.113 * sin(t),
        h = 0.203 * (1 - cos(a)) ** 2;
      return [r * sin(a), 0.527 + h + 0.094 * cos(t), 1.198 * r * cos(a)];
    },
    red,
  );
  m.pillow(0, 0.668, -0.474, 0.823, 0.224, 0.406, "#ffd363");
  m.tube(
    [
      [0, 0.16, -0.504],
      [-0.347, 0.838, -0.958],
      [-0.344, 1.751, -1.012],
      [-0.177, 2.306, -0.875],
      [0, 2.157, -0.388],
    ],
    0.061,
    red,
    8,
  );
  for (const s of sides) {
    m.surface(
      12,
      6,
      (u, v) => {
        const w = sin(u * PI) * v;
        return [
          s * 0.755 * w,
          2.153 - 0.362 * u + 0.193 * sin(u * PI) - 0.203 * w,
          -0.393 + 1.394 * u,
        ];
      },
      s < 0 ? lime : "#73ad33",
    );
    m.surface(
      10,
      5,
      (u, v) => [
        0.502 * u + s * 0.316 * v * sin(PI * u),
        0.142 + 2.281 * u,
        -0.531 - 0.532 * u - 0.182 * v * sin(PI * u),
      ],
      green,
    );
  }
  m.tube(
    path(11, (u) => [0, 2.153 - 0.362 * u + 0.193 * sin(u * PI), -0.393 + 1.394 * u]),
    0.039,
    "#b3d951",
  );
}

function star(m: BedMesh, x: number, y: number, z: number, size: number) {
  const point = (i: number) => [
    size * (i % 2 ? 0.462 : 1) * sin((i * PI) / 5),
    size * (i % 2 ? 0.462 : 1) * cos((i * PI) / 5),
  ];
  for (let i = 0; i < 10; i++) {
    const a = point(i),
      b = point(i + 1);
    for (const s of sides) {
      m.surface(
        1,
        1,
        (u, v) => [
          x + v * (a[0]! * (1 - u) + b[0]! * u),
          y + v * (a[1]! * (1 - u) + b[1]! * u),
          z + (1 - v) * s * size * 0.313,
        ],
        i % 2 ? "#ffc154" : "#ffe894",
      );
    }
  }
}
function unicorn(m: BedMesh) {
  const lilac = "#de99ea",
    pink = "#fe91c1",
    trim = "#fff6ff",
    blush = "#ffabd0";
  m.disc(0, 0.153, 0, 1.867, 0.306, 1.867, lilac, 28);
  m.disc(0, m.top - 0.142, 0, 1.821, 0.284, 1.821, trim, 28);
  m.surface(
    48,
    4,
    (u, v) => {
      const a = u * tau,
        r = 0.926 + 0.029 * v;
      return [sin(a) * r, m.top - v * (0.32 + 0.071 * cos(a * 12) ** 2), cos(a) * r];
    },
    cream,
  );
  for (const s of sides) {
    const c = s < 0 ? "#fff084" : "#89e7e3";
    for (let i = -1; i <= 1; i++)
      m.oval(s * 0.384 + 0.159 * i, m.top + 0.111, -0.521, 0.286, i ? 0.238 : 0.43, 0.272, c);
  }
  const curtain = (u: number, v: number, extra = 0): Point => {
    const a = 0.53 + 0.281 * v + (tau - 1.06 - 0.562 * v) * u;
    const fold = cos(26 * PI * u),
      r = 0.094 + (1.024 + 0.032 * fold) * v ** 0.7 + extra;
    return [r * sin(a), 2.357 - v * (2.293 + 0.052 * fold), r * cos(a)];
  };
  m.surface(52, 11, curtain, pink);
  m.surface(52, 1, (u, v) => curtain(u, 0.922 + 0.019 * v, 0.012), trim);
  for (const s of sides) {
    const edge = (u: number) => (s < 0 ? 1 - u : u);
    m.surface(
      17,
      5,
      (u, v) => curtain(edge(u * 0.343), 0.018 + 0.5 * v * (0.832 + 0.163 * sin(PI * u)), 0.036),
      blush,
    );
    m.tube(
      path(12, (v) => curtain(edge(0), 0.029 + 0.965 * v, 0.003)),
      0.034,
      blush,
    );
    for (let i = 0; i < 7; i++) {
      const p = curtain(edge(0.009), 0.152 + i * 0.061, 0.047);
      m.oval(...p, 0.071, 0.071, 0.071, "#fff292", undefined, 6);
    }
  }
  // Two scalloped collars below the faceted gold star.
  for (let level = 0; level < 2; level++)
    m.surface(
      32,
      4,
      (u, v) => {
        const a = tau * u,
          r = 0.094 + (0.219 - level * 0.081) * v;
        return [
          r * sin(a),
          2.411 + level * 0.071 - v * (0.32 - level * 0.103 + 0.037 * sin(a * 4) ** 2),
          r * cos(a),
        ];
      },
      level ? cream : "#f7d2fa",
    );
  star(m, 0, 2.43, 0.014, 0.282);
}

function palms(m: BedMesh) {
  const rope = "#fffaea",
    cocoa = "#824830";
  for (const s of sides) {
    const trunk = (t: number): Point => [
      0,
      0.057 + 1.717 * t,
      s * (1.269 - 0.201 * t + 0.069 * sin(t * PI)),
    ];
    m.disc(0, 0.039, s * 1.269, 0.352, 0.078, 0.455, "#679633");
    m.surface(
      10,
      7,
      (u, v) => {
        const [x, y, z] = trunk(v),
          r = 0.141 - 0.059 * v;
        return [x + r * sin(tau * u), y, z + r * cos(tau * u)];
      },
      cocoa,
    );
    for (let i = 0; i < 6; i++) {
      const a = (i * PI) / 3;
      m.oval(
        0.121 * sin(a),
        0.085,
        s * 1.269 + 0.121 * cos(a),
        0.184,
        0.075,
        0.493,
        "#72a834",
        [0, a, 0],
        6,
      );
    }
    for (let i = 0; i < 4; i++)
      m.oval(
        0,
        1.544 + 0.072 * i,
        s * (1.124 - 0.018 * i),
        0.296 + 0.043 * i,
        0.168,
        0.292 + 0.048 * i,
        i % 2 ? "#efa538" : "#ffc550",
        undefined,
        8,
      );
    m.tube(
      path(25, (t) => [
        sin(t * 6 * PI) * 0.106,
        1.318 + t * 0.133,
        s * (1.178 + cos(t * 6 * PI) * 0.104 - 0.035 * t),
      ]),
      0.027,
      rope,
      5,
    );
    // Folded, drooping blades with staggered lengths and small splits at the edges.
    for (let i = 0; i < 11; i++) {
      const angle = i * 2.4,
        high = i >= 7;
      const len = (high ? 0.505 : 0.737) * (s * cos(angle) > 0 ? 0.86 : 1);
      m.surface(
        10,
        2,
        (u, v) => {
          const spread = len * u,
            w = (2 * v - 1) * 0.165 * sin(PI * u) ** 0.62 * (u === 0.6 || u === 0.8 ? 0.55 : 1);
          return [
            spread * sin(angle) + w * cos(angle),
            1.761 + (high ? 0.37 : -0.269) * u + 0.312 * sin(PI * u) - 0.593 * Math.abs(w),
            s * 1.068 + spread * cos(angle) - w * sin(angle),
          ];
        },
        ["#65a82d", "#7eb635", "#8ec638"][i % 3]!,
      );
    }
    for (let i = -2; i <= 2; i++)
      m.rod([0, 1.361, s * 1.178], [0.244 * i, 0.781 + 0.037 * i * i, 0.918 * s], 0.019, rope, 5);
  }
  const cloth = (x: number, z: number): Point => [
    x * 0.488,
    m.top + 0.181 * z * z + 0.148 * x * x,
    0.918 * z,
  ];
  for (let i = 0; i < 7; i++) {
    m.surface(8, 4, (u, v) => cloth(2 * u - 1, ((i + v) * 2) / 7 - 1), i % 2 ? snow : "#2172c7");
  }
  for (const s of sides) {
    m.tube(
      path(15, (u) => cloth(s, 2 * u - 1)),
      0.021,
      rope,
    );
    m.tube(
      path(9, (u) => cloth(2 * u - 1, s)),
      0.026,
      rope,
    );
  }
}

function puppy(m: BedMesh) {
  const fur = "#dd9161",
    dark = "#663332",
    tan = "#ffe4bc";
  m.disc(0, 0.066, 0.19, 0.786, 0.132, 1.274, fur);
  m.pillow(0, 0.212, 0.216, 1.359, 0.424, 1.991, fur);
  m.oval(0, m.top - 0.066, 0.221, 0.954, 0.15, 1.387, tan, undefined, 16);
  m.pillow(0, 0.292, -0.922, 1.27, 0.583, 0.942, fur);
  for (const s of sides) {
    m.pillow(0.708 * s, 0.204, -0.178, 0.388, 0.4, 0.991, fur, [0, -s * 0.189, 0]);
    m.pillow(0.458 * s, 0.196, 1.102, 0.542, 0.392, 0.688, fur);
    m.oval(0.45 * s, 0.401, 1.209, 0.22, 0.041, 0.191, tan);
    m.panel(
      [
        [s * 0.301, 0.328],
        [s * 0.672, 0.299],
        [s * 0.569, 0.607],
      ],
      -1.29,
      0.199,
      fur,
    );
    m.panel(
      [
        [s * 0.382, 0.366],
        [s * 0.575, 0.36],
        [s * 0.54, 0.532],
      ],
      -1.188,
      0.043,
      tan,
    );
    m.oval(0.227 * s, 0.567, -0.95, 0.106, 0.051, 0.13, dark);
    m.oval(s * 0.214, 0.588, -0.967, 0.034, 0.013, 0.038, snow, undefined, 6);
    m.oval(s * 0.364, 0.557, -0.793, 0.119, 0.031, 0.079, "#f19886");
    m.oval(s * 0.093, 0.56, -0.755, 0.274, 0.115, 0.237, tan);
  }
  m.oval(0, 0.631, -0.797, 0.169, 0.087, 0.129, dark);
}

function pool(m: BedMesh) {
  const sea = "#19cce5",
    handle = "#146880";
  m.box(0, m.top / 2, 0, 1.594, m.top, 2.198, "#27d8ee", 0.125);
  for (let i = 0; i < 2; i++) {
    m.surface(
      40,
      10,
      (u, v) => {
        const soft = (n: number) => (Math.abs(n) < 1e-8 ? 0 : Math.sign(n) * Math.abs(n) ** 0.31);
        return [
          soft(sin(tau * u)) * (0.746 + 0.145 * cos(tau * v)),
          0.152 + 0.274 * i + 0.151 * sin(tau * v),
          soft(cos(tau * u)) * (1.055 + 0.147 * cos(tau * v)),
        ];
      },
      i ? sea : "#11b5da",
    );
  }
  for (const s of sides)
    for (const end of sides) {
      const z = 0.706 * end;
      m.tube(
        [
          [s * 0.751, 0.558, z - 0.109],
          [s * 0.751, 0.592, z - 0.082],
          [s * 0.751, 0.592, z + 0.082],
          [s * 0.751, 0.558, z + 0.109],
        ],
        0.032,
        handle,
      );
      for (const d of sides)
        m.disc(0.751 * s, 0.577, z + 0.109 * d, 0.084, 0.022, 0.084, "#1396b7", 8);
    }
  m.disc(0.424, 0.574, 1.055, 0.128, 0.037, 0.128, "#087b93", 12);
  m.disc(0.424, 0.598, 1.055, 0.09, 0.021, 0.09, "#60eeff", 12);
}

export const tropicalBeds: Record<string, BedBuilder> = {
  ranjangtropis: nest,
  ranjangkemah: camper,
  ranjangsemar: pitcher,
  ranjangunicorn: unicorn,
  ranjangkelapa: palms,
  ranjanganjing: puppy,
  ranjangkolam: pool,
};
