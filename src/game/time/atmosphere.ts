import { smoothRange, wrapMinutes } from "./model";

// The storm and its sound share a clock, even if audio starts after the rain.
export const STORM_INTERVAL = 27000;
export function lightning(now: number, rain: number, reduced: boolean) {
  if (reduced || rain < 0.78) return 0;
  const t = (now % STORM_INTERVAL) / 1100;
  return t < 1 ? Math.sin(t * Math.PI) ** 2 * smoothRange(0.78, 1, rain) : 0;
}

export function lateNight(minutes: number) {
  const m = wrapMinutes(minutes);
  return (
    smoothRange(1290, 1485, m < 720 ? m + 1440 : m) * (m < 720 ? 1 - smoothRange(270, 375, m) : 1)
  );
}

export function drying(previous: number, rain: number, seconds: number, sun: number) {
  return Math.max(rain, previous - (seconds * (1 + sun)) / 100);
}

// Shared by pavement, glass, traffic and sky. No render targets or post-processing passes.
export const wetness = { value: 0 };
export const quietHours = { value: 0 };
export const stormLight = { value: 0 };
export const windTime = { value: 0 };
export const sunVeil = { value: 0 };
export const moonlight = { value: 0 };
