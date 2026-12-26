import type { FurnitureMesh, Point } from "./furniture-mesh.ts";

const white = "#fffdf5";
const aqua = "#55cfec";
const tau = Math.PI * 2;
type Profile = [height: number, radiusX: number, radiusZ: number, color: string, dip?: number];

// Walk from the base up over the rolled rim and back down to the waterline.
// The same samples on every course keep the cutouts and stripes aligned.
function tub(m: FurnitureMesh, profile: Profile[], corner: number, notch?: (x: number) => number) {
  const n = corner === 1 ? 32 : 64;
  const loop = Array.from({ length: n }, (_, i) => {
    if (corner === 1) return [Math.sin((tau * i) / n), Math.cos((tau * i) / n)] as const;
    const k = i % 16;
    const side = 1 - corner;
    const a = ((k - 12) * Math.PI) / 8;
    let x = k <= 12 ? (k / 6 - 1) * side : side + corner * Math.sin(a);
    let z = k <= 12 ? 1 : side + corner * Math.cos(a);
    for (let j = 0; j < Math.floor(i / 16); j++) [x, z] = [z, -x];
    return [x, z] as const;
  });
  const point = (i: number, edge: Profile): Point => {
    const [x, z] = loop[i % n]!;
    const [y, w, d, , dip = 0] = edge;
    return [w * x, y - (dip && notch ? dip * notch(Math.abs(x)) : 0), d * z];
  };
  const first = profile[0]!;
  const last = profile[profile.length - 1]!;
  const layers: Profile[] = [[first[0], 0, 0, first[3]], ...profile, [last[0], 0, 0, last[3]]];
  for (let j = 1; j < layers.length; j++) {
    const end = layers[j]!;
    m.surface(n, 1, (u, v) => point(Math.round(u * n), v ? end : layers[j - 1]!), end[3]);
  }
  const y = last[0] + 0.002;
  const w = last[1],
    d = last[2];
  for (const s of [-1, 1]) {
    m.tube(
      [
        [-0.67 * w * s, y, -0.32 * d * s],
        [-0.58 * w * s, y, -0.4 * d * s],
        [-0.41 * w * s, y, -0.43 * d * s],
      ],
      0.009,
      "#bcf3fc",
    );
    m.oval(-0.3 * w * s, y, -0.44 * d * s, 0.034, 0.005, 0.019, "#e4fafc", undefined, 6);
  }
}

function clawFoot(m: FurnitureMesh) {
  tub(
    m,
    [
      [0.107, 0.722, 0.326, "#e3d9cf"],
      [0.135, 0.75, 0.36, "#f1e8e1"],
      [0.201, 0.79, 0.402, "#fff9f1"],
      [0.48, 0.894, 0.499, white],
      [0.489, 0.923, 0.525, "#e4dacf"],
      [0.519, 0.925, 0.525, white],
      [0.534, 0.907, 0.509, white],
      [0.534, 0.845, 0.448, white],
      [0.516, 0.832, 0.438, "#f7f1e8"],
      [0.369, 0.784, 0.393, "#ece6da"],
      [0.369, 0.778, 0.387, "#9adbe7"],
      [0.369, 0.758, 0.367, "#89c7db"],
    ],
    0.33,
  );
  for (const x of [-0.67, 0.67])
    for (const z of [-0.304, 0.304]) {
      m.oval(x, 0.104, z, 0.092, 0.091, 0.094, white);
      m.rod([x, 0.09, z], [x * 1.035, 0.025, z * 1.05], 0.039, "#e8dad1");
      m.disc(x * 1.035, 0.015, z * 1.05, 0.062, 0.03, 0.062, white, 10);
    }
}

