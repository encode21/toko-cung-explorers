import { MathUtils } from "three";
import type { FlightPose } from "./cat-rig";

/** One continuous phase per mount. Wrapping after two strokes also keeps
 * the mecha tail's half-speed wave continuous. */
export class FlightStroke {
  phase = 0;
  power = 1;
  glide = 0;
  dive = 0;
  legTuck = 0;
  private lift = 0;

  advance(
    dt: number,
    rate: number,
    air: number,
    flying: boolean,
    flight?: FlightPose,
    serpentine = false,
  ) {
    const controls = flying ? flight : undefined;
    const vertical = controls?.climb ?? 0;
    const lift = MathUtils.smoothstep(vertical, 0, 0.82);
    const dive = MathUtils.smoothstep(-vertical, 0.1, 0.93);
    const cruise = MathUtils.clamp(controls?.glide ?? 0, 0, 1);
    // Legs stay tucked at speed even when the wings power a steep climb.
    this.legTuck = MathUtils.damp(this.legTuck, Math.max(cruise, dive), 7, dt);
    // Climbing always needs power, even at boost speed. Fade the stroke
    // out before folding the wings and reopen them before resuming it.
    this.glide = MathUtils.damp(
      this.glide,
      Math.max(dive, cruise * (1 - lift)),
      dive > this.dive ? 10 : 6,
      dt,
    );
    this.dive = MathUtils.damp(this.dive, dive, dive > this.dive ? 5 : 9, dt);
    this.lift = MathUtils.damp(this.lift, lift, 7, dt);
    this.power = 1 - 0.96 * this.glide + 0.065 * this.lift;
    const previous = this.phase;
    this.phase =
      (previous + dt * rate * (1 + 0.27 * this.lift - 0.24 * this.glide)) % (4 * Math.PI);
    if (flight)
      flight.beat =
        flying &&
        air > 0.45 &&
        (serpentine || this.power > 0.45) &&
        Math.sin(previous) > 0 &&
        Math.sin(this.phase) <= 0;
    return this.phase;
  }
}
