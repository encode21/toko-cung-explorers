import { createContext, useContext, useLayoutEffect } from "react";
import { LOADER_TIMEOUT_MS } from "../../ui/hud/travel-loader.ts";

/** A location owns its own pending visuals. Unmounts and error fallbacks release their hold. */
export function createArrivalAssets() {
  let pending = 0;
  let frames = 0;
  let waitingSince: number | undefined;
  return {
    hold() {
      pending++;
      frames = 0;
      return () => {
        pending--;
        frames = 0;
      };
    },
    ready(landed: boolean, now = performance.now()) {
      if (!landed) {
        waitingSince = undefined;
        frames = 0;
        return false;
      }
      if (pending) {
        // An unreachable optional model must not trigger recovery of a healthy physics scene.
        waitingSince ??= now;
        if (now - waitingSince < LOADER_TIMEOUT_MS - 3000) return false;
      }
      // useFrame runs before drawing. Allow two full draws for the new meshes and their shaders.
      if (frames < 2) {
        frames++;
        return false;
      }
      if (!pending) waitingSince = undefined;
      return true;
    },
  };
}

export const ArrivalContext = createContext<ReturnType<typeof createArrivalAssets> | null>(null);

export function useArrivalAsset(loading: boolean) {
  const assets = useContext(ArrivalContext);
  useLayoutEffect(() => (loading ? assets?.hold() : undefined), [assets, loading]);
}

export function LoadingAsset() {
  useArrivalAsset(true);
  return null;
}