function paw(
  m: FurnitureMesh,
  x: number,
  y: number,
  z: number,
  size: number,
  c: string,
  tilt: number,
  slope = 0,
) {
  const pad = (a: number, b: number, w: number, h: number) => {
    const t = (a * Math.sin(tilt) + b * Math.cos(tilt)) * size;
    m.oval(
      x + (a * Math.cos(tilt) - b * Math.sin(tilt)) * size,
      y + t,
      z + slope * t,
      w * size,
      h * size,
      0.012,
      c,
      [Math.atan(slope), 0, tilt],
    );
  };
  pad(0, -0.12, 0.64, 0.44);
  for (const s of [-1, 1]) {
    pad(0.14 * s, 0.29, 0.2, 0.265);
    pad(0.38 * s, 0.135, 0.18, 0.238);
  }
}
function notched(m: FurnitureMesh, jelly: boolean) {
  const shell = jelly ? "#e4b792" : "#f7fbfd";
  const rim = jelly ? "#ffdab1" : white;
  const stripe = jelly ? shell : "#364f76";
  tub(
    m,
    [
      [0, 0.456, 0.279, shell],
      [0.03, 0.477, 0.291, shell],
      [0.155, 0.507, 0.321, stripe],
      [0.238, 0.529, 0.341, shell],
      [0.31, 0.55, 0.36, stripe, 0.104],
      [0.313, 0.572, 0.377, rim, 0.104],
      [0.352, 0.573, 0.379, rim, 0.104],
      [0.363, 0.563, 0.371, rim, 0.104],
      [0.363, 0.522, 0.327, rim, 0.104],
      [0.35, 0.515, 0.323, shell, 0.104],
      [0.176, 0.467, 0.282, shell],
      [0.176, 0.457, 0.272, "#85e7fb"],
      [0.176, 0.446, 0.261, aqua],
    ],
    0.245,
    (x) => Math.min(1, Math.max(0, (0.45 - x) / 0.164)),
  );
  if (jelly) {
    paw(m, 0.298, 0.115, 0.314, 0.202, "#58372e", 0.43, 0.235);
    paw(m, 0.377, 0.249, 0.346, 0.105, "#58372e", -0.38, 0.235);
  }
}
function spa(m: FurnitureMesh, mint: boolean) {
  const shell = mint ? "#52e8d6" : "#ff586a";
  const base = mint ? "#36c3be" : "#dc4459";
  const dip = (x: number) => Math.sqrt(Math.max(0, 1 - (x / 0.716) ** 2));
  tub(
    m,
    [
      [0, 0.38, 0.332, base],
      [0.034, 0.39, 0.343, base],
      [0.05, 0.434, 0.38, base],
      [0.105, 0.462, 0.414, shell],
      [0.194, 0.497, 0.451, shell, 0.046],
      [0.313, 0.53, 0.486, shell, 0.142],
      [0.402, 0.552, 0.5, shell, 0.214],
      [0.45, 0.553, 0.501, white, 0.214],
      [0.461, 0.538, 0.485, white, 0.214],
      [0.461, 0.456, 0.414, white, 0.214],
      [0.444, 0.448, 0.404, "#e3f0f2", 0.214],
      [0.2, 0.396, 0.357, "#ecf9fc"],
      [0.2, 0.377, 0.342, "#9ceaf7"],
      [0.2, 0.366, 0.333, "#56ccec"],
    ],
    0.21,
    dip,
  );
  for (const sign of [-1, 1]) {
    m.glass.surface(
      12,
      1,
      (u, v) => {
        const x = (u * 2 - 1) * 0.716;
        return [0.496 * x, 0.455 - (1 - v) * (0.012 + 0.214 * dip(x)), sign * 0.447];
      },
      mint ? "#8ccdfa" : "#92fdde",
    );
  }
  // Hot/cold controls, spray outlets and a curved tap mounted on the left ledge.
  const steel = "#70818e";
  for (const z of [-0.071, 0.032, 0.135]) {
    m.disc(-0.497, 0.467, z, 0.069, 0.014, 0.069, "#cedfe3", 10);
    m.disc(-0.497, 0.481, z, 0.045, 0.022, 0.045, steel, 10);
  }
  for (const z of [-0.077, 0.118]) m.rod([-0.446, 0.35, z], [-0.411, 0.35, z], 0.052, steel, 10);
  m.tube(
    [
      [-0.495, 0.46, -0.2],
      [-0.495, 0.569, -0.2],
      [-0.473, 0.594, -0.2],
      [-0.418, 0.594, -0.2],
      [-0.392, 0.576, -0.2],
      [-0.392, 0.547, -0.2],
    ],
    0.035,
    "#475765",
    8,
  );
  m.disc(-0.392, 0.544, -0.2, 0.054, 0.032, 0.054, steel, 10);
}
function roundPool(m: FurnitureMesh, mint: boolean) {
  const outer = mint ? "#53e1df" : "#fff8f6";
  tub(
    m,
    [
      [0, 0.43, 0.43, outer],
      [0.012, 0.445, 0.445, outer],
      [0.227, 0.445, 0.445, outer],
      [0.235, 0.438, 0.438, outer],
      [0.24, 0.426, 0.426, "#327f87"],
      [0.232, 0.409, 0.409, "#25717d"],
      [0.091, 0.409, 0.409, "#20636e"],
      [0.091, 0.39, 0.39, "#65d4e1"],
      [0.091, 0.38, 0.38, "#36b6d3"],
    ],
    1,
  );
  for (let i = 0; i < 16; i++) {
    const x = 0.444 * Math.sin((tau * i) / 16),
      z = 0.444 * Math.cos((tau * i) / 16);
    m.rod([x, 0.013, z], [x, 0.227, z], 0.013, mint ? "#39bcbb" : "#cecad9", 6);
  }
}
function foldable(m: FurnitureMesh) {
  const pink = "#fa65aa";
  tub(
    m,
    [
      [0.144, 0.45, 0.288, pink],
      [0.17, 0.461, 0.3, pink],
      [0.363, 0.491, 0.334, white],
      [0.375, 0.531, 0.369, "#e7dbd0"],
      [0.442, 0.531, 0.369, white],
      [0.456, 0.517, 0.354, white],
      [0.456, 0.464, 0.301, white],
      [0.298, 0.435, 0.269, "#fff6e8"],
      [0.298, 0.425, 0.259, "#9aebed"],
      [0.298, 0.412, 0.246, aqua],
    ],
    0.21,
  );
  for (const s of [-1, 1]) {
    m.box(0.498 * s, 0.416, 0, 0.09, 0.094, 0.391, pink, 0.022);
    m.rod([0.56 * s, 0.02, 0.277], [0.56 * s, 0.02, -0.277], 0.04, pink);
    for (const end of [-1, 1]) {
      const p = (x: number, y: number, z: number): Point => [x * s, y, z * end];
      m.tube(
        [
          p(0.447, 0.29, 0.27),
          p(0.504, 0.254, 0.306),
          p(0.53, 0.166, 0.306),
          p(0.56, 0.056, 0.306),
          p(0.556, 0.029, 0.3),
          p(0.56, 0.02, 0.274),
        ],
        0.04,
        pink,
        8,
      );
      m.rod(p(0.516, 0.22, 0.306), p(0.547, 0.103, 0.306), 0.047, white);
    }
  }
  // Fold a small printed towel around the front lip.
  const lemon = "#ffdc41";
  m.box(0.22, 0.336, 0.379, 0.23, 0.28, 0.024, lemon, 0.009);
  m.box(0.22, 0.465, 0.33, 0.23, 0.028, 0.122, lemon, 0.012);
  m.box(0.22, 0.398, 0.276, 0.23, 0.133, 0.024, lemon, 0.01);
  m.box(0.22, 0.236, 0.391, 0.229, 0.022, 0.006, "#ed8a42");
  paw(m, 0.22, 0.34, 0.393, 0.111, "#bc5f32", 0.13);
}
function duck(m: FurnitureMesh) {
  const yellow = "#ffdf28";
  tub(
    m,
    [
      [0, 0.305, 0.408, "#ffac26"],
      [0.027, 0.336, 0.452, "#ffb724"],
      [0.071, 0.367, 0.477, yellow],
      [0.153, 0.364, 0.479, yellow],
      [0.201, 0.345, 0.455, yellow],
      [0.214, 0.321, 0.428, "#fff151"],
      [0.195, 0.298, 0.403, yellow],
      [0.149, 0.298, 0.403, "#ffd137"],
      [0.149, 0.288, 0.393, "#a0f1fc"],
      [0.149, 0.278, 0.377, aqua],
    ],
    1,
  );
  for (const s of [-1, 1]) {
    m.oval(0.412 * s, 0.092, 0, 0.25, 0.064, 0.188, yellow, [0, 0.255 * s, 0.113 * s], 12);
    m.oval(0.062 * s, 0.134, 0.47, 0.034, 0.035, 0.026, "#452923");
  }
  m.oval(0, 0.068, 0.476, 0.182, 0.055, 0.093, "#ff8d27");
  m.oval(0, 0.084, 0.475, 0.19, 0.046, 0.107, "#ffaf2f");
}

export const petTubs: Record<string, (m: FurnitureMesh) => void> = {
  petbakbesar: clawFoot,
  petbakgaris: (m) => notched(m, false),
  petbakjelly: (m) => notched(m, true),
  petbakmerah: (m) => spa(m, false),
  petbakbiru: (m) => spa(m, true),
  petbakputih: (m) => roundPool(m, false),
  petbakmint: (m) => roundPool(m, true),
  petbakpink: foldable,
  petbakbebek: duck,
  petbakkeramik: (m) =>
    tub(
      m,
      [
        [0, 0.517, 0.335, "#f6ece2"],
        [0.029, 0.518, 0.335, white],
        [0.044, 0.483, 0.302, "#eee2d8"],
        [0.237, 0.521, 0.337, white],
        [0.251, 0.55, 0.365, "#ede5d8"],
        [0.286, 0.55, 0.365, white],
        [0.29, 0.54, 0.355, white],
        [0.29, 0.477, 0.291, white],
        [0.125, 0.446, 0.265, "#f5efe7"],
        [0.125, 0.436, 0.255, "#92e5f9"],
        [0.125, 0.427, 0.244, aqua],
      ],
      0.066,
    ),
};
