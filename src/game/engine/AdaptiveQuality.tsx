import { useGame } from "@/state/game-store";
import { inBromo } from "../bromo/model";
import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { create } from "zustand";
import { useGameSettings } from "@/state/game-settings";
import { FAST_TABLET, LOW_POWER, outdoorViewDistance, targetFps, type RenderTier } from "./quality";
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
  /** Reduce distant scenery and the tablet pixel budget before dropping a graphics tier. */
  sharp: boolean;
}>(() => ({
  tier: LOW_POWER ? "LOW" : "HIGH",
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
  const target = useGameSettings((s) => targetFps(s.frameRate));
  // Relieve sustained mobile fill-rate pressure sooner, without changing the manual tier.
  const sampleSeconds = LOW_POWER || (FAST_TABLET && target === 60) ? 2 : 6;
  const tier = useRenderBudget((s) => s.tier);
  const camera = useThree((s) => s.camera);
  const mountain = useMountainLocation();
  const bromo = useGame((s) => inBromo(s.playerPos[0], s.playerPos[2]));
  const sample = useRef({ elapsed: 0, frames: 0, slow: 0, lastChange: 0 });
  useEffect(() => {
    useRenderBudget.setState({
      tier: quality === "AUTO" ? (LOW_POWER ? "LOW" : "HIGH") : quality,
      sharp: true,
    });
    sample.current = { elapsed: 0, frames: 0, slow: 0, lastChange: performance.now() };
  }, [quality, target]);
  useEffect(() => {
    camera.far = bromo ? 28500 : outdoorViewDistance(mountain, tier === "LOW").far;
    camera.updateProjectionMatrix();
  }, [tier, camera, mountain, bromo]);
  useFrame(({ gl, scene, camera: view }, delta) => {
    if (document.hidden || delta > 0.5) {
      sample.current.slow = 0;
      sample.current.elapsed = 0;
      sample.current.frames = 0;
      return;
    }
    const s = sample.current;
    s.elapsed += delta;
    s.frames++;
    if (s.elapsed < sampleSeconds) return;
    const fps = s.frames / s.elapsed;
    useRenderBudget.setState({
      fps: Math.round(fps),
      calls: gl.info.render.calls,
      triangles: gl.info.render.triangles,
      breakdown: useGameSettings.getState().diagnostics ? drawBreakdown(scene, view) : [],
    });
    s.elapsed = 0;
    s.frames = 0;
    const now = performance.now();
    const index = tiers.indexOf(tier);
    const { sharp } = useRenderBudget.getState();
    s.slow = fps < target * 0.9 ? s.slow + 1 : 0;
    // Two slow windows before culling. Manual tiers keep their lighting and shadows.
    if (s.slow >= 2 && now - s.lastChange >= sampleSeconds * 2000) {
      if (sharp) useRenderBudget.setState({ sharp: false });
      else if (quality === "AUTO" && index > 0 && now - s.lastChange >= 20000)
        useRenderBudget.setState({ tier: tiers[index - 1]! });
      else return;
    } else if (!LOW_POWER && fps >= target * 0.96 && now - s.lastChange >= 45000) {
      if (quality === "AUTO" && index < 2) useRenderBudget.setState({ tier: tiers[index + 1]! });
      else if (!sharp) useRenderBudget.setState({ sharp: true });
      else return;
    } else return;
    s.lastChange = now;
    s.slow = 0;
  });
  return null;
}
