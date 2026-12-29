import { useCallback, useEffect, useMemo } from "react";
import { create } from "zustand";
import { COMPACT_TRAFFIC, FAST_TABLET, LOW_QUALITY, MOBILE_TABLET } from "../../engine/quality.ts";
import { patrolAsset } from "../../traffic/patrol-car.ts";
import { RIDE_MODELS } from "../../vehicles/definitions.ts";
import type { RideVehicle } from "../../vehicles/model.ts";
import type { VehicleAppearance } from "../../vehicles/thumbnails.ts";
import { hasMotorcycleBody, motorcycleAsset } from "../../vehicles/motorcycles.ts";
import {
  BRAKE_KITS,
  FULL_KITS,
  RIMS,
  brakePath,
  hasFullKit,
  rimPath,
} from "../../vehicles/tuning.ts";
import {
  CAR_ASSETS,
  ENGKEL_BAK,
  TRAFFIC_MODELS,
  carPath,
  isGlbCar,
  trafficCarPath,
  type GlbCarModel,
} from "./car.ts";

export type WarmVehicle = {
  model: GlbCarModel | "bike" | "rim" | "brake";
  url: string;
  patrol?: boolean;
  npcTraffic?: boolean;
  bodyKit?: number;
};

// Start common traffic and mission vehicles in the lobby with their lite bodies.
export const LOBBY_VEHICLES: readonly WarmVehicle[] = [
  ...(["city-car", "family-mpv", "baja-ev", "angkot", "truck"] as const).map((model) => ({
    model,
    url: trafficCarPath(model),
  })),
  { model: "truck", url: ENGKEL_BAK },
];

export function vehicleAssets(lite: boolean): WarmVehicle[] {
  // Player rides can share traffic files or require a separate full-detail body.
  const assets = new Map(LOBBY_VEHICLES.map((asset) => [asset.url, asset]));
  const add = (asset: WarmVehicle) => assets.set(asset.url, asset);
  if (COMPACT_TRAFFIC) {
    for (const model of TRAFFIC_MODELS) {
      const url = trafficCarPath(model);
      if (!assets.has(url)) add({ model, url, npcTraffic: true });
    }
  }
  for (const model of Object.keys(CAR_ASSETS).filter(isGlbCar))
    add({ model, url: carPath(model, lite) });
  add({ model: "sedan", url: patrolAsset(lite), patrol: true });
  for (const model of RIDE_MODELS.filter(hasMotorcycleBody))
    add({ model: "bike", url: motorcycleAsset(model, lite) });
  for (const { id } of RIMS)
    if (id !== "stock") add({ model: "rim", url: rimPath(id, "glb", MOBILE_TABLET) });
  for (const { id } of BRAKE_KITS)
    if (id !== "stock") add({ model: "brake", url: brakePath(id, "glb", MOBILE_TABLET) });
  return Array.from(assets.values());
}

// The whole fleet takes about 600 MB of GPU memory, and iOS kills the page for it.
// On phones the rest stays in the on-demand queue until a vehicle actually appears.
export const CITY_VEHICLES = LOW_QUALITY || FAST_TABLET ? LOBBY_VEHICLES : vehicleAssets(false);
const onDemand = vehicleAssets(LOW_QUALITY).filter(
  ({ url }) => !CITY_VEHICLES.some((a) => a.url === url),
);
/** Files a first visit waits for. */
export const ENTRY_FILES = LOBBY_VEHICLES.length;

// Full replacement bodies load only for a fitted vehicle or a workshop preview.
const deferredKits = Object.keys(FULL_KITS)
  .filter(hasFullKit)
  .map((model) => {
    const bodyKit = FULL_KITS[model].bit;
    return { model, bodyKit, url: carPath(model, LOW_QUALITY, bodyKit) };
  });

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
  /** False while entry waits. True warms the queue behind play: cached files, or a first visit is done. */
  cached: null as boolean | null,
  done: 0,
  stalled: false,
  pending: CITY_VEHICLES,
  deferred: [...onDemand, ...deferredKits],
}));

/** An unloaded vehicle goes back to the summon queue. */
export function deferAgain(url: string) {
  const asset = useVehicleWarmup.getInitialState().deferred.find((a) => a.url === url);
  useVehicleWarmup.setState((s) =>
    !asset || s.deferred.includes(asset) || s.pending.includes(asset)
      ? s
      : { deferred: [...s.deferred, asset] },
  );
}

