import { scheduledBusMotion } from "./bus-motion.ts";
import { BUS_STOPS, cityBusLegs } from "./bus-routes.ts";
import type { BusTimetable } from "./bus-timetable.ts";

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
 * shortcut: ignores signals and obstacles (it cannot wait without breaking determinism); give it
 * server-driven state if players report buses running reds or through cars.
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
