import { create } from "zustand";
import { connectionId } from "@/net/channel-store";
import { playerId } from "@/net/useWorldChannel";
import { useGang } from "../gang/store";
import { useMobility } from "../mobility/store";
import { useTruckRoom, renderedTruck } from "../missions/truck-state";
import { renderedVehicles } from "../vehicles/runtime";
import { bikeModel, vehicleFor, type RideVehicle } from "../vehicles/model";
import { deliveryApproach } from "../delivery/dropoff";
import { parkingRoute, roadRoute, type RoadPoint } from "./roads";

export const useDriveGuide = create(() => ({
  points: [] as RoadPoint[],
  gang: false,
  door: null as { x: number; z: number } | null,
  distance: 0,
}));
export function useDriving() {
  const ride = useMobility((s) =>
    vehicleFor(s.vehicles ?? [], connectionId)?.occupants.some(
      (o) =>
        o.seat === 0 &&
        o.connectionId === connectionId &&
        (!o.transition || o.transition.phase === "seated"),
    ),
  );
  const truck = useTruckRoom((s) => s.mission?.truck?.driver === playerId);
  return !!ride || truck;
}
let last = -Infinity;
export function clearGuide() {
  const guide = useDriveGuide.getState();
  if (guide.points.length || guide.door)
    useDriveGuide.setState({ points: [], distance: 0, door: null });
  last = -Infinity;
}
/** Sample the visible chassis rather than the driver's seat or camera angle. */
export function drivingPose(ride: RideVehicle | undefined) {
  if (ride) return renderedVehicles.get(ride.id) ?? ride.pose;
  const truck = useTruckRoom.getState().mission?.truck;
  return truck && truck.driver === playerId
    ? { ...(renderedTruck.ready ? renderedTruck : truck), y: 0 }
    : null;
}
export function driveGuide(
  position: number[],
  now: number,
  arrivalRadius = 0,
  waypoint?: string | null,
) {
  const ride = vehicleFor(useMobility.getState().vehicles ?? [], connectionId);
  const from = drivingPose(ride);
  if (!from) {
    clearGuide();
    return null;
  }
  if (now - last >= 0.16 || now < last) {
    last = now;
    const [x, , z] = position as [number, number, number];
    // Either lane reaches the convoy gate. Avoid routing drivers back across the road.
    if (waypoint?.startsWith("convoy-")) arrivalRadius = 13;
    const gang = useGang.getState();
    const layout = gang.inside !== null && gang.data?.layout;
    const door = waypoint === "delivery-target" && arrivalRadius && !layout ? { x, z } : null;
    const points = layout
      ? [from.z, z].map((t) => ({
          x: layout.origin[0] + (z > from.z ? 1.6 : -1.6),
          y: 0,
          z: t,
          name: "Jalan Kampung",
        }))
      : ride && waypoint && !arrivalRadius && !bikeModel(ride.model)
        ? parkingRoute(from, { x, z }, waypoint)
        : roadRoute(from, door ? deliveryApproach(door) : { x, z }, arrivalRadius);
    const distance = points.reduce(
      (sum, p, i) => (i ? sum + Math.hypot(p.x - points[i - 1]!.x, p.z - points[i - 1]!.z) : 0),
      0,
    );
    useDriveGuide.setState({ points, gang: !!layout, distance, door });
  }
  return useDriveGuide.getState();
}
