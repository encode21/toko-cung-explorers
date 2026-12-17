import { useCallback, useEffect, useMemo } from "react";
import { create } from "zustand";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import type { Group } from "three";
import type { VehicleKind } from "../../vehicles/definitions";
import {
  RIMS,
  STOCK_TUNING,
  supportsTuning,
  minHeight,
  MAX_HEIGHT,
  rimPath,
  type RimId,
  type VehicleTuning,
} from "../../vehicles/tuning";
import type { WheelSetup } from "./rims";

// One shared source per catalog rim. Leave the stock wheels in place while
// loading so an unavailable asset never suspends an entire car or preview.
type RimState = { status: "loading" | "ready" | "error"; source?: Group };
const useRims = create<Partial<Record<RimId, RimState>>>(() => ({
  stock: { status: "ready" },
}));
let loader: GLTFLoader | undefined;
async function loadRim(id: RimId) {
  const current = useRims.getState()[id];
  if (current && current.status !== "error") return;
  if (!RIMS.some((r) => r.id === id)) return;
  useRims.setState({ [id]: { status: "loading" } });
  try {
    loader ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const { scene } = await loader.loadAsync(rimPath(id));
    useRims.setState({ [id]: { status: "ready", source: scene } });
  } catch {
    useRims.setState({ [id]: { status: "error" } });
  }
}

export function useRim(id: RimId) {
  const state = useRims((s) => s[id]);
  const retry = useCallback(() => void loadRim(id), [id]);
  useEffect(() => {
    if (!state) retry();
  }, [state, retry]);
  return { source: state?.source, status: state?.status ?? "loading", retry };
}

export function useWheelSetup(
  model: VehicleKind | null,
  tuning?: VehicleTuning,
): WheelSetup | undefined {
  const { rim, rimColor, caliperColor, height } =
    model && tuning && supportsTuning(model) ? tuning : STOCK_TUNING;
  const { source } = useRim(rim);
  return useMemo(() => {
    if (!model) return undefined;
    const hex = /^#[0-9a-f]{6}$/i;
    const color = hex.test(rimColor) ? rimColor : undefined;
    const caliper = caliperColor && hex.test(caliperColor) ? caliperColor : undefined;
    const lift = Number.isFinite(height)
      ? Math.min(MAX_HEIGHT, Math.max(minHeight(model), height)) / 100
      : 0;
    return source || color || caliper || lift ? { model, lift, color, caliper, source } : undefined;
  }, [model, source, rimColor, caliperColor, height]);
}
