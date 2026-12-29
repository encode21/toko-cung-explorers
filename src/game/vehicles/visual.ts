import type { RidePose } from "./model";

/** Full steering reaches half the racing lean at 12 m/s, approaching 50° at speed. */
export function panigaleVisual(
  speed: number,
  steer: number,
  previous: number,
  dt: number,
  wheelbase: number,
) {
  const target = ((50 * Math.PI) / 180) * steer * (speed ** 2 / (speed ** 2 + 12 ** 2));
  const roll = speed > 0 ? previous + (target - previous) * (1 - Math.exp(-10 * dt)) : 0;
  // The GLB's rounded rear and front tyres sink by about 13.5 and 6.5 cm × (1 − cos θ).
  const edge = 1 - Math.cos(roll);
  return { roll, lift: 0.1 * edge, pitch: (0.07 * edge) / wheelbase };
}

/** Both the model and every occupant use this transform; physics stays level. */
export function rideVisual(p: RidePose, time: number, bike: boolean, steer = 0, reduced = false) {
  const moving = Math.min(1, Math.abs(p.speed) / 4);
  return {
    lift: reduced ? 0 : Math.sin(time * 8) * 0.014 * moving,
    roll: reduced
      ? 0
      : bike
        ? steer * Math.min(0.16, Math.abs(p.speed) * 0.025)
        : -steer * Math.min(0.046, p.speed ** 2 * 0.00042),
  };
}
/** Cung Motor and round home displays complete one revolution in 36 seconds. */
export function turntableStep(seconds: number) {
  return reducedMotion() ? 0 : (seconds * 2 * Math.PI) / 36;
}

let motionPreference: MediaQueryList | undefined;
export function reducedMotion() {
  if (typeof window === "undefined") return false;
  motionPreference ??= window.matchMedia("(prefers-reduced-motion: reduce)");
  return motionPreference.matches;
}
