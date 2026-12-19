import {
  LRT,
  LRT_LENGTH,
  LRT_LINK,
  LRT_STOPS,
  lrtCentre,
  lrtLocal,
  lrtSpread,
  lrtWorld,
} from "./lrt.ts";
import type { LrtStop } from "./lrt.ts";
import { BRT_STOPS, roadEdge, stationPoint } from "./transjakarta.ts";
import { HI } from "./bundaran-hi.ts";
import {
  JAKARTA_BLOCKS,
  JAKARTA_GROUND_ROADS,
  JAKARTA_ROADS,
  JAKARTA_SIDEWALKS,
  SEMANGGI,
  VISITOR_PARKING,
  nearSemanggiRamp,
} from "./jakarta.ts";
import { contains, rect } from "./outdoor-layout.ts";

type Side = -1 | 1;
export const LRT_SIDES: Side[] = [-1, 1];
const roadOf = (stop: LrtStop) => {
  const axis = Math.abs(Math.sin(stop.yaw)) > 0.5 ? "x" : "z",
    across = axis === "x" ? "z" : "x";
  return JAKARTA_ROADS.find(
    (r) =>
      r.axis === axis &&
      Math.abs(r[across] - stop[across]) < 0.01 &&
      Math.abs(r[axis] - stop[axis]) < r.length / 2,
  )!;
};
/** Street towers stand on both pavements, beyond the kerb of their own road. */
export const LRT_STATIONS = LRT_STOPS.map((stop) => {
  const road = roadOf(stop);
  const kerb = (side: Side, z: number) => {
    const p = lrtWorld(stop, side, z);
    const away = road.axis === "x" ? Math.sign(p.z - road.z) : Math.sign(p.x - road.x);
    return roadEdge(road, away, p[road.axis]);
  };
  // Stairs run toward +Z or -Z, whichever keeps driveways, side streets and buildings clear.
  const towers = LRT_SIDES.flatMap((side) =>
    LRT_SIDES.map((z) => -z as Side)
      .map((dir) => ({
        side,
        dir,
        x: Math.max(kerb(side, -3 * dir), kerb(side, 0), kerb(side, 15 * dir)) + LRT.stairOut,
      }))
      .filter(({ x, dir }) =>
        Array.from({ length: 33 }, (_, i) => -3.6 + i * 0.6).every((z) =>
          [-1, 1].every((e) => {
            const p = lrtWorld(stop, side * x + e, z * dir);
            return (
              !JAKARTA_GROUND_ROADS.some(({ bounds }) => contains(bounds, p, -0.02)) &&
              !VISITOR_PARKING.some(({ access }) => contains(access, p, -0.3)) &&
              !JAKARTA_BLOCKS.some((b) => contains(rect(b.x, b.z, b.w, b.d), p, -0.2))
            );
          }),
        ),
      )
      .slice(0, 1),
  );
  // A portal frame slides along the platform until both legs miss side streets and driveways.
  const columns = [-24, -9, 9, 24].flatMap((z) =>
    [0, 1.5, -1.5, 3, -3, 4.5, -4.5, 6, -6]
      .map((d) => ({
        z: z + d,
        x: [kerb(-1, z + d) + 0.55, kerb(1, z + d) + 0.55] as [number, number],
      }))
      .filter((c) =>
        c.x.every((off, i) => {
          const p = lrtWorld(stop, (i ? 1 : -1) * off, c.z);
          return (
            !JAKARTA_GROUND_ROADS.some(({ bounds }) => contains(bounds, p, -0.4)) &&
            !VISITOR_PARKING.some(({ access }) => contains(access, p, -0.5)) &&
            !JAKARTA_BLOCKS.some((b) => contains(rect(b.x, b.z, b.w, b.d), p, -0.5))
          );
        }),
      )
      .slice(0, 1),
  );
  return { stop, road, towers, columns };
});
export type LrtStationPlan = (typeof LRT_STATIONS)[number];

