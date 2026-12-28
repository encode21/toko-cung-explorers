import { FurnitureMesh, type Point } from "../home/furniture-mesh.ts";
import { SERIBU_SEA, SX, seribuFloorY } from "./model.ts";

const { sin, cos, PI } = Math;

// Small gardens around the arrival pier, outer beaches, villas and northern islet.
// These use world coordinates like the ocean, without the scenery deck's Y offset.
const sites = [
  [-18, -46],
  [-53, -49],
  [-54, -63],
  [-38, -74],
  [-31, -26],
  [-62, -13],
  [-79, -3],
  [-90, 17],
  [-87, 35],
  [-59, 64],
  [-27, 71],
  [1, 65],
  [40, 56],
  [60, 26],
  [71, -9],
  [55, -56],
  [46, -71],
  [30, -84],
  [24, -103],
  [-26, -83],
  [-61, -105],
  [-14, -127],
] as const;
export const REEFS = sites.map(([u, z], i) => {
  const x = SX + u;
  const patches = Array.from({ length: 6 }, (_, j) => {
    const angle = i * 0.66 + j * 2.4;
    const r = j === 0 ? 0 : 0.95 + j * 0.32;
    const a = x + sin(angle) * r;
    const b = z + cos(angle) * r;
    const y = seribuFloorY(a, b);
    const scale = j === 0 ? 1.13 : 0.78 + 0.22 * cos(3 * angle);
    return { x: a, z: b, y, scale, yaw: angle * 1.85 };
  }).filter(({ y }) => SERIBU_SEA - y >= 2.4);
  return { x, z, patches, phase: i * 2.4, depth: SERIBU_SEA - seribuFloorY(x, z) };
});
type Garden = (typeof REEFS)[number];

// The front of the fish is +X. Vary phase, radius and elevation to stagger turns.
export function reefFishPose(site: Garden, fish: number, time: number) {
  const a = site.phase + time * (0.39 + 0.06 * cos(site.phase)) - fish * 0.33;
  const r = 2.72 + 0.24 * sin(2 * a) + (fish % 2 ? -0.28 : 0.28);
  return {
    x: site.x + sin(a) * r,
    y: SERIBU_SEA - site.depth + 2.23 + 0.17 * sin(fish * 4 + a * 2),
    z: site.z + cos(a) * r,
    yaw: a + 0.07 * sin(5 * time + fish),
  };
}

// One low-poly cluster per instance. Bury the rocks in the slope and root the
// branches in their crowns, keeping every patch independent of adjacent heights.
export function reefGeometry() {
  const m = new FurnitureMesh();
  m.oval(0, 0, 0, 1.95, 0.79, 1.48, "#466787", undefined, 7);
  m.oval(-0.62, 0, 0.27, 0.81, 0.55, 0.76, "#588891", undefined, 6);
  m.oval(0.55, 0, 0.31, 0.75, 0.62, 0.64, "#40748a", undefined, 6);
  // Forked staghorn fan with pale tips.
  const stem: Point = [-0.12, 0.22, 0];
  for (let i = -2; i <= 2; i++) {
    const x = -0.14 + i * 0.247;
    const z = sin(i * 1.8) * 0.18;
    const y = 0.94 - 0.076 * i * i;
    const joint: Point = [x, y - 0.13, z];
    m.rod(stem, joint, 0.12, "#cf355c", 5);
    for (const s of [-1, 1]) {
      const fork: Point = [x + 0.066 * s, y + 0.035 * s, z + 0.061 * s];
      const tip: Point = [fork[0] + i * 0.036, y + 0.18 + 0.083 * cos(i + s), fork[2]];
      m.rod(joint, fork, 0.083, "#ff5c64", 5);
      m.rod(fork, tip, 0.068, "#ff8867", 5);
      m.oval(...tip, 0.072, 0.11, 0.072, "#ffe1ad", undefined, 5);
    }
  }
  // Overlapping table corals along one face.
  m.rod([0.54, 0.08, 0], [0.54, 0.53, 0], 0.13, "#cb642d", 6);
  for (let i = 0; i < 4; i++) {
    const a = 0.24 + i * 1.45;
    const x = 0.54 + cos(a) * 0.21,
      y = 0.24 + i * 0.096,
      z = sin(a) * 0.21;
    m.oval(x, y, z, 0.7, 0.095, 0.58, "#ffce58", undefined, 8);
    m.oval(x, y + 0.025, z, 0.57, 0.097, 0.45, "#ff883b", undefined, 7);
  }
  // Folded seagrass ribbons bend away from their shared root.
  for (let j = 0; j < 10; j++) {
    const a = j * 2.4,
      h = 0.69 + 0.2 * sin(j * 3);
    m.surface(
      1,
      5,
      (u, v) => {
        const w = (u - 0.5) * 0.13 * (1 - v ** 3);
        const bend = v * (0.31 + 0.1 * sin(a + 6 * v));
        return [-0.61 + cos(a) * bend + sin(a) * w, h * v, -0.26 + sin(a) * bend - cos(a) * w];
      },
      j % 2 ? "#19b991" : "#8be35e",
    );
  }
  return m.finish();
}

// Broad body, dark bars, forked tail and paired eyes. Colour varies per school.
export function reefFishGeometry() {
  const m = new FurnitureMesh();
  const rings = [
    [-0.17, 0.019],
    [-0.093, 0.083],
    [-0.058, 0.103],
    [0.035, 0.104],
    [0.069, 0.087],
    [0.125, 0.058],
    [0.18, 0],
  ] as const;
  for (let i = 1; i < rings.length; i++) {
    const [x0, r0] = rings[i - 1]!,
      [x1, r1] = rings[i]!;
    m.surface(
      8,
      1,
      (u, v) => {
        const r = v ? r1 : r0;
        return [v ? x1 : x0, r * sin(u * 2 * PI), 0.49 * r * cos(u * 2 * PI)];
      },
      i === 2 || i === 4 ? "#273858" : "#fffbea",
    );
  }
  m.surface(
    1,
    4,
    (u, v) => [u ? -0.146 : -0.22 - 0.09 * Math.abs(v - 0.5), (v - 0.5) * (u ? 0.031 : 0.17), 0],
    "#ffdb79",
  );
  for (const side of [-1, 1]) {
    m.oval(0.114, 0.017, side * 0.032, 0.032, 0.032, 0.015, "#081529", undefined, 5);
    m.surface(
      1,
      1,
      (u, v) => [0.013 - 0.09 * u, side * (0.083 + v * (0.054 - 0.044 * u)), 0],
      "#ffdc6e",
    );
  }
  return m.finish();
}
