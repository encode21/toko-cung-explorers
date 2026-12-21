import {
  type PlantMesh,
  type Point,
  type PlantModel,
  ivory,
  radial,
  jade,
  twig,
  turn,
} from "./plant-geometry";

const rope = "#cb9b61",
  ink = "#292736";

function vine(p: PlantMesh, from: Point, length: number, step: number, phase: number) {
  const at = (i: number): Point => [
    from[0] + step * (0.54 * Math.sin(i * 0.64 + phase) + 0.13 * Math.cos(i * 1.9)),
    from[1] - i * step,
    from[2] + step * 0.24 * Math.cos(2 * i + phase),
  ];
  const count = Math.ceil(length / step);
  for (let i = 0; i < count; i++) {
    const a = at(i),
      b = at(i + 1);
    p.rod(a, b, step * 0.053, twig, step * 0.048, 4);
    const s = (i + phase) % 2 ? -1 : 1;
    const size = step * (1.04 - (0.31 * i) / count + 0.13 * Math.sin(i * 2.4 + phase));
    const angle = s * (0.5 + 0.43 * Math.sin(phase + i * 1.67));
    const vertex = (x: number, y: number, z: number): Point => [
      a[0] + (x * Math.cos(angle) - y * Math.sin(angle)) * size,
      a[1] + (y * Math.cos(angle) + x * Math.sin(angle)) * size,
      a[2] + z * size,
    ];
    const tip = vertex(0, -1.55, 0.23),
      rib = vertex(0, -0.51, 0.36);
    const green = jade[(i + phase) % 4]!;
    for (const side of [-1, 1]) {
      const lobe = vertex(side * 0.35, 0.14, 0.11),
        edge = vertex(side * 0.69, -0.33, 0.16);
      p.quad(a, lobe, edge, rib, green);
      p.tri(rib, edge, tip, green);
    }
  }
}

export const wallPlants: Record<string, PlantModel> = {
  ivyrambat: (p) => {
    p.box([0, 1.72, 0], 1.26, 0.043, 0.059, "#7b563d");
    for (const x of [-0.49, 0.49]) p.box([x, 1.705, -0.054], 0.075, 0.112, 0.11, rope);
    for (let k = 0; k < 7; k++) {
      const x = (k - 3) * 0.183;
      vine(p, [x, 1.723, 0.022], 1.17 + 0.44 * Math.cos(k * 2.4), 0.086, k);
      p.rosette([x, 1.719, 0.006], 0.122, 0.133, 8, jade, 0.29);
    }
  },
  potdindinghitam: (p) => {
    for (let i = 0; i < 7; i++) p.box([0.17 * (i - 3), 0.737, 0], 0.016, 1.474, 0.02, ink);
    for (let i = 0; i < 9; i++) p.box([0, i * 0.184, 0], 1.039, 0.019, 0.02, ink);
    for (let i = 0; i < 4; i++) {
      const x = i % 2 ? 0.238 : -0.238,
        y = 0.075 + i * 0.283;
      p.box([x, y + 0.105, 0.141], 0.324, 0.21, 0.268, ink);
      p.box([x, y + 0.206, 0.141], 0.3, 0.013, 0.244, "#704733");
      p.rosette(
        [x, y + 0.21, 0.151],
        0.184,
        0.249 + 0.163 * Math.cos(i * 4),
        17,
        i % 2 ? jade : ["#3e9880", "#80c583", "#a6dd6a"],
        i % 2 ? 0.11 : 0.237,
      );
    }
  },
  rotangantung: (p) => {
    const hook: Point = [0, 1.4, 0];
    p.rod([0, 1.4, -0.377], hook, 0.033, rope);
    p.blob(hook, 0.062, 0.064, 0.054, ivory);
    p.pot(
      [0, 0.337, 0],
      [
        [0, 0.139],
        [0.052, 0.211],
        [0.217, 0.28],
        [0.267, 0.286],
        [0.268, 0.24],
      ],
      "#d89d5c",
    );
    for (let i = 0; i < 8; i++) {
      const a = (i * turn) / 8,
        edge = radial([0, 0.625, 0], a, 0.292),
        knot = radial([0, 0.445, 0], a + 0.38, 0.255);
      if (i % 2 === 0) p.rod(hook, edge, 0.014, ivory);
      for (const s of [0, 1])
        p.rod(radial([0, 0.625, 0], a + (s * turn) / 8, 0.292), knot, 0.012, ivory);
      p.rod(knot, [0, 0.253, 0], 0.014, ivory);
      p.rod([0, 0.257, 0], radial([0, 0.043, 0], a, 0.061), 0.016, rope);
      p.blob(knot, 0.031, 0.042, 0.03, ivory);
    }
    p.blob([0, 0.254, 0], 0.063, 0.068, 0.069, ivory, true);
    p.rosette([0, 0.591, 0], 0.41, 0.389, 23, jade, 0.181);
    for (let i = 0; i < 5; i++)
      vine(p, radial([0, 0.63, 0], i * 1.26, 0.299), 0.251 + (i % 3) * 0.09, 0.072, i);
  },
  dindingpurba: (p) => {
    p.box([0, 0.583, -0.162], 0.627, 0.623, 0.133, "#dbc495");
    p.pot(
      [0, 0.222, 0],
      [
        [0, 0.091],
        [0.085, 0.161],
        [0.119, 0.128],
        [0.163, 0.128],
        [0.178, 0.212],
        [0.319, 0.296],
        [0.389, 0.321],
        [0.39, 0.272],
      ],
      "#fcebc3",
      0.81,
      12,
    );
    for (let i = 0; i < 6; i++) {
      const a = (i - 2.5) * 0.537;
      p.rod(radial([0, 0.389, 0], a, 0.126), radial([0, 0.562, 0], a, 0.237), 0.026, ivory);
    }
    p.rosette([0, 0.58, 0.041], 0.34, 0.489, 18, jade, 0.22);
    for (const s of [-1, 1]) vine(p, [s * 0.269, 0.617, 0.116], s > 0 ? 0.62 : 0.433, 0.082, s + 1);
  },
  potambalan: (p) => {
    p.box([0, 0.062, 0], 0.97, 0.089, 0.511, "#b07942");
    for (const s of [-1, 1]) {
      const tip: Point = [s * 0.261, 1.1, -0.224];
      for (const z of [-0.2, 0.2]) p.rod([s * 0.411, 0.044, z], tip, 0.011, rope);
      p.blob(tip, 0.036, 0.036, 0.036, ink, true);
    }
    p.pot(
      [0, 0.106, 0],
      [
        [0, 0.146],
        [0.261, 0.216],
        [0.266, 0.188],
      ],
      ivory,
    );
    p.rosette([0, 0.36, 0], 0.238, 0.5, 18, ["#559327", "#9cc43b", "#bbdf4b"], 0.183);
  },
};