/** Lift doors, station-local. `to` lists the other landings served by the same shaft. */
export function lrtLifts({ stop, towers }: LrtStationPlan) {
  const at = (x: number, z: number, y: number): [number, number, number] => {
    const p = lrtWorld(stop, x, z);
    return [p.x, y + 0.83, p.z];
  };
  return [
    ...towers.flatMap(({ side, dir, x }) => {
      const street = at(side * x, -0.95 * dir, 0.085),
        concourse = at(side * x, -0.8 * dir, LRT.concourse);
      return [
        { label: "Naik ke concourse", at: street, to: concourse },
        { label: "Turun ke jalan", at: concourse, to: street },
      ];
    }),
    { label: "Lift ke peron", at: at(0, 1.9, LRT.concourse), to: at(0, 1.9, LRT.platform) },
    { label: "Lift ke concourse", at: at(0, 1.9, LRT.platform), to: at(0, 1.9, LRT.concourse) },
  ];
}
/** The pavement beside the nearest tower: what maps and guidance should lead to. */
export function lrtEntrance({ stop, towers }: LrtStationPlan): [number, number, number] {
  const { side, dir, x } = towers.at(-1)!;
  const p = lrtWorld(stop, side * x, 15.4 * dir);
  return [p.x, 0.085, p.z];
}

/** Keep lamps and trees out of stairs, columns and the station shell. */
export function inLrtStation(x: number, z: number, margin = 0) {
  return LRT_STATIONS.some(({ stop, towers }) => {
    if (Math.abs(x - stop.x) > 46 || Math.abs(z - stop.z) > 46) return false;
    const dx = x - stop.x,
      dz = z - stop.z,
      c = Math.cos(stop.yaw),
      s = Math.sin(stop.yaw);
    const lx = dx * c - dz * s,
      lz = dx * s + dz * c;
    const reach = Math.max(...towers.map((t) => t.x)) + 1.4;
    return Math.abs(lz) < LRT.halfLength + 2 + margin && Math.abs(lx) < reach + margin;
  });
}

const nearHalte = (x: number, z: number) =>
  BRT_STOPS.some((stop) => {
    const p = stationPoint(stop, x, z);
    return p.side < 4 && p.along > -8.5 && p.along < 19;
  });
const onGround = (x: number, z: number, margin: number) =>
  JAKARTA_GROUND_ROADS.filter(({ bounds }) => contains(bounds, { x, z }, -margin)).map(
    ({ road }) => road,
  );
