import { FurnitureMesh, type Point } from "../home/furniture-mesh.ts";
import { CINEMA } from "./layout.ts";

const { PI, sin, cos } = Math;
const width = CINEMA.block.w;
const dark = "#271d26",
  gold = "#e8b769",
  red = "#c62730",
  pale = "#f8dfbd";
const sides = [-1, 1];

export const billboard = { x: 0, y: 11.77, z: 0.282, w: 14.74, h: 8.29 };

// A pair of channel-letter signs facing the two directions of the street.
// Outlines use a local square so the red faces and dimensional returns line up.
function lettering(m: FurnitureMesh, glow: FurnitureMesh, side: number, angle: number) {
  const arc = (r: number, center: number, start: number, end: number) =>
    Array.from({ length: 15 }, (_, n): [number, number] => {
      const a = start + ((end - start) * n) / 14;
      return [0.5 + r * cos(a), center + r * sin(a)];
    });
  const c = [...arc(0.51, 0.5, 0.76, 2 * PI - 0.76), ...arc(0.253, 0.5, 2 * PI - 0.76, 0.76)];
  const glyphs: [number, number][][] = [
    c,
    [
      [0.03, 1],
      ...arc(0.47, 0.47, PI, 2 * PI),
      [0.97, 1],
      [0.71, 1],
      ...arc(0.21, 0.47, 2 * PI, PI),
      [0.29, 1],
    ],
    [
      [0, 0],
      [0, 1],
      [0.252, 1],
      [0.73, 0.44],
      [0.73, 1],
      [1, 1],
      [1, 0],
      [0.76, 0],
      [0.27, 0.57],
      [0.27, 0],
    ],
    [
      ...arc(0.51, 0.5, 0.76, 2 * PI - 0.06),
      [0.5, 0.47],
      [0.5, 0.297],
      [0.719, 0.297],
      ...arc(0.26, 0.5, 2 * PI - 0.88, 0.76),
    ],
  ];
  const back = 2.85 * cos(angle);
  for (const [index, points] of glyphs.entries()) {
    const u = side * 4.64 - 2.89 + 1.54 * index;
    const outline = points.map(([x, y]): [number, number] => [u + 1.14 * x, 5.93 + 1.18 * y]);
    m.panel(outline, back - 0.33, 0.26, "#841c29", angle);
    glow.panel(outline, back - 0.187, 0.032, "#f44435", angle);
  }
}

function marquee(m: FurnitureMesh, light: FurnitureMesh) {
  const angle = Math.atan(2.03 / (width / 2));
  const span = width / 2 / cos(angle);
  m.box(0, 5.04, 0.39, width, 1.59, 0.8, dark);
  // Triangular canopy with a continuous underside.
  for (const y of [4.24, 5.84])
    m.surface(
      1,
      1,
      (u, v) => [(u - 0.5) * width * (1 - v), y, 0.78 + v * 2.09],
      y > 5 ? dark : "#534449",
    );
  for (const side of sides) {
    const yaw = side * angle;
    const panel = (
      mesh: FurnitureMesh,
      y: number,
      h: number,
      offset: number,
      d: number,
      c: string,
    ) =>
      mesh.box(
        (side * width) / 4 + sin(yaw) * offset,
        y,
        1.835 + cos(yaw) * offset,
        span,
        h,
        d,
        c,
        0,
        [0, yaw, 0],
      );
    panel(m, 5.04, 1.65, 0, 0.25, dark);
    for (const y of [4.32, 5.76]) panel(m, y, 0.046, 0.136, 0.035, gold);
    for (let i = 0; i < 4; i++) panel(light, 4.575 + 0.31 * i, 0.245, 0.135, 0.02, "#fff0d6");
    for (let i = 0; i < 13; i++) {
      const x = side * (i + 0.5) * 0.73;
      light.disc(x, 4.205, 0.51, 0.175, 0.03, 0.175, "#ffedcc", 10);
      if (i < 10) light.disc(x, 4.204, 2.4 - 0.2 * Math.abs(x), 0.162, 0.03, 0.162, "#fff5d9", 10);
    }
    lettering(m, light, side, yaw);
  }
  // Clapperboard at the nose. Paint each stroke on the moving arm's own axes.
  m.box(0, 6.33, 2.82, 2.18, 1.31, 0.43, dark, 0.035);
  light.box(0, 6.06, 3.039, 1.92, 0.057, 0.023, pale);
  for (const a of [0, 0.24]) {
    const y = 6.84 + (a ? 0.3 : 0);
    m.box(0, y, 2.958, 2.2, 0.317, 0.21, "#191622", 0, [0, 0, a]);
    for (let i = -2; i <= 2; i++) {
      const slash: [number, number][] = [
        [-0.164, -0.15],
        [0.039, -0.15],
        [0.164, 0.15],
        [-0.039, 0.15],
      ];
      light.panel(
        slash.map(([u, v]) => {
          const x = i * 0.431 + (a ? -u : u);
          return [x * cos(a) - v * sin(a), y + x * sin(a) + v * cos(a)];
        }),
        3.078,
        0.022,
        "#fff4e4",
      );
    }
  }
  m.rod([-1, 6.89, 3.06], [-1, 6.89, 3.099], 0.12, gold);
  for (let i = 0; i < 3; i++) light.box(-0.59 + 0.5 * i, 6.355, 3.04, 0.25, 0.044, 0.025, pale);
}

