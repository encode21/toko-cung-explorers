/** Canonical movement tuning shared by Player and traversal checks. */
export const WALK_SPEED = 3.6;
export const RUN_SPEED = 7.4; // = BaseAvatarV2 RUN_REF_SPEED, so the Run clip plays at timeScale 1; server allows ~14 m/s.
export const JUMP_SPEED = 6.4;
export const WORLD_GRAVITY = -20;
/** m/s²: full run in ~0.15 s, stop from a run within ~0.55 m. Softer in the air and water. */
export const GROUND_ACCEL = 50;
export const AIR_ACCEL = 25;
/** A jump pressed just after walking off an edge still counts. */
export const COYOTE_SECONDS = 0.1;

/** Move a ground-plane velocity toward its target by at most `step`, without overshoot. */
export function approachVelocity(
  current: { x: number; z: number },
  target: { x: number; z: number },
  step: number,
) {
  const dx = target.x - current.x;
  const dz = target.z - current.z;
  const gap = Math.hypot(dx, dz);
  if (gap <= step) return { x: target.x, z: target.z };
  return { x: current.x + (dx / gap) * step, z: current.z + (dz / gap) * step };
}
