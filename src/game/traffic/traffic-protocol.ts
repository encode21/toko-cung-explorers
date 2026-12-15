export type VehicleState =
  "SPAWNING" | "MOVING" | "WAITING" | "PARKED" | "RECOVERING" | "DESPAWNING";
import { validFall, type Fall } from "../world/roadside";
import { CITY_CARS, isPatrol } from "./city-routes";
import { validPursuit, type Pursuit } from "./pursuit";
import { validDent, type Dent } from "../vehicles/collision";
import { VEHICLE_IDS } from "./fleet";
export { VEHICLE_IDS } from "./fleet";
export const ROUTE_IDS = [
  "neighborhood",
  "west-to-north",
  "eastbound",
  "jalan-lingkar",
  "delivery-in",
  "delivery-out",
] as const;
export interface TrafficVehicleSnap {
  id: string;
  distance: number;
  speed: number;
  active: boolean;
  routeId: string;
  state: VehicleState;
  pursuit?: Pursuit;
}
export interface TrafficSnap {
  host: string;
  epoch: string;
  seq: number;
  at: number;
  truck: "away" | "incoming" | "loading" | "leaving";
  vehicles: TrafficVehicleSnap[];
  packingBusy?: boolean;
  fallen?: Fall[];
  dents?: Dent[];
}
export function validTrafficSnapshot(s: TrafficSnap) {
  return (
    !!s &&
    typeof s.host === "string" &&
    typeof s.epoch === "string" &&
    Number.isSafeInteger(s.seq) &&
    s.seq > 0 &&
    ["away", "incoming", "loading", "leaving"].includes(s.truck) &&
    (s.packingBusy === undefined || typeof s.packingBusy === "boolean") &&
    (s.fallen === undefined ||
      (Array.isArray(s.fallen) && s.fallen.length <= 96 && s.fallen.every(validFall))) &&
    (s.dents === undefined ||
      (Array.isArray(s.dents) && s.dents.length <= 128 && s.dents.every(validDent))) &&
    Array.isArray(s.vehicles) &&
    s.vehicles.length <= VEHICLE_IDS.length + CITY_CARS.size &&
    VEHICLE_IDS.every((id) => s.vehicles.some((v) => v?.id === id)) &&
    new Set(s.vehicles.map((v) => v?.id)).size === s.vehicles.length &&
    s.vehicles.every(
      (v) =>
        !!v &&
        (CITY_CARS.has(v.id)
          ? CITY_CARS.get(v.id) === v.routeId
          : VEHICLE_IDS.includes(v.id) &&
            (ROUTE_IDS as readonly string[]).includes(v.routeId ?? "")) &&
        Number.isFinite(v.distance) &&
        v.distance >= 0 &&
        v.distance < 2500 &&
        Number.isFinite(v.speed) &&
        v.speed >= 0 &&
        (v.pursuit === undefined
          ? v.speed <= 10
          : isPatrol(v.id) && v.active && v.speed <= 28 && validPursuit(v.pursuit)) &&
        typeof v.active === "boolean" &&
        ["SPAWNING", "MOVING", "WAITING", "PARKED", "RECOVERING", "DESPAWNING"].includes(
          v.state ?? "",
        ),
    )
  );
}
export function reconcileProgress(current: number, target: number, total: number, dt: number) {
  const bounded = Math.max(0, Math.min(total, target));
  return Math.abs(bounded - current) > 12
    ? bounded
    : current + (bounded - current) * Math.min(1, dt * 10);
}
