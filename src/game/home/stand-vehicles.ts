import type { GarageVehicle } from "../garasi/collection";
import { isMotorcycle } from "../vehicles/motorcycles.ts";
import { visualDefinition } from "../vehicles/definitions.ts";
import { standModels } from "./stand-models.ts";
import type { HomeItem, StandVehicle } from "./design";

/** Garage keys identify ownership. A showroom entry can itself be a motorcycle. */
export function fitsStand(stand: string, vehicle: GarageVehicle) {
  return (
    !vehicle.unavailable &&
    !vehicle.id.startsWith("niaga:") &&
    stand === (isMotorcycle(vehicle.model) ? "motor" : "car")
  );
}

/** Reserve room for the frame, roof, suspension and lights. Never enlarge compact cars. */
export function exhibitFit(item: HomeItem, vehicle: StandVehicle) {
  const [w, d, h] = item.size as [number, number, number];
  const [width, height, length] = visualDefinition(vehicle.model, vehicle.tuning?.bodyKit).size;
  const { spotRadius } = standModels[item.id]!;
  const round = spotRadius > 0;
  const deck = round ? 0.234 : 0.14;
  const scale = Math.min(
    1,
    (w - 0.35) / width,
    (d - 0.48) / length,
    (h - deck - 0.16) / height,
    // Keep the full diagonal clear of the inward-facing spotlight lenses at every yaw.
    round ? (2 * (spotRadius - 0.16)) / Math.hypot(width, length) : 1,
  );
  return { width, length, deck, scale, round };
}
