import { useEffect } from "react";
import type { Object3D } from "three";
import { disposeModel } from "../../engine/model-memory";
import { FAST_TABLET, LOW_QUALITY } from "../../engine/quality";
import { LOBBY_VEHICLES, deferAgain, useVehicleWarmup } from "./vehicle-warmup";

const IDLE_MS = 60_000;
const users = new Map<string, number>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();
/** Shader copies left by the warmup. They hold the same textures as the source. */
export const warmCopies = new Map<string, { dispose: () => void; traffic?: Object3D }>();

/** On phones, unload a body or wheel file a minute after its last vehicle leaves. */
export function useVehicleAsset(
  url: string,
  source: Object3D | undefined,
  forget: (url: string) => void,
) {
  useEffect(() => {
    // The common traffic cars come back constantly.
    if ((!LOW_QUALITY && !FAST_TABLET) || !source || LOBBY_VEHICLES.some((a) => a.url === url))
      return;
    clearTimeout(timers.get(url));
    users.set(url, (users.get(url) ?? 0) + 1);
    return () => {
      const left = users.get(url)! - 1;
      users.set(url, left);
      if (left) return;
      const unload = () => {
        // A finished body waits here for its wheels before the car appears.
        if (useVehicleWarmup.getState().pending.length) {
          timers.set(url, setTimeout(unload, IDLE_MS));
          return;
        }
        forget(url);
        warmCopies.get(url)?.dispose();
        warmCopies.delete(url);
        disposeModel(source);
        deferAgain(url);
      };
      timers.set(url, setTimeout(unload, IDLE_MS));
    };
  }, [url, source, forget]);
}
