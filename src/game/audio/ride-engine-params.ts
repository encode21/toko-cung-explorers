/** Pure engine curves for the vehicle the local player rides (no imports: unit-testable). */
export type RideKind =
  "bebek" | "matic" | "car" | "sport-car" | "sporty" | "diesel" | "bajaj" | "truck";

interface EngineSpec {
  idle: number;
  top: number;
  cut: [number, number];
  /** Gear count; 0 = CVT (matic): rpm follows the throttle instead of shifting. */
  gears: number;
  wave: OscillatorType;
  harm: number;
  /** Firing-pulse amplitude modulation: depth, and rate as a multiple of the pitch. */
  chug: number;
  fire: number;
  vol: number;
}

// Pitches sit above ~45 Hz fundamentals plus an octave harmonic so phone speakers carry them.
// prettier-ignore
const SPEC: Record<RideKind, EngineSpec> = {
  bebek: { idle: 95, top: 360, cut: [1000, 3400], gears: 3, wave: "sawtooth", harm: 0.3, chug: 0.35, fire: 0.5, vol: 1 },
  matic: { idle: 85, top: 260, cut: [700, 2200], gears: 0, wave: "triangle", harm: 0.25, chug: 0.12, fire: 0.5, vol: 0.85 },
  car: { idle: 60, top: 200, cut: [600, 2000], gears: 4, wave: "sawtooth", harm: 0.3, chug: 0.1, fire: 1, vol: 1 },
  "sport-car": { idle: 74, top: 275, cut: [750, 2850], gears: 4, wave: "sawtooth", harm: 0.38, chug: 0.08, fire: 1, vol: 1.06 },
  sporty: { idle: 75, top: 300, cut: [900, 3200], gears: 4, wave: "sawtooth", harm: 0.5, chug: 0.05, fire: 1.5, vol: 1.1 },
  diesel: { idle: 50, top: 150, cut: [450, 1300], gears: 3, wave: "square", harm: 0.2, chug: 0.5, fire: 0.5, vol: 1 },
  bajaj: { idle: 120, top: 380, cut: [1500, 4200], gears: 3, wave: "square", harm: 0.45, chug: 0.55, fire: 1, vol: 0.9 },
  truck: { idle: 45, top: 130, cut: [400, 1200], gears: 3, wave: "square", harm: 0.2, chug: 0.4, fire: 0.5, vol: 1.1 },
};
const MODEL_KIND: Record<string, RideKind> = {
  motorcycle: "matic",
  "sport-bike": "sporty",
  scooter: "matic",
  convertible: "sport-car",
  "cung-velocity": "sport-car",
  "cung-raptor": "sport-car",
  "cung-m4-csl": "sport-car",
  "cung-eclipse": "sporty",
  pickup: "diesel",
  angkot: "diesel",
  jeepney: "diesel",
  bajaj: "bajaj",
  viar: "bajaj",
  truck: "truck",
};
const TOP_SPEED = 100 / 3.6; // m/s, advanceRide's forward target (RIDE_TOP_SPEED)

const clamp01 = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0));

/** Engine character for a ride model (car/mpv/van and unknown models sound like a car). */
export const rideEngineKind = (model: string): RideKind => MODEL_KIND[model] ?? "car";
export const rideEngineVoice = (kind: RideKind) => SPEC[kind];

const pace = (speed: number) => clamp01(Math.abs(Number.isFinite(speed) ? speed : 0) / TOP_SPEED);

// Gear ratios as the top-speed fraction that would hit redline in each gear: short low gears,
// a long top gear that cruises at ~70% revs at top speed instead of screaming on the limiter.
const FIRST = 0.32,
  LAST = 1.4;
const UPSHIFT = 0.92; // fraction of redline where the driver shifts up (needle in the orange zone)
const DOWNSHIFT = 0.55; // the lower gear would sit below this: drop to it
const reach = (kind: RideKind, gear: number) => {
  const { gears } = SPEC[kind];
  // Slightly bowed spread: even shift times despite the pull fading with speed (car: ~30/56/90 km/h).
  return gears < 2 ? LAST : FIRST + (LAST - FIRST) * (gear / (gears - 1)) ** 1.2;
};

/** 0-based gear the virtual gearbox is in at `speed` (always 0 for a CVT). */
export function rideGear(kind: RideKind, speed: number) {
  const { gears } = SPEC[kind];
  let gear = 0;
  while (gear < gears - 1 && pace(speed) / reach(kind, gear) > UPSHIFT) gear++;
  return gear;
}

/**
 * Gear with hysteresis: up one gear at the shift point, down only once the lower gear would be
 * comfortable again, so speed jitter at a boundary cannot make the box hunt. Stopping drops to first.
 */
export function holdRideGear(kind: RideKind, speed: number, current: number) {
  const { gears } = SPEC[kind];
  const v = pace(speed);
  if (!gears || v < 0.05) return 0;
  if (current < gears - 1 && v / reach(kind, current) > UPSHIFT) return current + 1;
  if (current > 0 && v / reach(kind, current - 1) < DOWNSHIFT) return current - 1;
  return current;
}

/** Rev-counter needle (0..1) where the orange redline zone starts; the box upshifts only past it. */
export const RIDE_REDLINE = 0.84;

/** Load the engine actually feels: full on the gas while gaining speed, light once cruising near top speed. */
export const rideLoad = (speed: number, throttle: number) =>
  clamp01(Math.abs(throttle)) * (1 - 0.6 * pace(speed) ** 2);

/** Where the virtual rpm heads: geared engines climb then drop at each shift; a CVT holds revs by throttle. */
export function rideRpmTarget(
  kind: RideKind,
  speed: number,
  throttle: number,
  gear = rideGear(kind, speed),
) {
  const { gears } = SPEC[kind],
    load = clamp01(Math.abs(throttle));
  if (!gears) return clamp01(0.45 * load + 0.4 * pace(speed));
  return clamp01(0.1 + 0.8 * Math.min(1, pace(speed) / reach(kind, gear)) + 0.1 * load);
}

export function rideEngineParams(
  kind: RideKind,
  speed: number,
  throttle: number,
  brake: boolean,
  rpm: number,
  slip?: number,
) {
  const s = SPEC[kind],
    r = clamp01(rpm),
    load = clamp01(Math.abs(throttle)),
    pace = clamp01(Math.abs(speed) / TOP_SPEED),
    fast = Math.abs(Number.isFinite(speed) ? speed : 0),
    skid = clamp01(slip ?? (brake ? (fast - 4) / 14 : 0)),
    pitch = s.idle + (s.top - s.idle) * r;
  return {
    pitch,
    cutoff: s.cut[0] + (s.cut[1] - s.cut[0]) * (0.5 * r + 0.5 * load),
    // Louder with road speed, not only with the gas.
    motor: s.vol * (0.035 + 0.05 * r + 0.04 * load + 0.04 * pace),
    pulse: pitch * s.fire,
    tires: 0.05 * pace * pace,
    // Light sideways slip must already cut through the motor as the first marks appear.
    squeal: 0.83 * skid ** 0.6,
    scrape: 0.15 * skid ** 0.76,
    squealPitch: (brake ? 585 : 685) + Math.min(27, fast) * 10 + skid * 145,
  };
}