export const cityVehiclesWarm = () => useVehicleWarmup.getState().done >= CITY_VEHICLES.length;

export function canEnterVehicleScene() {
  const { cached, stalled, done } = useVehicleWarmup.getState();
  return cached || stalled || done >= ENTRY_FILES;
}

/** Drop a finished asset from the queue; once entry is done, the rest warms behind play. */
export function finishWarm(asset: WarmVehicle, stalled = false) {
  // A late render and its timeout must only advance the lane once.
  useVehicleWarmup.setState((s) => {
    if (!s.pending.includes(asset)) return s;
    // Assets prepared on demand do not count towards the city entry progress.
    const done = CITY_VEHICLES.includes(asset) ? s.done + 1 : s.done;
    return {
      pending: s.pending.filter((a) => a !== asset),
      done,
      cached: s.cached || done >= ENTRY_FILES,
      stalled: s.stalled || stalled,
    };
  });
}

/** Traffic joins the back of the queue. Summoned cars keep priority after the current upload. */
export function queueVehicleAssets(urls: string[], traffic: boolean) {
  const { pending, deferred } = useVehicleWarmup.getState();
  const requested = deferred.filter((a) => urls.includes(a.url));
  if (traffic && !requested.length) return;
  const rest = pending.slice(1);
  useVehicleWarmup.setState({
    deferred: deferred.filter((a) => !urls.includes(a.url)),
    pending: traffic
      ? [...pending, ...requested]
      : [
          ...pending.slice(0, 1),
          ...requested,
          ...rest.filter((a) => urls.includes(a.url)),
          ...rest.filter((a) => !urls.includes(a.url)),
        ],
  });
}

function useVehicleUrls(vehicle?: VehicleAppearance, trafficModel?: string) {
  const model = vehicle?.model;
  const stock = vehicle?.stockColor ?? vehicle?.color;
  const { rim, brakeKit, bodyKit } = vehicle?.tuning ?? {};
  return useMemo(() => {
    if (
      !model &&
      COMPACT_TRAFFIC &&
      trafficModel &&
      isGlbCar(trafficModel) &&
      TRAFFIC_MODELS.includes(trafficModel)
    )
      return [trafficCarPath(trafficModel)];
    if (!model || model === "angkot") return [];
    const paths: string[] = [];
    if (isGlbCar(model)) paths.push(carPath(model, LOW_QUALITY, bodyKit, stock));
    else if (MOBILE_TABLET && hasMotorcycleBody(model))
      paths.push(motorcycleAsset(model, LOW_QUALITY));
    else return [];
    if (rim && rim !== "stock") paths.push(rimPath(rim, "glb", MOBILE_TABLET));
    if (brakeKit && brakeKit !== "stock") paths.push(brakePath(brakeKit, "glb", MOBILE_TABLET));
    return paths;
  }, [model, stock, rim, brakeKit, bodyKit, trafficModel]);
}

// The garage has its own WebGL context. Use idle road frames for a settled selection.
export function useGarageWarmup(vehicle: VehicleAppearance | undefined, previewReady: boolean) {
  const urls = useVehicleUrls(vehicle);
  const idle = useVehicleWarmup(
    (s) =>
      MOBILE_TABLET &&
      s.scene &&
      s.cached === true &&
      !s.pending.length &&
      s.deferred.some((a) => urls.includes(a.url)),
  );
  const start = useCallback(() => {
    if (idle) queueVehicleAssets(urls, false);
  }, [idle, urls]);
  useEffect(() => {
    if (!idle || !previewReady) return;
    const timer = setTimeout(start, 250);
    return () => clearTimeout(timer);
  }, [idle, previewReady, start]);
  return start;
}

export function usePendingCar(vehicle?: RideVehicle, trafficModel?: string) {
  const model = vehicle?.model;
  const urls = useVehicleUrls(vehicle, trafficModel);
  const waiting = useVehicleWarmup(
    (s) =>
      (s.cached === true || (!model && s.scene)) &&
      urls.length > 0 &&
      (s.pending.some((a) => urls.includes(a.url)) || s.deferred.some((a) => urls.includes(a.url))),
  );
  useEffect(() => {
    if (waiting) queueVehicleAssets(urls, !model);
  }, [waiting, urls, model]);
  return waiting;
}
