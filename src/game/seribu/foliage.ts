import type { OutdoorPart } from "../world/OutdoorBatch";
import {
  DECK_Y,
  lagoonDistance,
  PATHS,
  SERIBU_DECKS,
  seribuFloorY,
  shoreDistance,
  SX,
} from "./model";

export const trunks: OutdoorPart[] = [],
  fruit: OutdoorPart[] = [],
  crowns: OutdoorPart[] = [],
  reef: OutdoorPart[] = [];
export const trees: [number, number][] = [];
let seed = 1248;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
function leaves(x: number, y: number, z: number, length: number, low = false) {
  const angle = random() * 6.28;
  for (let j = 0; j < (low ? 7 : 12); j++) {
    const a = angle + j * 2.4;
    const l = length * (0.82 + random() * 0.3);
    const high = j % 3 === 1;
    crowns.push({
      p: [x, y, z],
      s: [l, low ? l * 2.4 : high ? l * 1.7 : l * 0.81, l * (high ? 0.76 : 1)],
      ry: a,
      color: low
        ? ["#135533", "#288747", "#80b444"][j % 3]!
        : ["#1f834d", "#8cbe38", "#45a34b"][j % 3]!,
    });
  }
}
function palm(x: number, z: number) {
  const height = 4.1 + random() * 3.5;
  const tilt = (random() - 0.5) * 2.6;
  trees.push([x, z]);
  for (let j = 0; j < 8; j++) {
    const f = (j + 0.5) / 8,
      r = 0.55 - 0.23 * f;
    trunks.push({
      p: [x + tilt * f * f, height * f, z],
      s: [r, height / 8 + 0.16, r],
      rz: -Math.atan((2 * f * tilt) / height),
      color: j % 2 ? "#944f36" : "#ae6948",
    });
  }
  leaves(x + tilt, height, z, 2.65 + height * 0.12);
  for (let j = 0; j < 4; j++)
    fruit.push({
      p: [
        x + tilt + 0.31 * Math.cos(j * 1.6),
        height - 0.18 - random() * 0.21,
        z + 0.3 * Math.sin(j * 1.6),
      ],
      s: [0.42, 0.55, 0.45],
      color: j % 2 ? "#af7326" : "#b69638",
    });
}
function nearWalk(x: number, z: number) {
  return PATHS.some((path) =>
    path.some(([a, b], i) => {
      if (!i) return false;
      const [u, v] = path[i - 1]!,
        dx = a - u,
        dz = b - v;
      const t = Math.max(0, Math.min(1, ((x - u) * dx + (z - v) * dz) / (dx * dx + dz * dz)));
      return Math.hypot(x - u - t * dx, z - v - t * dz) < 3.35;
    }),
  );
}
function clear(x: number, z: number, spacing = 4.8) {
  return (
    shoreDistance(x + SX, z) < -5.8 &&
    lagoonDistance(x + SX, z) > 5 &&
    !nearWalk(x, z) &&
    !SERIBU_DECKS.some(
      (d) => Math.abs(d.x - x - SX) < d.width / 2 + 2 && Math.abs(d.z - z) < d.depth / 2 + 2,
    ) &&
    !(Math.abs(x - 5) < 14 && Math.abs(z - 12) < 15) &&
    !(Math.abs(x + 27) < 8 && Math.abs(z - 42) < 7) &&
    !(Math.abs(x + 40) < 6 && Math.abs(z - 3.5) < 7) &&
    trees.every(([a, b]) => Math.hypot(a - x, b - z) > spacing)
  );
}
for (const [x, z] of [
  [4, -34],
  [8, -43],
  [19, -48],
  [30, -50],
  [-62, 28],
  [-62, 18],
  [-36, 43],
  [-17, 43],
] as const)
  palm(x, z);
for (let i = 0; i < 1900 && trees.length < 92; i++) {
  const x = random() * 128 - 73,
    z = random() * 118 - 60;
  if (clear(x, z)) palm(x, z);
}
for (let i = 0; i < 680; i++) {
  const x = random() * 128 - 73,
    z = random() * 118 - 60;
  if (clear(x, z, 0.65)) leaves(x, 0, z, 0.9 + random() * 0.96, true);
}
// Scattered shoals below the clear water, away from the swimming beaches.
for (let i = 0; i < 185; i++) {
  const x = random() * 212 - 117,
    z = random() * 198 - 115;
  const coast = shoreDistance(SX + x, z);
  if (coast < 12 || coast > 40) continue;
  for (let j = 0; j < 7; j++) {
    const a = x + random() * 5,
      b = z + random() * 4;
    const y = seribuFloorY(SX + a, b) - DECK_Y;
    if (y > -4.35) continue;
    reef.push({
      p: [a, y + 0.08, b],
      s: [1 + random() * 2, 0.52 + random() * 0.72, 1 + random() * 1.6],
      ry: random() * 6,
      color: ["#33656b", "#348178", "#2c586c", "#695d82"][j % 4]!,
    });
    if (j === 0) leaves(a, y + 0.31, b, 0.81, true);
  }
}
