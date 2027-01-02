import type { VehicleKind } from "../vehicles/definitions";
import type { MotorcycleModel } from "../vehicles/motorcycles";
import { REVERSE_SPEED, vehiclePerformance } from "../vehicles/performance.ts";

/** Engine and transmission curves, shared by the dashboard, exhaust and audio. */
export type RideKind =
  "electric" | "bebek" | "matic" | "car" | "sport-car" | "sporty" | "diesel" | "bajaj" | "truck";

interface EngineSpec {
  idle: number;
  top: number;
  cut: [number, number];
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
  electric: { idle: 0, top: 0, cut: [0, 0], wave: "sine", harm: 0, chug: 0, fire: 0, vol: 0 },
  bebek: { idle: 95, top: 360, cut: [1000, 3400], wave: "sawtooth", harm: 0.3, chug: 0.35, fire: 0.5, vol: 1 },
  matic: { idle: 85, top: 260, cut: [700, 2200], wave: "triangle", harm: 0.25, chug: 0.12, fire: 0.5, vol: 0.85 },
  car: { idle: 60, top: 200, cut: [600, 2000], wave: "sawtooth", harm: 0.3, chug: 0.1, fire: 1, vol: 1 },
  "sport-car": { idle: 74, top: 275, cut: [750, 2850], wave: "sawtooth", harm: 0.38, chug: 0.08, fire: 1, vol: 1.06 },
  sporty: { idle: 75, top: 300, cut: [900, 3200], wave: "sawtooth", harm: 0.5, chug: 0.05, fire: 1.5, vol: 1.1 },
  diesel: { idle: 50, top: 150, cut: [450, 1300], wave: "square", harm: 0.2, chug: 0.5, fire: 0.5, vol: 1 },
  bajaj: { idle: 120, top: 380, cut: [1500, 4200], wave: "square", harm: 0.45, chug: 0.55, fire: 1, vol: 0.9 },
  truck: { idle: 45, top: 130, cut: [400, 1200], wave: "square", harm: 0.2, chug: 0.4, fire: 0.5, vol: 1.1 },
};
const MODEL_KIND: Record<string, RideKind> = {
  motorcycle: "matic",
  "sport-bike": "sporty",
  scooter: "matic",
  "cung-eclipse": "sporty",
  pickup: "diesel",
  angkot: "diesel",
  jeepney: "diesel",
  bajaj: "bajaj",
  viar: "bajaj",
  truck: "truck",
};
const REFERENCE_SPEED = 100 / 3.6; // m/s for the original gear curves and tire volume

const clamp01 = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0));

/** Engine character for a ride model (car/mpv/van and unknown models sound like a car). */
export function rideEngineKind(model: string): RideKind {
  const spec = vehiclePerformance(model);
  if (spec.electric) return "electric";
  return MODEL_KIND[model] ?? (spec.sport ? "sport-car" : "car");
}
export const rideEngineVoice = (kind: RideKind) => SPEC[kind];

const pace = (speed: number) =>
  clamp01(Math.abs(Number.isFinite(speed) ? speed : 0) / REFERENCE_SPEED);

