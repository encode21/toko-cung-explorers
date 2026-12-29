export type VehicleState =
  "SPAWNING" | "MOVING" | "WAITING" | "PARKED" | "RECOVERING" | "DESPAWNING";
import { validFall, type Fall } from "../world/roadside";
import { CITY_CARS, isPatrol } from "./city-routes";
import { validPursuit, type Pursuit } from "./pursuit";
import { validDent, type Dent } from "../vehicles/collision";
import { RARE_CARS, VEHICLE_IDS } from "./fleet";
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
  rare?: (typeof RARE_CARS)[number]["variant"] | undefined;
}
export type FleetClock = { id: string; time: number; pace: number };
export interface TrafficSnap {
  host: string;
  epoch: string;
  seq: number;
  at: number;
  truck: "away" | "incoming" | "loading" | "leaving";
  vehicles: TrafficVehicleSnap[];
  buses?: FleetClock[];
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
    Number.isFinite(s.at) &&
    ["away", "incoming", "loading", "leaving"].includes(s.truck) &&
    (s.packingBusy === undefined || typeof s.packingBusy === "boolean") &&
    (s.fallen === undefined ||
      (Array.isArray(s.fallen) && s.fallen.length <= 96 && s.fallen.every(validFall))) &&
    (s.dents === undefined ||
      (Array.isArray(s.dents) && s.dents.length <= 128 && s.dents.every(validDent))) &&
    (s.buses === undefined ||
      (Array.isArray(s.buses) &&
        s.buses.length <= 2 &&
        new Set(s.buses.map((b) => b?.id)).size === s.buses.length &&
        s.buses.every(
          (b) =>
            b &&
            (b.id === "transcung-2" || b.id === "transcung-3") &&
            Number.isSafeInteger(b.time) &&
            Number.isFinite(b.pace) &&
            b.pace >= 0 &&
            b.pace <= 1.25,
        ))) &&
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
        (v.rare === undefined || RARE_CARS.some((car) => car.variant === v.rare)) &&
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
/** Compare the same lap even if only one peer has crossed the start of a circuit. */
export function circuitTarget(current: number, target: number, total: number) {
  if (Math.abs(target + total - current) < 12) return target + total;
  if (Math.abs(target - total - current) < 12) return target - total;
  return target;
}
export function reconcileProgress(
  current: number,
  target: number,
  total: number,
  dt: number,
  speed = 0,
) {
  const bounded = Math.max(0, Math.min(total, target));
  if (Math.abs(bounded - current) > 12) return bounded;
  if (!speed) return current + (bounded - current) * Math.min(1, dt * 10);
  // Advance every frame. A late packet may change the pace, never reverse a moving car.
  const predicted = current + speed * dt;
  const correction = Math.max(-speed * 0.5, Math.min(speed * 0.25, (bounded - predicted) * 6));
  return Math.min(total, predicted + correction * dt);
}
