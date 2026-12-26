import type { BedBuilder, BedMesh, Point } from "./bed-mesh";
import { fantasyBeds } from "./bed-fantasy.ts";
import { tropicalBeds } from "./bed-tropical.ts";

const white = "#fffdf6",
  cream = "#ffefd7",
  blush = "#ff9ca5",
  iron = "#272630",
  brass = "#ffc477",
  wood = "#be7543",
  brown = "#854139",
  aqua = "#72dbce";
const sides = [-1, 1];
const { sin, cos, PI } = Math;

function feet(m: BedMesh, w: number, y: number, c: string, thickness = 0.075) {
  for (const s of sides)
    for (const t of sides)
      m.box(s * (w / 2 - 0.074), y / 2, t * 0.922, thickness, y, thickness, c, 0.009);
}
function mattress(m: BedMesh, w: number, c = white, depth = 1.99) {
  const y = m.top;
  m.box(0, y - 0.124, 0, w, 0.211, depth, c, 0.055);
  m.box(0, y - 0.204, 0, w + 0.006, 0.014, depth + 0.004, c, 0.006);
}
function base(m: BedMesh, w: number, c: string, fabric = white, feetColor = c, legHeight = 0.16) {
  const h = m.top - 0.19;
  if (legHeight) feet(m, w, legHeight, feetColor);
  m.box(0, (legHeight + h) / 2, 0, w, h - legHeight, 2.052, c, 0.019);
  mattress(m, w - 0.04, fabric);
}
// A band is continuous from hem to hem. The centre stays level for the sleeping rig;
// most of the folds gather at the unsupported edges, with a rounded turn over the mattress.
function drape(
  m: BedMesh,
  w: number,
  from: number,
  to: number,
  color: string,
  drop: number,
  lift = 0,
) {
  const y = m.top + lift;
  const profile = (u: number, v: number): Point => {
    const s = Math.sign(u - 0.5),
      a = Math.abs(2 * u - 1),
      fold = sin(PI * v * 5 + 0.4) + 0.35 * sin(v * 11 * PI);
    let x = (a * w) / 0.8,
      h = 0.004 * sin(v * PI * 3) + 0.005 * fold * a * a;
    if (a > 0.8) {
      const t = (Math.min(1, (a - 0.8) * 10) * PI) / 2;
      const skirt = Math.max(0, (a - 0.9) * 10);
      x = w + 0.058 * sin(t) + (0.017 + 0.009 * fold) * skirt;
      h += 0.052 * (cos(t) - 1) - skirt * (drop - 0.052 - 0.015 * fold);
    }
    return [s * x, y + h, from + (to - from) * v];
  };
  m.surface(20, 10, profile, color);
  for (const edge of [0, 1]) {
    m.surface(
      20,
      1,
      (u, v) => {
        const [x, h, z] = profile(u, edge);
        return [x * (1 - v * 0.014), h - v * 0.031, z];
      },
      color,
    );
  }
}
function pillows(m: BedMesh, w: number, color = white, small?: string, pair = w > 1.28) {
  for (const s of pair ? sides : [0]) {
    const x = s * w * 0.239;
    m.pillow(x, m.top + 0.096, -0.776, w * (pair ? 0.442 : 0.743), 0.191, 0.466, color, [
      0.51,
      -s * 0.058,
      0,
    ]);
    if (small)
      m.pillow(x, m.top + 0.078, -0.577, w * (pair ? 0.324 : 0.556), 0.164, 0.343, small, [
        0.75,
        s * 0.07,
        0,
      ]);
  }
}
function grating(m: BedMesh, w: number, z: number, high: number, c: string, medical: boolean) {
  const r = medical ? 0.074 : 0.125;
  const a = 0.035;
  const line: Point[] = [
    [-w, 0, z],
    [-w, high - r, z],
  ];
  for (let i = 1; i <= 4; i++) {
    const t = (i * PI) / 8;
    line.push([-w + r - r * cos(t), high - r + r * sin(t), z]);
  }
  line.push([w - r, high, z]);
  for (let i = 1; i <= 4; i++) {
    const t = (i * PI) / 8;
    line.push([w - r + r * sin(t), high - r + r * cos(t), z]);
  }
  line.push([w, 0, z]);
  for (let i = 1; i < line.length; i++)
    m.rod(line[i - 1]!, line[i]!, i === 1 || i === line.length - 1 ? 0.042 : a, c);
  for (const s of sides) m.rod([s * w, 0, z], [s * w, 0.053, z], 0.049, medical ? "#737683" : iron);
  const rail = m.top - 0.163;
  m.rod([-w, rail, z], [w, rail, z], a, c);
  for (let i = -1; i <= 1; i++) {
    const x = i * w * 0.51;
    m.rod([x, rail, z], [x, medical || i === 0 ? high : high - 0.17, z], 0.021, c);
    if (!medical && i) {
      m.rod([0, high - 0.05, z], [w * i, high - 0.248, z], 0.015, c);
      m.rod([x, high - 0.155, z], [i * (w - 0.08), high - 0.021, z], 0.015, c);
    }
  }
}
function metalBed(m: BedMesh, medical: boolean) {
  const c = medical ? "#adb1bf" : iron;
  for (const s of sides) grating(m, 0.508, s * 1.058, s < 0 ? 1.122 : 0.929, c, medical);
  m.box(0, m.top - 0.233, 0, medical ? 1.054 : 0.943, 0.096, 2.107, c, 0.02);
  mattress(m, medical ? 1.023 : 0.91, medical ? white : "#e8cc9f");
  if (medical) m.pillow(0, m.top + 0.044, -0.784, 0.803, 0.14, 0.373, "#53cdb9");
  else {
    drape(m, 0.46, -0.378, 0.99, white, 0.333);
    pillows(m, 1.01, "#f4d8a8", "#bf8055", true);
  }
}

