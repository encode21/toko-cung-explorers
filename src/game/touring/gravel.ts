import { intoMalang, onPakis } from "./pakis";
import { gravelLift } from "../bromo/track";
import { VEHICLE_DEFINITIONS } from "../vehicles/definitions";
import type { RideModel, RidePose } from "../vehicles/model";
import { bend } from "./curve";
import { holes } from "./roadside/places";
import { atStop, biome, halfRoad, nearJunction, nearest, type Segment } from "./model";

export function looseShoulder(s: Segment) {
  const [x, , z] = s.a;
  return z > 892 && biome(s) !== "town" && !atStop(x, z) && !nearJunction(x, z, 32);
}

// The inner shoulder drops 10.5 cm between the asphalt and the outer verge.
export const shoulderDrop = (distance: number) =>
  0.005 + (0.105 * (distance - halfRoad)) / (7.6 - halfRoad);

// Test tyre centres against the rendered bend. The survey chord can cut across
// the inside of a hairpin. Prefer the trailing tyre when both have equal grip.
export function gravelContact(p: RidePose, model: RideModel) {
  if (p.z < 890 || Math.abs(p.speed) < 0.1) return;
  if (p.x < 0 && onPakis(p)) p = { ...p, x: p.x + intoMalang.x, z: p.z + intoMalang.z };
  const n = nearest(p.x, p.z);
  if (
    !n ||
    n.distance < 2 ||
    n.distance > 10 ||
    Math.abs(n.y - p.y) > 1.2 ||
    !looseShoulder(n.segment)
  )
    return;
  const road = bend(n.segment.route, n.segment.i, n.t);
  const c = Math.cos(p.yaw),
    s = Math.sin(p.yaw);
  const wheels = VEHICLE_DEFINITIONS[model].wheels;
  if (wheels.length !== 2 && wheels.length !== 4) return;
  let best;
  let heights: number[] | undefined;
  for (let i = 0; i < wheels.length; i++) {
    const [x, , z] = wheels[i]!;
    const dx = p.x - road.x + x * c + z * s,
      dz = p.z - road.z + z * c - x * s;
    const side = Math.abs(dx * road.nx + dz * road.nz);
    const d = side - halfRoad;
    if (d <= 0 || d >= 1.35) continue;
    const strength = Math.min(1, d / 0.24, (1.35 - d) / 0.39);
    heights ??= new Array<number>(wheels.length).fill(0);
    heights[i] = gravelLift(
      road.x + dx,
      road.z + dz,
      strength * Math.min(1, Math.abs(p.speed) / 5),
    );
    if (
      !best ||
      strength > best.strength ||
      (strength === best.strength && (z - best.z) * p.speed < 0)
    ) {
      const y = road.y + road.grade * (-dx * road.nz + dz * road.nx) - shoulderDrop(side);
      best = { x, y, z, strength };
    }
  }
  if (!best || !heights) return;
  return { ...best, ...settle(wheels, heights) };
}

/**
 * Chassis pose over uneven tyre heights. Wheel order is rear/front, repeated on the right for cars.
 * The springs absorb part of the rise and the tyres take up the remaining travel.
 */
function settle(wheels: readonly (readonly number[])[], heights: number[]) {
  const bike = wheels.length === 2;
  const rear = bike ? heights[0]! : (heights[0]! + heights[2]!) / 2;
  const front = bike ? heights[1]! : (heights[1]! + heights[3]!) / 2;
  const response = bike ? 0.78 : 0.64;
  const pitch = (response * (rear - front)) / (wheels[1]![2]! - wheels[0]![2]!);
  const roll = bike
    ? 0
    : (response * (heights[2]! + heights[3]! - heights[0]! - heights[1]!)) / (4 * wheels[2]![0]!);
  const lift = response * rear + pitch * wheels[0]![2]!;
  for (const [i, [x, , z]] of wheels.entries())
    heights[i] = heights[i]! - lift + z! * pitch - x! * roll;
  return { pitch, roll, lift, wheelOffsets: heights };
}

const HOLE = 0.62;
const HOLE_DEPTH = 0.13;
/** Each tyre sinks into a pothole by itself: the nose drops first, then the tail. */
export function potholeContact(p: RidePose, model: RideModel) {
  const hole = holes.find(
    (h) => Math.abs(h.p[0] - p.x) < 5 && Math.abs(h.p[2] - p.z) < 5 && Math.abs(h.p[1] - p.y) < 1.2,
  );
  const wheels = VEHICLE_DEFINITIONS[model].wheels;
  if (!hole || (wheels.length !== 2 && wheels.length !== 4)) return;
  const c = Math.cos(p.yaw),
    s = Math.sin(p.yaw);
  const heights = wheels.map(([x, , z]) => {
    const d = Math.hypot(p.x + x * c + z * s - hole.p[0], p.z + z * c - x * s - hole.p[2]);
    return d < HOLE ? -HOLE_DEPTH * (1 - (d / HOLE) ** 2) : 0;
  });
  return heights.some(Boolean) ? settle(wheels, heights) : undefined;
}
