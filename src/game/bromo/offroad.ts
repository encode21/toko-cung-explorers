import type { RidePose } from "../vehicles/model";
import {
  atPost,
  drivable,
  elevation,
  hazardousGround,
  nearRoad,
  outsideTerrain,
  routes,
  terrain,
  type BromoVehicle,
  type Point,
} from "./model.ts";
import { rocks, type Hop } from "./track.ts";

/** Carry the approach velocity over a lip. Ignore gravel chatter and steady descents. */
export function leaveEdge(air: Hop, p: RidePose, next: RidePose, dt: number) {
  if (dt <= 0 || air.air || Math.abs(p.speed) < 3) return false;
  const dx = next.x - p.x,
    dz = next.z - p.z;
  const run = Math.hypot(dx, dz);
  if (run < 0.001) return false;
  const y = terrain(p.x, p.z);
  const downhill = (y - terrain(next.x, next.z)) / run;
  if (downhill < 0.09) return false;
  const approach = (terrain(p.x - (2 * dx) / run, p.z - (2 * dz) / run) - y) / 2;
  if (downhill - approach < 0.08) return false;
  air.vy = Math.min(6, (-approach * run) / dt);
  return true;
}

export type Trail = { unsafe: number; road?: RidePose };

/** A jump can clear a ravine. Only count time actually resting on unsafe terrain. */
export function needsRecovery(trail: Trail, p: RidePose, air: Hop, dt: number) {
  if (outsideTerrain(p.x, p.z)) return true;
  if (!air.air && hazardousGround(p.x, p.z)) {
    trail.unsafe += dt;
    return trail.unsafe >= 0.45;
  }
  trail.unsafe = 0;
  if (
    !air.air &&
    nearRoad(p.x, p.z, 5) &&
    (!trail.road || Math.hypot(p.x - trail.road.x, p.z - trail.road.z) > 4)
  )
    trail.road = { ...p };
  return false;
}

/** Closest point on any driving route, with the direction of the road there. */
function closestLane(x: number, z: number) {
  let best = { d: Infinity, x, z, dx: 0, dz: 1 };
  for (const path of [routes.sand, routes.cemoro, routes.summit, routes.malang])
    for (let i = 1; i < path.length; i++) {
      const [a, b] = path[i - 1]!,
        [u, v] = path[i]!;
      const length = Math.hypot(u - a, v - b);
      if (!length) continue;
      const dx = (u - a) / length,
        dz = (v - b) / length;
      const along = Math.max(0, Math.min(length, (x - a) * dx + (z - b) * dz));
      const px = a + dx * along,
        pz = b + dz * along;
      const d = Math.hypot(px - x, pz - z);
      if (d < best.d) best = { d, x: px, z: pz, dx, dz };
    }
  return best;
}

/** Metres from the centre line where a person is clear of traffic but inside the rail:
 * at 9.4 m on the motorway, 5.9 m from Pakis up to Jemplang and 4.65 m at Cemoro Lawang. */
const verge = (x: number, z: number) => (z > 2300 ? 8.7 : z > -1740 && x < -8000 ? 5.2 : 4.2);
const flat = (x: number, z: number) =>
  Math.hypot(terrain(x - 2, z) - terrain(x + 2, z), terrain(x, z - 2) - terrain(x, z + 2)) < 1.6;

/** Level ground beside the road, off the lanes used by NPC vehicles. */
function verges(x: number, z: number, dx: number, dz: number, gap: number) {
  return [1, -1]
    .map((side): Point => [x + side * dz * gap, z - side * dx * gap])
    .filter(([a, b]) => flat(a, b) && closestLane(a, b).d > gap - 0.6);
}

/** Someone landing on foot stands beside the road, never in front of a tour jeep. */
export function besideRoad(p: readonly [number, number, number]): [number, number, number] {
  const [x, y, z] = p;
  const gap = verge(x, z);
  const lane = closestLane(x, z);
  if (atPost(x, z) || lane.d >= gap - 0.6) return [x, y, z];
  for (const along of [0, 6, -6, 12, -12])
    for (const [a, b] of verges(
      lane.x + lane.dx * along,
      lane.z + lane.dz * along,
      lane.dx,
      lane.dz,
      gap,
    ))
      if (rocks.every(([u, v, w]) => Math.hypot(a - u, b - v) > w / 2 + 0.6))
        return [a, elevation(a, b) + 0.83, b];
  return [x, y, z];
}

/** Rare recovery only. Stop on the verge, clear of the tour jeeps. Face along the last road, with alternatives if another vehicle
 * now occupies that stretch. Never use the hiking path or jump a rental gate. */
export function recoverOnRoad(
  from: RidePose,
  vehicle: BromoVehicle,
  clear: (p: RidePose) => boolean,
) {
  const choices = [];
  for (const path of [routes.sand, routes.cemoro, routes.summit, routes.malang]) {
    for (let i = 1; i < path.length - 1; i++) {
      const [x, z] = path[i]!;
      const d = (x - from.x) ** 2 + (z - from.z) ** 2;
      choices.push({ d, path, i });
    }
  }
  choices.sort((a, b) => a.d - b.d);
  let onRoad: RidePose | undefined;
  for (const { d, path, i } of choices) {
    const [x, z] = path[i]!;
    if (!drivable(x, z, vehicle)) continue;
    const [a, b] = path[i - 1]!,
      [u, v] = path[i + 1]!;
    let yaw = Math.atan2(u - a, v - b);
    if (Math.cos(yaw - from.yaw) < 0) yaw = Math.atan2(a - u, b - v);
    // The outer edge still overlaps a guard rail at 4.65 m, so `clear` rejects the far side of one.
    for (const [a, b] of z > 2200 ? [] : verges(x, z, Math.sin(yaw), Math.cos(yaw), 5)) {
      const candidate = { x: a, z: b, y: elevation(a, b), speed: 0, yaw, gang: null };
      if (drivable(a, b, vehicle) && clear(candidate)) return candidate;
    }
    const centre = { x, z, y: elevation(x, z), speed: 0, yaw, gang: null };
    if (!onRoad && clear(centre)) onRoad = centre;
    // Far from any free verge, the road itself is still better than a distant one.
    if (onRoad && d > choices[0]!.d + 150 ** 2) break;
  }
  return onRoad;
}
