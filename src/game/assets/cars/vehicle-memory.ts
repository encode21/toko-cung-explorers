import { useEffect } from "react";
import { Mesh, Texture, type Object3D } from "three";
import { FAST_TABLET, LOW_QUALITY } from "../../engine/quality";
import { LOBBY_VEHICLES, deferAgain, useVehicleWarmup } from "./vehicle-warmup";

const IDLE_MS = 60_000;
const users = new Map<string, number>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();
/** Shader copies left by the warmup. They hold the same textures as the source. */
export const warmCopies = new Map<string, { dispose: () => void; traffic?: Object3D }>();

function free(source: Object3D) {
  source.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    o.geometry.dispose();
    for (const material of [o.material].flat()) {
      for (const map of Object.values(material)) {
        if (!(map instanceof Texture)) continue;
        map.dispose();
        // Safari can keep a decoded bitmap long after its last reference.
        if (typeof ImageBitmap !== "undefined" && map.image instanceof ImageBitmap)
          map.image.close();
      }
      material.dispose();
    }
  });
}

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
        free(source);
        deferAgain(url);
      };
      timers.set(url, setTimeout(unload, IDLE_MS));
    };
  }, [url, source, forget]);
}
