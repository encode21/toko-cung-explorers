import { create } from "zustand";
import { connectionId } from "@/net/channel-store";
import { playerId } from "@/net/useWorldChannel";
import { useGang } from "../gang/store";
import { useMobility } from "../mobility/store";
import { useTruckRoom, renderedTruck } from "../missions/truck-state";
import { renderedVehicles } from "../vehicles/runtime";
import { bikeModel, vehicleFor } from "../vehicles/model";
import { parkingRoute, roadRoute, type RoadPoint } from "./roads";

export const useDriveGuide = create(() => ({
  points: [] as RoadPoint[],
  gang: false,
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
  if (useDriveGuide.getState().points.length) useDriveGuide.setState({ points: [], distance: 0 });
  last = -Infinity;
}
export function driveGuide(
  position: number[],
  now: number,
  arrivalRadius = 0,
  waypoint?: string | null,
) {
  const ride = vehicleFor(useMobility.getState().vehicles ?? [], connectionId);
  const truck = useTruckRoom.getState().mission?.truck;
  const from = ride
    ? (renderedVehicles.get(ride.id) ?? ride.pose)
    : truck && truck.driver === playerId
      ? { ...(renderedTruck.ready ? renderedTruck : truck), y: 0 }
      : null;
  if (!from) {
    clearGuide();
    return null;
  }
  if (now - last >= 0.16 || now < last) {
    last = now;
    const [x, , z] = position as [number, number, number];
    const gang = useGang.getState();
    const layout = gang.inside !== null && gang.data?.layout;
    const points = layout
      ? [from.z, z].map((t) => ({
          x: layout.origin[0] + (z > from.z ? 1.6 : -1.6),
          y: 0,
          z: t,
          name: "Jalan Kampung",
        }))
      : ride && waypoint && !arrivalRadius && !bikeModel(ride.model)
        ? parkingRoute(from, { x, z }, waypoint)
        : roadRoute(from, { x, z }, arrivalRadius);
    const distance = points.reduce(
      (sum, p, i) => (i ? sum + Math.hypot(p.x - points[i - 1]!.x, p.z - points[i - 1]!.z) : 0),
      0,
    );
    useDriveGuide.setState({ points, gang: !!layout, distance });
  }
  return useDriveGuide.getState();
}
