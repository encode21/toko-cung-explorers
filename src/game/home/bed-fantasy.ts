import type { BedBuilder, BedMesh, Point } from "./bed-mesh";
type XY = [number, number];
const signs = [-1, 1];
const snow = "#fffafa",
  milk = "#fff7dd",
  ink = "#27232f",
  red = "#c8152d",
  sun = "#ffb634",
  ice = "#a5ffef";

function flame(m: BedMesh, x: number, y: number, z: number, s: number) {
  const points: XY[] = [
    [0, 0],
    [-0.35, 0.25],
    [-0.5, 0.67],
    [-0.22, 0.54],
    [0, 1],
    [0.22, 0.54],
    [0.5, 0.67],
    [0.35, 0.25],
  ];
  m.panel(
    points.map(([a, b]) => [x + a * s, y + b * s]),
    z,
    0.016,
    red,
  );
}

function capsule(m: BedMesh) {
  const shell = "#f4f2fa",
    graphite = "#303340",
    trim = "#a6aaba",
    glow = "#50faff";
  m.box(0, 0.032, 0, 1.13, 0.064, 2.13, graphite, 0.03);
  m.box(0, 0.084, 0, 1.13, 0.058, 2.13, shell, 0.028);
  for (const s of signs) {
    m.box(0, 0.228, s * 0.677, 0.762, 0.253, 0.344, trim, 0.041);
    for (let i = 0; i < 7; i++)
      m.box(s * 0.481, 0.115, -0.3 + i * 0.044, 0.091, 0.01, 0.019, graphite);
  }
  m.box(0, 0.441, 0, 1.67, 0.224, 2.373, "#c9cbd5", 0.11);
  m.box(0, 0.54, 0, 1.653, 0.052, 2.356, graphite, 0.023);
  m.box(0, m.top - 0.027, 0, 1.35, 0.054, 2.15, "#94a0b3", 0.024);
  m.pillow(0, m.top + 0.052, -0.786, 1.096, 0.14, 0.404, "#c1d8ed");
  // The lid and its three ribs all share one elliptical profile.
  function arch(t: number, r: number): XY {
    return [Math.cos(t * Math.PI) * r, 0.565 + Math.sin(t * Math.PI) * r * 0.972];
  }
  m.glass.surface(20, 1, (u, v) => [...arch(u, 0.719), (v - 0.5) * 2.194], "#71839d");
  for (const z of [-1.073, -0.43, 1.073]) {
    const profile: XY[] = [];
    for (let i = 0; i <= 18; i++) profile.push(arch(i / 18, 0.787));
    for (let i = 18; i >= 0; i--) profile.push(arch(i / 18, 0.665));
    m.panel(profile, z, 0.091, shell);
  }
  for (const s of signs) {
    m.glass.surface(16, 1, (u, v) => [...arch(u, 0.697 * v), s * 1.066], "#627792");
    m.box(0, 0.43, s * 1.144, 1.649, 0.222, 0.136, shell, 0.067);
    m.box(0, 0.429, s * 1.203, 1.461, 0.192, 0.036, glow, 0.017);
    m.box(0, 0.429, s * 1.217, 1.402, 0.152, 0.018, trim, 0.009);
    m.rod([0, 0.421, s * 1.22], [0, 0.421, s * 1.236], 0.155, sun, 16);
    m.box(0.835 * s, 0.436, -0.425, 0.101, 0.244, 0.62, shell, 0.03);
    m.box(0.884 * s, 0.436, -0.425, 0.022, 0.196, 0.558, graphite);
    for (let i = 0; i < 4; i++)
      m.box(0.896 * s, 0.393 + i * 0.031, -0.51, 0.004, 0.011, 0.279, glow);
    m.rod([0.894 * s, 0.441, -0.255], [0.899 * s, 0.441, -0.255], 0.118, glow, 16);
    m.box(0.833 * s, 0.443, 0.244, 0.031, 0.093, 0.445, graphite);
    m.box(0.851 * s, 0.443, 0.244, 0.008, 0.044, 0.39, glow);
  }
}
function smartCare(m: BedMesh) {
  const frame = "#3b5275",
    inner = "#273c5c";
  m.box(0, 0.229, 0, 1.435, 0.458, 2.329, frame, 0.032);
  for (let i = 0; i < 6; i++)
    m.box(0, m.top - 0.103, (i - 2.5) * 0.332, 1.396, 0.206, 0.334, "#e2faff", 0.088);
  for (const s of signs) {
    const z = s * 1.071;
    m.box(0, 1.006, z, 1.432, 1.284, 0.189, frame);
    m.box(0, 1.002, z * 1.091, 1.185, 1.067, 0.021, ice);
    m.box(0, 0.221, z * 1.091, 1.197, 0.271, 0.021, ice);
    for (let i = 0; i < 6; i++)
      m.box((i - 2.5) * 0.132, 0.225, z * 1.104, 0.069, 0.205, 0.009, frame);
    for (let i = 0; i < 2; i++)
      m.box(0, 0.862 + i * 0.529, s * 0.97, 1.311, 0.298, 0.031, "#adfff0");
    m.box(0, 1.063, s * 1.18, 0.51, 0.059, 0.012, snow);
    m.box(0, 1.063, s * 1.18, 0.067, 0.472, 0.012, snow);
    m.box(0, 1.731, s * 0.776, 1.43, 0.108, 0.767, frame, 0, [s * 0.4, 0, 0]);
  }
  m.box(0, 1.85, 0, 1.43, 0.119, 0.875, frame);
  // Side reveal with a continuous mint perimeter light and a recessed battery indicator.
  for (const s of signs) {
    const x = s * 0.721;
    const border: XY[] = [
      [-1.086, 0.465],
      [-1.086, 1.572],
      [-0.408, 1.871],
      [0.408, 1.871],
      [1.086, 1.572],
      [1.086, 0.465],
    ];
    for (let i = 1; i < border.length; i++) {
      const [a, b] = border[i - 1]!,
        [c, d] = border[i]!;
      m.rod([x, b, a], [x, d, c], 0.026, ice);
    }
    m.box(x, 0.46, 0, 0.019, 0.041, 2.093, ice);
    m.surface(1, 1, (u, v) => [x, 0.367 - v * 0.14, (u - 0.5) * (1.386 - 0.424 * v)], ice);
    for (const f of signs)
      m.surface(
        1,
        1,
        (u, v) => [x, 0.084 + 0.187 * v, u * 0.313 * f * (1 - v) + f * (0.78 + 0.313 * v)],
        ice,
      );
  }
  m.box(0, 1.778, 0, 0.817, 0.029, 0.618, inner);
  m.box(0, 1.759, 0, 0.713, 0.018, 0.524, ice);
}

