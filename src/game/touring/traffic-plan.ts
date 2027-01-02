import {
  followingSpeed,
  lineLength,
  scheduled,
  touringFleet,
  travelAt,
  type Car,
} from "./traffic.ts";
import { eventAt, holdBefore, sites, stopLine, WINDOW, type RoadEvent } from "./roadside/events.ts";

/**
 * Where every resident's car is, from server time alone, so all players meet the same traffic and
 * the same queue. Players are left out: each client brakes its own copy for them, then catches up.
 */
const STEP = 0.25;
/** Extra cars join this far before an incident, and leave as far behind it. */
const REACH = 330;
const SPACING = 28;
const CRUISE = 10;

type Planned = {
  car: Car;
  travel: number;
  speed: number;
  /** Position one step ago. */
  from: number;
  /** An extra car drives past this incident only. */
  event?: RoadEvent;
};
/** Metres from the car to the incident in its direction of travel, on its own branch. */
export const ahead = ({ site }: RoadEvent, car: Car, travel: number) =>
  (site.route === "coast" && !car.seaside) || (site.route === "high" && car.seaside)
    ? undefined
    : car.direction > 0
      ? site.travel - travel
      : lineLength - site.travel - travel;

export const cruise = (behind: number) =>
  CRUISE + Math.max(-4, Math.min(4, Math.abs(behind) < 0.05 ? 0 : behind * 0.4));

export function createTrafficPlan() {
  let step = NaN,
    window = NaN;
  let events: RoadEvent[] = [];
  const cars = new Map<string, Planned>();

  function advance() {
    step++;
    const seconds = step * STEP;
    const now = Math.floor(seconds / WINDOW);
    if (now !== window) {
      window = now;
      events = sites.flatMap((site) => eventAt(site, seconds) ?? []);
    }
    for (const event of events)
      for (const direction of [1, -1] as const) {
        // Steps are whole quarters of a second, so each slot comes up exactly once.
        const turn = step + 4 * (event.site.id * 5 + (direction > 0 ? 0 : 13));
        if (turn % (4 * SPACING)) continue;
        const n = Math.abs(turn / (4 * SPACING) + event.site.id * 7) % touringFleet.length;
        const travel = (direction > 0 ? event.site.travel : lineLength - event.site.travel) - REACH;
        if ([...cars.values()].some((p) => blocks(p, direction, travel))) continue;
        const car: Car = {
          ...touringFleet[n]!,
          id: `touring-antre-${event.site.id}-${direction}-${turn / (4 * SPACING)}`,
          direction,
          seaside: event.site.route === "coast",
        };
        cars.set(car.id, { car, travel, from: travel, speed: CRUISE, event });
      }
    const lanes = { 1: [] as Planned[], [-1]: [] as Planned[] };
    for (const p of cars.values()) lanes[p.car.direction as 1 | -1].push(p);
    for (const lane of Object.values(lanes)) lane.sort((a, b) => a.travel - b.travel);
    const next = new Map<Planned, number>();
    for (const lane of Object.values(lanes))
      lane.forEach((p, i) => {
        let gap = 30;
        for (let j = i + 1; j < lane.length && lane[j]!.travel - p.travel < gap; j++)
          // The branches share one line, but not the road.
          if (lane[j]!.car.seaside === p.car.seaside || !branched(p)) {
            gap = lane[j]!.travel - p.travel;
            break;
          }
        for (const event of events) {
          const left = ahead(event, p.car, p.travel);
          if (left === undefined || left > 120 || left < 0) continue;
          const hold = holdBefore(
            event,
            p.car.direction,
            left,
            p.speed,
            seconds,
            facing(event, lanes[-p.car.direction as 1 | -1]),
          );
          if (hold !== undefined) gap = Math.min(gap, hold + 7);
        }
        const late = p.event ? 0 : lateness(p, seconds - STEP);
        const limit = Math.min(cruise(late), gap < 30 ? followingSpeed(gap) : Infinity);
        next.set(p, Math.min(p.speed + STEP * 2.5, limit));
      });
    for (const [p, speed] of next) {
      p.speed = speed;
      p.from = p.travel;
      p.travel += speed * STEP;
      if (p.event && ahead(p.event, p.car, p.travel)! < -REACH) cars.delete(p.car.id);
      if (!p.event && p.travel >= lineLength) p.from = p.travel = p.travel - lineLength;
    }
  }

  /** Runs up to the given server time. False while it still has to catch up. */
  function update(seconds: number, budget = Infinity) {
    const target = Math.floor(seconds / STEP) + 1;
    // The queues of the previous window may still be rolling.
    const first = ((Math.floor(seconds / WINDOW) - 1) * WINDOW) / STEP;
    if (!(step >= first && step <= target + 40)) {
      step = first;
      window = NaN;
      cars.clear();
      for (const car of touringFleet) {
        const travel = scheduled(car, first * STEP);
        cars.set(car.id, { car, travel, from: travel, speed: CRUISE });
      }
    }
    const end = performance.now() + budget;
    while (step < target) {
      advance();
      if (step % 32 === 0 && performance.now() > end) return step >= target;
    }
    return true;
  }

  return {
    cars,
    update,
    /** Call after `update` with the same time. */
    travelOf(id: string, seconds: number) {
      const p = cars.get(id);
      if (!p) return;
      const t = Math.min(1, Math.max(0, seconds / STEP - (step - 1)));
      return p.from + (p.travel - p.from) * t;
    },
  };
}

const blocks = ({ car, travel }: Planned, direction: number, at: number) =>
  car.direction === direction && Math.abs(travel - at) < 14;
const fork = travelAt("high", 0),
  join = travelAt("town", 0);
/** Whether the car may be on one of the two branches, where the other one drives elsewhere. */
function branched({ car, travel }: Planned) {
  const at = car.direction > 0 ? travel : lineLength - travel;
  return at > fork && at < join;
}
/** How far the car trails its timetable. Only the plan can hold it up. */
function lateness(p: Planned, seconds: number) {
  const late = scheduled(p.car, seconds) - p.travel;
  return late < -lineLength / 2
    ? late + lineLength
    : late > lineLength / 2
      ? late - lineLength
      : late;
}
/** Cars near the incident from the other side, as points on a straight road. */
function facing({ kind, site }: RoadEvent, lane: Planned[]) {
  const out: { x: number; z: number; yaw: number }[] = [];
  for (const { car, travel } of lane) {
    const left = ahead({ kind, site, window: 0 }, car, travel);
    if (left === undefined || Math.abs(left) > stopLine(kind)) continue;
    const yaw = site.yaw + (car.direction > 0 ? 0 : Math.PI);
    out.push({ x: site.p[0] - Math.sin(yaw) * left, z: site.p[2] - Math.cos(yaw) * left, yaw });
  }
  return out;
}
