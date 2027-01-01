import { MathUtils, type AnimationAction, type AnimationClip, type AnimationMixer } from "three";
import { strideLift, RUN_METRES, STROLL_METRES, WALK_METRES } from "./trial-stride.ts";

// Left heel strike is phase 0, right heel strike is 0.5, even when the
// GLB durations differ. Keep a single clock for *all* visible gait clips.
export function createStrideCycle(mixer: AnimationMixer, clips: Map<string, AnimationClip>) {
  const steps = [
    { action: mixer.clipAction(clips.get("Stroll")!), distance: STROLL_METRES },
    { action: mixer.clipAction(clips.get("Walk")!), distance: WALK_METRES },
    { action: mixer.clipAction(clips.get("Run")!), distance: RUN_METRES },
  ];
  let rest = Infinity;
  let support = 0;
  let starting = 0;
  const cycle = {
    // At rest place the support ankle under the pelvis. The other heel
    // immediately rolls forward. A quick restart keeps the last loaded side.
    prepare(dt: number, phase: string, previous?: string) {
      if (phase === "Idle" || phase === "StopLeft" || phase === "StopRight") {
        rest += dt;
        if (phase !== "Idle") support = phase === "StopLeft" ? 0 : 0.5;
        if (rest > 0.8) support = 0;
      } else if (phase === "Walk" || phase === "Run") {
        if (!previous || previous === "Idle" || previous.startsWith("Stop")) {
          starting = 0.1;
        } else starting = Math.max(0, starting - dt);
        rest = 0;
      } else {
        rest = Infinity;
        starting = 0;
        support = 0;
      }
      return starting > 0;
    },
    lift(leg: number) {
      let height = 0;
      for (const step of steps) {
        const action = step.action;
        if (!action.isScheduled()) continue;
        const phase = (action.time / action.getClip().duration + 0.5 * leg) % 1;
        height += action.weight * strideLift(step.distance, phase);
      }
      return height;
    },
    offset(planted?: number) {
      return (planted === undefined ? support : 0.5 * planted) + 0.2;
    },
    sync(next: AnimationAction, speed: number, scale: number, tread = 0) {
      const phase = next.time / next.getClip().duration;
      let metres = 0;
      let weight = 0;
      for (const step of steps) {
        const action = step.action;
        if (!action.isScheduled()) continue;
        metres += action.weight * step.distance;
        weight += action.weight;
      }
      // Match the blended stride, not just the incoming action. The same
      // fraction of a stride must pass on both sides of the fade.
      const distance = metres / Math.max(weight, 1e-6);
      const hz = tread
        ? MathUtils.clamp(speed / (2 * tread), 0, 2.34)
        : MathUtils.clamp(speed / (distance * scale || STROLL_METRES), 0, 2.28);
      for (const step of steps) {
        const action = step.action;
        if (!action.isScheduled()) continue;
        const duration = action.getClip().duration;
        action.time = phase * duration;
        action.timeScale = hz * duration;
      }
      support = phase < 0.36 || phase >= 0.86 ? 0 : 0.5;
    },
  };
  return cycle;
}
