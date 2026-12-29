import { VEHICLE_DEFINITIONS } from "../vehicles/definitions.ts";

export type V3 = [number, number, number];

/** Market front strip (z 2..12, south of the ruko row at z -11..-1), clear of the main road at z 20. Customer spots at Buah Bu Sri / Ikan Pak Darman (see game/pasar/model.ts). */
export const FRUIT_STALL: V3 = [101, 0, 9.2];
export const FISH_STALL: V3 = [113, 0, 9.2];
// Both the porter job and the mayor's grocery pickup use this spot on the server.
export const KULI_TRUCK: V3 = [90, 0, 9];
// Park facing north, leaving the entire pickup ring clear behind the tailgate.
const { collision } = VEHICLE_DEFINITIONS.truck;
export const MARKET_TRUCK = {
  position: [KULI_TRUCK[0], 0, KULI_TRUCK[2] - collision.half[2] - 1.25] as V3,
  yaw: Math.PI,
  collision,
};
export const KULI_STALLS: V3[] = [
  [101, 0, 3],
  [113, 0, 3],
  [119, 0, 3],
];

export const FRUIT_REGROW_MS = 45_000;
export const FRUIT_TREES = [
  // South bank of the city lake (lake ellipse ends at z≈97); keep in sync with world-jobs.php.
  { id: "mangga-1", fruit: "Mangga", x: 95, z: 102.5 },
  { id: "mangga-2", fruit: "Mangga", x: 103, z: 103.5 },
  { id: "rambutan-1", fruit: "Rambutan", x: 111, z: 102.5 },
  { id: "rambutan-2", fruit: "Rambutan", x: 119, z: 103.5 },
] as const;
export const treeReady = (pickedAt: number | null | undefined, now: number) =>
  pickedAt == null || now - pickedAt >= FRUIT_REGROW_MS;

export type FruitTree = (typeof FRUIT_TREES)[number];
export const nearTree = (p: readonly number[], tree: FruitTree) =>
  p[1]! < 4 && Math.hypot(p[0]! - tree.x, p[2]! - tree.z) <= 2.8;
export function harvestRound(tree: FruitTree, start: number) {
  return {
    tree,
    start,
    greenAt: start + 1300 + Math.floor(Math.random() * 1200),
    tolerance: 360,
    expiresAt: start + 3400,
  };
}

export const KULI_DELIVERIES = 4;
export const KULI_TIME_MS = 120_000;
export interface KuliJob {
  startedAt: number;
  done: number;
  carrying: boolean;
}
export const kuliExpired = (job: KuliJob, now: number) => now - job.startedAt > KULI_TIME_MS;
export const kuliTarget = (job: KuliJob) => KULI_STALLS[job.done % KULI_STALLS.length]!;
/** Guide to the clear lane in front of the stall, not inside its counter. */
export function kuliGuidancePosition(job: KuliJob): V3 {
  const [x, y, z] = kuliTarget(job);
  return job.carrying ? [x, y, z + 1.6] : KULI_TRUCK;
}

/** Same gang number always gives the same answer; temporary (negative) gangs have none. */
export const gangHasEmpang = (gang: number) => gang > 0 && gang % 3 === 0;
/** Scene-local: free green between the lane gate and the first house, east side. */
export const EMPANG_LOCAL = { x: 21, z: -2, rx: 4.5, rz: 3 };
/** Standing spot on the pond's west bank. */
export const EMPANG_STAND: V3 = [14.8, 0.83, -2];