function cradle(m: BedMesh) {
  const wood = "#ffb32e",
    edge = "#ffdc76",
    bronze = "#d88023";
  m.box(0, 0.426, 0, 1.153, 0.121, 1.94, wood, 0.031);
  m.box(0, m.top - 0.091, 0, 1.089, 0.182, 1.926, snow, 0.043);
  m.pillow(0, m.top + 0.045, -0.667, 0.744, 0.114, 0.34, milk);
  for (const s of signs) {
    const x = 0.561 * s;
    m.box(x, 0.528, 0, 0.063, 0.311, 1.998, wood);
    const high = (z: number) => 0.997 + 0.308 * (1 - z * z);
    const arc: Point[] = [];
    for (let i = -7; i <= 7; i++) {
      const z = i * 0.137;
      arc.push([x, high(z), z]);
      m.rod([x, 0.67, z], [x, high(z), z], 0.044, wood, 6);
    }
    m.tube(arc, 0.098, wood, 8);
    for (const e of signs) {
      m.box(x, 0.719, e * 0.954, 0.097, 0.734, 0.099, wood, 0.026);
      m.oval(x, 1.086, e * 0.954, 0.112, 0.112, 0.112, edge);
      const cx = 0.597 * s,
        cz = 0.699 * e,
        r = 0.209;
      const circle: Point[] = [];
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8;
        const p: Point = [cx, 0.235 + r * Math.sin(a), cz + r * Math.cos(a)];
        circle.push(p);
        if (i % 4 === 0) m.rod([cx, 0.235, cz], p, 0.041, wood, 5);
      }
      m.tube(circle, 0.052, wood, 8, true);
      m.rod([cx - 0.036, 0.235, cz], [cx + 0.036, 0.235, cz], 0.145, bronze, 12);
    }
    m.rod([s * 0.204, 0.01, 1.11], [s * 0.204, 0.673, 0.972], 0.05, bronze);
  }
  m.box(0, 0.641, -0.965, 1.136, 0.148, 0.092, wood);
  const arch: Point[] = [];
  for (let i = -4; i <= 4; i++) {
    const x = i * 0.132,
      y = 1.02 + 0.203 * (1 - (i / 4) ** 2);
    m.rod([x, 0.677, -0.965], [x, y, -0.965], 0.047, wood);
    arch.push([x, y, -0.965]);
  }
  m.tube(arch, 0.085, wood, 8);
  for (let i = 0; i < 2; i++)
    m.box(0, 0.183 + i * 0.196, 1.061 - i * 0.041, 0.414, 0.051, 0.084, wood, 0.01);
}