function canopy(m: BedMesh) {
  const c = "#1c1b22";
  base(m, 1.767, c, white, c, 0.05);
  m.box(0, 0.054, 0, 1.93, 0.108, 2.28, c, 0.016);
  drape(m, 0.823, -0.446, 0.984, "#263146", 0.224);
  drape(m, 0.827, 0.312, 0.842, "#354457", 0.261, 0.014);
  pillows(m, 1.727, white, "#192444");
  for (const s of sides) {
    const h = s === 1 ? 0.637 : 1.051;
    m.panel(
      [
        [-0.906, 0.104],
        [-0.906, h - 0.165],
        [-0.78, h - 0.107],
        [-0.702, h],
        [0.702, h],
        [0.78, h - 0.107],
        [0.906, h - 0.165],
        [0.906, 0.104],
      ],
      s * 1.071,
      0.072,
      c,
    );
    m.box(s * 0.918, 2.25, 0, 0.048, 0.049, 2.237, c);
    m.box(0, 2.25, s * 1.09, 1.88, 0.049, 0.048, c);
    for (const end of sides) {
      m.box(s * 0.918, 1.17, end * 1.09, 0.048, 2.226, 0.048, c);
      m.surface(
        16,
        7,
        (u, v) => [
          s * (0.89 + 0.051 * cos(u * PI * 8) - 0.028 * sin(PI * v)),
          0.093 + 2.188 * v,
          end * (1.082 - (0.444 - 0.084 * v) * u),
        ],
        white,
      );
      m.surface(
        14,
        5,
        (u, v) => [
          s * (0.91 + 0.037 * cos(6 * PI * u)),
          0.089 + v * 2.204,
          end * (0.973 - u * 0.278 + 0.065 * sin(v * PI)),
        ],
        "#f0e8e4",
      );
    }
    m.surface(
      22,
      4,
      (u, v) => [
        s * (0.886 + 0.023 * sin(PI * v)),
        2.269 - (0.256 + 0.201 * v) * sin(PI * u) - 0.01 * v,
        1.061 * (u * 2 - 1),
      ],
      white,
    );
  }
}
function curvedTrim(m: BedMesh, w: number, c: string, accent: string) {
  // Cabriole feet sweep out at the toes; the scalloped apron returns along both sides.
  for (const s of sides) {
    for (const end of sides) {
      const x = s * (w - 0.088),
        z = end * 0.914;
      const foot = (u: number, v: number): Point => {
        const r = 0.032 + 0.058 * v * v;
        return [
          x + s * (0.034 * cos(v * 6) + 0.016) + r * cos(2 * PI * u),
          v * 0.298,
          z + end * 0.038 * cos(v * 5) + r * sin(2 * PI * u),
        ];
      };
      m.surface(8, 7, foot, accent);
    }
    for (const face of [true, false]) {
      const edge = (u: number, v: number): Point => {
        const f = 2 * u - 1,
          low = 0.245 + 0.044 * Math.cos(PI * f * 2) - 0.024 * sin(Math.abs(f) * PI);
        return face
          ? [f * w, low + (0.376 - low) * v, s * 1.02]
          : [s * w, low + (0.376 - low) * v, f * 1.02];
      };
      m.surface(24, 1, edge, c);
      m.tube(
        Array.from({ length: 25 }, (_, i) => edge(i / 24, 0)),
        0.026,
        accent,
        5,
      );
    }
  }
  m.box(0, 0.342, 0, w * 2 - 0.01, 0.098, 2.029, c, 0.024);
}
function shellBed(m: BedMesh, green: boolean) {
  const upholstery = green ? "#278277" : "#f7808f",
    height = 1.534;
  if (green) {
    base(m, 1.69, "#21716c", "#d8f0ff", brass, 0.091);
    drape(m, 0.835, 0.006, 0.68, "#085362", 0.48);
    pillows(m, 1.62, white, "#e1f5ff");
  } else {
    curvedTrim(m, 0.853, upholstery, "#ffddac");
    mattress(m, 1.671, "#ffd1ce");
    m.box(0, 0.547, 0.274, 1.71, 0.116, 1.519, white, 0.048);
    pillows(m, 1.62);
    for (const s of [-1, 0, 1])
      m.pillow(
        0.421 * s,
        0.728,
        -0.556,
        0.476,
        0.197,
        0.4,
        ["#ffc3c3", "#a8737d", "#e5c9b6"][s + 1]!,
        [0.835, -s * 0.18, -s * 0.111],
      );
  }
  const n = green ? 15 : 11;
  const path = (u: number, v: number): Point => {
    if (green) {
      const a = u * 1.817;
      return [
        0.901 * sin(a),
        0.191 + v * (height - 0.191 - 0.709 * Math.abs(u) ** 1.49),
        -0.579 - 0.414 * cos(a),
      ];
    }
    return [
      u * (0.881 + 0.113 * v),
      v * (1.334 + 0.117 * u * u),
      -1.042 + 0.329 * u * u + 0.121 * (1 - v),
    ];
  };
  for (let i = 0; i < n; i++) {
    const start = (2 * i) / n - 1;
    m.surface(
      8,
      8,
      (u, v) => {
        const theta = u * PI * 2,
          tip = v <= 0.625 ? 0 : ((v - 0.625) * PI) / 0.75;
        const taper = 0.103 * cos(tip);
        const [x, y, z] = path(start + (1 + sin(theta) * cos(tip)) / n, Math.min(1, v / 0.625));
        const normal = green ? (start + 1 / n) * 1.817 : 0;
        return [
          x - taper * cos(theta) * sin(normal),
          y - 0.095 * Math.min(1, v / 0.625) + 0.095 * sin(tip),
          z + taper * cos(theta) * cos(normal),
        ];
      },
      upholstery,
    );
  }
  if (green) {
    const band = (u: number, v: number): Point => {
      const a = (u * 2 - 1) * 1.81;
      return [1.014 * sin(a), 0.085 + v * 0.201, -0.579 - 0.527 * cos(a)];
    };
    m.surface(32, 1, band, "#206859");
    m.surface(32, 1, (u, v) => band(u, 1 + v * 0.25), brass);
    for (const s of sides) m.box(0.898 * s, 0.211, -0.483, 0.216, 0.248, 0.065, "#206859", 0.022);
  }
}

