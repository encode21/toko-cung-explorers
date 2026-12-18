import type { RidePose } from "../vehicles/model";
import {
  drivable,
  elevation,
  hazardousGround,
  nearRoad,
  outsideTerrain,
  routes,
  terrain,
  type BromoVehicle,
} from "./model.ts";
import type { Hop } from "./track";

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

/** Rare recovery only. Face along the last road, with alternatives if another vehicle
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
  for (const { path, i } of choices) {
    const [x, z] = path[i]!;
    if (!drivable(x, z, vehicle)) continue;
    const [a, b] = path[i - 1]!,
      [u, v] = path[i + 1]!;
    let yaw = Math.atan2(u - a, v - b);
    if (Math.cos(yaw - from.yaw) < 0) yaw = Math.atan2(a - u, b - v);
    const candidate = { x, z, y: elevation(x, z), speed: 0, yaw, gang: null };
    if (clear(candidate)) return candidate;
  }
  return undefined;
}
