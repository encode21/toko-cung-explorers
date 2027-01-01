import type { AnimationAction } from "three";

/** Three's crossFadeFrom always starts at 0 and 1, so interrupting a fade snaps the
 * limbs. This one continues from the current weights, which always add up to 1. */
export function createActionBlend() {
  const from = new Map<AnimationAction, number>();
  let target: AnimationAction | undefined,
    elapsed = 0,
    duration = 0,
    eased = false;
  return {
    /** `time` is where the clip starts, unless a loop is still visible and can carry on. */
    to(next: AnimationAction, seconds: number, time = 0, restart = false, smooth = false) {
      for (const action of from.keys()) from.set(action, action.getEffectiveWeight());
      const visible = from.has(next);
      if (!visible) from.set(next, target ? 0 : 1);
      if (!visible || restart) {
        next.reset().play();
        next.time = time;
      }
      next.setEffectiveWeight(from.get(next)!);
      target = next;
      elapsed = 0;
      duration = seconds;
      eased = smooth;
    },
    /** Call before the mixer update. */
    update(dt: number) {
      elapsed += dt;
      const t = Math.min(1, elapsed / duration);
      const k = eased ? t * t * (3 - 2 * t) : t;
      for (const [action, start] of from) {
        action.setEffectiveWeight(start + ((action === target ? 1 : 0) - start) * k);
        if (k === 1 && action !== target) {
          action.stop();
          from.delete(action);
        }
      }
    },
    clear() {
      from.clear();
      target = undefined;
    },
  };
}