function bunk(m: BedMesh, loft: boolean) {
  const c = loft ? ink : "#858992",
    w = loft ? 0.535 : 0.58,
    front = 1.056;
  for (const s of signs) {
    for (const e of signs) m.box(w * s, 0.875, e * front, 0.096, 1.75, 0.097, c, 0.009);
    if (loft) {
      for (const y of [0.25, 0.696]) m.box(0, y, s * front, 2 * w, 0.09, 0.09, c);
    } else {
      const z = front * s;
      for (const x of [-w, w]) m.rod([x, 1.7, z], [x, 1.801, z], 0.059, c);
      m.tube(
        [
          [-w, 1.79, z],
          [-w + 0.047, 1.911, z],
          [-w + 0.133, 1.969, z],
          [-0.342, 1.984, z],
          [0.342, 1.984, z],
          [w - 0.133, 1.969, z],
          [w - 0.047, 1.911, z],
          [w, 1.79, z],
        ],
        0.059,
        c,
      );
      m.rod([-w, 0.698, z], [w, 0.698, z], 0.043, c);
      for (let i = -1; i <= 1; i++) {
        const x = 0.289 * i;
        m.rod([x, 0.302, z], [x, 0.705, z], 0.041, c);
        m.rod([x, 1.44, z], [x, 1.981, z], 0.045, c);
      }
    }
    const rise = loft ? 1.711 : 1.554;
    const ladderZ = (loft ? 0.701 : 0.617) + s * 0.263;
    m.rod(
      [loft ? 0.695 : 0.63, loft ? 0.696 : 0.289, ladderZ],
      [w, loft ? 0.696 : 0.289, ladderZ],
      0.056,
      c,
    );
    m.box(loft ? 0.687 : 0.626, rise / 2 + (loft ? 0.002 : 0), ladderZ, 0.102, rise, 0.074, c, 0, [
      0,
      0,
      loft ? 0.042 : 0,
    ]);
  }
  for (let i = 0; i < 4; i++) {
    const y = 0.271 + i * 0.364;
    m.box(
      loft ? 0.686 : 0.625,
      y,
      0.652,
      loft ? 0.191 : 0.077,
      0.078,
      0.542,
      loft ? snow : c,
      0.013,
    );
  }
  for (const top of loft ? [m.top] : [m.top, 0.487]) {
    m.box(0, top - 0.225, 0, 2 * w + 0.151, 0.151, 2.249, c, 0.018);
    m.box(0, top - 0.081, 0, 2 * w + 0.055, 0.162, 2.049, loft ? red : milk, 0.049);
    if (!loft) {
      const sign = top === m.top ? -1 : 1;
      m.pillow(0, top + 0.066, sign * 0.757, 0.811, 0.158, 0.38, snow);
      m.box(0, top + 0.066, -sign * 0.767, 0.859, 0.141, 0.405, ink, 0.037);
      m.box(0, top + 0.107, -sign * 0.747, 0.859, 0.031, 0.028, "#48414b");
    }
  }
  if (!loft) return;
  const rail = (x: number, center: number, d: number) => {
    const l = center - d / 2,
      r = center + d / 2;
    m.tube(
      [
        [x, 1.607, l],
        [x, 1.841, l],
        [x, 1.935, l + 0.05],
        [x, 1.964, l + 0.132],
        [x, 1.964, r - 0.132],
        [x, 1.935, r - 0.05],
        [x, 1.841, r],
        [x, 1.607, r],
      ],
      0.041,
      ink,
    );
    for (let i = 1; i < 6; i++)
      m.rod([x, 1.611, l + (i * d) / 6], [x, 1.964, l + (i * d) / 6], 0.033, ink);
  };
  rail(-w, 0, 1.976);
  rail(w, -0.334, 1.329);
  for (const s of signs) {
    for (let i = -2; i <= 2; i++)
      m.box(i * 0.229, 1.451, s * 1.125, 0.08, 0.08, 0.019, "#8debff", 0, [0, 0, 0.785]);
    for (let i = -4; i <= 4; i++)
      m.box(s * 0.611, 1.451, i * 0.236, 0.019, 0.08, 0.08, "#8debff", 0, [0.785, 0, 0]);
  }
  m.pillow(0, 1.781, -0.747, 0.867, 0.205, 0.431, snow);
  m.pillow(0.179, 1.828, -0.544, 0.412, 0.336, 0.158, sun);
  flame(m, 0.179, 1.736, -0.464, 0.194);
  // Desk and the chevron painted on the rear of the loft bed.
  m.box(-w, 0.769, 0, 0.069, 1.31, 2.08, "#b81023");
  for (let i = 0; i < 2; i++)
    m.surface(
      4,
      1,
      (u, v) => [
        -w - 0.036 - i * 0.002,
        1.387 - (0.424 - 0.156 * i) * (1 - 2 * Math.abs(u - 0.5)) * v,
        (u - 0.5) * 2.026,
      ],
      i ? snow : sun,
    );
  m.box(-0.019, 0.683, 0, 1.064, 0.08, 2.127, sun, 0.017);
  m.box(0.075, 0.741, -0.296, 0.375, 0.036, 0.518, snow);
  m.box(-0.117, 0.905, -0.296, 0.035, 0.355, 0.518, ink, 0, [0, 0, 0.163]);
  m.box(-0.097, 0.909, -0.296, 0.011, 0.302, 0.457, "#bbdbfc", 0, [0, 0, 0.163]);
  for (let i = 0; i < 4; i++)
    m.box(0.017 + 0.037 * i, 0.762, -0.294, 0.018, 0.009, 0.392, "#a8afbf");
  m.disc(-0.176, 0.796, -0.803, 0.141, 0.152, 0.141, snow, 10);
  for (let i = -2; i <= 2; i++)
    m.oval(
      -0.176 + 0.058 * i,
      0.933,
      -0.803,
      0.068,
      0.218,
      0.069,
      i % 2 ? "#84bc3c" : "#52923f",
      [0.22 * i, 0, -0.585 * i],
      8,
    );
  for (let i = 0; i < 3; i++)
    m.box(-0.204, 0.754 + i * 0.066, 0.752, 0.346, 0.066, 0.238, [ink, snow, red][i]!);
}

