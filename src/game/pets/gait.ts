import { MathUtils } from "three";

const { smoothstep, damp } = MathUtils;
const tau = 2 * Math.PI;
const sides = [-1, 1];

// Round off the singularity as the leg straightens. The caller can fit the
// lower link to the remaining distance without snapping the knee through zero.
export function softKnee(distance: number, length: number) {
  const slack = 1 - distance / (2 * length);
  const bend = slack < 0.145 ? 0.029 + 0.116 * Math.exp((slack - 0.145) / 0.116) : slack;
  return Math.acos(1 - bend);
}

/** One clock per animal. Units are local metres and seconds, including when mounted.
 * Phase zero is the middle of a forefoot's stance. Keep phase across gait changes. */
export class GroundGait {
  wave = 0;
  shoulders = 0;
  hips = 0;
  bounce = 0;
  pitch = 0;
  tail = 0;
  tip = 0;
  run = 0;
  moving = 0;
  pace = 0;
  private walk = 1;
  private strength = 0;
  private cycleLength = 0;
  private stance = 0;
  private readonly paws = Array.from({ length: 4 }, () => ({ stride: 0, lift: 0, roll: 0 }));

  constructor(
    private readonly height: number,
    private readonly knuckleGrowth?: number,
  ) {}

  advance(speed: number, dt: number) {
    const delta = MathUtils.clamp(dt, 0, 0.08);
    this.pace = damp(this.pace, Math.abs(speed), 12, delta);
    // Tiny hatchlings can cover many body lengths per second while
    // catching up. Bound the swing through a short, light skipping gait.
    const v = this.pace / this.height;
    // Blend into movement even if the first frame arrives at full speed.
    this.strength += MathUtils.clamp(smoothstep(v, 0, 1.05) - this.strength, -6 * delta, 6 * delta);
    this.moving = smoothstep(this.strength, 0, 1);
    this.walk = damp(this.walk, 1 - smoothstep(v, 1.65, 3.55), 9, delta);
    const knuckle = this.knuckleGrowth !== undefined;
    const growth = this.knuckleGrowth ?? 1;
    this.run = damp(this.run, knuckle ? smoothstep(v, 3.1, 6.2) : smoothstep(v, 4.2, 8), 9, delta);
    // A medium dog covers ~0.96 m per stride at 1.2 m/s. Lengthen the
    // airborne part first so short legs do not cycle frantically to keep up.
    // A grown gorilla reaches further than a cub and bounds at a lower cadence.
    const length = knuckle
      ? Math.max(1.43 + v * (0.151 + growth * (0.145 + 0.195 * this.run)), v / 3.12)
      : Math.max(1.34 + v * (0.221 + 0.085 * this.run), v / 3.1);
    this.cycleLength = this.height * length;
    this.stance = Math.min(
      0.505 + 0.104 * this.walk - (0.166 + 0.099 * growth) * this.run,
      (0.94 * 13) / Math.max(v, 13) / length,
    );
    this.wave = (this.wave + (delta * tau * v) / length) % tau;

    const a = this.wave;
    const twist = (0.17 - 0.115 * this.run) * this.moving;
    this.shoulders = twist * Math.cos(a);
    this.hips = -twist * Math.cos(a - 0.31);
    this.tail = -twist * Math.cos(a - 0.84);
    this.tip = -twist * Math.cos(a - 1.51);
    // Lower under load. At a gallop the chest accepts weight first, then
    // the hindquarters compress for the next push.
    const load = Math.cos(2 * a - 0.42);
    this.bounce =
      this.moving *
      this.height *
      MathUtils.lerp(-0.054 - 0.032 * load, -0.013 + 0.086 * load, this.run);
    this.pitch =
      this.moving *
      MathUtils.lerp(0.022 * Math.sin(2 * a - 0.24), 0.11 * Math.sin(a - 0.12), this.run);

    for (const side of sides) {
      this.step(true, side);
      this.step(false, side);
    }
  }

  paw(front: boolean, side: number) {
    return this.paws[(front ? 0 : 2) + (side > 0 ? 1 : 0)]!;
  }

  private step(front: boolean, side: number) {
    const sample = this.paw(front, side);
    // Four separate beats at a walk, opposing diagonals at a trot, staggered
    // fore and hind pairs with a flight interval when galloping.
    const offset =
      (front ? 0 : 0.5 - 0.205 * this.walk) +
      (side > 0 ? 0.5 : 0) +
      side * (this.knuckleGrowth !== undefined ? 0.167 : 0.193) * this.run;
    const cycle = (this.wave / tau + offset + 0.5 * this.stance + 1) % 1;
    const u = Math.max(0, (cycle - this.stance) / (1 - this.stance));
    const s = u * u * (3 - 2 * u);
    const arc = Math.sin(Math.PI * u);
    const swingLift = arc * arc;
    const lift =
      swingLift + smoothstep(this.cycleLength / this.height, 5, 11) * 0.65 * (arc - swingLift);
    // Match ground velocity on both sides of contact. Limit overshoot on
    // long bounds without changing the slope at push-off and touchdown.
    const travel = this.cycleLength * this.moving;
    const reach = 0.5 * this.stance * travel;
    const swing = travel * (1 - this.stance);
    const brake =
      1 +
      (swing / this.height) * 60 * Math.max(1, swing / (5 * this.height)) ** 2 * (u * (1 - u)) ** 2;
    sample.stride =
      u === 0
        ? reach - cycle * travel
        : reach * (2 * s - 1) - (swing * u * (1 - u) * (1 - 2 * u)) / brake;
    sample.lift = (1.68 * lift * this.moving) / (1 + 0.68 * lift);
    sample.roll = sample.lift * ((front ? 0.32 : 0.26) + 0.64 * Math.cos(Math.PI * u));
  }
}
