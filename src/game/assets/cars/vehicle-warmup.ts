import { create } from "zustand";
import { LOW_QUALITY } from "../../engine/quality.ts";
import { RIDE_MODELS } from "../../vehicles/definitions.ts";
import { hasMotorcycleBody, motorcycleAsset } from "../../vehicles/motorcycles.ts";
import { BRAKE_KITS, RIMS, brakePath, rimPath } from "../../vehicles/tuning.ts";
import { CAR_ASSETS, ENGKEL_BAK, carPath, isGlbCar, type GlbCarModel } from "./car.ts";

export type WarmVehicle = { model: GlbCarModel | "bike" | "rim" | "brake"; url: string };

// Start traffic and mission vehicles in the lobby. Traffic always uses lite bodies.
export const LOBBY_VEHICLES: readonly WarmVehicle[] = [
  ...(["city-car", "family-mpv", "baja-ev", "angkot", "truck"] as const).map((model) => ({
    model,
    url: carPath(model, true),
  })),
  { model: "truck", url: ENGKEL_BAK },
];

export function vehicleAssets(lite: boolean): WarmVehicle[] {
  // Player rides can share traffic files or require a separate full-detail body.
  const assets = new Map(LOBBY_VEHICLES.map(({ url, model }) => [url, model]));
  for (const model of Object.keys(CAR_ASSETS).filter(isGlbCar))
    assets.set(carPath(model, lite), model);
  for (const model of RIDE_MODELS.filter(hasMotorcycleBody))
    assets.set(motorcycleAsset(model, lite), "bike");
  for (const { id } of RIMS) if (id !== "stock") assets.set(rimPath(id), "rim");
  for (const { id } of BRAKE_KITS) if (id !== "stock") assets.set(brakePath(id), "brake");
  return Array.from(assets, ([url, model]) => ({ url, model }));
}

export const CITY_VEHICLES = vehicleAssets(LOW_QUALITY);

/** Wait for the first outdoor vehicle scene so shaders compile against its real lights. */
export const useVehicleWarmup = create(() => ({ scene: false, done: 0, stalled: false }));

export const cityVehiclesWarm = () => useVehicleWarmup.getState().done >= CITY_VEHICLES.length;
