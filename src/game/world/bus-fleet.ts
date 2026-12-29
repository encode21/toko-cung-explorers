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
 * Use the traffic host's delayed clock for the two extra buses. The passenger service
 * and the separated BRT lines keep their own server boarding windows.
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
export function fleetVehicle(
  pose: Pick<ReturnType<typeof fleetPose>, "x" | "z" | "yaw" | "speed">,
): VehiclePose {
  const { x, z, yaw, speed } = pose;
  return { x, z, dx: Math.sin(yaw), dz: Math.cos(yaw), speed, ...FLEET_BODY };
}
/** 1 on a clear road, easing to 0 as the bus's own upcoming route runs into a vehicle. */
export function fleetPace(
  shift: number,
  now: number,
  timetable: BusTimetable,
  vehicles: Iterable<VehiclePose>,
  clearance = Infinity,
) {
  const bus = fleetVehicle(fleetPose(shift, now, timetable));
  // A vehicle already inside the bus (reload, clock resync) must not pin it there.
  const near = [...vehicles].filter(
    (v) => Math.hypot(v.x - bus.x, v.z - bus.z) < 40 && !vehiclesOverlap(bus, v),
  );
  if (!near.length && !Number.isFinite(clearance)) return 1;
  for (let ahead = 0; ahead <= 2600; ahead += 200) {
    const next = fleetVehicle(fleetPose(shift, now + ahead, timetable));
    if (
      Math.hypot(next.x - bus.x, next.z - bus.z) >= clearance ||
      near.some((v) => vehiclesOverlap(next, v, 0.6))
    )
      return Math.min(1, Math.max(0, (ahead - 400) / 2200));
  }
  return 1;
}
export type FleetDelay = { at: number; lag: number; pace?: number };
/** Keep sampling the route between packets, even when the next clock reading is early or late. */
export function followFleetClock(
  previous: number | undefined,
  target: number,
  pace: number,
  dt: number,
) {
  if (previous === undefined || !pace || dt >= 0.25) return target;
  const next = previous + pace * dt * 1000;
  const error = target - next;
  if (Math.abs(error) > 1000) return target;
  return next + Math.max(-pace * 500, Math.min(pace * 250, error * 6)) * dt;
}
/** A late bus catches up only on a clear road. Waiting never makes a blocker passable. */
export function stepFleetDelay(
  delay: FleetDelay,
  shift: number,
  now: number,
  timetable: BusTimetable,
  vehicles: Iterable<readonly [string, VehiclePose]>,
  clearance = Infinity,
) {
  const elapsed = delay.at ? now - delay.at : 0;
  delay.at = now;
  const dt = Math.min(100, Math.max(0, elapsed));
  // A suspended tab or clock correction must not jump the bus through a queue.
  delay.lag += elapsed - dt;
  // Make up lost time while parked, keeping at least four seconds at each stop.
  const { cycleMs, offsets, dwellMs } = timetable;
  const phase = (((now - delay.lag - dt - shift * cycleMs) % cycleMs) + cycleMs) % cycleMs;
  const age =
    phase -
    (phase >= offsets.pasar ? offsets.pasar : phase >= offsets.gerbang ? offsets.gerbang : 0);
  if (age >= 4000 && age < dwellMs - 600)
    delay.lag -= Math.min(Math.max(0, delay.lag), dwellMs - 600 - age);
  const start = now - delay.lag - dt;
  const pace = fleetPace(
    shift,
    start,
    timetable,
    Array.from(vehicles, ([, v]) => v),
    clearance,
  );
  const extra = pace === 1 ? Math.min(Math.max(0, delay.lag), dt * 0.25) : 0;
  // A one-frame opening in a queue must not propel a crawling bus to full speed.
  const desired = pace + (dt ? extra / dt : 0);
  delay.pace = Math.min(desired, (delay.pace ?? desired) + dt * 0.0008);
  delay.lag += dt * (1 - delay.pace);
  return delay.pace;
}
