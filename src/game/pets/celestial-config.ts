import { adultSizes } from "./model";

const adultScale = adultSizes.celestial.scale;

// Distances and visual lifts are in world metres. Timings use the simulation
// clock, never wall time. Low/Medium/High caps are shared by the whole scene.
export type Tier = 0 | 1 | 2;
export const limits = [
  { pets: 1, specials: 1, sprites: 12, segments: 0, calls: 2, hz: 15 },
  { pets: 3, specials: 1, sprites: 32, segments: 12, calls: 4, hz: 24 },
  { pets: 5, specials: 2, sprites: 64, segments: 32, calls: 6, hz: 30 },
] as const;
export const palette = {
  pearl: 0xfff9ed,
  gold: 0xffd580,
  sky: 0x55cfff,
  sapphire: 0x4266ff,
  violet: 0xa78bfa,
  star: 0xe2f7ff,
};
export const celestial = {
  enabled: true,
  near: 8,
  far: 18,
  hysteresis: 0.15,
  settle: 1,
  enter: 0.065,
  exit: 0.22,
  cut: 4,
  release: 0.18,
  restAfter: 156,
  cooldown: 120,
  separation: 20,
  relax: [2, 4],
  blink: [3, 7],
  shimmer: [18, 30],
  scale: [0.19, 0.51, 0.74, adultScale],
  height: [0.31, 1.08, 1.88, 2.63 * adultScale],
} as const;
export const schedule = {
  // min delay, max delay, min duration, max duration
  blessing: [60, 85, 5, 5],
  awakening: [90, 120, 8, 8],
  stars: [45, 60, 3, 4],
  levitate: [30, 45, 3, 4],
  affection: [20, 35, 2, 3],
  stretch: [12, 20, 2, 3],
  look: [8, 15, 1.6, 2.4],
} as const;
export type IdleAction = keyof typeof schedule;
export const events = { pet: 1.65, feed: 1.8, summon: 1.05, level: 1.5, sleep: 12 };
export type CelestialAction = IdleAction | keyof typeof events;
export type CelestialFrame = {
  action: CelestialAction | null;
  elapsed: number;
  duration: number;
  weight: number;
  time: number;
  phase: number;
  blink: number;
  yaw: number;
  compact: boolean;
  reduced: boolean;
  detail: 0 | 1 | 2;
  lift: number;
  turnOnly?: boolean;
};

// Bind-space anchors in exported Three axes (right, up, forward).
export const anchors = {
  brow: [0, 2.235, 0.71],
  heart: [0, 1.4, 0.828],
  halo: [0, 2.36, -0.128],
  horns: [0, 2.98, 0.38],
  youngBrow: [
    [0, 1.063, 0.432],
    [0, 1.128, 0.484],
  ],
  wing: [1.502, 2.488, -1.586],
  youngWing: [0.471, 0.633, -0.205],
  feather: [1.021, 2.178, -0.798],
  tail: [0, 0.31, -2.164],
  youngTail: [
    [0.025, 0.7, -0.988],
    [0.025, 0.7, -1.18],
  ],
} as const;
