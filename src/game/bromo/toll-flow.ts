import type { RosterEntry } from "@/net/net-store";
import { driverClearance, type VehiclePose } from "../traffic/traffic-math.ts";
import { CRUSH_POWER, validDent, type Dent } from "../vehicles/collision.ts";
import { VEHICLE_DEFINITIONS } from "../vehicles/definitions.ts";
import { CONVOY_SPEED, convoy, convoyAt, convoyTravel, jeepParking, LOOP } from "./convoy.ts";
import { carBays, jeepBays, nearLot } from "./jemplang-parking.ts";
import { elevation } from "./model.ts";
import { carParking, tollCarAt, tollCars, tollTravel, TOLL_LOOP } from "./toll-cars.ts";

type Point = { x: number; z: number };
type Row = [index: number, progress: number, pace: number, bay: number];
export type TollFrame = {
  road: "pakis";
  host: string;
  at: number;
  cars: Row[];
  skipped: number[];
  dents: Dent[];
};

export function tollHost(roster: RosterEntry[]) {
  return roster
    .filter((p) => p.tollTraffic && !p.inArena)
    .sort((a, b) => (a.joinedAt ?? 0) - (b.joinedAt ?? 0) || a.id.localeCompare(b.id))[0]?.id;
}

// One wire index space, irrespective of whether a model is drawn on this device.
const firstJeep = tollCars.length;
export const trafficId = (i: number) => (i < firstJeep ? "tol-" + i : "tour-" + (i - firstJeep));
export const tourPositions = new Map<number, ReturnType<typeof convoyAt>>();
const validIndex = (i: number) => Number.isInteger(i) && i >= 0 && i < firstJeep + convoy.length;
export function validTollFrame(frame: TollFrame, host: string, now: number, previous?: TollFrame) {
  if (
    !frame ||
    frame.road !== "pakis" ||
    frame.host !== host ||
    !Number.isFinite(frame.at) ||
    Math.abs(frame.at - now) > 3000 ||
    (previous?.host === host && frame.at <= previous.at) ||
    !Array.isArray(frame.cars) ||
    !Array.isArray(frame.skipped) ||
    frame.cars.length + frame.skipped.length > firstJeep + convoy.length ||
    !Array.isArray(frame.dents) ||
    frame.dents.length > frame.cars.length
  )
    return false;
  const ids = new Set<string>();
  for (const row of frame.cars) {
    if (!Array.isArray(row) || row.length !== 4) return false;
    const [i, t, pace, bay] = row;
    if (
      !validIndex(i) ||
      !Number.isFinite(t) ||
      t < 0 ||
      t >= (i < firstJeep ? TOLL_LOOP : LOOP) ||
      !Number.isFinite(pace) ||
      pace < 0 ||
      pace > 1 ||
      !Number.isInteger(bay) ||
      bay < 0 ||
      bay >= (i < firstJeep ? carBays : jeepBays).length
    )
      return false;
    ids.add(trafficId(i));
  }
  return (
    ids.size === frame.cars.length &&
    new Set(frame.skipped).size === frame.skipped.length &&
    frame.skipped.every((i) => validIndex(i) && !ids.has(trafficId(i))) &&
    frame.dents.every((d) => validDent(d) && ids.has(d.id) && d.at <= now + 3000)
  );
}

/** Drive motion from frame time. Polling the server can move its clock in either direction. */
export function tollTime(previous: number | undefined, serverMs: number, dt: number) {
  if (previous === undefined || dt > 1) return serverMs;
  const next = previous + dt * 1000;
  const drift = serverMs - next;
  if (Math.abs(drift) > 2000) return serverMs;
  // Correct ordinary drift at up to 2% without reversing or skipping a frame.
  return next + Math.max(-20 * dt, Math.min(20 * dt, drift * dt));
}

// Two 200 ms broadcast intervals plus transit time and clock skew. Stop on longer outages.
const COAST_MS = 600;
export function tollSample([i, t, pace, bay]: Row, ageMs: number, previous?: number, dt = 0) {
  const rate = i < firstJeep ? 1 : CONVOY_SPEED;
  const age = Math.max(0, Math.min(COAST_MS, ageMs));
  let progress = t + (rate * pace * age) / 1000;
  if (previous !== undefined && pace > 0 && dt > 0 && dt < 0.25) {
    // Reconcile along the road, so bends and hills keep their exact shape. Real
    // stops, a new departure and a change of carriageway take effect immediately.
    const predicted = previous + rate * pace * dt;
    const error = (progress - predicted) / rate;
    if (Math.abs(error) < 0.75) {
      const correction = Math.max(-pace * 0.5, Math.min(0.25, error * 6));
      progress = ageMs >= COAST_MS ? previous : predicted + rate * correction * dt;
    }
  }
  const p =
    i < firstJeep
      ? tollCarAt(Math.min(TOLL_LOOP, progress), tollCars[i]!.inner, bay)
      : convoyAt(progress, bay);
  return { ...p, progress, speed: ageMs >= COAST_MS ? 0 : p.speed * pace };
}

