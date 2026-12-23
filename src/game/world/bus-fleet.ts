import { scheduledBusMotion } from "./bus-motion.ts";
import { BUS_STOPS, cityBusLegs } from "./bus-routes.ts";
import type { BusTimetable } from "./bus-timetable.ts";
import { vehiclesOverlap, type VehiclePose } from "../traffic/traffic-math.ts";

/**
 * Extra TransCung buses on the city loop, behind the boardable bus by a share of the 195 s cycle.
 * 72 s / 144 s: even spacing makes two legs meet at the Gerbang corner.
 */
export const CITY_FLEET = [
  { id: "transcung-2", shift: 72 / 195 },
  { id: "transcung-3", shift: 144 / 195 },
] as const;
const STOPS = [BUS_STOPS.kota, BUS_STOPS.gerbang, BUS_STOPS.pasar];
const LEGS = cityBusLegs("kota", "keliling").map((leg) => scheduledBusMotion(leg.path));

/**
 * Pure timetable pose: every client derives the same position from the synced bus clock, so the
 * fleet needs no network traffic. Dwells at each halte, then eases along the leg to arrive on time.
 * shortcut: ignores signals, and each client works out its own delay behind traffic (fleetPace);
 * give it server-driven state if players must agree on a held bus.
 */
export function fleetPose(shift: number, now: number, timetable: BusTimetable) {
  const { cycleMs, dwellMs, offsets } = timetable;
  const t = (((now - shift * cycleMs) % cycleMs) + cycleMs) % cycleMs;
  let i = 0;
  for (let s = 1; s < STOPS.length; s++) if (t >= offsets[STOPS[s]!.id]) i = s;
  const start = offsets[STOPS[i]!.id];
  const end = i + 1 < STOPS.length ? offsets[STOPS[i + 1]!.id] : cycleMs;
  const sinceArrival = t - start;
  const door = Math.min(1, sinceArrival / 550, (dwellMs - sinceArrival) / 600);
  const drive = Math.max(1, end - start - dwellMs) / 1000;
  const elapsed = Math.max(0, sinceArrival - dwellMs) / 1000;
  return { ...LEGS[i]!(elapsed, drive), door: Math.max(0, door), leg: i };
}

export const FLEET_BODY = { halfWidth: 1.25, halfLength: 5.5 };
export function fleetVehicle(pose: ReturnType<typeof fleetPose>): VehiclePose {
  const { x, z, yaw, speed } = pose;
  return { x, z, dx: Math.sin(yaw), dz: Math.cos(yaw), speed, ...FLEET_BODY };
}
/** 1 on a clear road, easing to 0 as the bus's own upcoming route runs into a vehicle. */
export function fleetPace(
  shift: number,
  now: number,
  timetable: BusTimetable,
  vehicles: Iterable<VehiclePose>,
) {
  const bus = fleetVehicle(fleetPose(shift, now, timetable));
  // A vehicle already inside the bus (reload, clock resync) must not pin it there.
  const near = [...vehicles].filter(
    (v) => Math.hypot(v.x - bus.x, v.z - bus.z) < 40 && !vehiclesOverlap(bus, v),
  );
  if (!near.length) return 1;
  for (let ahead = 0; ahead <= 2600; ahead += 200) {
    const next = fleetVehicle(fleetPose(shift, now + ahead, timetable));
    if (near.some((v) => vehiclesOverlap(next, v, 0.5)))
      return Math.min(1, Math.max(0, (ahead - 600) / 2000));
  }
  return 1;
}
const NPC_PATIENCE_MS = 12_000;
export type FleetDelay = { at: number; lag: number; held: number };
/** Advance how far (ms) a bus runs behind its timetable; it waits for cars, then catches up. */
export function stepFleetDelay(
  delay: FleetDelay,
  shift: number,
  now: number,
  timetable: BusTimetable,
  vehicles: Iterable<readonly [string, VehiclePose]>,
) {
  const elapsed = now - delay.at;
  delay.at = now;
  // First frame, background tab or clock correction: rejoin the timetable.
  if (elapsed < 0 || elapsed > 1000) {
    delay.lag = delay.held = 0;
    return 1;
  }
  // NPC traffic also yields to buses, so stop waiting for it before the two block each other
  // forever. A player's car stays solid however long it is parked.
  const patient = delay.held < NPC_PATIENCE_MS;
  const obstacles = [...vehicles]
    .filter(([id]) => patient || id.startsWith("ride-"))
    .map(([, v]) => v);
  const pace = fleetPace(shift, now - delay.lag, timetable, obstacles);
  // Patience only returns once the road is clear of everything, NPCs included.
  if (pace < 0.05) delay.held += elapsed;
  else if (patient) delay.held = 0;
  else if (
    fleetPace(
      shift,
      now - delay.lag,
      timetable,
      [...vehicles].map(([, v]) => v),
    ) === 1
  )
    delay.held = 0;
  delay.lag += elapsed * (1 - pace);
  if (pace === 1) delay.lag = Math.max(0, delay.lag - elapsed * 0.25);
  return pace;
}
