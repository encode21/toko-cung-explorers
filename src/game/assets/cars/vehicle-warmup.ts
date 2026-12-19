import { create } from "zustand";
import { ENGKEL_BAK, carPath, type GlbCarModel } from "./car.ts";

export type WarmVehicle = { model: GlbCarModel; url: string };

/** GLBs that drive or park in the city for everyone. Traffic uses the lite files on every device. */
export const CITY_VEHICLES: readonly WarmVehicle[] = [
  ...(["city-car", "family-mpv", "baja-ev", "angkot", "truck"] as const).map((model) => ({
    model,
    url: carPath(model, true),
  })),
  { model: "truck", url: ENGKEL_BAK },
];

/** `scene` turns on once the city renders, so shaders compile against its real lights. */
export const useVehicleWarmup = create(() => ({ scene: false, done: 0 }));

export const cityVehiclesWarm = () => useVehicleWarmup.getState().done >= CITY_VEHICLES.length;