// Full-throttle shift speeds as a fraction of the model's unboosted top speed.
// Gear counts follow the car. Ratios and cut times are tuned for the game's
// shorter streets. The two Toyota CVTs use simulated sequential steps.
function transmission(cutMs: number, ...up: number[]) {
  return { up, cut: cutMs / 1000 };
}
type Transmission = ReturnType<typeof transmission>;
// Keep the original gear spread and clutch response on two-wheelers.
function bikeTransmission(gears: number) {
  const up = Array.from(
    { length: gears - 1 },
    (_, i) => 0.92 * (0.32 + 1.08 * (i / (gears - 1)) ** 1.2),
  );
  return transmission(400, ...up);
}
const bikeEngine = (kind: RideKind) => kind === "bebek" || kind === "sporty" || kind === "matic";
const singleSpeed = transmission(0);
const sportManual = transmission(230, 0.23, 0.41, 0.58, 0.74, 0.9);
const automatic = transmission(200, 0.21, 0.39, 0.56, 0.73, 0.89);
const utility = transmission(280, 0.24, 0.45, 0.67, 0.88);
const byKind: Record<RideKind, Transmission> = {
  electric: singleSpeed,
  matic: singleSpeed,
  bebek: bikeTransmission(3),
  sporty: bikeTransmission(4),
  bajaj: transmission(270, 0.26, 0.55, 0.86),
  car: automatic,
  "sport-car": sportManual,
  diesel: utility,
  truck: transmission(300, 0.21, 0.43, 0.65, 0.87),
};
// Explicit shift points in km/h keep the quick first shift independent of top
// speed. Normalize once so the HUD, sound and flames share the same gearbox.
function showroomBox(model: string, cutMs: number, ...kmh: number[]) {
  const top = vehiclePerformance(model).topKmh;
  return [model, transmission(cutMs, ...kmh.map((speed) => speed / top))] as const;
}
const byModel = new Map([
  showroomBox("cung-eclipse", 120, 110, 161, 207, 246, 282),
  showroomBox("cung-velocity", 110, 42, 86, 136, 191, 248, 300),
  showroomBox("cung-nsx", 145, 46, 98, 155, 214),
  showroomBox("cung-eclipse-gsx", 155, 43, 89, 142, 197),
  showroomBox("cung-rx7", 150, 44, 93, 148, 205),
  showroomBox("cung-mini", 160, 36, 73, 112, 152, 190, 218),
  showroomBox("cung-supra", 165, 46, 99, 156, 218, 285),
  showroomBox("cung-m4-csl", 135, 35.6, 72, 113, 157, 202, 245, 286),
  showroomBox("sport", 230, 43.2, 84, 131, 180, 224),
  showroomBox("sedan", 220, 37.4, 79, 132, 189, 245),
  showroomBox("cung-imperial", 210, 26.4, 54, 87, 122, 159, 195, 230),
  showroomBox("baja-ev", 200, 31.1, 65, 103, 141, 177),
  showroomBox("cung-raptor", 180, 22.7, 41, 59, 76, 94, 112, 129, 146, 162),
  showroomBox("family-mpv", 145, 21.3, 38, 55, 73, 92, 112, 131, 150, 167),
  showroomBox("luxury-van", 165, 27, 51, 77, 104, 130, 155),
]);
const v4Transmission = byModel.get("cung-eclipse");

// Neutral revs use each car's existing voice. These limits and rise rates
// are game tuning, independent of gear ratios, acceleration and top speed.
// These cars share the lift controller. A zero delay still enables afterfire.
const liftDelays = {
  "cung-velocity": 0,
  "cung-supra": 0.075,
  "cung-eclipse-gsx": 0.072,
  "cung-rx7": 0.068,
  "cung-nsx": 0.085,
} satisfies Partial<Record<VehicleKind, number>>;

// The GT-R has a separate two-step controller. Electric cars stay silent.
type PedalModel = Exclude<
  VehicleKind,
  "sport" | keyof typeof liftDelays | "city-car" | "cung-taycan"
>;
function rev(limit: number, rise: number, pitch: number, brightness: number, limiterHz = 0) {
  return { limit, rise, pitch, brightness, limiterHz };
}
const parkedRevs = {
  "cung-mini": rev(0.81, 2.74, 1.16, 0.96, 8),
  "cung-m4-csl": rev(0.84, 2.75, 1.13, 0.86, 7),
  sedan: rev(0.88, 3.12, 1.36, 1.18, 9),
  "cung-imperial": rev(0.59, 1.47, 0.77, 0.28),
  "baja-ev": rev(0.76, 2.23, 1.07, 0.83),
  "family-mpv": rev(0.69, 1.86, 0.97, 0.65),
  "luxury-van": rev(0.63, 1.62, 0.87, 0.43),
  "cung-raptor": rev(0.62, 1.48, 1, 1),
  convertible: rev(0.81, 2.52, 1.12, 1),
  car: rev(0.72, 2.06, 1, 0.9),
  mpv: rev(0.68, 1.76, 0.94, 0.7),
  van: rev(0.6, 1.52, 0.9, 0.56),
  "double-cabin": rev(0.55, 1.38, 0.81, 0.48),
  pickup: rev(0.57, 1.37, 1.06, 0.92),
  angkot: rev(0.53, 1.21, 0.94, 0.76),
  jeepney: rev(0.51, 1.14, 0.84, 0.62),
  "bromo-jeep": rev(0.56, 1.36, 0.86, 0.6),
  truck: rev(0.48, 1.08, 0.77, 0.58),
  bajaj: rev(0.74, 2.13, 1.11, 1),
  viar: rev(0.67, 1.8, 0.93, 0.86),
  motorcycle: rev(0.74, 2.5, 1.08, 1.02),
  scooter: rev(0.7, 2.3, 1.05, 0.95),
  "sport-bike": rev(0.86, 3.5, 1.14, 1.08, 9),
  "cung-eclipse": rev(0.9, 3.9, 1.12, 1.1, 11),
} satisfies Record<PedalModel, ReturnType<typeof rev>>;