function plant(m: FurnitureMesh, x: number) {
  m.disc(x, 0.32, 0.45, 0.52, 0.6, 0.52, "#d9bf96", 12);
  m.disc(x, 0.59, 0.45, 0.56, 0.097, 0.56, "#fff2d8", 12);
  m.disc(x, 0.643, 0.45, 0.47, 0.01, 0.47, dark, 12);
  for (let i = 0; i < 22; i++) {
    const a = 2.4 * i;
    const z = 0.45;
    const start = 0.68 + i * 0.058;
    m.rod([x, 0.64, z], [x + 0.09 * cos(a), start, z + 0.07 * sin(a)], 0.03, "#67833a", 5);
    m.surface(
      2,
      5,
      (u, v): Point => {
        const w = (u - 0.5) * 0.34 * sin(PI * v);
        const r = 0.09 + (0.43 + 0.05 * sin(i)) * v;
        return [
          x + r * cos(a) - w * sin(a),
          start + 0.29 * sin(v * PI) + 0.15 * v - 0.054 * Math.abs(2 * u - 1),
          z + 0.67 * r * sin(a) + w * cos(a),
        ];
      },
      ["#467737", "#81ad42", "#628e2b", "#99c74d"][i % 4]!,
    );
  }
}

function vend(m: FurnitureMesh, light: FurnitureMesh, x: number, colour: string) {
  m.box(x, 1.045, 0.55, 1.14, 2.08, 0.81, colour, 0.044);
  m.box(x, 1.264, 0.957, 1, 1.32, 0.036, "#233344");
  m.box(x, 0.316, 0.965, 0.75, 0.23, 0.068, "#2a2234");
  m.box(x, 0.418, 1.01, 0.74, 0.038, 0.085, "#a1a6a9");
  for (let i = 0; i < 4; i++) {
    light.box(x, 0.64 + 0.32 * i, 0.985, 0.962, 0.038, 0.05, pale);
    for (let j = 0; j < 6; j++) {
      const cx = x + (j - 2.5) * 0.151;
      const y = 0.778 + 0.32 * i;
      light.disc(
        cx,
        y,
        0.98,
        0.116,
        0.222,
        0.116,
        ["#87dbe3", "#ffb629", "#ef5156", "#73c578", "#7097dc"][(i * 3 + Math.floor(j / 2)) % 5]!,
        6,
      );
      m.disc(cx, y + 0.112, 0.98, 0.115, 0.02, 0.117, "#dddaca", 6);
      light.disc(cx, y + 0.01, 0.98, 0.121, 0.042, 0.121, "#fff7e4", 6);
    }
  }
  light.box(x, 1.978, 0.966, 0.96, 0.045, 0.047, "#fbf7e3");
  light.box(x + 0.458, 0.415, 0.975, 0.077, 0.1, 0.036, "#75ea8c");
}

