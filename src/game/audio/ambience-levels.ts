import { LAKE_Y, lakeDistance, launchAt, LAUNCHES } from "../touring/patenggang";
import { distanceGain } from "./world-acoustics";
import type { PlaceBed } from "./recorded-beds";

/** Pure level/density rules per place (runtime in city-ambience.ts). */
export type AmbiencePlace =
  | "city"
  | "gang"
  | "mountain"
  | "station"
  | "cabin"
  | "padel"
  | "arena"
  | "zoo"
  | "airport"
  | "highlands"
  | "coast"
  | "bromo";
/** The recording that belongs to a place, and how much of the city stays audible around it. */
export const PLACE_SOUND: Record<AmbiencePlace, { bed?: PlaceBed; level: number; city: number }> = {
  city: { level: 0, city: 1 },
  gang: { level: 0, city: 0 },
  mountain: { level: 0, city: 0 },
  station: { bed: "ambience/crowd", level: 0.32, city: 0.45 },
  cabin: { bed: "ambience/lrt-cabin", level: 0.36, city: 0 },
  padel: { bed: "ambience/padel", level: 0.4, city: 0 },
  arena: { bed: "ambience/crowd", level: 0.4, city: 0 },
  zoo: { bed: "ambience/zoo", level: 0.36, city: 0 },
  airport: { bed: "ambience/airport", level: 0.45, city: 0 },
  highlands: { level: 0, city: 0 },
  coast: { level: 0, city: 0 },
  bromo: { bed: "ambience/bromo-wind", level: 0.5, city: 0 },
};
export interface AmbienceInput {
  rain: number;
  indoor: boolean;
  hour: number;
  place: AmbiencePlace;
}
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const isDaylight = (hour: number) => hour >= 5 && hour < 18;
export const isNightHour = (hour: number) => !isDaylight(hour);

/** Mean ms between bird calls; Infinity when none (night / heavy rain / indoors). */
export function birdIntervalMs({ rain, indoor, hour, place }: AmbienceInput) {
  if (
    (place !== "gang" && place !== "bromo" && place !== "highlands") ||
    indoor ||
    !isDaylight(hour) ||
    rain > 0.6
  )
    return Infinity;
  const dawnBoost = hour < 9 ? 0.7 : 1;
  return (
    (place === "bromo" ? 8000 : place === "highlands" ? 6200 : 3500) * dawnBoost * (1 + rain * 2)
  );
}

export function ambienceLevels(input: AmbienceInput) {
  const { indoor, place } = input;
  const gang = place === "gang";
  const { city } = PLACE_SOUND[place];
  const rain = clamp01(input.rain);
  const outdoor = !indoor;
  const hills = place === "highlands";
  const morning = input.hour >= 5 && input.hour < 9;
  return {
    // Drizzle soft + bright (high-passed), heavy fuller; roof rain is muffled and quieter.
    rainGain: rain === 0 ? 0 : (0.009 + 0.045 * rain ** 1.3) * (indoor ? 0.45 : 1),
    rainHighpass: indoor ? 200 : 900 - 700 * rain,
    rainLowpass: indoor ? 700 + 500 * rain : 3200 + 3800 * rain,
    birdsGain:
      hills && outdoor && isDaylight(input.hour)
        ? (morning ? 0.22 : 0.12) * clamp01(1 - rain / 0.6)
        : 0,
    cricketGain:
      outdoor && (gang || hills || place === "bromo") && isNightHour(input.hour) && rain < 0.5
        ? 1
        : 0,
    trafficGain: outdoor && !gang ? 0.038 * city * (isDaylight(input.hour) ? 1 : 0.65) : 0,
    windGain: outdoor && !gang && place !== "bromo" ? (hills ? 0.013 : 0.018) + rain * 0.012 : 0,
    chatterIntervalMs:
      outdoor && gang && input.hour >= 6 && input.hour < 20 ? 4800 * (1 + rain) : Infinity,
    thunder: rain > 0.8,
    // BGM multiplier while raining so the weather carries the mood.
    bgmDuck: 1 - 0.3 * rain,
  };
}

const silentLake = { ripples: 0, outboard: 0 };

// Keep the motor audible from the rail and quieter than the shore wash
// when the launch turns away towards the island.
export function lakeLevels(x: number, y: number, z: number, seconds: number) {
  const dy = y - LAKE_Y;
  if (Math.abs(dy) >= 122) return silentLake;
  const bank = lakeDistance(x, z);
  if (bank >= 90) return silentLake;
  const shore = Math.hypot(Math.max(0, bank), dy);
  let range = Infinity;
  for (let i = 0; i < LAUNCHES; i++) {
    const boat = launchAt(seconds, i);
    // The outboard idles quietly alongside the pier.
    range = Math.min(range, Math.hypot(x - boat.x, dy, z - boat.z, boat.docked ? 60 : 0));
  }
  return {
    ripples: 0.49 * distanceGain(shore, 74),
    outboard: 0.55 * distanceGain(range * range, 122 * 122),
  };
}
