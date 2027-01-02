/** Look and feel of riding. Nothing here changes speed or steering. */
export type Suspension = {
  /** Nose-down pitch in radians and heave in metres, each on its own spring. */
  dive: number;
  heave: number;
  vDive: number;
  vHeave: number;
  /** Smoothed acceleration. Other players' speed arrives in 10 Hz steps. */
  push: number;
  climb: number;
};
export const suspension = (): Suspension => ({
  dive: 0,
  heave: 0,
  vDive: 0,
  vHeave: 0,
  push: 0,
  climb: 0,
});
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));
const STEP = 1 / 120;

/**
 * The fork dips under braking, the tail squats under drive, and both bounce over bumps.
 * `speed` is metres per second, `rise` the climb of the road in metres per second.
 */
export function stepSuspension(
  s: Suspension,
  from: { speed: number },
  to: { speed: number; rise: number },
  dt: number,
) {
  if (dt <= 0) return s;
  const raw = clamp((to.speed - from.speed) / dt, -14, 9);
  s.push += (raw - s.push) * (1 - Math.exp(-10 * dt));
  // A sudden change of slope throws the body against its springs.
  s.vHeave = clamp(s.vHeave - clamp(to.rise - s.climb, -3, 3) * 0.14, -0.6, 0.6);
  s.climb = to.rise;
  const target = clamp(-s.push * (s.push < 0 ? 0.0062 : 0.0042), -0.035, 0.075);
  const steps = Math.max(1, Math.ceil(dt / STEP)),
    h = dt / steps;
  for (let i = 0; i < steps; i++) {
    s.vDive += (190 * (target - s.dive) - 13 * s.vDive) * h;
    s.dive += s.vDive * h;
    s.vHeave += (-230 * s.heave - 11 * s.vHeave) * h;
    s.heave = clamp(s.heave + s.vHeave * h, -0.06, 0.05);
  }
  return s;
}

/** The clutch opens during an upshift: the drive is gone for a moment and the nose drops. */
export const shiftCut = (box: { lift: number; upshiftAge: number } | undefined, speed: number) =>
  box && box.upshiftAge < 0.6 ? box.lift * Math.min(1, Math.abs(speed) / 4) : 0;

/** Four wheels and a long wheelbase move the same body far less. */
export const carSprings = (s: Suspension): Suspension => ({
  ...s,
  dive: s.dive * 0.42,
  heave: s.heave * 0.6,
});

/** Keep both tyres on the road while the body moves on its springs. */
export function plantWheels(
  wheels: readonly (readonly number[])[],
  s: Suspension,
  offsets?: readonly number[],
) {
  return wheels.map(([, , z], i) => (offsets?.[i] ?? 0) + z! * Math.sin(s.dive) - s.heave);
}

const ease = (a: number, b: number, n: number) => {
  const t = clamp((n - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
/** Degrees added to the normal lens. Full at 90% of the top speed, or 200 km/h in a supercar. */
export const speedLens = (speed: number, topKmh: number) =>
  15 * ease(4, Math.min(200, topKmh * 0.9) / 3.6, Math.abs(speed));

/** 0 to 1. The air only becomes visible above about 55 km/h. */
export const windRush = (speed: number) => ease(15, 46, Math.abs(speed));

/** Small tremor of the rider's own camera, in radians. Continuous, so it never depends on FPS. */
export function roadTremor(time: number, speed: number, rough: number) {
  const amount =
    0.0011 * ease(12, 50, Math.abs(speed)) + 0.0042 * rough * ease(1, 9, Math.abs(speed));
  return {
    pitch: amount * (Math.sin(time * 47) + 0.6 * Math.sin(time * 71 + 1.3)),
    roll: amount * 0.7 * (Math.sin(time * 39 + 2.1) + 0.5 * Math.sin(time * 63)),
  };
}