export type LrtPier = {
  x: number;
  z: number;
  y: number;
  yaw: number;
  /** Half width of the crosshead; a portal also has its two legs there. */
  half: number;
  legs: number[];
};
/** One pier in the median where there is room; otherwise a portal with a leg on each pavement. */
function pier(s: number): LrtPier | null {
  const c = lrtCentre(s),
    spread = lrtSpread(s);
  const at = (off: number) => ({
    x: c.x + Math.cos(c.yaw) * off,
    z: c.z - Math.sin(c.yaw) * off,
  });
  const base = { x: c.x, z: c.z, y: c.y, yaw: c.yaw };
  if (Math.hypot(c.x - HI.x, c.z - HI.z) < HI.outer + 3) return null;
  if (Math.abs(c.x - SEMANGGI.x) < 12 && Math.abs(c.z - SEMANGGI.z) < 16) return null;
  if (LRT_STOPS.some((p) => Math.hypot(p.x - c.x, p.z - c.z) < LRT.halfLength + 4)) return null;
  const roads = onGround(c.x, c.z, 1);
  const road = roads[0];
  const free = (off: number) => {
    const p = at(off);
    return (
      !onGround(p.x, p.z, 0.75).length &&
      !nearSemanggiRamp(p.x, p.z, 4.6) &&
      !JAKARTA_BLOCKS.some((b) => contains(rect(b.x, b.z, b.w, b.d), p, -0.7)) &&
      !VISITOR_PARKING.some(({ access }) => contains(access, p, -0.6))
    );
  };
  if (!road) return free(0) ? { ...base, half: spread + 1.5, legs: [0] } : null;
  const across = road.axis === "x" ? c.z - road.z : c.x - road.x;
  const straight = Math.abs(Math.sin(2 * c.yaw)) < 0.05;
  if (
    roads.every((r) => r === road) &&
    !road.kind &&
    straight &&
    Math.abs(across) < 0.1 &&
    !nearHalte(c.x, c.z) &&
    !nearSemanggiRamp(c.x, c.z, 4.6)
  )
    return { ...base, half: spread + 1.5, legs: [0] };
  for (let reach = 4; reach < 17; reach += 0.4)
    if (free(reach) && free(-reach)) return { ...base, half: reach + 0.6, legs: [-reach, reach] };
  return null;
}
export const LRT_PIERS = (() => {
  const piers: LrtPier[] = [];
  const count = Math.round(LRT_LENGTH / 26),
    gap = LRT_LENGTH / count;
  for (let i = 0; i < count; i++) {
    // Slide a pier along its span until it stands clear of crossings and platforms.
    const found = [0, 4, -4, 8, -8, 11, -11]
      .map((d) => pier((i + 0.5) * gap + d))
      .filter((p): p is LrtPier => !!p);
    const best = found.find((p) => p.legs.length === 1) ?? found[0];
    if (best && !piers.some((p) => Math.hypot(p.x - best.x, p.z - best.z) < 12)) piers.push(best);
  }
  return piers;
})();
export const lrtLegs = (p: LrtPier) =>
  p.legs.map((off) => ({
    x: p.x + Math.cos(p.yaw) * off,
    z: p.z - Math.sin(p.yaw) * off,
  }));
export const nearLrtPier = (x: number, z: number) =>
  LRT_PIERS.some((p) => lrtLegs(p).some((leg) => Math.hypot(leg.x - x, leg.z - z) < 2.2));
export const onPavement = (x: number, z: number) =>
  JAKARTA_SIDEWALKS.some((b) => contains(b, { x, z }));
/** Interchange stairs, in the station's own frame: level walkway, then down to the JPO deck. */
export const lrtLinkWorld = (stop: LrtStop) => lrtWorld(stop, LRT_LINK.x, LRT_LINK.to);

/** Camera ceiling for the floor under `foot`: platform vault, concourse, bridges and flights. */
export function lrtCeiling(x: number, z: number, foot: number, margin: number): number | null {
  const plan = LRT_STATIONS.find(
    ({ stop }) => Math.abs(x - stop.x) < 44 && Math.abs(z - stop.z) < 44,
  );
  if (!plan) return null;
  const { x: lx, z: lz } = lrtLocal(plan.stop, x, z),
    ax = Math.abs(lx),
    az = Math.abs(lz);
  const near = (floor: number) => Math.abs(foot - floor) < 1.1 + margin;
  if (near(LRT.platform) && ax < 4 + margin && az < 31 + margin) return 17;
  // Flights between concourse and platform.
  if (ax < 1.2 + margin && az > 5.5 && az < 13.5 && foot > LRT.concourse) {
    const floor = LRT.platform - ((az - 5.5) / 8) * (LRT.platform - LRT.concourse);
    if (near(floor) && foot > LRT.concourse + 0.9) return floor + 2.7;
  }
  if (near(LRT.concourse)) {
    if (ax < 6.4 && az < 16 + margin) return 11.1;
    const tower = plan.towers.find((t) => t.side === Math.sign(lx));
    if (tower && az < 1.5 + margin && ax < tower.x + 1.1 + margin) return 10.9;
    if (
      plan.stop.linked &&
      Math.abs(lx - LRT_LINK.x) < LRT_LINK.half + margin &&
      lz > 15 &&
      lz < LRT_LINK.stairs + margin
    )
      return 10.5;
  }
  return null;
}
