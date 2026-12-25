import { useEffect, useMemo } from "react";
import { create } from "zustand";
import { LOW_QUALITY } from "../../engine/quality.ts";
import { patrolAsset } from "../../traffic/patrol-car.ts";
import { RIDE_MODELS } from "../../vehicles/definitions.ts";
import type { RideVehicle } from "../../vehicles/model.ts";
import { hasMotorcycleBody, motorcycleAsset } from "../../vehicles/motorcycles.ts";
import {
  BRAKE_KITS,
  FULL_KITS,
  RIMS,
  brakePath,
  hasFullKit,
  rimPath,
} from "../../vehicles/tuning.ts";
import { CAR_ASSETS, ENGKEL_BAK, carPath, isGlbCar, type GlbCarModel } from "./car.ts";

export type WarmVehicle = {
  model: GlbCarModel | "bike" | "rim" | "brake";
  url: string;
  patrol?: boolean;
  bodyKit?: number;
};

// Start common traffic and mission vehicles in the lobby with their lite bodies.
export const LOBBY_VEHICLES: readonly WarmVehicle[] = [
  ...(["city-car", "family-mpv", "baja-ev", "angkot", "truck"] as const).map((model) => ({
    model,
    url: carPath(model, true),
  })),
  { model: "truck", url: ENGKEL_BAK },
];

export function vehicleAssets(lite: boolean): WarmVehicle[] {
  // Player rides can share traffic files or require a separate full-detail body.
  const assets = new Map(LOBBY_VEHICLES.map((asset) => [asset.url, asset]));
  const add = (asset: WarmVehicle) => assets.set(asset.url, asset);
  for (const model of Object.keys(CAR_ASSETS).filter(isGlbCar))
    add({ model, url: carPath(model, lite) });
  add({ model: "sedan", url: patrolAsset(lite), patrol: true });
  for (const model of RIDE_MODELS.filter(hasMotorcycleBody))
    add({ model: "bike", url: motorcycleAsset(model, lite) });
  for (const { id } of RIMS) if (id !== "stock") add({ model: "rim", url: rimPath(id) });
  for (const { id } of BRAKE_KITS) if (id !== "stock") add({ model: "brake", url: brakePath(id) });
  return Array.from(assets.values());
}

// The whole fleet takes about 600 MB of GPU memory, and iOS kills the page for it.
// Phones keep only the common cars there. Entry downloads the other files to the HTTP cache,
// and each one is decoded when its vehicle first appears.
export const CITY_VEHICLES = LOW_QUALITY ? LOBBY_VEHICLES : vehicleAssets(false);
const onDemand = vehicleAssets(LOW_QUALITY).filter(
  ({ url }) => !CITY_VEHICLES.some((a) => a.url === url),
);
/** Files a first visit waits for. */
export const ENTRY_FILES = LOBBY_VEHICLES.length + onDemand.length;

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
      [...CITY_VEHICLES, ...onDemand].map(async ({ url }) => {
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
  downloaded: 0,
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
  const { cached, stalled, done, downloaded } = useVehicleWarmup.getState();
  return cached || stalled || entryDone(done, downloaded);
}

const entryDone = (done: number, downloaded: number) =>
  done >= LOBBY_VEHICLES.length && downloaded >= onDemand.length;

/** Fill the HTTP cache without decoding anything. A failed file loads again when it is needed. */
export async function downloadOnDemand(signal: AbortSignal, timeout = 60_000) {
  const queue = onDemand.map(({ url }) => url);
  const lane = async () => {
    for (let url = queue.shift(); url && !signal.aborted; url = queue.shift()) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      await Promise.race([
        fetch(url, { signal })
          .then((response) => response.arrayBuffer())
          .catch(() => {}),
        // A hung file must not lock players out.
        new Promise((resolve) => (timer = setTimeout(resolve, timeout))),
      ]);
      clearTimeout(timer);
      if (signal.aborted) return;
      useVehicleWarmup.setState((s) => {
        const downloaded = s.downloaded + 1;
        return { downloaded, cached: s.cached || entryDone(s.done, downloaded) };
      });
    }
  };
  await Promise.all([lane(), lane(), lane(), lane()]);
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
      cached: s.cached || entryDone(done, s.downloaded),
      stalled: s.stalled || stalled,
    };
  });
}

/** Keep the current upload, then prepare the summoned body and its fitted wheels first. */
export function usePendingCar(vehicle?: RideVehicle) {
  const model = vehicle?.model;
  const stock = vehicle?.stockColor ?? vehicle?.color;
  const { rim, brakeKit, bodyKit } = vehicle?.tuning ?? {};
  const urls = useMemo(() => {
    if (!model || !isGlbCar(model) || model === "angkot") return [];
    const body = carPath(model, LOW_QUALITY, bodyKit, stock);
    const paths = [body];
    if (rim && rim !== "stock") paths.push(rimPath(rim));
    if (brakeKit && brakeKit !== "stock") paths.push(brakePath(brakeKit));
    return paths;
  }, [model, stock, rim, brakeKit, bodyKit]);
  const waiting = useVehicleWarmup(
    (s) =>
      s.cached === true &&
      urls.length > 0 &&
      [...s.pending, ...s.deferred].some((a) => urls.includes(a.url)),
  );
  useEffect(() => {
    if (!waiting) return;
    const { pending, deferred } = useVehicleWarmup.getState();
    const rest = pending.slice(1);
    useVehicleWarmup.setState({
      deferred: deferred.filter((a) => !urls.includes(a.url)),
      pending: [
        ...pending.slice(0, 1),
        ...deferred.filter((a) => urls.includes(a.url)),
        ...rest.filter((a) => urls.includes(a.url)),
        ...rest.filter((a) => !urls.includes(a.url)),
      ],
    });
  }, [waiting, urls]);
  return waiting;
}