function fire(m: BedMesh) {
  const wing = "#ffb537",
    rim = "#ffd65b";
  m.box(0, 0.161, 0, 1.648, 0.322, 2.157, ink, 0.048);
  m.box(0, m.top - 0.143, 0, 1.593, 0.286, 2.118, milk, 0.062);
  const feathers: XY[][] = [
    [
      [0, 0.633],
      [0.474, 0.601],
      [0.637, 0.571],
      [0.813, 0.569],
      [0.937, 0.633],
      [1.015, 0.752],
      [0.883, 0.752],
      [0.636, 0.798],
      [0.441, 0.788],
      [0.262, 0.76],
    ],
    [
      [0, 0.687],
      [0.442, 0.795],
      [0.697, 0.829],
      [0.845, 0.865],
      [0.965, 0.926],
      [1.054, 1.046],
      [1.115, 1.196],
      [0.931, 1.117],
      [0.76, 1.081],
      [0.574, 1.057],
      [0.435, 1.01],
      [0.259, 0.925],
    ],
    [
      [0, 0.699],
      [0.187, 0.896],
      [0.366, 1.034],
      [0.527, 1.097],
      [0.713, 1.135],
      [0.881, 1.182],
      [0.994, 1.258],
      [1.088, 1.387],
      [1.115, 1.531],
      [0.999, 1.465],
      [0.889, 1.417],
      [0.716, 1.386],
      [0.518, 1.368],
      [0.316, 1.307],
      [0.151, 1.197],
      [0, 1.055],
    ],
  ];
  for (const s of signs) {
    m.box(s * 0.426, 0.67, -0.996, 0.082, 0.862, 0.102, wing);
    for (const feather of feathers) {
      const points: XY[] = feather.map(([x, y]) => [x * s, y]);
      m.panel(points, -1.029, 0.179, wing);
      m.tube(
        points.map(([x, y]) => [x, y, -0.941]),
        0.017,
        rim,
        5,
        true,
      );
    }
    m.pillow(0.491 * s, 0.742, -0.728, 0.429, 0.362, 0.389, ink);
  }
  m.oval(0, 0.877, -0.988, 0.795, 0.56, 0.17, wing);
  flame(m, 0, 0.801, -0.906, 0.313);
  m.rod([-0.373, 0.737, -0.584], [0.373, 0.737, -0.584], 0.291, snow, 16);
  for (const s of signs)
    m.rod([0.358 * s, 0.737, -0.584], [0.39 * s, 0.737, -0.584], 0.294, ink, 16);
  m.box(0, 0.613, -0.334, 1.7, 0.046, 0.184, ink, 0.017);
  // Three panels share the same hem folds across the top, skirt and corners.
  for (let i = -1; i <= 1; i++) {
    const c = i ? red : sun,
      x = i * 0.558;
    m.box(x, 0.595, 0.389, 0.558, 0.042, 1.375, c);
    m.surface(
      9,
      5,
      (u, v) => [
        x + (u - 0.5) * 0.558 + (i + u - 0.5) * 0.036 * v,
        0.614 - 0.507 * v,
        1.076 + v * (0.046 + 0.024 * Math.cos(u * 4 * Math.PI)),
      ],
      c,
    );
    if (i)
      m.surface(
        15,
        4,
        (u, v) => [
          i * (0.837 + v * (0.031 + 0.023 * Math.cos(u * 8 * Math.PI))),
          0.614 - v * (0.489 + 0.018 * Math.cos(u * 6 * Math.PI)),
          u * (1.374 + 0.07 * v) - 0.298,
        ],
        c,
      );
  }
  for (const s of signs) m.box(0.828 * s, 0.35, -0.334, 0.069, 0.517, 0.181, ink);
  for (const s of signs)
    m.box(0.071 * s, 0.621, 0.123, 0.066, 0.014, 0.291, red, 0, [0, s * 0.542, 0]);
}

