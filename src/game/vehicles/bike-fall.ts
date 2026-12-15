import type { RidePose, RideVehicle } from "./model";
import { isMotorcycle } from "./motorcycles.ts";

export const THROW_SPEED = 7;
type Point = [number, number, number];
export type BikeFall = {
  id: string;
  revision: number;
  driver: string;
  at: number;
  speed: number;
  exits: Record<number, Point>;
};
export const bikeFalls = new Map<string, BikeFall>();

// The driver leaves once for the whole bike. That changes the seat revision while the
// same two riders are still visible. Never carry the fall over to a new occupant.
export function bikeFall(v: RideVehicle, now: number) {
  const fall = bikeFalls.get(v.id);
  if (!fall || !Number.isFinite(now)) return;
  const driver = v.occupants.find((s) => s.seat === 0);
  if (
    now > fall.at + 3200 ||
    driver?.connectionId !== fall.driver ||
    (v.revision !== fall.revision && driver.transition?.phase !== "exiting")
  ) {
    bikeFalls.delete(v.id);
    return;
  }
  return fall;
}

export function validBikeFall(f: BikeFall, v: RideVehicle, p: RidePose, now: number) {
  return (
    f.id === v.id &&
    isMotorcycle(v.model) &&
    Number.isFinite(f.at) &&
    Math.abs(now - f.at) < 2500 &&
    Number.isFinite(f.speed) &&
    f.speed >= THROW_SPEED &&
    f.speed <= 70 &&
    v.occupants.some(
      (s) =>
        s.connectionId === f.driver &&
        s.seat === 0 &&
        s.status === "active" &&
        (f.revision === v.revision ||
          (s.transition?.phase === "exiting" && f.revision + 1 === v.revision)),
    ) &&
    v.occupants.every((s) => {
      if (s.status !== "active") return true;
      const to = f.exits?.[s.seat];
      return (
        Array.isArray(to) &&
        to.length === 3 &&
        to.every(Number.isFinite) &&
        Math.hypot(to[0] - p.x, to[2] - p.z) <= 8 &&
        Math.abs(to[1] - p.y) <= 2
      );
    })
  );
}

/** Land on opposite shoulders where possible, with side and rear exits for head-on hits. */
export function bikeLandings(
  p: RidePose,
  passenger: boolean,
  clear: (x: number, z: number) => number | null,
) {
  const exits: BikeFall["exits"] = {};
  for (const index of passenger ? [0, 1] : [0]) {
    const sign = index === 0 ? 1 : -1;
    for (const [side, ahead] of [
      [2.1, 2.55],
      [-2.1, 2.55],
      [2.3, 0.4],
      [-2.3, 0.4],
      [1.45, -1.9],
      [-1.45, -1.9],
      [0, -2.6],
      [1.05, 0],
      [-1.05, 0],
    ] as const) {
      const x = p.x + sign * side * Math.cos(p.yaw) + ahead * Math.sin(p.yaw);
      const z = p.z - sign * side * Math.sin(p.yaw) + ahead * Math.cos(p.yaw);
      if (Object.values(exits).some(([a, , b]) => Math.hypot(x - a, z - b) < 1)) continue;
      const y = clear(x, z);
      if (y === null) continue;
      exits[index] = [x, y, z];
      break;
    }
    if (!exits[index]) return null;
  }
  return exits;
}

const clamp = (n: number) => Math.min(1, Math.max(0, n));
export function fallenBikeRoll(age: number) {
  return 1.34 * Math.sin((clamp(age / 540) * Math.PI) / 2) * (1 - clamp((age - 1490) / 490));
}

export function fallAnimation(age: number) {
  if (age < 380) return "Hit" as const;
  if (age < 1160) return "Fall" as const;
  return age < 1760 ? ("GetUp" as const) : ("Idle" as const);
}

export function thrownRider(
  fall: BikeFall,
  seat: number,
  from: { x: number; y: number; z: number; ry: number },
  now: number,
) {
  const [x, y, z] = fall.exits[seat]!;
  const age = now - fall.at;
  const flight = clamp(age / 720);
  const slide = clamp((age - 720) / 410);
  const distance = flight * 0.82 + 0.18 * slide * (2 - slide);
  const up = clamp((age - 1160) / 600);
  const arc = 4 * flight * (1 - flight);
  const lean = clamp(age / 680) * (1 - up);
  const side = Math.sign((x - from.x) * Math.cos(from.ry) - (z - from.z) * Math.sin(from.ry));
  return {
    x: from.x + (x - from.x) * distance,
    // Avatar roots are at the feet. Lift the hips while the torso lies on its side.
    y:
      from.y +
      (y - from.y) * flight +
      arc * Math.min(1.5, 0.65 + fall.speed * 0.036) +
      0.26 * lean * lean,
    z: from.z + (z - from.z) * distance,
    rx: 0.72 * arc,
    ry: from.ry + side * 0.92 * lean,
    rz: -side * lean * 1.18,
  };
}
