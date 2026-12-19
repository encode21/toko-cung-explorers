import { LRT_FLEET, lrtCars, lrtPose, type LrtDirection } from "./lrt.ts";
import { PLAYER_VISUAL_DROP, benchSitPose } from "./street-props.ts";

/** Ways to travel in the middle car. Local +Z is forward, heights are above the rail. */
export const LRT_SEATS = [
  { label: "Duduk kanan", sit: true, eye: 2.2, yaw: Math.PI / 2 },
  { label: "Duduk kiri", sit: true, eye: 2.2, yaw: -Math.PI / 2 },
  { label: "Berdiri", sit: false, eye: 2.64, yaw: 0 },
] as const;
// Mirrors cabin() in art/world/lrt.py: 16 cushions between ±3.95 m; riders take every other one.
const FLOOR = 1.02,
  CUSHION = 0.475;
const STANDING = [
  [0.12, -5.4],
  [-0.4, -4.7],
  [0.35, -3.3],
  [-0.3, -1.3],
  [0.3, 0.6],
  [-0.3, 2.6],
  [0.35, 4.7],
  [-0.35, 5.6],
] as const;
export const LRT_SLOTS = STANDING.length;

/** Spot in the car for a seat choice. One slot per rider, kept while they change seats. */
export function lrtPlace(seat: number, slot: number) {
  const { sit, eye, yaw } = LRT_SEATS[seat]!;
  const [x, z] = sit
    ? [seat === 0 ? -0.86 : 0.86, -3.95 + (7.9 / 16) * (2 * slot + 0.5)]
    : STANDING[slot]!;
  return { x, z, eye, yaw, sit };
}

/** The rider's `seatId` on the wire; everyone derives the moving position from the timetable. */
export const lrtRiderId = (direction: LrtDirection, shift: number, seat: number, slot: number) =>
  `lrt:${direction}:${shift}:${seat}:${slot}`;
export function parseLrtRider(id: unknown) {
  const m = typeof id === "string" && /^lrt:([01]):(\d):([0-2]):([0-7])$/.exec(id);
  if (!m) return null;
  const [direction, shift, seat, slot] = m.slice(1).map(Number) as [LrtDirection, ...number[]];
  return LRT_FLEET.some((t) => t.direction === direction && t.shift === shift)
    ? { direction, shift: shift!, seat: seat!, slot: slot! }
    : null;
}

/** Player-style pose (capsule centre) of a rider right now, or null for anyone not on the LRT. */
export function lrtRiderPose(id: unknown, now: number, rig: "base" | "explorer") {
  const rider = parseLrtRider(id);
  if (!rider) return null;
  const { x, z, yaw, sit } = lrtPlace(rider.seat, rider.slot);
  const car = lrtCars(rider.direction, lrtPose(rider.direction, rider.shift, now).s)[1]!;
  const sin = Math.sin(car.yaw),
    cos = Math.cos(car.yaw);
  const at = {
    x: car.x + x * cos + z * sin,
    y: car.y + FLOOR,
    z: car.z - x * sin + z * cos,
    yaw: car.yaw + yaw,
  };
  if (!sit) return { x: at.x, y: at.y + PLAYER_VISUAL_DROP, z: at.z, ry: at.yaw, sit };
  const pose = benchSitPose(
    {
      id: "lrt",
      benchId: "lrt",
      label: "",
      radius: 0,
      position: [at.x, at.y, at.z],
      yaw: at.yaw,
      seatHeight: CUSHION,
    },
    rig,
  );
  return { x: pose.x, y: pose.y, z: pose.z, ry: pose.yaw, sit };
}

/** A random free slot: two riders boarding in the same instant rarely pick the same one. */
export function freeLrtSlot(ids: Iterable<unknown>, direction: LrtDirection, shift: number) {
  const taken = new Set<number>();
  for (const id of ids) {
    const r = parseLrtRider(id);
    if (r?.direction === direction && r.shift === shift) taken.add(r.slot);
  }
  const all = STANDING.map((_, i) => i),
    free = all.filter((i) => !taken.has(i));
  // shortcut: a ninth rider in one train shares a slot, use the other cars if trains get that full
  const from = free.length ? free : all;
  return from[Math.floor(Math.random() * from.length)]!;
}
