import { FurnitureMesh, type Point } from "../home/furniture-mesh.ts";
import type { CoralKind } from "./reef-model.ts";

const { sin, cos, PI } = Math;
const tau = 2 * PI;

// Asymmetric limestone ledges with a broad buried foot and a weathered top.
function rock(m: FurnitureMesh, x: number, z: number, w: number, h: number, colour: string) {
  m.surface(
    9,
    4,
    (u, v) => {
      const a = tau * u;
      const r =
        [0.76, 1, 0.93, 0.68, 0.016][4 * v]! *
        (1 + 0.13 * sin(3 * a + 4 * x) + 0.09 * cos(5 * a + 3 * z));
      return [
        x + w * (cos(a) * r + 0.18 * v),
        h * ((v - 0.28) * 1.38 + 0.1 * r * sin(3 * a + z + v)),
        z + 0.77 * w * sin(a) * r,
      ];
    },
    colour,
  );
}

function outcrop(m: FurnitureMesh) {
  rock(m, 0, 0, 0.84, 0.52, "#618383");
  rock(m, -0.57, 0.3, 0.47, 0.32, "#527583");
  rock(m, 0.48, 0.34, 0.44, 0.31, "#819689");
  rock(m, -0.28, -0.55, 0.44, 0.35, "#668581");
}

// Tapered, slightly bent arms. Pale growing tips belong to the same continuous branch.
function sprig(
  m: FurnitureMesh,
  start: Point,
  end: Point,
  width: number,
  colour: string,
  tip = false,
) {
  const dx = end[0] - start[0],
    dy = end[1] - start[1],
    dz = end[2] - start[2];
  const axis = Math.atan2(dz, dx),
    lean = Math.atan2(Math.hypot(dx, dz), dy);
  const ring = (u: number, t: number, scale: number): Point => {
    const r = width * scale;
    const a = r * cos(u * tau),
      b = r * sin(u * tau);
    return [
      start[0] + dx * t + a * cos(lean) * cos(axis) - b * sin(axis),
      start[1] + dy * t - a * sin(lean),
      start[2] + dz * t + a * cos(lean) * sin(axis) + b * cos(axis),
    ];
  };
  if (tip) {
    m.surface(5, 2, (u, v) => ring(u, [0, 0.7, 0.89][v * 2]!, [1, 0.73, 0.53][v * 2]!), colour);
    m.surface(5, 1, (u, v) => ring(u, 0.89 + 0.11 * v, 0.53 - 0.48 * v), "#ffe6bd");
  } else m.surface(5, 1, (u, v) => ring(u, v, 1 - v * 0.35), colour);
}

function staghorn(m: FurnitureMesh) {
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4,
      r = 0.14 + 0.062 * i;
    const crown: Point = [r * cos(a), 0.95 - 0.34 * r + 0.09 * sin(a * 4), r * sin(a)];
    const joint: Point = [crown[0] * 0.8, 0.62, crown[2] * 0.8];
    sprig(m, [0.04, 0.32, 0], joint, 0.097, "#b5344e");
    sprig(m, joint, crown, 0.068, "#e45356");
    for (let j = -1; j <= 1; j++) {
      const b = a + j * 1.8;
      const elbow: Point = [crown[0] + 0.16 * cos(b), crown[1] + 0.085, crown[2] + 0.16 * sin(b)];
      const h = 0.12 + 0.12 * (1 + cos(5 * i + j * 4));
      sprig(m, crown, elbow, 0.047, "#fa6859");
      sprig(
        m,
        elbow,
        [elbow[0] + 0.072 * cos(b), elbow[1] + h, elbow[2] + 0.072 * sin(b)],
        0.037,
        "#ff906e",
        true,
      );
    }
  }
}

// Thin, overlapping plates with rippled rims, a darker underside and a shallow cup.
function plates(m: FurnitureMesh) {
  rock(m, -0.04, 0.02, 0.48, 0.9, "#5a7470");
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4,
      reach = i === 5 ? 0.12 : 0.48;
    const r = 0.4 + 0.13 * cos(4 * i),
      h = 0.38 + i * 0.14;
    sprig(
      m,
      [0, Math.max(0.22, h - 0.37), 0],
      [cos(a) * reach, h - 0.036, sin(a) * reach],
      0.091,
      "#b3633b",
    );
    const profile = (angle: number, t: number, raise: number): Point => {
      const b = angle * tau;
      const radius = r * t * (1 + 0.12 * sin(3 * b + a) + 0.07 * cos(7 * b));
      return [
        cos(a) * reach + cos(b) * radius,
        h + raise + 0.13 * t * t + 0.038 * t * sin(b * 4 + a) + 0.09 * t * cos(b - a),
        sin(a) * reach + sin(b) * radius * 0.86,
      ];
    };
    m.surface(16, 2, (u, v) => profile(u, 0.035 + v * 0.87, 0), i % 2 ? "#ef9440" : "#e76c43");
    m.surface(16, 1, (u, v) => profile(u, 0.905 + 0.095 * v, 0.038 * v), "#ffe2a2");
    m.surface(16, 2, (u, v) => profile(u, 1 - 0.96 * v, 0.038 - 0.13 * Math.sqrt(v)), "#ab5140");
  }
}