/** Only the elected Bromo peer advances queues, including those near distant players. */
export function createTollFlow() {
  const roads = [
    { fleet: tollCars, first: 0, rate: 1, loop: TOLL_LOOP, park: carParking(), radius: 420 },
    {
      fleet: convoy,
      first: firstJeep,
      rate: CONVOY_SPEED,
      loop: LOOP,
      park: jeepParking(),
      radius: 760,
    },
  ];
  const holds = Array.from({ length: firstJeep + convoy.length }, () => ({ until: 0 }));
  const lag = new Float64Array(holds.length);
  let scanAt = 0;
  let lastEntrance: Point[] = [];
  return function step(
    host: string,
    now: number,
    previous: TollFrame | undefined,
    observers: Point[],
    blockers: Point[],
    vehicles: ReadonlyMap<string, VehiclePose>,
    damage: Record<string, Dent>,
  ): TollFrame {
    const seconds = now / 1000;
    // Another driver can arrive through the portal after this peer started the simulation.
    const entrance = blockers.filter((b) => b.z > 3100 && b.z < 3390);
    const arrivals = entrance.filter(
      (b) => !lastEntrance.some((q) => Math.hypot(q.x - b.x, q.z - b.z) < 15),
    );
    lastEntrance = entrance;
    // On handoff retain the movement already shown on this client. A slow host
    // still limits each physics step so it cannot jump past a stopped driver.
    const limit = previous?.host === host ? 250 : COAST_MS;
    const dt = previous ? Math.max(0, Math.min(limit, now - previous.at)) / 1000 : 0;
    const old = new Map(previous?.cars.map((row) => [row[0], row]));
    const skipped = new Set(previous?.skipped);
    const cars: Row[] = [],
      dents: Dent[] = [];
    const scan = !previous || now >= scanAt || now < previous.at;
    if (scan) scanAt = now + 450;
    for (const { fleet, first, rate, loop, park, radius } of roads) {
      const jeep = first !== 0;
      const progress = new Map<number, number>();
      const fresh = new Set<number>();
      for (let i = 0; i < fleet.length; i++) {
        const index = first + i,
          prior = old.get(index);
        if (!prior && !scan) continue;
        const travel = prior
          ? prior[1] + dt * prior[2] * rate
          : jeep
            ? convoyTravel(convoy[i]!, seconds)
            : tollTravel(tollCars[i]!, seconds);
        const t = travel % loop;
        const entering = !prior || (!jeep && travel >= loop);
        if (scan || entering || (!jeep && arrivals.length)) {
          const p = tollSample([index, t, 0, prior?.[3] ?? fleet[i]!.bay], 0);
          if (!observers.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < radius)) {
            skipped.delete(index);
            continue;
          }
          // A skipped departure cannot pop back in on the other side of a stopped driver.
          if (skipped.has(index)) continue;
          if (
            !jeep &&
            Math.cos(p.yaw) < 0 &&
            arrivals.some((b) => Math.abs(b.x - p.x) < 3.6 && Math.abs(b.z - p.z) < 12)
          ) {
            skipped.add(index);
            continue;
          }
          if (entering) {
            if (blockers.some((b) => Math.hypot(b.x - p.x, b.z - p.z) < (nearLot(p) ? 4 : 10))) {
              skipped.add(index);
              continue;
            }
            fresh.add(i);
          }
        }
        progress.set(i, t);
      }
      const assigned = park(progress, blockers, lag);
      // Work front to back in route time, independent of local graphics settings.
      const ordered = [...progress].sort((a, b) => b[1] - a[1]);
      let ahead = jeep && ordered.length ? ordered.at(-1)![1] + loop : Infinity,
        leadPace = 1,
        stopped = 0;
      for (const [i, t] of ordered) {
        const index = first + i;
        const bay = assigned.get(i) ?? fleet[i]!.bay;
        const p = tollSample([index, t, 1, Math.max(0, bay)], 0);
        const parking = nearLot(p);
        // The jeep route is continuous around its parking exit. Toll cars instead
        // return to the other carriageway at the end of their loop.
        const gap = (ahead - t) / rate;
        if (gap > 25) stopped = 0;
        const dent = damage[trafficId(index)];
        const headway = jeep ? (parking ? 3.1 : 1.3) : parking ? 6 : 2.2;
        if (
          (fresh.has(i) && (gap < headway || (!parking && stopped >= 3))) ||
          (dent && dent.power >= CRUSH_POWER && now - dent.at >= 9000)
        ) {
          skipped.add(index);
          continue;
        }
        const dx = Math.sin(p.yaw),
          dz = Math.cos(p.yaw);
        const half = VEHICLE_DEFINITIONS[jeep ? "bromo-jeep" : tollCars[i]!.kind].collision.half;
        const room = driverClearance(
          { ...p, y: elevation(p.x, p.z), dx, dz, halfWidth: half[0], halfLength: half[2] },
          vehicles,
          holds[index]!,
          seconds,
          parking,
        );
        const braking = jeep ? 12 : 4 + p.speed * 1.6;
        // Match a slower queue before reaching the minimum gap instead of
        // alternating between a full stop and cruising speed on successive ticks.
        const follow = leadPace + (gap - headway) / 1.4;
        let pace = bay < 0 || gap < headway ? 0 : Math.min(1, room / braking, follow);
        for (const b of blockers) {
          const along = (b.x - p.x) * dx + (b.z - p.z) * dz;
          const side = Math.abs((b.x - p.x) * dz - (b.z - p.z) * dx);
          // Reserve steering room alongside the server's Malang arrival slots.
          const entrance = dz < 0 && p.z > 3090 && b.z > 3100 && b.z < 3390;
          if (along > 0 && side < (entrance ? 3.6 : jeep ? 2.3 : 2.1))
            pace = Math.min(
              pace,
              Math.max(0, (along - (entrance ? 12 : parking ? 6 : 7)) / braking),
            );
        }
        if (dent) {
          dents.push(dent);
          if (now - dent.at < (dent.power >= CRUSH_POWER ? 9000 : 1400)) pace = 0;
        }
        if (pace < 0.03) {
          stopped++;
          pace = 0;
        }
        ahead = t;
        leadPace = pace;
        cars.push([index, t, pace, Math.max(0, bay)]);
      }
    }
    return { road: "pakis", host, at: now, cars, skipped: [...skipped], dents };
  };
}
