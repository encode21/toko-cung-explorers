import { VEHICLE_DEFINITIONS } from "../vehicles/definitions.ts";
import type { RidePose } from "../vehicles/model";
import { mountainBoulderGeometry } from "../mountain/MountainMaterials.ts";
import { elevation, nearRoad, pavedFrom, routes, terrain } from "./model.ts";
import { atStop, bump, path, rocks, vergeStones } from "./track.ts";

// Keep the craggy outline, but bury enough of each stone for a 92 cm tyre to climb it.
function rock(x: number, z: number, width: number, yaw: number, roadside = false) {
  const height = Math.min(0.94, width * (roadside ? 0.6 : 0.75));
  return { x, z, width, height, yaw, lift: roadside ? 0 : Math.min(width * 0.12, 0.07) };
}
type Rock = ReturnType<typeof rock>;
export const rideRocks = rocks.map(([x, z, width], i) => rock(x, z, width, i * 2.4));
rideRocks.push(...vergeStones.map(([x, z, width], i) => rock(x, z, width, i * 1.7, true)));

// Give the scattered volcanic rocks the same contacts as the signed sections.
let seed = 451;
const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
for (const road of [path, routes.cemoro.slice(0, pavedFrom.cemoro)]) {
  for (let i = 0; i < road.length - 1; i += 2) {
    const [x, z] = road[i]!,
      [a, b] = road[i + 1]!;
    if (z >= -2500) continue;
    const yaw = Math.atan2(a - x, b - z);
    for (const side of [-1, 1]) {
      const offset = side * (17 + random() * 60);
      const u = x + offset * Math.cos(yaw),
        v = z - offset * Math.sin(yaw) + random() * 50;
      if (nearRoad(u, v, 12) || atStop(u, v, 7) || Math.hypot(u + 4930, v + 6410) < 75) continue;
      // Stones sit on the plain terrain, so the washboard would bury them.
      if (bump(u, v)) continue;
      rideRocks.push(rock(u, v, 0.7 + random() * 2, i, true));
    }
  }
}

// A single lookup covers the whole footprint of the Raptor plus its approach.
const cell = (x: number, z: number) => Math.floor(x / 16) * 10000 + Math.floor(z / 16);
const cells = new Map<number, Rock[]>();
for (const r of rideRocks) {
  for (const a of [-16, 0, 16])
    for (const b of [-16, 0, 16]) {
      const key = cell(r.x + a, r.z + b);
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key)!.push(r);
    }
}

export const boulderGeometry = mountainBoulderGeometry();
const vertices = boulderGeometry.getAttribute("position");
const crown = new Map<string, [number, number, number]>();
// Midpoints catch the narrow tread between two widely spaced corners of a face.
for (let i = 0; i < vertices.count; i++) {
  const x = vertices.getX(i),
    y = vertices.getY(i),
    z = vertices.getZ(i);
  if (y >= 0) crown.set([x, y, z].join(), [x, y, z]);
  const j = i % 3 === 2 ? i - 2 : i + 1;
  const m: [number, number, number] = [
    (x + vertices.getX(j)) / 2,
    (y + vertices.getY(j)) / 2,
    (z + vertices.getZ(j)) / 2,
  ];
  if (m[1] >= 0) crown.set(m.join(), m);
}

/** Solve the tyre supports in vehicle space. The rounded contact rolls onto a
 * vertex before the hub reaches it. This includes reverse travel and diagonal lines. */