function sponges(m: FurnitureMesh) {
  // The dark recessed mouth and the lighter rolled lip read from above as well as from a dive.
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4,
      h = 0.99 - i * 0.082 + 0.06 * sin(i * 4),
      width = 0.91 + 0.14 * cos(a);
    const point = (u: number, t: number, r: number): Point => {
      const f = 0.068 * i + (0.14 + 0.075 * sin(a)) * t * t;
      r *= width * (1 + 0.06 * sin(5 * tau * u + a));
      return [
        f * cos(a) + cos(u * tau) * r,
        0.24 + h * t + t * (0.012 * sin(3 * tau * u + a) + 0.025 * cos(tau * u - a)),
        f * sin(a) + sin(u * tau) * r,
      ];
    };
    m.surface(
      9,
      3,
      (u, v) => point(u, 0.93 * v, 0.09 + 0.051 * v * v),
      i % 2 ? "#8154c2" : "#ad62c8",
    );
    m.surface(9, 2, (u, v) => point(u, 0.93 + 0.06 * sin(v * PI), 0.141 - 0.048 * v), "#f0acf1");
    m.surface(9, 2, (u, v) => point(u, 0.93 - 0.33 * v, 0.093 - 0.09 * v), "#4d286c");
  }
  // Small clumps of encrusting polyps grow on one face of the stone.
  for (let i = 0; i < 9; i++) {
    const a = 0.36 * i + (i < 6 ? 0 : 1.84);
    const size = 0.13 + 0.055 * cos(i * 4);
    m.oval(
      0.12 + 0.5 * cos(a),
      0.35 + 0.04 * sin(3 * a),
      0.42 * sin(a),
      size,
      size * 1.3,
      size,
      i % 2 ? "#ef963f" : "#ffc46c",
      undefined,
      5,
    );
  }
}

function fan(m: FurnitureMesh) {
  // Broad gorgonian with a curved plane of secondary branches and diverging tips.
  const vertex = (a: number, r: number): Point => [
    sin(a) * r,
    0.4 + cos(a) * r,
    0.23 * sin(2 * a) * r + 0.09 * r * r,
  ];
  for (let i = -4; i <= 4; i++) {
    const a = 0.32 * i,
      r = 0.72 + 0.1 * cos(i * 3);
    const joint = vertex(a * 0.85, 0.44);
    sprig(m, [0, 0.26, 0], joint, 0.058, "#9c3556");
    sprig(m, joint, vertex(a, r), 0.034, "#df5074");
    for (let j = -1; j <= 1; j++) {
      const split = vertex(a + 0.095 * j, r + 0.094);
      sprig(m, vertex(a, r * 0.91), split, 0.022, "#ed6981");
      for (const s of [-1, 1])
        sprig(
          m,
          split,
          vertex(a + 0.095 * j + 0.042 * s, r + 0.22 + 0.044 * cos(i + j)),
          0.014,
          "#ff9298",
        );
    }
  }
}

export function reefGeometry(kind: CoralKind | "rock" = "staghorn") {
  const m = new FurnitureMesh();
  if (kind === "rock") {
    rock(m, 0, 0, 0.47, 0.29, "#6f9892");
    rock(m, 0.43, 0.16, 0.24, 0.16, "#719389");
    rock(m, -0.37, 0.22, 0.19, 0.11, "#8c9e8d");
  } else {
    outcrop(m);
    ({ staghorn, plate: plates, sponge: sponges, fan })[kind](m);
  }
  const mesh = m.finish(),
    pos = mesh.getAttribute("position"),
    rgb = mesh.getAttribute("color");
  // Ambient occlusion in the crevices.
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    const l = Math.max(
      0.16,
      Math.min(1, 0.37 + 1.04 * y + 0.087 * cos(x * 17 + z * 7) * sin(z * 15)),
    );
    rgb.setXYZ(i, rgb.getX(i) * l, rgb.getY(i) * l, rgb.getZ(i) * l);
  }
  return mesh;
}
