import { MathUtils } from "three";

// +Z is forward, left heel strike starts a cycle. Select the knee coming
// through as the jump blends in, then keep it in front through touchdown.
export type JumpLead = -1 | 0 | 1;
export function jumpLead(cycle: number, speed: number): JumpLead {
  if (speed < 0.65) return 0;
  return cycle >= 0.12 && cycle < 0.62 ? -1 : 1;
}

export const FALL_SECONDS = 0.27;

// The moving jump enters from the current stride and exits into the next
// contact of that same gait. Physics alone supplies the arc of the body.
// Heights below are relative to the character, measured at the shoe sole.
export function jumpPose(lead: JumpLead, falling: boolean, t: number) {
  const { smoothstep, lerp, degToRad } = MathUtils;
  const still = lead === 0;
  const side = lead || 1;
  const rise = falling ? 1 : smoothstep(t, 0, 0.56);
  const tuck = falling ? 1 : smoothstep(t, 0.23, 1);
  const down = falling ? smoothstep(t, 0, 1) : 0;
  const open = falling ? Math.sin(Math.PI * t) : 0;
  const reach = falling ? smoothstep(t, 0.12, 1) : 0;
  const advance = (push: number, up: number, peak: number, land: number) =>
    lerp(push + (up - push) * rise + (peak - up) * tuck, land, down);
  return {
    height: still ? advance(0.99, 1.05, 1.05, 1.029) : advance(0.967, 0.99, 0.98, 0.951),
    sway: side * advance(-0.009, -0.004, 0, 0.002),
    lean: still ? advance(5, 2, 4, 4) : advance(12, 10, 8, 12.7),
    twist: side * advance(0.66, 0.92, 0.83, 0.91) * (still ? 0.28 : 1),
    shift: 0,
    // Shoulders in degrees: down in the push, up through the flight, then they sink on touchdown.
    shrug: advance(-4, 14, 10, -8),
    spread: 12 * open + 4 * tuck * (1 - down),
    limb(sign: number) {
      const front = sign === side;
      // Drive one thigh up, let the back heel follow later and reach
      // forward with the leading foot only after passing the apex.
      const pitch = front ? advance(18, 30, 28, -4) : advance(50, 58, 60, 82);
      const lift = front
        ? lerp(advance(0.19, 0.31, 0.39, 0.39), 0.004, reach)
        : advance(0, 0.11, 0.26, 0.43);
      const z = front
        ? advance(0.24, 0.28, 0.24, 0.32) + 0.095 * open
        : advance(-0.49, -0.57, -0.5, -0.446);
      const shoulder = front
        ? advance(52, 55, 58, 43) + 2 * open
        : advance(-16, -22, -20, -13) + 4 * open;
      const flex = front ? advance(41, 40, 32, 37) - 6 * open : advance(84, 88, 75, 81) - 9 * open;
      if (still) {
        // No forward reach on a standing hop. Long legs off the toes, a light bend at the top,
        // then both legs down together so a jump in place never forces an extra step.
        const flight = tuck * (1 - down);
        return {
          pitch: degToRad(advance(38, 34, front ? 20 : 28, 0)),
          // Pointed toes already raise the ankle, so let them hang below the level sole.
          lift: (front ? 0.01 : -0.05) * flight,
          z: (front ? 0.05 : -0.09) * flight,
          // Both arms swing up in front with the push and sink outward on the way down.
          shoulder: advance(14, front ? -34 : -42, front ? -24 : -30, -8),
          flex: advance(24, 42, 36, 24),
        };
      }
      return { pitch: degToRad(pitch), lift, z, shoulder, flex };
    },
  };
}
