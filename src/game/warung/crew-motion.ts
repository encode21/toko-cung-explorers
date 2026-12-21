import { waitingSpot } from "../npc/crew.ts";
import {
  DELIVERY_DEPOT,
  type DeliveryTrip,
  type DeliveryRoute,
  type DeliveryLayout,
} from "./delivery-route.ts";
import type { RidePoint } from "../world/bus-routes";

type Step = { x: number; z: number; yaw: number; pace: number; carrying: boolean; seated: boolean };

function walk(a: RidePoint, b: RidePoint, t: number, seconds: number, carrying = false): Step {
  const dx = b.x - a.x,
    dz = b.z - a.z;
  return {
    x: a.x + dx * t,
    z: a.z + dz * t,
    yaw: Math.atan2(dx, dz),
    pace: Math.hypot(dx, dz) / seconds,
    carrying,
    seated: false,
  };
}

function local(dx: number, dz: number, yaw: number) {
  return { x: dx * Math.cos(yaw) - dz * Math.sin(yaw), z: dx * Math.sin(yaw) + dz * Math.cos(yaw) };
}

/** The crew walks in truck space, including when the same stop is shown from inside the warung. */
export function unloadingDoor(trip: DeliveryTrip, route: DeliveryRoute, layout: DeliveryLayout) {
  const door =
    trip.lot != null
      ? route.door
      : {
          x: (trip.house % 2 ? -1 : 1) * (layout.house_offset - 8),
          z: route.door.z + 2.7,
        };
  return local(door.x - route.stop.x, door.z - route.stop.z, route.stopYaw);
}

export function crewPose(
  trip: DeliveryTrip,
  member: number,
  now: number,
  yaw: number,
  door: RidePoint,
): Step {
  const driver = member === 0;
  const side = member === 1 ? -1 : 1;
  const cab = { x: side * 1.65, z: driver ? 2.8 : 1.6 };
  const tail = { x: side * 0.65, z: -3.6 };
  const seat = {
    x: driver ? 0.62 : member === 1 ? -0.62 : 0,
    z: 1.94,
    yaw: 0,
    pace: 0,
    carrying: false,
    seated: true,
  };
  const loading = (now - trip.departAt) / 1000;
  const home = (trip.returnAt - now) / 1000;
  if (loading < 10 || home <= 5) {
    const [x, , z] = waitingSpot(trip.team ?? 2, member);
    const start = local(x - DELIVERY_DEPOT.x, z - DELIVERY_DEPOT.z, yaw);
    if (home <= 5) return walk(cab, start, 1 - home / 5, 5);
    if (loading > 9.6) return seat;
    if (driver) {
      const check = { x: 1.8, z: -4.6 };
      if (loading < 5) return walk(start, check, loading / 5, 5);
      if (loading < 8.5) return walk(check, cab, (loading - 5) / 3.5, 3.5);
      return { ...seat, ...cab, yaw: -Math.PI / 2, seated: false };
    }
    const pile = local(-4.6 + side * 0.65, -5, yaw);
    if (loading < 4) return walk(start, pile, loading / 4, 4);
    if (loading < 6.5) return walk(pile, tail, (loading - 4) / 2.5, 2.5, true);
    const corner = { x: cab.x, z: tail.z };
    return loading < 7.2
      ? walk(tail, corner, (loading - 6.5) / 0.7, 0.7)
      : walk(corner, cab, (loading - 7.2) / 2.4, 2.4);
  }

  const unload = (trip.unloadMs ?? 20000) / 1000;
  const elapsed = (now - trip.etaAt) / 1000 + unload;
  if (elapsed < 0 || elapsed >= unload + 4) return seat;
  if (driver) return { ...seat, ...cab, yaw: Math.PI, seated: false };
  const corner = { x: cab.x, z: tail.z };
  if (elapsed < 3) return walk(cab, corner, elapsed / 3, 3);
  if (elapsed >= unload) return walk(corner, cab, (elapsed - unload) / 4, 4);
  // Walk alongside parked trucks to the alley mouth before turning toward the door.
  const curb = { x: Math.sign(door.x) * (2 + 0.45 * side), z: door.z + side * 0.5 };
  const target = { x: door.x, z: curb.z };
  const half = (unload - 3) / 2;
  const carrying = elapsed < 3 + half;
  const time = carrying ? elapsed - 3 : unload - elapsed;
  const path = [corner, { x: curb.x, z: corner.z }, curb, target];
  const lengths = path.slice(1).map((p, i) => Math.hypot(p.x - path[i]!.x, p.z - path[i]!.z));
  const speed = lengths.reduce((a, b) => a + b, 0) / half;
  let d = time * speed;
  for (let i = 0; i < lengths.length; i++) {
    const length = lengths[i]!;
    if (length && d <= length) {
      const a = path[i]!,
        b = path[i + 1]!;
      return carrying
        ? walk(a, b, d / length, length / speed, true)
        : walk(b, a, 1 - d / length, length / speed);
    }
    d -= length;
  }
  return { ...seat, ...target, seated: false };
}
