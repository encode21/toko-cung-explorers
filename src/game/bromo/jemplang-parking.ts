import { CatmullRomCurve3, Vector3 } from "three";
import { post, type Point } from "./model";

type Pose = { x: number; z: number; yaw: number };

// Local metres from the centre of the Jemplang lot. Keep the rental row at z = -14 free.
export const carBays = [-28, -24, -20, -16, -12].map((x) => ({ x, z: 16, yaw: Math.PI }));
export const jeepBays = [1, 5, 9, 13].map((z) => ({ x: 19, z, yaw: -Math.PI / 2 }));
export const visitorBays = [12, 16, 20, 24, 28, 32, 36].map((x) => ({ x, z: 36, yaw: Math.PI }));
const DWELL = 24;
export const nearLot = (p: Pose) => Math.hypot(p.x - post[0], p.z - post[2]) < 85;

/** One reservation per vehicle. Pick before the paths split and keep the same curve until exit. */
export function parkingQueue(
  bays: Pose[],
  fleet: { bay: number }[],
  start: number,
  end: number,
  rate = 1,
) {
  const assigned = new Map<number, number>();
  return (
    progress: Map<number, number>,
    obstacles: { x: number; z: number }[],
    lag: Float64Array,
  ) => {
    const arriving = [...progress].filter(([, t]) => t >= start - rate && t < end);
    for (const i of assigned.keys()) {
      const t = progress.get(i);
      if (t === undefined || t < start || t >= end) assigned.delete(i);
    }
    if (!arriving.length) return assigned;
    const taken = new Set(assigned.values());
    bays.forEach((bay, slot) => {
      if (
        obstacles.some((p) => {
          const dx = Math.abs(p.x - post[0] - bay.x),
            dz = Math.abs(p.z - post[2] - bay.z);
          return bay.yaw === Math.PI ? dx < 3.2 && dz < 6 : dz < 3.2 && dx < 6;
        })
      )
        taken.add(slot);
    });
    let tail = start - rate;
    for (const [i, t] of arriving.sort((a, b) => b[1] - a[1])) {
      if (assigned.has(i)) continue;
      let slot = fleet[i]!.bay;
      if (taken.has(slot)) slot = bays.findIndex((_, j) => !taken.has(j));
      assigned.set(i, slot);
      if (slot >= 0) taken.add(slot);
      else {
        // On first loading a full lot, join the queue outside instead of appearing in a parked car.
        if (t >= start) {
          lag[i] = lag[i]! + (t - tail) / rate;
          progress.set(i, tail);
        }
        tail -= 3.2 * rate;
      }
    }
    return assigned;
  };
}

const local = ([x, z]: Point) => new Vector3(post[0] + x, 0, post[2] + z);
const anchor = ({ x, z, yaw }: Pose, offset = 0) =>
  new Vector3(x + offset * Math.sin(yaw), 0, z + offset * Math.cos(yaw));

/** Drive straight through a bay. The two access aisles meet the road on different lanes.
 * Use arc length, so adding a control point never changes the pace of a vehicle. */
export function parkingStop(
  fleet: "jeep" | "car",
  arrival: Pose,
  departure: Pose,
  roadSpeed: number,
) {
  const jeep = fleet === "jeep";
  const bays = jeep ? jeepBays : carBays;
  const approach = jeep ? 14 : 10;
  const exit = jeep ? 15 : 14;
  const paths = bays.map(({ x, z }) => {
    const entry: Point[] = jeep
      ? [
          [38, -21],
          [35, -9],
          [30, z - 3],
          [25, z],
        ]
      : [
          [-11, 42],
          [x + 2, 30],
          [x, 22],
        ];
    const radius = (z + 8) / 2;
    const leave: Point[] = jeep
      ? [
          // Round the end of the row, joining the exit aisle at z = -8.
          ...Array.from({ length: 9 }, (_, i): Point => {
            const a = (Math.PI * i) / 8;
            return [16 - radius * Math.sin(a), z - radius * (1 - Math.cos(a))];
          }),
          [24, -8],
          [29, -10],
          [32, -17],
          [39, -29],
        ]
      : [
          [x, 11],
          ...((x === -12
            ? [
                [-8, 8],
                [-4, 9],
              ]
            : [
                [x + 4, 6],
                [-6, 7],
              ]) as Point[]),
          [-1, 17],
          [-3, 34],
        ];
    const bay = local([x, z]);
    return {
      inbound: new CatmullRomCurve3([
        anchor(arrival),
        anchor(arrival, 6),
        ...entry.map(local),
        bay,
      ]),
      outbound: new CatmullRomCurve3([
        bay,
        ...leave.map(local),
        anchor(departure, -6),
        anchor(departure),
      ]),
    };
  });
  const duration = approach + DWELL + exit;
  function at(seconds: number, slot: number) {
    const { inbound, outbound } = paths[slot]!;
    if (seconds >= approach && seconds <= approach + DWELL) {
      const bay = bays[slot]!;
      return { x: post[0] + bay.x, z: post[2] + bay.z, yaw: bay.yaw, speed: 0 };
    }
    const entering = seconds < approach;
    const curve = entering ? inbound : outbound;
    const span = entering ? approach : exit;
    // Cubic distance profile, stationary in the bay and matching the road speed at the join.
    const t = (entering ? seconds : duration - seconds) / span;
    const v = (roadSpeed * span) / curve.getLength();
    const u = t * (v + t * (3 - 2 * v + t * (v - 2)));
    const speed = ((1 - t) * (v + (6 - 3 * v) * t) * curve.getLength()) / span;
    const progress = Math.max(0, Math.min(1, entering ? u : 1 - u));
    const point = curve.getPointAt(progress);
    const tangent = curve.getTangentAt(progress);
    return { x: point.x, z: point.z, yaw: Math.atan2(tangent.x, tangent.z), speed };
  }
  return { duration, at };
}
