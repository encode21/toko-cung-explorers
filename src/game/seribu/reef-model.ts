import { FurnitureMesh } from "../home/furniture-mesh.ts";
import { SERIBU_SEA, SERIBU_DECKS, SX, seribuFloorY, shoreDistance } from "./model.ts";
export { reefGeometry } from "./reef-corals.ts";

const { sin, cos, PI } = Math;
const tau = PI * 2;
let seed = 42341;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
function nearPier(x: number, z: number, margin: number) {
  return SERIBU_DECKS.some(
    (d) => Math.abs(d.x - x) < d.width / 2 + margin && Math.abs(d.z - z) < d.depth / 2 + margin,
  );
}

// Keep the landmarks at the arrival pier and villas, then fill gaps in the
// reef shelf. Farther out, isolated bommies leave longer channels of open sand.
const sites: [number, number][] = [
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
  [-44, -50],
  [-25, -55],
  [-84, 7],
  [-106, 11],
  [-83, 46],
  [-4, -63],
];

for (let i = 0; i < 1700; i++) {
  const u = (random() - 0.5) * 280,
    z = (random() - 0.5) * 280;
  const d = shoreDistance(SX + u, z);
  if (d < 11.5 || nearPier(SX + u, z, 4.2)) continue;
  const gap = d < 31 ? 14 : d < 50 ? 21 : 30;
  if (sites.every(([a, b]) => (u - a) ** 2 + (z - b) ** 2 > gap * gap)) sites.push([u, z]);
}

export type CoralKind = "staghorn" | "plate" | "sponge" | "fan";
export type SeabedKind = CoralKind | "rock" | "grass" | "star" | "shell";
export interface ReefPiece {
  kind: SeabedKind;
  x: number;
  y: number;
  z: number;
  scale: number;
  yaw: number;
  tint: number;
}
const corals: CoralKind[] = ["staghorn", "plate", "sponge", "fan"];

function garden([u, z]: [number, number], i: number) {
  const x = SX + u,
    depth = SERIBU_SEA - seribuFloorY(x, z);
  const patches: ReefPiece[] = [],
    floor: ReefPiece[] = [];
  const heading = random() * tau,
    long = cos(heading),
    across = sin(heading);
  const width = 2.4 + random() * 2.4,
    size = 0.82 + random() * 0.37;
  const piece = (kind: SeabedKind, a: number, b: number, scale: number): ReefPiece => ({
    kind,
    x: a,
    y: seribuFloorY(a, b),
    z: b,
    scale,
    yaw: random() * tau,
    tint: random(),
  });

  // Colonies grow in uneven ridges with smaller heads on the flanks.
  const count = 8 + Math.floor(width * 1.5);
  for (let j = 0; j < 60 && patches.length < count; j++) {
    const l = j ? (2 * random() - 1) * width : 0;
    const w = j ? (random() - 0.5) * 3.9 + sin(l * 1.3) * 0.62 : 0;
    const a = x + long * l - across * w,
      b = z + across * l + long * w;
    const water = SERIBU_SEA - seribuFloorY(a, b);
    const scale = Math.min((water - 1.06) / 1.55, size * (j ? 0.56 + random() * 0.5 : 1.26));
    if (
      water < 2.4 ||
      nearPier(a, b, 1.45) ||
      patches.some((p) => Math.hypot(a - p.x, b - p.z) < (scale + p.scale) * 0.66)
    )
      continue;
    const type = (i + (j === 0 || random() < 0.28 ? 0 : patches.length)) % corals.length;
    patches.push(piece(corals[type]!, a, b, scale));
  }

  for (let j = 0; j < 36; j++) {
    const angle = random() * tau,
      radius = 1.4 + random() * 5.7;
    const a = x + sin(angle) * radius,
      b = z + cos(angle) * radius;
    if (nearPier(a, b, 0.9) || seribuFloorY(a, b) > SERIBU_SEA - 1.55) continue;
    if (patches.some((p) => Math.hypot(p.x - a, p.z - b) < p.scale * 0.88)) continue;
    const kind = j < 4 ? (j % 2 ? "shell" : "star") : j % 3 ? "grass" : "rock";
    const scale = kind === "rock" ? 0.33 + random() * 0.72 : 0.72 + random() * 0.72;
    if (floor.some((p) => Math.hypot(p.x - a, p.z - b) < 0.26 * (p.scale + scale))) continue;
    floor.push(piece(kind, a, b, scale));
  }
  // A few isolated rocks form tall outcrops. Keep the open sand around
  // starfish, the pier and the route of swimmers clear.
  let outcrops = 0;
  for (const p of floor) {
    if (outcrops >= 3 || p.kind !== "rock" || nearPier(p.x, p.z, 2.6)) continue;
    const scale = 2.1 + 1.45 * p.tint;
    if (p.y + 0.4 * scale > SERIBU_SEA - 1) continue;
    if (patches.some((c) => Math.hypot(c.x - p.x, c.z - p.z) < 0.39 * scale + 0.58 * c.scale))
      continue;
    if (
      floor.some((c) => c !== p && Math.hypot(c.x - p.x, c.z - p.z) < 0.52 * scale + 0.22 * c.scale)
    )
      continue;
    p.scale = scale;
    outcrops++;
  }
  return { x, z, phase: random() * tau, depth, patches, floor };
}

export const REEFS = sites.map(garden);
type Garden = (typeof REEFS)[number];

// Different shoals follow offset ellipses. Orient the nose along the tangent
// and stagger the shoal in depth so the fish never form a rigid ring.
export function reefFishPose(site: Garden, fish: number, time: number) {
  const phase = site.phase + fish * 2.4;
  const a = site.phase + time * (0.35 + 0.06 * cos(site.phase)) - fish * 0.29;
  const width = 3.32 + 0.53 * cos(phase),
    length = 2.23 + 0.6 * sin(phase);
  return {
    x: site.x + sin(a) * width,
    y: SERIBU_SEA - site.depth + 2.14 + 0.23 * sin(phase + a * 2) + 0.11 * cos(phase),
    z: site.z + cos(a) * length,
    yaw: Math.atan2(sin(a) * length, cos(a) * width) + 0.06 * sin(time * 5 + phase),
  };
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