/** Seed at the right gear for a car that's already moving. */
export function rideGear(kind: RideKind, speed: number, drive = byKind[kind]) {
  if (speed < 0) return 0;
  const v = pace(speed);
  let gear = 0;
  while (gear < drive.up.length && v >= drive.up[gear]!) gear++;
  return gear;
}

/** One step at a time with a different downshift threshold to avoid hunting. */
export function holdRideGear(kind: RideKind, speed: number, current: number, drive = byKind[kind]) {
  const v = pace(speed);
  if (speed < 0 || !drive.up.length || v < 0.05) return 0;
  if (current < drive.up.length && v >= drive.up[current]!) return current + 1;
  const downshift = drive === v4Transmission ? 0.83 : bikeEngine(kind) ? 0.55 / 0.92 : 0.78;
  if (current > 0 && v < drive.up[current - 1]! * downshift) return current - 1;
  return current;
}

/** Rev-counter needle (0..1) where the orange redline zone starts; the box upshifts only past it. */
export const RIDE_REDLINE = 0.84;

// Forward ratios use normalized road speed. R is a single long gear in actual m/s,
// independent of the model's top speed and the driver's input device.
const gearSpeed = (speed: number, scale: number) => (speed < 0 ? speed : speed * scale);
const reversePace = (speed: number) => clamp01(-speed / REVERSE_SPEED);

export const rideLoad = (speed: number, throttle: number) =>
  clamp01(Math.abs(throttle)) *
  (speed < 0 ? 0.35 - 0.18 * reversePace(speed) : 1 - 0.6 * pace(speed) ** 2);

/** Where the virtual rpm heads: geared engines climb then drop at each shift; a CVT holds revs by throttle. */
export function rideRpmTarget(
  kind: RideKind,
  speed: number,
  throttle: number,
  gear = rideGear(kind, speed),
  drive = byKind[kind],
) {
  const load = clamp01(Math.abs(throttle));
  if (kind === "electric") return 0.8 * pace(speed);
  if (speed < 0) return (kind === "matic" ? 0 : 0.1) + 0.22 * reversePace(speed) + 0.08 * load;
  if (!drive.up.length) return clamp01(0.45 * load + 0.4 * pace(speed));
  const edge = drive.up[gear];
  // Keep sixth close to fifth on the V4, including the transition to full speed.
  const topReach = drive === v4Transmission ? 1.16 : 1.4;
  const reach = edge === undefined ? topReach : edge / (bikeEngine(kind) ? 0.92 : 0.94);
  return clamp01(0.1 + 0.8 * Math.min(1, pace(speed) / reach) + 0.1 * load);
}

/** Seed at the current pace when joining a moving car. No synthetic shift on mount. */
export function createGearbox(kind: RideKind, speed: number, topKmh = 100, model?: string) {
  const scale = 100 / topKmh;
  const drive = byModel.get(model ?? "") ?? byKind[kind];
  const v = gearSpeed(speed, scale);
  const gear = rideGear(kind, v, drive);
  const liftDelay =
    model && Object.hasOwn(liftDelays, model)
      ? liftDelays[model as keyof typeof liftDelays]
      : undefined;
  return {
    kind,
    drive,
    scale,
    gear,
    rpm: rideRpmTarget(kind, v, 0, gear, drive),
    load: 0,
    lift: 0,
    upshiftAge: Infinity,
    parkedRev:
      model && Object.hasOwn(parkedRevs, model)
        ? { ...parkedRevs[model as PedalModel], mix: 0 }
        : undefined,
    blowOff:
      model === "sport" || liftDelay !== undefined
        ? { armed: false, peak: 0, age: Infinity, limiterPhase: Infinity }
        : undefined,
    afterfire:
      liftDelay !== undefined
        ? {
            age: Infinity,
            serial: 0,
            liftDelay,
            delay: 0,
            rpm: 0,
            gasTime: 0,
            cooldown: 0,
            stationary: false,
            revving: false,
          }
        : undefined,
  };
}
export type RideGearbox = ReturnType<typeof createGearbox>;

/** Match the rounded HUD speed. Only an actual pedal press can arm the
 * valve, never the starter flare, a passenger or a stationary idle. */
