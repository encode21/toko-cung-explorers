import type { RidePose } from "./model";
import type { MotorcycleModel } from "./motorcycles";

/** The tyres roll onto their shoulders as the frame banks. */
export function motorcycleVisual(model: MotorcycleModel, roll: number, wheelbase: number) {
  const edge = 1 - Math.cos(roll);
  if (model !== "cung-eclipse")
    return { roll, lift: (model === "sport-bike" ? 0.075 : 0.1) * edge, pitch: 0 };
  // The Panigale's rear and front tyre profiles differ by 7 cm.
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
