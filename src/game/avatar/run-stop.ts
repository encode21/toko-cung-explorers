import { MathUtils } from "three";

export type StopSide = "StopLeft" | "StopRight";
export const STOP_SECONDS = 0.74;
export const STOP_RELEASE = 0.2;
export const MIN_RUN_METRES = 10;

// Count ground travel, not time holding the stick. Position updates may skip a
// render frame and remote speed takes about 0.25s to decay after the last step.
export function createRunStop() {
  let previousX = 0,
    previousZ = 0,
    tracked = false;
  let distance = 0,
    gap = 0,
    elapsed = 0;
  let side: StopSide | undefined;

  function reset() {
    tracked = false;
    distance = gap = 0;
    side = undefined;
  }

  function update(
    dt: number,
    position: { x: number; z: number },
    running: boolean,
    speed: number,
    cycle: number,
  ) {
    const travel = tracked ? Math.hypot(position.x - previousX, position.z - previousZ) : 0;
    previousX = position.x;
    previousZ = position.z;
    tracked = true;
    // A discontinuity (teleport, respawn or stale remote position) is not a stride.
    if (travel > 1.25) {
      reset();
      return;
    }
    if (speed > 0.6) side = undefined;
    if (running && speed > 5 && travel > 0) {
      distance += travel;
      gap = 0;
    } else {
      gap += dt;
      if (gap > 0.34) distance = 0;
    }

    if (speed <= 0.48) {
      // Tolerate rounding from summing partial strides at the exact threshold.
      if (distance >= MIN_RUN_METRES - 1e-6) {
        side = cycle < 0.19 || cycle >= 0.69 ? "StopLeft" : "StopRight";
        elapsed = 0;
      }
      distance = 0;
    }
    if (!side) return;
    elapsed += dt;
    if (elapsed >= STOP_SECONDS - STOP_RELEASE) side = undefined;
    return side;
  }

  return { reset, update };
}

// Transfer weight onto the leading foot, bring the trailing foot in and rise
// without holding a squat. The hands settle a little later than the chest.
export function stopPose(side: StopSide, t: number, rest: number) {
  const ease = (a: number, b: number) => MathUtils.smoothstep(t, a, b);
  const lead = side === "StopLeft" ? 1 : -1;
  const load = ease(0, 0.32);
  const rise = ease(0.26, 0.98);
  const release = ease(0.18, 0.92);
  const gather = ease(0.02, 0.48);
  const recover = ease(0.48, 0.93);
  const shift = -0.042 * load * (1 - rise);
  return {
    height: 0.964 - 0.032 * load + (rest - 0.932) * rise,
    shift,
    sway: lead * (0.022 * load - 0.029 * ease(0.29, 0.68) + 0.007 * recover),
    lean: (16 - 4 * load) * (1 - rise),
    twist: lead * (0.56 - 0.64 * ease(0.03, 0.64) + 0.08 * release),
    limb(sign: number) {
      const front = sign === lead;
      const setDown = ease(0, 0.18);
      const pitch = front ? -6 * (1 - setDown) : 39 * (1 - gather);
      const lift = front
        ? 0.017 * (1 - setDown) + 0.016 * Math.sin(Math.PI * recover)
        : 0.072 * (1 - gather);
      const z = front ? 0.15 - 0.054 * setDown - 0.094 * recover : -0.36 + 0.3 * gather;
      return {
        z: z - shift,
        lift,
        pitch: MathUtils.degToRad(pitch),
        shoulder:
          6 -
          9 * load +
          9 * release +
          (front ? 1 : -1) * (24 * (1 - release) - 12 * load * (1 - rise)),
        flex: 68 - 24 * load - 31 * release,
      };
    },
  };
}