export function rockContact(
  model: "bromo-jeep" | "cung-raptor" | "sport-bike",
  p: Pick<RidePose, "x" | "z" | "yaw">,
) {
  const nearby = cells.get(cell(p.x, p.z));
  if (!nearby) return null;
  const { wheels, collision } = VEHICLE_DEFINITIONS[model];
  const s = Math.sin(p.yaw),
    c = Math.cos(p.yaw);
  const bike = model === "sport-bike";
  const halfTread = bike ? 0.07 : model === "bromo-jeep" ? 0.17 : 0.28;
  const clearance = collision.centerY - collision.half[1];
  let weight = 0;
  let ground: number[] | undefined;
  let supports: number[] | undefined;
  const points: number[] = [];
  for (const r of nearby) {
    const dx = r.x - p.x,
      dz = r.z - p.z;
    if (dx * dx + dz * dz > 64) continue;
    const u = dx * c - dz * s,
      v = dx * s + dz * c;
    const reach = r.width * 0.66 + 0.85;
    const gap = Math.max(Math.abs(u) - collision.half[0], Math.abs(v) - collision.half[2]);
    if (gap >= reach) continue;
    weight = Math.max(weight, Math.min(1, (reach - gap) / 0.7));
    const scaleX = r.width * Math.cos(r.yaw - p.yaw),
      scaleZ = r.width * Math.sin(r.yaw - p.yaw);
    const base = terrain(r.x, r.z) + r.lift;
    ground ??= wheels.map(([x, , z]) => elevation(p.x + x * c + z * s, p.z + z * c - x * s));
    supports ??= ground.slice();
    for (const [a, b, d] of crown.values()) {
      const x = u + a * scaleX + d * scaleZ,
        z = v + d * scaleX - a * scaleZ;
      const y = base + b * r.height;
      points.push(x, y, z);
      const edge = Math.max(0, Math.abs(z) - collision.half[2], Math.abs(x) - collision.half[0]);
      for (let i = 0; i < wheels.length; i++) {
        const [side, radius, axle] = wheels[i]!;
        const across = Math.max(0, Math.abs(x - side) - halfTread);
        const along = z - axle;
        // Preload the nearest axle when a skid plate reaches the rise before a tyre.
        const opposite = Math.max(0, -z * Math.sign(axle));
        supports[i] = Math.max(
          supports[i]!,
          y - 1.6 * across ** 2 - along ** 2 / (2 * radius),
          y - clearance - 0.12 * across ** 2 - 0.45 * (edge ** 2 + opposite ** 2),
        );
      }
    }
  }
  if (!supports || !ground) return null;
  const back = wheels[0]![2],
    nose = wheels[1]![2];
  const rear = bike ? supports[0]! : (supports[0]! + supports[2]!) / 2,
    front = bike ? supports[1]! : (supports[1]! + supports[3]!) / 2;
  const rise = (front - rear) / (nose - back);
  const bank = bike
    ? 0
    : (supports[2]! + supports[3]! - supports[0]! - supports[1]!) / (4 * wheels[2]![0]);
  const pitch = -Math.atan(rise),
    roll = Math.atan(bank * Math.cos(pitch));
  let y = rear - rise * back;
  // Resolve wheel travel in the tilted car's local frame. The suspension
  // compresses 9 cm, then further lift goes to the body. Limit downward droop.
  const sinP = Math.sin(pitch),
    cosP = Math.cos(pitch);
  const sinR = Math.sin(roll),
    cosR = Math.cos(roll),
    up = cosP * cosR;
  const wheelOffsets = ground.map((h, i) => {
    const [x, radius, z] = wheels[i]!;
    return (h - y + z * sinP - x * sinR * cosP + radius * (1 - up)) / up;
  });
  let skidPlate = 0;
  for (let i = 0; i < points.length; i += 3) {
    const dy = points[i + 1]! - y;
    const v = dy * cosP + points[i + 2]! * sinP;
    const h = v * cosR - points[i]! * sinR;
    const x = points[i]! * cosR + v * sinR,
      z = points[i + 2]! * cosP - dy * sinP;
    // Ease the skid plate up onto a stone passing between the tyres or under either bumper.
    const edge = Math.max(0, Math.abs(x) - collision.half[0], Math.abs(z) - collision.half[2]);
    skidPlate = Math.max(skidPlate, h - clearance + 0.01 - 1.4 * edge ** 2);
    for (let j = 0; j < wheels.length; j++) {
      const [side, radius, axle] = wheels[j]!;
      const gap = Math.max(0, Math.abs(x - side) - halfTread);
      wheelOffsets[j] = Math.max(
        wheelOffsets[j]!,
        h + 0.018 - 2 * gap ** 2 - (z - axle) ** 2 / (2 * radius),
      );
    }
  }
  const extra = Math.max(skidPlate, Math.max(...wheelOffsets) - 0.09);
  y += (1.1 * extra) / up;
  for (let i = 0; i < wheelOffsets.length; i++)
    wheelOffsets[i] = Math.max(-0.21, wheelOffsets[i]! - extra);
  // At the edge of the approach transition from centre-height terrain to axle supports.
  if (weight < 1) {
    const h = elevation(p.x, p.z);
    y = h + weight * (y - h);
    for (let i = 0; i < wheelOffsets.length; i++) wheelOffsets[i] = wheelOffsets[i]! * weight;
  }
  return { y, pitch, roll, wheelOffsets };
}
