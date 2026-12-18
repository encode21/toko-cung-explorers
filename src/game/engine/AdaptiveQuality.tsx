import { useGame } from "@/state/game-store";
import { inBromo } from "../bromo/model";
import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { create } from "zustand";
import { useGameSettings } from "@/state/game-settings";
import { LOW_QUALITY, outdoorViewDistance, type RenderTier } from "./quality";
import { useMountainLocation } from "./location";
import { drawBreakdown, type DrawGroup } from "./draw-breakdown";

export type Tier = RenderTier;
export const useRenderBudget = create<{
  tier: Tier;
  fps: number;
  calls: number;
  triangles: number;
  /** Top draw-call groups on screen; only filled while Diagnostik is on. */
  breakdown: DrawGroup[];
  /** Auto + LOW keeps 1.25 DPR until the device proves too slow, then drops to 1. */
  sharp: boolean;
}>(() => ({
  tier: LOW_QUALITY ? "LOW" : "HIGH",
  fps: 0,
  calls: 0,
  triangles: 0,
  breakdown: [],
  sharp: true,
}));
const tiers: Tier[] = ["LOW", "MEDIUM", "HIGH"];
export const selectBudgetLow = (s: { tier: Tier }) => s.tier === "LOW";
export const selectBudgetTier = (s: { tier: Tier }) => s.tier;
/** Long sampling windows and cooldown prevent quality oscillation after short hitches. */
export function AdaptiveQuality() {
  const quality = useGameSettings((s) => s.graphics);
  const tier = useRenderBudget((s) => s.tier);
  const camera = useThree((s) => s.camera);
  const mountain = useMountainLocation();
  const bromo = useGame((s) => inBromo(s.playerPos[0], s.playerPos[2]));
  const sample = useRef({ elapsed: 0, frames: 0, lastChange: 0 });
  useEffect(() => {
    useRenderBudget.setState({
      tier: quality === "AUTO" ? (LOW_QUALITY ? "LOW" : "HIGH") : quality,
      sharp: true,
    });
    sample.current = { elapsed: 0, frames: 0, lastChange: performance.now() };
  }, [quality]);
  useEffect(() => {
    camera.far = bromo ? 28500 : outdoorViewDistance(mountain, tier === "LOW").far;
    camera.updateProjectionMatrix();
  }, [tier, camera, mountain, bromo]);
  useFrame(({ gl, scene, camera: view }, delta) => {
    if (document.hidden || delta > 0.5) {
      sample.current.elapsed = 0;
      sample.current.frames = 0;
      return;
    }
    const s = sample.current;
    s.elapsed += delta;
    s.frames++;
    if (s.elapsed < 6) return;
    const fps = s.frames / s.elapsed;
    useRenderBudget.setState({
      fps: Math.round(fps),
      calls: gl.info.render.calls,
      triangles: gl.info.render.triangles,
      breakdown: useGameSettings.getState().diagnostics ? drawBreakdown(scene, view) : [],
    });
    s.elapsed = 0;
    s.frames = 0;
    if (quality !== "AUTO") return;
    const now = performance.now();
    const index = tiers.indexOf(tier);
    // Phones are capped at 30 FPS, so "too slow" there means clearly under the cap.
    const slow = fps < (LOW_QUALITY ? 27 : 35) && now - s.lastChange > 20000;
    if (index === 0 && slow && useRenderBudget.getState().sharp) {
      useRenderBudget.setState({ sharp: false });
      s.lastChange = now;
      return;
    }
    // Mobile/low-power: degrade-only. Upgrading re-enables Environment + higher DPR and
    // recreates the heat → thermal-throttle → lag spiral after a few quiet minutes.
    const canUpgrade = !LOW_QUALITY && fps > 57 && now - s.lastChange > 45000;
    const next =
      fps < 35 && now - s.lastChange > 20000
        ? Math.max(0, index - 1)
        : canUpgrade
          ? Math.min(2, index + 1)
          : index;
    if (next !== index) {
      useRenderBudget.setState({ tier: tiers[next]! });
      s.lastChange = now;
    }
  });
  return null;
}