function entrance(m: FurnitureMesh, light: FurnitureMesh) {
  const silver = "#dfded6";
  for (const s of sides) {
    const x = 6.38 * s;
    m.box(x, 1.59, 0.083, 3.23, 3.16, 0.14, "#405768");
    m.box(x, 2.71, 0.165, 3.25, 0.074, 0.054, silver);
    for (const t of [-1.59, -0.75, 0.75, 1.59])
      m.box(x + t, 1.58, 0.176, 0.066, 3.15, 0.059, silver);
    for (const t of [-0.68, 0.68]) m.box(x + t, 1.38, 0.187, 0.04, 0.67, 0.104, silver);
    for (const t of [-0.61, 0.72])
      m.panel(
        [
          [x + t - 0.501, 0.32],
          [x + t - 0.14, 0.32],
          [x + t + 0.56, 2.67],
          [x + t + 0.2, 2.67],
        ],
        0.159,
        0.006,
        "#4d6475",
      );

    for (const [u, w] of [
      [3.59, 2.21],
      [8.93, 1.82],
    ] as const) {
      m.box(s * u, 0.42, 0.099, w, 0.83, 0.175, "#422832");
      m.box(s * u, 0.82, 0.134, w + 0.03, 0.098, 0.19, dark);
      m.box(s * u, 0.094, 0.134, w + 0.09, 0.13, 0.19, dark);
      m.box(s * u, 1.99, 0.09, 1.21, 1.76, 0.134, "#76432a");
      m.box(s * u, 1.99, 0.163, 1.15, 1.69, 0.023, gold);
    }
    plant(m, 2.86 * s);
    m.box(s * 2.441, 1.626, 0.042, 0.082, 3.23, 0.15, silver);
  }
  for (const [x, w] of [
    [-6.38, 3.64],
    [0, 5.03],
    [6.38, 3.64],
  ] as const) {
    m.box(x, 3.635, 0.14, w, 0.945, 0.32, "#8f1d28");
    m.box(x, 3.655, 0.312, w - 0.065, 0.875, 0.064, red);
    m.box(x, 3.655, 0.36, w - 0.2, 0.735, 0.045, "#a31f2a");
    m.box(x, 3.655, 0.4, w - 0.26, 0.675, 0.045, red);
    m.box(x, 4.11, 0.24, w + 0.1, 0.085, 0.52, "#a62529");
    for (const s of sides)
      light.box(x + s * (w / 2 - 0.245), 3.655, 0.431, 0.034, 0.45, 0.015, "#ffb566");
  }
  // Keep the view through the entrance clear at follow-camera height.
  m.box(0, 3.155, 0.019, 4.82, 0.08, 0.185, silver);
  light.box(0, 3.113, 0.021, 4.76, 0.018, 0.13, "#ffe8be");
  // Bridge the setback between the lot and the Cawang sidewalk.
  m.box(0, -0.006, 1.25, width, 0.076, 2.5, "#d6c8b7");
  for (let i = -9; i <= 9; i++) m.box((i * width) / 20, 0.033, 1.25, 0.014, 0.003, 2.5, "#b7aa99");
  for (const z of [0.82, 1.64]) m.box(0, 0.034, z, width, 0.003, 0.012, "#b7aa99");
  m.box(0, 0.041, 0.814, 4.76, 0.024, 1.625, "#b62230");
  for (const x of [-2.26, 2.26]) m.box(x, 0.055, 0.81, 0.031, 0.007, 1.6, gold);
  vend(m, light, -6.98, "#447986");
  vend(m, light, -5.78, "#cd2f30");
}

export function makeFacade() {
  const m = new FurnitureMesh(),
    light = new FurnitureMesh();
  const { w, h, y } = billboard;
  m.box(0, y, 0.14, w + 0.41, h + 0.41, 0.28, dark);
  m.box(0, 16.48, 0.13, width + 0.16, 0.19, 0.42, "#fff1dc");
  for (const s of sides) {
    m.box(s * (w / 2 + 0.14), y, 0.292, 0.042, h + 0.28, 0.036, gold);
    m.box(s * (width / 2 - 0.14), 10.9, 0.061, 0.181, 11.12, 0.125, "#fff2dc");
  }
  marquee(m, light);
  entrance(m, light);
  return { shell: m.finish(), light: light.finish() };
}