function rattan(m: BedMesh) {
  const cane = "#d99450",
    dark = "#a36236",
    wrap = "#ffe2b7";
  m.disc(0, 0.368, 0, 1.626, 0.139, 2.18, dark, 32);
  m.disc(0, 0.48, 0, 1.57, 0.18, 2.095, "#d4e9f2", 32);
  for (const h of [0.318, 0.588, 0.641]) {
    m.tube(
      Array.from(
        { length: 28 },
        (_, i) => [0.805 * sin((i * PI) / 14), h, 1.09 * cos((i * PI) / 14)] as Point,
      ),
      0.041,
      h === 0.318 ? dark : cane,
      5,
      true,
    );
  }
  for (let i = 0; i < 26; i++) {
    const x = 0.8 * sin((i * PI) / 13),
      z = 1.084 * cos((i * PI) / 13);
    m.rod([x, 0.357, z], [x, 0.605, z], 0.037, cane, 5);
  }
  for (const s of sides) {
    for (const end of sides) {
      const x = 0.524 * s,
        z = 0.687 * end;
      m.rod([x, 0, z], [x, 0.334, z], 0.119, cane);
      for (const h of [0.083, 0.133]) m.rod([x, h, z], [x, h + 0.044, z], 0.164, wrap);
    }
    // Folded rattan ribs radiate around each end.
    const apex: Point = [0, 1.328, s * 0.51];
    for (let i = -3; i <= 3; i++) {
      const a = i * 0.352;
      const x = 0.788 * sin(a),
        z = s * 1.074 * cos(a);
      m.tube(
        Array.from({ length: 7 }, (_, j) => {
          const t = (j * PI) / 12;
          return [x * cos(t), 0.61 + 0.718 * sin(t), apex[2] + (z - apex[2]) * cos(t)];
        }),
        0.047,
        cane,
        5,
      );
      m.rod([x, 0.632, z], [x, 0.721, z], 0.076, wrap, 5);
      if (i < 3)
        m.tube(
          Array.from({ length: 7 }, (_, j) => {
            const t = j / 6,
              angle = a + t * 0.352;
            return [0.784 * sin(angle), 0.743 + 0.27 * sin(t * PI), s * 1.065 * cos(angle)];
          }),
          0.031,
          dark,
          5,
        );
    }
    m.oval(0, 1.328, s * 0.51, 0.269, 0.077, 0.184, cane, undefined, 8);
  }
  m.pillow(0, 0.692, -0.667, 0.942, 0.215, 0.529, "#ffbf67", [0.62, 0, 0]);
  for (const s of sides)
    m.rod(
      [-0.355, 0.754 + s * 0.042, -0.561 + s * 0.05],
      [0.355, 0.754 + s * 0.042, -0.561 + s * 0.05],
      0.025,
      cream,
    );
  // The edge of the throw bends over the curved side rail.
  m.surface(
    14,
    18,
    (u, v) => {
      const z = 0.021 + 0.409 * u;
      const edge = 0.847 * Math.sqrt(1 - (z / 1.11) ** 2);
      const fall = Math.max(0, (v - 0.62) / 0.38);
      const fold = cos(6 * PI * u);
      return [
        edge - 0.894 * (1 - Math.min(1, v / 0.62)) ** 1.5 + fall * (0.013 + 0.013 * fold),
        0.621 + 0.095 * sin(PI * Math.min(1, v / 0.998)) ** 2 - 0.559 * fall ** 1.16 + 0.013 * fold,
        z,
      ];
    },
    "#855357",
  );
}
function bamboo(m: BedMesh) {
  const bamboo = "#e49b54",
    rope = "#fff1c9";
  base(m, 1.679, bamboo, white, "#ad672e", 0.11);
  drape(m, 0.777, -0.425, 0.951, "#299589", 0.132);
  pillows(m, 1.537, "#f5d2ad", "#79493d");
  for (const s of sides) {
    for (const e of sides) {
      const x = 0.853 * s,
        z = 1.056 * e;
      m.box(x, 0.226, z, 0.184, 0.452, 0.18, bamboo, 0.016);
      m.rod([x, 0.312, z], [x, 2.278, z], 0.117, bamboo);
      for (const y of [0.543, 0.757, 1.893, 2.233]) {
        m.rod([x, y - 0.066, z], [x, y + 0.066, z], 0.14, rope);
      }
    }
    for (const h of [0.536, 0.771, 1.916, 2.225]) {
      m.rod([-0.889, h, s * 1.055], [0.889, h, s * 1.055], 0.069, bamboo);
      m.rod([s * 0.854, h, -1.098], [s * 0.854, h, 1.098], 0.067, bamboo);
      for (const e of sides) {
        m.rod([0.852 * s, h, e * 0.751], [0.852 * s, h, e * 0.862], 0.101, rope, 5);
        m.rod([0.576 * e, h, 1.054 * s], [0.658 * e, h, 1.054 * s], 0.099, rope, 5);
      }
    }
    for (const e of sides) {
      m.rod([s * 0.852, 0.19, e * 0.799], [s * 0.852, 2.245, e * 0.799], 0.074, bamboo);
      m.rod([e * 0.61, 0.198, s * 1.059], [e * 0.61, 2.245, s * 1.059], 0.075, bamboo);
    }
    m.tube(
      Array.from({ length: 22 }, (_, i) => {
        const a = (i * PI) / 11;
        return [0.391 * sin(a) * (1 - 0.38 * cos(a)), 1.341 - 0.565 * cos(a), s * 1.074];
      }),
      0.062,
      bamboo,
      6,
      true,
    );
  }
}
function padded(
  m: BedMesh,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  cols: number,
  rows: number,
  color: string,
) {
  // Tensioned panels sharing one quilted fabric, pinched at the button positions.
  m.surface(
    cols * 6,
    rows * 6,
    (u, v) => {
      const tu = cos(2 * PI * u * cols),
        tv = cos(2 * PI * v * rows);
      return [
        x + (u - 0.5) * w,
        y + v * h,
        z + 0.043 - 0.033 * ((tu + tv + 2) / 4) ** 3 - 0.009 * (tu + tv),
      ];
    },
    color,
  );
}
function royal(m: BedMesh) {
  const crown: [number, number][] = [
    [0, 1.381],
    [0.086, 1.361],
    [0.132, 1.284],
    [0.264, 1.262],
    [0.36, 1.32],
    [0.434, 1.238],
    [0.588, 1.188],
    [0.711, 1.21],
    [0.766, 1.107],
    [0.746, 1.015],
    [0.775, 0.954],
    [0.911, 0.904],
    [0.964, 0.814],
    [0.89, 0.692],
    [0.89, 0.197],
  ];
  const border: [number, number][] = [
    ...crown
      .slice(1)
      .reverse()
      .map(([x, y]): [number, number] => [-x, y]),
    ...crown,
  ];
  m.panel(border, -1.084, 0.112, "#e99736");
  m.tube(
    border.map(([x, y]) => [x, y, -1.02]),
    0.029,
    brass,
  );
  m.panel(
    border.map(([x, y]) => [x * 0.947, y * 0.951]),
    -1.028,
    0.056,
    cream,
  );
  padded(m, 0, 0.54, -1.007, 1.664, 0.351, 6, 2, cream);
  padded(m, 0, 0.88, -1.007, 1.345, 0.256, 5, 1, cream);
  for (let i = -2; i <= 2; i++) m.oval(0.277 * i, 0.88, -0.986, 0.047, 0.047, 0.036, brass);
  m.oval(0, 1.264, -0.992, 0.099, 0.121, 0.05, brass);
  curvedTrim(m, 0.908, "#e69539", "#ffcb65");
  mattress(m, 1.802, cream);
  m.box(0, 0.524, 0.292, 1.789, 0.167, 1.424, "#60364b", 0.035);
  m.box(0, 0.545, -0.375, 1.794, 0.14, 0.141, "#8a546a", 0.026);
  pillows(m, 1.706, cream);
}
function santorini(m: BedMesh) {
  const cyan = "#92e1fa",
    blue = "#2182e6";
  base(m, 1.655, blue);
  drape(m, 0.802, -0.321, 0.991, blue, 0.244);
  drape(m, 0.813, -0.241, -0.115, white, 0.237, 0.016);
  for (const s of sides) {
    const h = s === 1 ? 0.694 : 1.007;
    for (let i = -3; i <= 3; i++)
      m.box(i * 0.252, h * 0.5, s * 1.052, 0.249, h, 0.082, i % 2 ? cyan : "#c6f4ff");
    for (const y of [0.052, h]) m.box(0, y, s * 1.055, 1.861, 0.102, 0.133, blue, 0.008);
    m.box(0, h + 0.047, s * 1.055, 1.865, 0.027, 0.137, white, 0.006);
    const x = s * 0.393;
    // Project the check on a closed, plump pillow rather than a flat textile decal.
    const patch = (u: number, v: number, back: boolean): Point => {
      const a = 2 * u - 1,
        b = 2 * v - 1;
      const depth = (back ? -1 : 1) * 0.122 * Math.sqrt(Math.max(0, (1 - a * a) * (1 - b * b)));
      return [
        x + 0.382 * a * (1 - 0.117 * b ** 6),
        0.765 + 0.203 * b * (1 - 0.09 * a ** 6) + depth * 0.681,
        -0.765 - 0.181 * b + depth * 0.731,
      ];
    };
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 5; j++) {
        m.surface(
          2,
          2,
          (u, v) => patch((i + u) / 5, (j + v) / 5, false),
          i % 2 && j % 2 ? white : i % 2 || j % 2 ? "#a4e6ff" : "#42adf8",
        );
      }
    m.surface(10, 10, (u, v) => patch(u, v, true), cyan);
  }
  const arch: [number, number][] = Array.from({ length: 23 }, (_, i) => [
    0.672 * cos((i * PI) / 22),
    1.043 + 0.29 * sin((i * PI) / 22),
  ]);
  m.panel(arch, -1.054, 0.111, blue);
  m.panel(
    arch.map(([x, y]) => [x * 0.973, y - 0.018]),
    -1.054,
    0.134,
    cyan,
  );
  for (const side of sides) {
    m.tube(
      arch.map(([x, y]) => [x, y, -1.054 + side * 0.068]),
      0.042,
      white,
    );
    for (const s of sides)
      m.tube(
        Array.from({ length: 9 }, (_, i) => [
          s * i * 0.061,
          1.059 + 0.143 * sin((i * PI) / 10),
          -1.054 + side * 0.071,
        ]),
        0.042,
        white,
      );
  }
}

