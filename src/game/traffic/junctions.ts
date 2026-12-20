import { BUS_TRAFFIC_ID } from "../world/bus-collision.ts";
import { BUS_CRUISE_SPEED } from "../world/bus-motion.ts";
import { INTERSECTIONS, ROAD_NODES } from "../world/outdoor-layout.ts";
import { mainRoadWindow } from "./crossing-signals.ts";
import { crossingStopGap } from "./crossing-stop.ts";
import { relativeToVehicle, type VehiclePose } from "./traffic-math.ts";

const JUNCTION_RADIUS = 9;

/** Both northbound bus routes turn east before the Gang zebra. Wait outside
 * the junction for enough green to reach the Barat crossing from rest. */
export function busSignal(pose: VehiclePose & { halfLength: number }, now: number) {
  const turn = ROAD_NODES.frontLeft;
  if (pose.dz < -Math.SQRT1_2 && Math.abs(pose.x - turn.x) < 3.2 && pose.z > turn.z - 3.2) {
    const distance = Math.hypot(pose.x - turn.x, pose.z - turn.z);
    const remaining = distance - JUNCTION_RADIUS - pose.halfLength;
    if (remaining < 0) return { gap: Infinity, speedLimit: Infinity };
    // Jalan Utama opens at the start of each cycle. Coast towards the next
    // green on the long bridge approach instead of racing to a red light.
    const { green, next } = mainRoadWindow(now);
    const turnTime = 5;
    const canReach = remaining / BUS_CRUISE_SPEED + turnTime < green;
    return {
      gap: green > turnTime ? Infinity : distance,
      speedLimit: canReach ? Infinity : Math.max(3, remaining / next),
    };
  }
  return { gap: crossingStopGap(pose, now), speedLimit: Infinity };
}

/** Local host-only junction admission. Followers still consume the same traffic snapshots. */
export function createJunctionAdmission() {
  const junctions = INTERSECTIONS.map((point) => {
    // One turn covers the northern junction and gate turnaround; separate zones can deadlock.
    const gate = point.x === -30 && point.z === -32;
    return {
      point: gate ? { x: -30, z: -43.5 } : point,
      radius: gate ? 20.5 : JUNCTION_RADIUS,
      owner: "",
      ownerEntered: false,
      waiting: new Map<string, number>(),
    };
  });
  let ticket = 0;
  return {
    clear() {
      for (const j of junctions) {
        j.owner = "";
        j.ownerEntered = false;
        j.waiting.clear();
      }
    },
    clearance(
      id: string,
      pose: VehiclePose,
      vehicles: ReadonlyMap<string, VehiclePose>,
      signalGap = Infinity,
    ) {
      let clearance = Infinity;
      for (const j of junctions) {
        const distance = Math.hypot(pose.x - j.point.x, pose.z - j.point.z);
        const boundary = j.radius + (pose.halfLength ?? 2.05);
        for (const key of j.waiting.keys()) {
          const v = key === id ? pose : vehicles.get(key);
          const distance = v ? Math.hypot(v.x - j.point.x, v.z - j.point.z) : Infinity;
          if (v && key === j.owner && distance < j.radius + (v.halfLength ?? 2.05))
            j.ownerEntered = true;
          if (
            !v ||
            // Player vehicles can reverse or turn away; clearing the junction releases their turn.
            (distance > j.radius + 1 + (v.halfLength ?? 2.05) &&
              ((key === j.owner && j.ownerEntered) || relativeToVehicle(j.point, v).along < -3))
          )
            j.waiting.delete(key);
        }
        if (j.owner && !j.waiting.has(j.owner)) {
          j.owner = "";
          j.ownerEntered = false;
        }
        // Do not reserve or enter a junction whose exit is held by a red light.
        const heldBySignal = distance >= boundary && signalGap < distance + boundary;
        if (heldBySignal) {
          j.waiting.delete(id);
          if (j.owner === id) {
            j.owner = "";
            j.ownerEntered = false;
          }
        }
        if (distance > boundary + pose.speed ** 2 / 3.2 + 3) continue;
        if (relativeToVehicle(j.point, pose).along < -3 && j.owner !== id) continue;
        if (heldBySignal) {
          clearance = Math.min(clearance, Math.max(0, distance - boundary));
          continue;
        }
        if (!j.waiting.has(id)) j.waiting.set(id, ticket++);
        const owner = vehicles.get(j.owner);
        if (owner && !j.ownerEntered && j.owner !== id) {
          const ahead = relativeToVehicle(pose, owner);
          // On green, let a waiting bus go before a stopped cross-traffic queue
          // starts moving. Never take priority over a vehicle already inside or ahead.
          const alignment = pose.dx * owner.dx + pose.dz * owner.dz;
          if (
            (ahead.along > 0 && Math.abs(ahead.side) < 2 && alignment > 0.7) ||
            (id === BUS_TRAFFIC_ID &&
              Math.abs(alignment) < 0.5 &&
              distance <= boundary + 1 &&
              owner.speed < 0.5)
          )
            j.owner = id;
        }
        if (!j.owner) {
          // On handoff, clear cars already inside before admitting another approach.
          const resident = [...vehicles].find(
            ([, v]) =>
              Math.hypot(v.x - j.point.x, v.z - j.point.z) < j.radius + (v.halfLength ?? 2.05),
          );
          j.owner = resident?.[0] ?? [...j.waiting].sort((a, b) => a[1] - b[1])[0]![0];
          j.ownerEntered = !!resident;
          if (!j.waiting.has(j.owner)) j.waiting.set(j.owner, ticket++);
        }
        // Stop the nose before the junction; a long bus needs its whole turning envelope clear.
        if (j.owner !== id && distance >= boundary - 0.5)
          clearance = Math.min(clearance, Math.max(0, distance - boundary));
      }
      return clearance;
    },
  };
}
export const junctionAdmission = createJunctionAdmission();
