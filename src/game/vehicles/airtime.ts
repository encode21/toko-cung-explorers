import type { Hop } from "../bromo/track";
import type { RidePose, RideVehicle } from "./model";

/** How far ahead a driver feels the road fall away, in seconds. */
const AHEAD = 0.3;
/**
 * A wheel leaves the road when the ground drops faster than gravity pulls the car down. Gentle
 * road gradients and gravel stay well under this. `ground` gives the height some metres along.
 */
export function leaveGround(
  air: Hop,
  p: RidePose,
  next: RidePose,
  dt: number,
  ground: (x: number, z: number) => number | null,
) {
  const run = Math.hypot(next.x - p.x, next.z - p.z);
  if (dt <= 0 || air.air || Math.abs(p.speed) < 3 || run < 0.001) return false;
  const vx = (next.x - p.x) / dt,
    vz = (next.z - p.z) / dt;
  const here = ground(p.x, p.z),
    before = ground(p.x - vx * 0.1, p.z - vz * 0.1);
  if (here === null || before === null) return false;
  const vy = Math.min(7, (0.35 * run) / dt, (here - before) / 0.1);
  const after = ground(p.x + vx * AHEAD, p.z + vz * AHEAD);
  if (after === null || here + vy * AHEAD - 4.9 * AHEAD ** 2 - after < 0.18) return false;
  air.vy = vy;
  return true;
}

/** How deep the belly or a bumper digs into something that the tyres straddle or have yet to reach.
 *  `over` is the height of obstacles at a distance along the car. */
export function grounding(over: (d: number) => number, half: number) {
  const axle = half * 0.7;
  const front = over(axle),
    back = over(-axle);
  return Math.max(over(half) - front, over(0) - (front + back) / 2, over(-half) - back);
}

/** A car on its way over its roof. It always ends on its wheels. */
export type Rollover = {
  id: string;
  driver: string;
  at: number;
  /** Direction of the roll: 1 towards the car's right. */
  side: 1 | -1;
  turns: 1 | 2;
};
export const rollovers = new Map<string, Rollover>();
export const rolloverMs = (r: Pick<Rollover, "turns">) => (r.turns === 2 ? 2500 : 1600);

/** Landing faster than a suspension can take, or hard and crooked. */
export function rollsOver(thud: number, bank: number, speed: number, tough: boolean) {
  if (Math.abs(speed) < 6) return 0;
  const limit = tough ? 11 : 9;
  if (thud >= limit + 4) return 2;
  return thud >= limit || (thud > limit - 3.5 && Math.abs(bank) > 0.35) ? 1 : 0;
}

/** Roll angle, and the lift that keeps the lowest corner of the body on the ground. */
export function rolloverPose(
  r: Rollover | undefined,
  now: number,
  [half, tall]: readonly number[],
) {
  if (!r) return;
  const t = (now - r.at) / rolloverMs(r);
  if (t >= 1.25) {
    if (rollovers.get(r.id) === r) rollovers.delete(r.id);
    return;
  }
  const u = Math.min(1, Math.max(0, t));
  // Fast while it tumbles, slower over the last edge, then it rocks on its springs.
  const turned = 2 * Math.PI * r.turns * (1 - (1 - u) ** 1.7);
  const rock = t > 1 ? 0.09 * Math.sin((t - 1) * 4 * Math.PI) * (1.25 - t) * 4 : 0;
  const roll = r.side * (turned + rock);
  return {
    roll,
    lift:
      half! * Math.abs(Math.sin(roll)) +
      Math.max(0, -2 * tall! * Math.cos(roll)) +
      0.35 * Math.abs(Math.sin(turned / 2)) * (1 - u),
    rolling: t < 1,
  };
}

export function validRollover(r: Rollover, v: RideVehicle, now: number) {
  return (
    Number.isFinite(r.at) &&
    Math.abs(now - r.at) < 2500 &&
    (r.side === 1 || r.side === -1) &&
    (r.turns === 1 || r.turns === 2) &&
    v.occupants.some((s) => s.connectionId === r.driver && s.seat === 0 && s.status === "active")
  );
}
