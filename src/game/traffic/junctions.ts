import { BUS_TRAFFIC_ID } from "../world/bus-collision.ts";
import { HALTE_BUS } from "../world/halte-jpo.ts";
import { INTERSECTIONS, JUNCTION_RADIUS } from "../world/outdoor-layout.ts";
import { crossingStopGap } from "./crossing-stop.ts";
import { relativeToVehicle, vehicleHalfLength, type VehiclePose } from "./traffic-math.ts";

const isBus = (id: string) => id === BUS_TRAFFIC_ID || id.startsWith("transcung-");

// The outer waiting line includes room to brake and turn. Release the crossing
// once the tail clears the inner lanes, except at the combined gate turnaround.
function leaving(point: { x: number; z: number }, radius: number, id: string, v: VehiclePose) {
  return (
    radius === JUNCTION_RADIUS &&
    !id.startsWith("ride-") &&
    v.speed > 0.5 &&
    relativeToVehicle(point, v).along < -vehicleHalfLength(v) - 3
  );
}

// Hold the bus straight in the bay while a car is passing its rear wheels.
// Once the nose swings inward the car can no longer pass it in the inner lane.
function yieldInBay(
  bus: VehiclePose,
  vehicles: ReadonlyMap<string, VehiclePose>,
  waiting: ReadonlyMap<string, "held" | "ready">,
) {
  if (bus.dx > -0.9 || bus.x > HALTE_BUS.x || Math.abs(bus.z - HALTE_BUS.z) >= 0.1) return false;
  for (const [id, v] of vehicles) {
    if (v.dx >= -0.9 || Math.abs((v.y ?? 0) - (bus.y ?? 0)) > 2 || Math.abs(v.z - 21.6) >= 0.6)
      continue;
    const offset = v.x - bus.x;
    const length = vehicleHalfLength(bus) + vehicleHalfLength(v);
    if (Math.abs(offset) >= length + 1) continue;
    // Yield to a red queue in front or a passing car alongside. A car already
    // stopped behind the rear bumper is waiting for this bus to leave.
    if (offset < 0 ? waiting.get(id) === "held" : offset < length || v.speed > 0.5) return true;
  }
  return false;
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
      // Updating a light changes eligibility, never the Map's arrival order.
      waiting: new Map<string, "held" | "ready">(),
    };
  });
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
        // A northbound bus must wait before the bend. Its nose otherwise traps the
        // southbound bus halfway through the turn from Halte Toko Cung.
        const halteTurn = j.point.x === -30 && j.point.z === 20;
        const turnSpace =
          halteTurn &&
          pose.dz < -0.9 &&
          pose.z > 32 &&
          (id.startsWith("transcung-") || (id === BUS_TRAFFIC_ID && isBus(j.owner)))
            ? 6
            : 0;
        const boundary = j.radius + (pose.halfLength ?? 2.05) + turnSpace;
        for (const key of j.waiting.keys()) {
          const v = key === id ? pose : vehicles.get(key);
          const distance = v ? Math.hypot(v.x - j.point.x, v.z - j.point.z) : Infinity;
          if (v && key === j.owner && distance < j.radius + (v.halfLength ?? 2.05))
            j.ownerEntered = true;
          if (
            !v ||
            leaving(j.point, j.radius, key, v) ||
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
        // Do not reserve the junction while yielding in the bay or waiting on red.
        const yieldLane = halteTurn && isBus(id) && yieldInBay(pose, vehicles, j.waiting);
        if (yieldLane) clearance = 0;
        // A braking bus can fall outside its approach range behind a car. Keep
        // its place but don't let a stale ready ticket block the car in front.
        const approaching = distance <= boundary + pose.speed ** 2 / 3.2 + 3;
        const held =
          !approaching || yieldLane || (distance >= boundary && signalGap < distance + boundary);
        if (held && j.owner === id) {
          j.owner = "";
          j.ownerEntered = false;
        }
        if (!approaching) {
          if (j.waiting.has(id)) j.waiting.set(id, "held");
          continue;
        }
        if (relativeToVehicle(j.point, pose).along < -3 && j.owner !== id) continue;
        const wasReady = j.waiting.get(id) === "ready";
        j.waiting.set(id, held ? "held" : "ready");
        if (held) {
          clearance = Math.min(clearance, Math.max(0, distance - boundary));
          continue;
        }
        const owner = vehicles.get(j.owner);
        if (owner && !j.ownerEntered && j.owner !== id) {
          const ahead = relativeToVehicle(pose, owner);
          // On green, let a waiting bus go before a stopped cross-traffic queue
          // starts moving. Never take priority over a vehicle already inside or ahead.
          const alignment = pose.dx * owner.dx + pose.dz * owner.dz;
          // The bus leaves the outer bay at z=24.6 and merges with westbound cars at
          // z=21.6 before turning. A car already ahead must clear the shared approach.
          const merging = halteTurn && owner.dx < -0.9 && pose.dx < -0.9 && isBus(j.owner);
          if (
            (ahead.along > 0 && Math.abs(ahead.side) < (merging ? 3.6 : 2) && alignment > 0.7) ||
            (isBus(id) &&
              Math.abs(alignment) < 0.5 &&
              distance <= boundary + (id === BUS_TRAFFIC_ID ? 1 : 3) &&
              owner.speed < 0.5)
          )
            j.owner = id;
        }
        if (!j.owner) {
          // On handoff, clear cars already inside before admitting another approach.
          const resident = [...vehicles].find(
            ([key, v]) =>
              Math.hypot(v.x - j.point.x, v.z - j.point.z) < j.radius + (v.halfLength ?? 2.05) &&
              !leaving(j.point, j.radius, key, v),
          );
          if (resident) {
            j.owner = resident[0];
            j.ownerEntered = true;
            j.waiting.set(j.owner, "ready");
          } else {
            // Give older arrivals on the same signal one frame to observe green,
            // even if a newcomer updates first. Red cross traffic can be skipped.
            for (const [key, state] of j.waiting) {
              if (key === id) {
                j.owner = id;
                break;
              }
              if (state === "ready") break;
              const earlier = vehicles.get(key)!;
              if (!wasReady && Math.abs(earlier.dx * pose.dx + earlier.dz * pose.dz) > 0.7) break;
            }
          }
        }
        // Follow the moving queue on green. The vehicle controllers still enforce
        // bumper distance and check the swept path, including the bus's turn.
        if (
          j.ownerEntered &&
          j.owner !== id &&
          j.radius === JUNCTION_RADIUS &&
          !j.owner.startsWith("ride-")
        ) {
          const lead = vehicles.get(j.owner);
          if (
            lead &&
            lead.speed > 0.5 &&
            lead.dx * pose.dx + lead.dz * pose.dz > 0.9 &&
            relativeToVehicle(j.point, lead).along > 0
          ) {
            const ahead = relativeToVehicle(lead, pose);
            const merge = halteTurn && pose.dx < -0.9 && (isBus(id) || isBus(j.owner));
            if (ahead.along > 0 && Math.abs(ahead.side) < (merge ? 3.6 : 2)) continue;
          }
        }
        // Even on green a blocked queue must wait behind the stripe. Otherwise
        // the bumper can pass the stop line and miss the following red.
        if (j.owner !== id && distance >= boundary - 0.5)
          clearance = Math.min(clearance, Math.max(0, distance - boundary), crossingStopGap(pose));
      }
      return clearance;
    },
  };
}
export const junctionAdmission = createJunctionAdmission();
