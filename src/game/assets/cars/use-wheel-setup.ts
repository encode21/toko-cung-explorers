import { useCallback, useEffect, useMemo } from "react";
import { create } from "zustand";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import type { Group } from "three";
import type { VehicleKind } from "../../vehicles/definitions";
import {
  RIMS,
  BRAKE_KITS,
  brakePath,
  STOCK_TUNING,
  bodyPartsFor,
  supportsRims,
  getWheelSizes,
  sameWheelSize,
  STOCK_SIZE,
  rimPath,
  type RimId,
  type BrakeKit,
  type VehicleTuning,
} from "../../vehicles/tuning";
import { chassisLift } from "./wheel-sizing";
import { useVehicleAsset } from "./vehicle-memory";
import { hasWheelMods, type WheelSetup } from "./rims";

// Share immutable sources across the workshop, garage and road. A slow
// download should never suspend the entire car or replace its stock parts.
type PartState = { status: "loading" | "ready" | "error"; source?: Group };
const useParts = create<Record<string, PartState>>(() => ({
  stock: { status: "ready" },
}));
let loader: GLTFLoader | undefined;
export async function loadPart(path: string) {
  const current = useParts.getState()[path];
  if (current && current.status !== "error") return;
  useParts.setState({ [path]: { status: "loading" } });
  try {
    loader ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const { scene } = await loader.loadAsync(path);
    useParts.setState({ [path]: { status: "ready", source: scene } });
  } catch {
    useParts.setState({ [path]: { status: "error" } });
  }
}

export const forgetPart = (path: string) =>
  useParts.setState((s) => {
    const { [path]: _, ...rest } = s;
    return rest;
  }, true);

export function useCachedPart(path: string) {
  return useParts((s) => s[path]);
}

function usePart(path: string) {
  const state = useCachedPart(path);
  const retry = useCallback(() => void loadPart(path), [path]);
  // A failed preload can be retried when a vehicle actually mounts this part.
  useEffect(retry, [retry]);
  useVehicleAsset(path, state?.source, forgetPart);
  return { source: state?.source, status: state?.status ?? "loading", retry };
}

export function useRim(id: RimId, tablet = false) {
  return usePart(
    id !== "stock" && RIMS.some((r) => r.id === id) ? rimPath(id, "glb", tablet) : "stock",
  );
}

export function useBrakeKit(id: BrakeKit = "stock", tablet = false) {
  return usePart(
    id !== "stock" && BRAKE_KITS.some((b) => b.id === id) ? brakePath(id, "glb", tablet) : "stock",
  );
}

export function useWheelSetup(
  model: VehicleKind | null,
  tuning?: VehicleTuning,
): WheelSetup | undefined {
  return useWheelSetupState(model, tuning).setup;
}

// Stills and the first garage frame need both downloads to settle, even if one fails.
export function useWheelSetupState(
  model: VehicleKind | null,
  tuning?: VehicleTuning,
  tablet = false,
) {
  const choice = model && tuning && supportsRims(model) ? tuning : STOCK_TUNING;
  const { rim, rimColor, caliperColor, brakeKit, height, paintFinish } = choice;
  const bodyKit = model && bodyPartsFor(model).length ? choice.bodyKit : undefined;
  const { front, rear } = getWheelSizes(choice);
  const { source, status: rimStatus } = useRim(rim, tablet);
  const { source: brakes, status: brakeStatus } = useBrakeKit(brakeKit, tablet);
  // Network snapshots can replace tuning objects without changing any values.
  const { wheelSize: fw, rimSize: fr, width: fx } = front;
  const { wheelSize: rw, rimSize: rr, width: rx } = rear;
  const wheelSizes = useMemo(() => {
    const front = { wheelSize: fw, rimSize: fr, width: fx };
    const rear = { wheelSize: rw, rimSize: rr, width: rx };
    return sameWheelSize(front, STOCK_SIZE) && sameWheelSize(rear, STOCK_SIZE)
      ? undefined
      : { front, rear };
  }, [fw, fr, fx, rw, rr, rx]);
  const setup = useMemo(() => {
    if (!model) return undefined;
    const hex = /^#[0-9a-f]{6}$/i;
    const color = hex.test(rimColor) ? rimColor : undefined;
    const caliper = caliperColor && hex.test(caliperColor) ? caliperColor : undefined;
    const lift = chassisLift(model, height, wheelSizes);
    const parts = { model, paintFinish, bodyKit, lift, color, caliper, source, brakes, wheelSizes };
    return hasWheelMods(parts) || bodyKit || paintFinish === "doff" ? parts : undefined;
  }, [model, paintFinish, bodyKit, source, brakes, rimColor, caliperColor, height, wheelSizes]);
  const status =
    rimStatus === "loading" || brakeStatus === "loading"
      ? "loading"
      : rimStatus === "error" || brakeStatus === "error"
        ? "error"
        : "ready";
  return { setup, status };
}
