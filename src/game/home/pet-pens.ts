import type { FurnitureBuilder, FurnitureMesh } from "./furniture-mesh.ts";

type Motif = "besar" | "lucu" | "biasa" | "alam";
type XY = [number, number];
const grass = ["#9cca50", "#b6d95f"];
const play = ["#ffa7b5", "#bcea7a", "#8be7ef", "#fff08b"];
const heart: XY[] = [
  [0, -1],
  [-0.86, -0.17],
  [-1, 0.28],
  [-0.92, 0.65],
  [-0.64, 0.94],
  [-0.26, 0.91],
  [0, 0.63],
  [0.26, 0.91],
  [0.64, 0.94],
  [0.92, 0.65],
  [1, 0.28],
  [0.86, -0.17],
];
const floorTop = 0.028;

// Stamp a small flat motif on the play mat without extra textures or draw calls.
function stamp(
  m: FurnitureMesh,
  x: number,
  z: number,
  r: number,
  shape: XY[],
  c: string,
  flip = 1,
) {
  m.surface(
    shape.length,
    1,
    (u, v) => {
      const [dx, dy] = shape[Math.round(u * shape.length) % shape.length]!;
      return [x + flip * dx * r * v, floorTop + 0.003, z - flip * dy * r * v];
    },
    c,
  );
}

function mat(m: FurnitureMesh, side: number, kind: Motif, index: number) {
  const field = kind === "besar";
  const color = field
    ? grass[0]!
    : kind === "biasa"
      ? play[0]!
      : kind === "alam"
        ? "#19773d"
        : "#ffc4cf";
  m.box(0, floorTop / 2, 0, side, floorTop, side, color);
  if (kind === "alam" || kind === "lucu") {
    const n = (index + 1) * 3;
    const cell = (side - 0.21) / n;
    const sprig: XY[] = [
      [-0.9, -0.3],
      [-0.85, 0.47],
      [-0.26, 0.31],
      [0, 0.96],
      [0.4, 0.33],
      [0.94, 0.56],
      [0.76, -0.27],
      [0, -0.74],
    ];
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * cell,
          z = (j - (n - 1) / 2) * cell;
        if (kind === "lucu") {
          stamp(m, x, z, cell * 0.41, heart, (i + j) % 3 ? "#ff6f91" : "#f33e70", j % 2 ? -1 : 1);
        } else {
          const t = 7 * i + 13 * j;
          stamp(
            m,
            x + cell * 0.22 * Math.cos(t),
            z + cell * 0.22 * Math.sin(2 * t),
            0.018 + 0.011 * (1 + Math.sin(t)),
            sprig,
            (i + j) % 3 ? "#69b648" : "#a3d75c",
          );
        }
      }
    return;
  }
  const n = field ? index + 3 : 2 * (index + 1);
  const pitch = side / n;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const c = field ? grass[(i + j) % 2]! : play[(i + 2 * j) % 4]!;
      m.surface(
        1,
        1,
        (u, v) => [(i + u) * pitch - side / 2, floorTop + 0.001, (j + 1 - v) * pitch - side / 2],
        c,
      );
    }
  // Alternating tabs on the pastel foam squares.
  if (!field)
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const c = play[(i + 2 * j) % 4]!;
        const x = (i + 0.5) * pitch - side / 2,
          z = (j + 0.5) * pitch - side / 2;
        if (i < n - 1)
          m.surface(
            1,
            6,
            (u, v) => [
              x + pitch * (0.5 + 0.095 * u * Math.sin(Math.PI * v)),
              0.0305,
              z + pitch * (v - 0.5) * 0.24,
            ],
            c,
          );
        if (j < n - 1)
          m.surface(
            6,
            1,
            (u, v) => [
              x + pitch * (u - 0.5) * 0.24,
              0.0305,
              z + pitch * (0.5 + 0.095 * v * Math.sin(Math.PI * u)),
            ],
            c,
          );
      }
}