export function stepStationaryRev(
  box: RideGearbox,
  stopped: boolean,
  launch: boolean,
  throttle: number,
  dt: number,
) {
  const rev = box.parkedRev;
  if (rev) {
    // The drivetrain remains unloaded. Ease the sound back to idle with RPM.
    if (launch) box.rpm = Math.min(rev.limit, box.rpm + rev.rise * dt);
    rev.mix =
      launch || (rev.mix && !throttle && stopped)
        ? clamp01((box.rpm - 0.11) / (rev.limit - 0.11))
        : 0;
  }
  const valve = box.blowOff;
  if (!valve) return;
  if (!launch || !stopped) valve.limiterPhase = Infinity;
  const pressing = stopped && (launch || throttle > 0);
  if (pressing) {
    valve.peak = valve.armed ? Math.max(valve.peak, box.rpm) : box.rpm;
    valve.age = Infinity;
  } else if (!stopped || throttle < 0) {
    valve.age = Infinity;
  } else if (valve.armed && valve.peak > 0.15) {
    valve.age = 0;
  } else {
    valve.age += dt;
  }
  valve.armed = pressing;
}

/** Step once per simulation frame, even with audio muted. Use the normal final drive
 * during NOS as well, so pressing boost never moves the gear thresholds. */
export function stepGearbox(
  box: RideGearbox,
  speed: number,
  throttle: number,
  brake: boolean,
  dt: number,
  driverInput = true,
) {
  const { kind, gear, drive } = box;
  const v = gearSpeed(speed, box.scale);
  if (speed < 0) box.upshiftAge = Infinity;
  box.upshiftAge += dt;
  const held = holdRideGear(kind, v, gear, drive);
  const bike = bikeEngine(kind);
  const ready = bike ? box.upshiftAge > 0.55 : box.upshiftAge >= drive.cut + 0.08;
  if (held < gear && (held === 0 || (!bike && brake) || ready)) {
    box.gear = held;
    box.upshiftAge = Infinity;
  } else if (
    held > gear &&
    box.rpm >= RIDE_REDLINE &&
    ready &&
    throttle > 0 &&
    !brake &&
    speed > 0
  ) {
    box.gear = held;
    box.upshiftAge = 0;
  }
  // Cut immediately so a short shift is audible even at 20 fps. The engine
  // settles at the next ratio before the clutch finishes engaging.
  const age = box.upshiftAge;
  const release = bike ? 0.07 : drive.cut * 0.3;
  box.lift =
    age >= drive.cut
      ? 0
      : bike && age < release
        ? age / release
        : 1 - (Math.max(0, age - release) / (drive.cut - release)) ** 2;
  box.load = rideLoad(v, brake ? 0 : throttle) * (1 - box.lift);
  const target = rideRpmTarget(kind, v, box.load, box.gear, drive);
  const fire = box.afterfire;
  if (fire) {
    // A shift also cuts engine load. Only a sustained pedal press followed by
    // a real lift can start another burst.
    const forward = driverInput && !brake && speed > 0.3 && box.gear === gear;
    const coast = forward && throttle === 0 && age >= 0.19;
    // Only the explicit stationary rev controller may arm a burst under brake.
    fire.stationary =
      fire.stationary &&
      driverInput &&
      Math.abs(speed) < 0.3 &&
      throttle === 0 &&
      fire.age < 0.5 + fire.delay;
    fire.age = coast || fire.stationary ? fire.age + dt : Infinity;
    fire.cooldown = Math.max(0, fire.cooldown - dt);
    if (
      coast &&
      dt > 0 &&
      fire.gasTime >= 0.1 &&
      !fire.cooldown &&
      box.rpm > 0.5 &&
      target < box.rpm
    ) {
      fire.rpm = box.rpm;
      fire.delay = fire.liftDelay;
      fire.serial++;
      fire.age = 0;
      fire.cooldown = 0.5;
    }
    fire.gasTime = forward && throttle >= 0.5 ? fire.gasTime + Math.min(dt, 0.05) : 0;
  }
  if (age === 0 && !bike) return; // Preserve the redline on the shift frame even at low FPS.
  let rate = 1.8;
  if (speed < 0) rate = 4;
  else if (box.lift > 0) rate = bike ? 6 : 3 / drive.cut;
  else if (target > box.rpm) rate = bike ? 8 : 15;
  else if (throttle > 0) rate = bike ? 6 : 8;
  box.rpm += (target - box.rpm) * (1 - Math.exp(-rate * dt));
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
    pace = clamp01(Math.abs(speed) / REFERENCE_SPEED),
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