function lavender(m: BedMesh) {
  base(m, 1.531, "#efbe8e", "#ffdbff", "#ca9474", 0.058);
  m.pillow(0, 0.56, -0.766, 1.026, 0.196, 0.451, "#ac72ea", [0.1, 0, 0.062]);
  m.pillow(0.163, 0.633, -0.727, 0.755, 0.197, 0.473, "#dcb1f6", [0.28, 0, -0.056]);
  // Let the check pattern wrap continuously over the rounded edge and down to the hem.
  const grid = (u: number, v: number): Point => {
    const a = 2 * u - 1,
      b = v * 1.54;
    const edge = Math.max(0, (Math.abs(a) - 0.78) / 0.22);
    const foot = Math.max(0, (b - 1.27) / 0.27);
    const x = 0.966 * a - Math.sign(a) * edge ** 2 * 0.136;
    const z = -0.379 + b - foot ** 2 * 0.088;
    const y = 0.564 - 0.295 * Math.max(edge, foot) ** 2 + 0.009 * sin(5 * PI * u) * cos(6 * PI * v);
    return [x, y, z];
  };
  for (let i = 0; i < 11; i++)
    for (let j = 0; j < 9; j++)
      m.surface(
        3,
        3,
        (u, v) => grid((i + u) / 11, (j + v) / 9),
        i % 2 && j % 2 ? "#fff8ff" : i % 2 || j % 2 ? "#ddaffc" : "#bd8ce5",
      );
  m.surface(
    22,
    2,
    (u, v) => {
      const [x, y, z] = grid(u, 0);
      return [x, y - 0.074 * v, z - 0.012 * sin(PI * v)];
    },
    "#ba84de",
  );
}
function dessert(m: BedMesh) {
  const cake = "#ffafe2";
  m.box(0, 0.088, 0, 1.62, 0.176, 2.073, "#fff8dc", 0.086);
  m.box(0, 0.246, 0, 1.706, 0.252, 2.137, cake, 0.124);
  for (const s of sides) {
    for (let i = -3; i <= 3; i++) m.oval(s * 0.774, 0.287, 0.273 * i, 0.222, 0.277, 0.338, cake);
    for (let i = -2; i <= 2; i++) m.oval(i * 0.307, 0.287, s * 0.959, 0.397, 0.277, 0.256, cake);
  }
  m.box(0, 0.383, 0.013, 1.63, 0.136, 2.051, cake, 0.064);
  m.box(0, 0.438, 0.153, 1.377, 0.043, 1.351, "#fff8bc", 0.021);
  for (let i = 0; i < 28; i++) {
    const x = (((i * 13) % 29) / 29) * 1.188 - 0.566,
      z = (((i * 17) % 31) / 31) * 1.186 - 0.419;
    m.box(x, 0.468, z, 0.098, 0.015, 0.032, ["#ef74a1", aqua, "#ffc364", "#9391ea"][i % 4]!, 0, [
      0,
      i * 2.38,
      0,
    ]);
  }
  m.pillow(-0.33, 0.517, -0.727, 0.762, 0.189, 0.446, "#8effdc", [0.202, -0.131, 0]);
  m.pillow(0.221, 0.598, -0.767, 0.873, 0.258, 0.45, "#ff98d7", [0.21, 0.174, -0.069]);
}
function silver(m: BedMesh) {
  const c = "#9298a5";
  base(m, 0.962, c, white, brass, 0.115);
  const edge: [number, number][] = Array.from({ length: 21 }, (_, i) => [
    (i - 10) * 0.051,
    1.019 + 0.245 * sin((i * PI) / 20) ** 2,
  ]);
  m.panel([[-0.51, 0.101], ...edge, [0.51, 0.101]], -1.052, 0.118, c);
  m.tube(
    edge.map(([x, y]) => [x, y, -0.997]),
    0.032,
    "#dddddf",
  );
  for (let row = 0; row < 3; row++)
    for (let j = -2; j <= 2; j++) {
      const x = 0.18 * j + 0.078 * (row % 2),
        y = 0.761 + row * 0.155;
      if (row === 2 && Math.abs(j) > 1) continue;
      m.oval(x, y, -0.988, 0.043, 0.043, 0.028, "#ebeae8");
    }
  // A long scarf cascades onto the floor on just one side.
  m.surface(
    22,
    16,
    (u, v) => {
      const edge = Math.max(0, (u - 0.68) / 0.32),
        f = sin(v * PI * 6);
      return [
        -0.452 +
          Math.min(1, u / 0.68) * 0.921 +
          0.069 * Math.sin((edge * PI) / 2) +
          0.075 * edge ** 9 +
          0.014 * f * edge,
        0.617 - 0.565 * Math.sin((edge * PI) / 2) ** 2 - 0.043 * edge + 0.008 * f,
        -0.312 + v * 0.768,
      ];
    },
    "#ffced2",
  );
  m.pillow(0, 0.666, -0.773, 0.697, 0.219, 0.485, "#ffaca9", [0.54, 0, 0]);
  m.rod([0.236, 0.732, -0.755], [0.236, 0.665, -0.432], 0.183, "#747986", 16);
  m.rod([0.236, 0.666, -0.432], [0.236, 0.661, -0.421], 0.154, "#9797a3", 16);
  m.oval(0.236, 0.661, -0.421, 0.04, 0.04, 0.025, c);
}
function modern(m: BedMesh) {
  const c = "#b7b4c7";
  base(m, 1.77, c, "#f5f8e9", c, 0);
  m.box(0, 0.64, -1.056, 1.891, 1.28, 0.132, c, 0.018);
  m.box(0, 0.89, -0.992, 1.737, 0.59, 0.075, "#f2ebe2", 0.018);
  for (const s of sides) {
    m.rod([s * 0.849, 0.62, -0.95], [-s * 0.849, 1.171, -0.95], 0.025, white);
  }
  pillows(m, 1.7, "#e7e2da", "#9997af");
  drape(m, 0.85, -0.383, 0.944, white, 0.174);
  for (const z of [-0.244, 0.068]) drape(m, 0.857, z, z + 0.127, "#ded9d9", 0.187, 0.009);
  drape(m, 0.87, 0.335, 0.878, "#3d454d", 0.482, 0.019);
}
function woodFrame(m: BedMesh, twin: boolean) {
  const c = twin ? "#873c47" : "#28262a",
    w = twin ? 1.827 : 1.143;
  base(m, w, c, cream, c, twin ? 0.159 : 0.182);
  for (const s of sides) {
    const high = s === 1 ? (twin ? 0.597 : 0.633) : 1.069;
    m.box(0, high, s * 1.047, w + 0.047, 0.062, 0.121, c, 0.009);
    for (const end of sides)
      m.box(end * (w / 2 - 0.043), high / 2, s * 1.047, 0.082, high, 0.085, c, 0.008);
    m.box(0, 0.366, s * 1.047, w - 0.063, 0.403, 0.059, c, 0.006);
    if (s < 0) {
      for (let i = -1; i <= 1; i++)
        m.box(i * w * 0.205, 0.794, -1.047, 0.083, 0.482, 0.075, c, 0.009);
      m.box(0, 0.622, -1.047, w, 0.071, 0.11, c, 0.009);
    }
  }
  if (twin) {
    for (let i = 0; i < 9; i++)
      m.box(0, 0.506, -0.276 + i * 0.15, 1.807, 0.162, 0.152, i % 2 ? "#29bfbf" : "#62e2d9", 0.009);
    pillows(m, 1.74, white, "#32c8d0");
    for (const s of sides)
      for (let i = -1; i <= 1; i++)
        m.rod(
          [s * 0.417 + i * 0.117, 0.589, -0.416],
          [s * 0.417 + i * 0.117, 0.789, -0.61],
          0.022,
          "#70e1db",
        );
    m.pillow(0, 0.672, -0.546, 0.439, 0.203, 0.326, "#ffbc29", [0.56, 0, 0]);
  } else {
    m.pillow(0, 0.623, -0.766, 0.693, 0.187, 0.417, "#323034", [0.264, 0, 0]);
    m.box(0, 0.509, 0.296, 1.119, 0.157, 1.391, "#343237", 0.031);
    m.box(0, 0.531, -0.299, 1.126, 0.164, 0.23, "#413d42", 0.033);
  }
}
function utilitarian(m: BedMesh) {
  const steel = "#30323c";
  for (const s of sides) {
    for (const e of sides) {
      m.box(e * 0.556, 0.621, s * 1.086, 0.059, 1.242, 0.059, steel, 0.006);
      for (let i = 0; i < 3; i++)
        m.disc(e * 0.556, 1.058 + 0.067 * i, s * 1.086, 0.066, 0.014, 0.066, "#696d77", 8);
    }
    for (const h of [0.059, 0.538, 1.072]) m.box(0, h, s * 1.086, 1.092, 0.04, 0.04, steel);
    m.box(s * 0.556, 0.172, 0, 0.044, 0.046, 2.147, steel);
  }
  m.box(0, 0.354, 0, 1.112, 0.086, 2.152, steel);
  mattress(m, 1.039, "#fff6df");
  m.pillow(0, 0.604, -0.74, 0.619, 0.141, 0.39, "#fffcf0");
}
function queen(m: BedMesh) {
  const c = "#231e29";
  base(m, 1.914, c, c, c, 0);
  m.box(0, 0.124, 0.017, 1.957, 0.026, 2.093, "#ca8653", 0.009);
  m.box(0, 0.763, -1.062, 1.994, 1.526, 0.151, c, 0.028);
  m.box(0, 0.938, -0.979, 1.774, 1.029, 0.038, brass, 0.016);
  m.box(0, 0.938, -0.928, 1.736, 0.991, 0.083, c);
  padded(m, 0, 0.491, -0.899, 1.716, 0.919, 6, 4, c);
  pillows(m, 1.717, "#c9dce2", "#322f36");
  drape(m, 0.912, -0.367, 0.977, "#1c1923", 0.38);
  drape(m, 0.918, -0.014, 0.493, "#383035", 0.508, 0.012);
}
function simple(m: BedMesh, minimal: boolean) {
  const c = minimal ? "#f58274" : "#c07b45";
  base(m, 1.112, c, minimal ? "#98badf" : white, c, 0);
  if (minimal) {
    m.box(0, 0.548, -1.047, 1.141, 1.04, 0.122, "#ffe3aa", 0.012);
    m.box(0, 0.542, -1.022, 1.118, 1.01, 0.117, c, 0.009);
    m.box(0, 0.532, -0.955, 1.118, 0.023, 0.031, "#e87561");
    drape(m, 0.504, -0.298, 0.601, "#53678a", 0.268);
    m.pillow(0, 0.637, -0.762, 0.6, 0.204, 0.478, "#475e74", [0.88, 0, -0.086]);
    m.pillow(0.068, 0.59, -0.567, 0.479, 0.162, 0.35, white, [0.827, 0, 0.099]);
  } else {
    const line: [number, number][] = Array.from({ length: 15 }, (_, i) => [
      (i - 7) * 0.077,
      0.819 + 0.201 * sin((i * PI) / 14),
    ]);
    m.panel([[-0.539, 0], ...line, [0.539, 0]], -1.038, 0.103, c);
    m.tube(
      line.map(([x, y]) => [x, y, -0.981]),
      0.044,
      "#a75e39",
    );
    for (const s of sides) m.box(s * 0.537, 0.473, -1.039, 0.071, 0.946, 0.123, brown, 0.009);
    drape(m, 0.509, -0.379, 0.981, "#097691", 0.34);
    drape(m, 0.526, -0.382, -0.134, "#ffdd65", 0.373, 0.017);
    m.pillow(0, 0.614, -0.778, 0.8, 0.166, 0.432, "#ffdc6c", [0.341, 0, 0]);
    for (const s of sides)
      m.pillow(0.19 * s, 0.628, -0.641, 0.366, 0.153, 0.368, s < 0 ? aqua : "#596b7a", [
        0.727,
        -0.089 * s,
        0,
      ]);
  }
}
export const bedModels: Record<string, BedBuilder> = {
  ...tropicalBeds,
  ...fantasyBeds,
  ranjangpasien: (m) => metalBed(m, true),
  ranjangklinik(m) {
    feet(m, 1, 0.58, "#d2d9dc", 0.079);
    m.box(0, 0.547, 0, 1.03, 0.112, 2.075, "#e3e8e6", 0.013);
    m.box(0, 0.644, 0, 1.046, 0.152, 2.089, "#45d7cf", 0.065);
    m.box(0, 0.788, -0.744, 0.694, 0.136, 0.389, cream, 0.046);
  },
  ranjanglavender: lavender,
  ranjanglangit: canopy,
  ranjangromantis: (m) => shellBed(m, false),
  ranjangeskrim: dessert,
  ranjangvelvet: (m) => shellBed(m, true),
  ranjangtrendi: silver,
  ranjangmodern: modern,
  ranjangsimpel: (m) => metalBed(m, false),
  ranjangkayu: (m) => woodFrame(m, false),
  ranjangbesi: utilitarian,
  ranjangsantorini: santorini,
  ranjangetnik: rattan,
  ranjangrotan: bamboo,
  ranjangroyal: royal,
  ranjangqueen: queen,
  ranjangtwin: (m) => woodFrame(m, true),
  ranjangbiasa: (m) => simple(m, false),
  ranjangminimal: (m) => simple(m, true),
};