function posts(m: FurnitureMesh, side: number, edge: number, kind: Motif, index: number) {
  const r = side / 2;
  if (kind === "alam") {
    const c = "#409c36";
    for (const sign of [-1, 1]) {
      m.box(0, 0.122, sign * (r - 0.052), side, 0.218, 0.104, c, 0.036);
      m.box(sign * (r - 0.052), 0.122, 0, 0.104, 0.218, side - 0.105, c, 0.036);
    }
    for (let i = 0; i < (index + 1) * 4; i++) {
      const x = ((i + 0.5) / ((index + 1) * 4)) * (side - 0.16) - r + 0.08;
      const y = 0.115 + 0.047 * Math.sin(11 * i);
      for (const sign of [-1, 1]) {
        for (const k of [-1, 1]) {
          m.oval(
            x + k * 0.014,
            y,
            sign * (r - 0.002),
            0.031,
            0.055,
            0.012,
            "#9cdb54",
            [0, 0, -k * 0.62],
            6,
          );
          m.oval(
            sign * (r - 0.002),
            y,
            x + k * 0.014,
            0.012,
            0.055,
            0.031,
            "#90d24b",
            [k * 0.62, 0, 0],
            6,
          );
        }
      }
    }
    return;
  }
  const wood = kind === "besar",
    white = kind === "biasa";
  const n = wood ? 4 * (index + 3) : 4 * (index + 1);
  const pitch = edge / n;
  const thickness = side - edge;
  const outline: XY[] = wood
    ? [
        [-0.3, 0],
        [-0.3, 0.162],
        [0, 0.211],
        [0.3, 0.162],
        [0.3, 0],
      ]
    : white
      ? [
          [-0.48, 0],
          [-0.48, 0.147],
          [-0.42, 0.167],
          [-0.22, 0.167],
          [-0.15, 0.192],
          [0, 0.204],
          [0.15, 0.192],
          [0.22, 0.167],
          [0.42, 0.167],
          [0.48, 0.147],
          [0.48, 0],
        ]
      : [
          [-0.505, 0],
          [-0.505, 0.11],
          [-0.46, 0.141],
          [-0.37, 0.158],
          [-0.25, 0.163],
          [-0.11, 0.154],
          [0, 0.128],
          [0.11, 0.154],
          [0.25, 0.163],
          [0.37, 0.158],
          [0.46, 0.141],
          [0.505, 0.11],
          [0.505, 0],
        ];
  for (const sign of [-1, 1]) {
    if (wood) {
      m.box(0, 0.111, sign * (r - 0.067), side - 0.08, 0.085, 0.04, "#b46a39");
      m.box(sign * (r - 0.067), 0.111, 0, 0.04, 0.085, side - 0.08, "#b46a39");
    }
    m.box(
      sign * (edge / 2),
      0.101,
      edge / 2,
      thickness,
      0.19,
      thickness,
      wood ? "#cc854d" : white ? "#fffefa" : "#ee255a",
    );
    m.box(
      sign * (edge / 2),
      0.101,
      -edge / 2,
      thickness,
      0.19,
      thickness,
      wood ? "#cc854d" : white ? "#fffefa" : "#ee255a",
    );
  }
  for (let face = 0; face < 4; face++) {
    const yaw = (face * Math.PI) / 2;
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * pitch - edge / 2;
      const c = wood
        ? i % 2
          ? "#e59c62"
          : "#dd9156"
        : white
          ? "#fffdf9"
          : i % 2
            ? "#f53663"
            : "#ff416a";
      const lift = kind === "lucu" && i % 2 === 0 ? 0.023 : 0;
      m.panel(
        outline.map(([dx, h]) => [x + dx * pitch, h + 0.016 + (h ? lift : 0)]),
        edge / 2,
        thickness,
        c,
        yaw,
      );
      if (white) {
        const badge: XY[] = heart.map(([dx, dy]) => [x + dx * 0.042, 0.112 + dy * 0.04]);
        m.surface(
          badge.length,
          1,
          (u, v) => {
            const [bx, by] = badge[Math.round(u * badge.length) % badge.length]!;
            const dx = x + (bx - x) * v;
            return [
              dx * Math.cos(yaw) + (r + 0.002) * Math.sin(yaw),
              0.112 + (by - 0.112) * v,
              (r + 0.002) * Math.cos(yaw) - dx * Math.sin(yaw),
            ];
          },
          "#d2e9f2",
        );
      }
    }
  }
}

export const petPens: Record<string, FurnitureBuilder> = {};
for (const kind of ["besar", "lucu", "biasa", "alam"] as const) {
  const sizes = kind === "besar" ? [2.52, 3.15, 3.78] : [1.45, 2, 2.52];
  sizes.forEach((size, index) => {
    petPens["petpagar" + kind + (index + 1)] = (m) => {
      const side = kind === "biasa" || kind === "alam" ? size - 0.012 : size;
      mat(m, side, kind, index);
      posts(m, side, side - (kind === "besar" ? 0.052 : 0.064), kind, index);
    };
  });
}