function princess(m: BedMesh) {
  const berry = "#dc2674",
    blush = "#ffe0dd",
    orchid = "#ff57a1",
    vanilla = "#fffcee";
  // Diamond stitching under a crown of open scrollwork.
  m.box(0, 1.081, -1.122, 1.93, 2.129, 0.115, blush, 0.028);
  m.box(0, 1.057, -1.055, 1.729, 1.976, 0.035, orchid);
  for (const s of signs) {
    for (let i = -5; i <= 5; i++) {
      const y = 1.46 + i * 0.384,
        a = Math.max(-0.858, (0.76 - y) / 1.255),
        b = Math.min(0.858, (2.034 - y) / 1.255);
      if (a < b)
        m.rod([s * a, y + a * 1.255, -1.038], [s * b, y + b * 1.255, -1.038], 0.014, berry, 5);
    }
    for (let i = 0; i <= 1; i++) {
      const cx = 0.185 + i * 0.358,
        cy = 1.651 - 0.107 * i;
      const loop: Point[] = [
        [s * 0.099, 1.283, -0.978],
        [s * (cx + 0.135), 1.425 - i * 0.065, -0.978],
      ];
      for (let j = 0; j <= 12; j++) {
        const a = (j * 0.133 - 0.243) * Math.PI,
          r = 0.192 - j * 0.011;
        loop.push([s * (cx + r * Math.cos(a)), cy + r * Math.sin(a), -0.978]);
      }
      m.tube(loop, 0.066, vanilla, 6);
    }
  }
  const outline: XY[] = [
    [0, 0.094],
    [0.441, 0.094],
    [0.788, 0.094],
    [0.79, 0.31],
    [0.798, 0.776],
    [0.876, 1.102],
    [0.852, 1.295],
    [0.746, 1.416],
    [0.588, 1.421],
    [0.326, 1.296],
    [0, 1.233],
  ];
  const crown = outline.concat(
    outline
      .slice(1, -1)
      .reverse()
      .map(([x, y]): XY => [-x, y]),
  );
  m.panel(crown, -0.924, 0.134, berry);
  m.tube(
    crown.map(([x, y]) => [x, y, -0.849]),
    0.095,
    vanilla,
    8,
    true,
  );
  m.oval(0, 1.475, -0.858, 0.18, 0.416, 0.071, blush);
  // Rounded skirt with a split cover, inset tuft and scallops.
  const cz = 0.117;
  m.disc(0, 0.201, cz, 2.08, 0.402, 2.032, berry, 32);
  for (let i = 0; i < 14; i++) {
    const a = (Math.PI * i) / 7,
      x = Math.sin(a),
      z = Math.cos(a);
    m.oval(0.949 * x, 0.257, cz + 0.928 * z, 0.523, 0.401, 0.324, orchid, [0, a, 0], 8);
    m.oval(1.038 * x, 0.418, cz + 1.015 * z, 0.132, 0.097, 0.071, blush, [0, a, 0], 8);
  }
  m.disc(0, m.top - 0.068, cz, 2.089, 0.136, 2.034, blush, 32);
  m.surface(
    16,
    1,
    (u, v) => [
      Math.cos(u * Math.PI) * 1.046 * v,
      m.top + 0.003,
      cz - Math.sin(u * Math.PI) * 1.018 * v,
    ],
    berry,
  );
  m.surface(
    16,
    1,
    (u, v) => [
      Math.cos(u * Math.PI) * 1.046 * v,
      m.top + 0.003,
      cz + Math.sin(u * Math.PI) * 1.018 * v,
    ],
    vanilla,
  );
  m.disc(0, 0.166, 1.149, 1.011, 0.203, 0.552, berry, 24);
  m.disc(0, 0.254, 1.149, 1.031, 0.069, 0.578, orchid, 24);
  for (const s of signs) m.disc(s * 0.326, 0.042, 1.241, 0.072, 0.084, 0.072, blush, 8);
  // Plush rabbit and two heart cushions.
  for (const s of signs) {
    const x = s * 0.143;
    m.oval(0.469 + x, 0.615, -0.441, 0.138, 0.117, 0.176, blush);
    m.oval(0.469 + x * 0.638, 1.164, -0.601, 0.122, 0.371, 0.091, vanilla, [0, 0, -s * 0.18]);
    m.oval(0.469 + x * 0.638, 1.181, -0.561, 0.062, 0.257, 0.035, orchid, [0, 0, -s * 0.18]);
    m.oval(0.469 + x * 0.413, 0.941, -0.432, 0.026, 0.044, 0.028, ink, undefined, 8);
    m.oval(0.469 + x * 0.28, 0.811, -0.505, 0.107, 0.063, 0.075, berry, [0, 0, s * 0.315], 8);
  }
  m.oval(0.469, 0.705, -0.584, 0.311, 0.352, 0.264, vanilla);
  m.oval(0.469, 0.938, -0.592, 0.357, 0.311, 0.322, vanilla);
  m.oval(0.469, 0.899, -0.427, 0.05, 0.041, 0.041, berry, undefined, 8);
  for (let i = 0; i <= 1; i++)
    for (const s of signs)
      m.oval(
        -0.119 - 0.221 * i + s * 0.099,
        0.764 - i * 0.041,
        -0.586 + 0.149 * i,
        0.287,
        0.471,
        0.201,
        i ? "#c1ed68" : "#65dddd",
        [0, 0, -s * 0.497],
      );
}

export const fantasyBeds: Record<string, BedBuilder> = {
  ranjangkapsul: capsule,
  ranjangcare: smartCare,
  ranjangbayi: cradle,
  ranjangsusun: (m) => bunk(m, false),
  ranjangloteng: (m) => bunk(m, true),
  ranjangapi: fire,
  ranjangkelinci: princess,
};
