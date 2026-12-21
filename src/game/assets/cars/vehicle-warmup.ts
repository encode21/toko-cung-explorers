import { useEffect, useMemo } from "react";
import { create } from "zustand";
import { LOW_QUALITY } from "../../engine/quality.ts";
import { RIDE_MODELS } from "../../vehicles/definitions.ts";
import { isWoodenTruck } from "../../vehicles/engkel.ts";
import type { RideVehicle } from "../../vehicles/model.ts";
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

/** Check the exact URLs in the HTTP cache without fetching misses from the network. */
export async function vehicleCacheComplete(signal: AbortSignal) {
  try {
    if (typeof Request === "undefined" || !("cache" in Request.prototype)) return false;
    const hits = await Promise.all(
      CITY_VEHICLES.map(async ({ url }) => {
        const response = await fetch(url, { cache: "only-if-cached", mode: "same-origin", signal });
        await response.body?.cancel();
        return response.status === 200;
      }),
    );
    return hits.every(Boolean);
  } catch {
    // Some browsers reject cache misses or do not support cache-only requests.
    return false;
  }
}

export const useVehicleWarmup = create(() => ({
  scene: false,
  cached: null as boolean | null,
  done: 0,
  stalled: false,
  pending: CITY_VEHICLES,
}));

export const cityVehiclesWarm = () => useVehicleWarmup.getState().done >= CITY_VEHICLES.length;

export function canEnterVehicleScene() {
  const { cached, stalled } = useVehicleWarmup.getState();
  return cached || stalled || cityVehiclesWarm();
}

/** Keep the current upload, then prepare the summoned body and its fitted wheels first. */
export function usePendingCar(vehicle?: RideVehicle) {
  const model = vehicle?.model;
  const stock = vehicle?.stockColor ?? vehicle?.color;
  const { rim, brakeKit } = vehicle?.tuning ?? {};
  const urls = useMemo(() => {
    if (!model || !isGlbCar(model) || model === "angkot") return [];
    const body = isWoodenTruck(model, stock ?? "") ? ENGKEL_BAK : carPath(model, LOW_QUALITY);
    const paths = [body];
    if (rim && rim !== "stock") paths.push(rimPath(rim));
    if (brakeKit && brakeKit !== "stock") paths.push(brakePath(brakeKit));
    return paths;
  }, [model, stock, rim, brakeKit]);
  const waiting = useVehicleWarmup(
    (s) => s.cached === true && urls.length > 0 && s.pending.some((a) => urls.includes(a.url)),
  );
  useEffect(() => {
    if (!waiting) return;
    const { pending } = useVehicleWarmup.getState();
    const [active, ...rest] = pending;
    if (!active) return;
    useVehicleWarmup.setState({
      pending: [
        active,
        ...rest.filter((a) => urls.includes(a.url)),
        ...rest.filter((a) => !urls.includes(a.url)),
      ],
    });
  }, [waiting, urls]);
  return waiting;
}
