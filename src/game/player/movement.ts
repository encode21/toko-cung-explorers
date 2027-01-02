/** Canonical movement tuning shared by Player and traversal checks. */
export const WALK_SPEED = 3.6;
export const RUN_SPEED = 7.4; // = BaseAvatarV2 RUN_REF_SPEED, so the Run clip plays at timeScale 1; server allows ~14 m/s.
/** About 0.8 m high. Any lower and nobody can jump from a speedboat back onto the jetty. */
export const JUMP_SPEED = 5.6;
export const WORLD_GRAVITY = -20;
/** Hang for a moment at the top of a jump, then come down with weight. */
export const jumpGravity = (vy: number) => (Math.abs(vy) < 1.4 ? 0.6 : vy < 0 ? 1.15 : 1);
/** m/s²: full run in ~0.15 s, stop from a run within ~0.55 m. Softer in the air and water. */
export const GROUND_ACCEL = 50;
export const AIR_ACCEL = 25;
/** A jump pressed just after walking off an edge still counts. */
export const COYOTE_SECONDS = 0.1;

/** An accepted jump fires exactly once, even at an edge, after a short bend of the knees. */
export function advanceTakeoff(
  jump: { anticipation: number; landing: number },
  delta: number,
  accepted?: number,
) {
  if (accepted !== undefined) {
    jump.landing = 0;
    jump.anticipation = accepted;
  } else {
    if (jump.anticipation <= 0) return false;
    jump.anticipation = Math.max(0, jump.anticipation - delta);
  }
  return jump.anticipation === 0;
}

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

type Horizontal = { x: number; z: number };

/** Measure horizontal travel against the supporting surface, in metres/second.
 * Rapier can advance zero or several times between rendered frames. */
export function createStrideMeter() {
  let elapsed = 0;
  let seconds = 0;
  let sampled = false;
  let continuous = false;
  let x = 0,
    z = 0,
    vx = 0,
    vz = 0,
    belt = 0;
  let speed = 0;
  return {
    tick(dt: number) {
      elapsed += dt;
    },
    // A frame that exits early (teleport, boarding, etc.) breaks the sample pair.
    beginFrame() {
      seconds = elapsed;
      elapsed = 0;
      continuous = sampled;
      sampled = false;
    },
    sample(p: Horizontal, walk: Horizontal, beltSpeed: number) {
      sampled = walk.x !== 0 || walk.z !== 0;
      if (!sampled) speed = 0;
      else if (!continuous) speed = Math.hypot(walk.x, walk.z);
      else if (seconds > 0) {
        const dx = p.x - x;
        const dz = p.z - z - belt * seconds;
        // Reject a wall solver pushing us backwards. A glancing contact still
        // counts the distance slid along the wall, not the input into it.
        const actual = dx * vx + dz * vz > 0 ? Math.hypot(dx, dz) / seconds : 0;
        speed = actual < 0.1 ? 0 : Math.min(RUN_SPEED, actual);
      }
      // No tick means keep the last speed, but the next tick uses the latest input.
      x = p.x;
      z = p.z;
      vx = walk.x;
      vz = walk.z;
      belt = beltSpeed;
      return speed;
    },
  };
}
