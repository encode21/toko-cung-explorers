import { CLEAR_WEATHER, WEATHER_SLOT_MS, puddlesAt, weatherAt, type Weather } from "./cycle";

// Dev-only previews; real clients always derive the same phase from the shared clock.
const forced: Weather | null = (() => {
  if (!import.meta.env.DEV || typeof location === "undefined") return null;
  const q = new URLSearchParams(location.search).get("weather");
  const previews: Record<string, Weather> = {
    clear: CLEAR_WEATHER,
    drizzle: { rain: 0.14, flood: 0, rainbow: 0, phase: "drizzle" },
    rain: { rain: 0.5, flood: 0.15, rainbow: 0, phase: "rain" },
    storm: { rain: 1, flood: 1, rainbow: 0, phase: "heavy" },
    clearing: { rain: 0.3, flood: 0.6, rainbow: 0, phase: "clearing" },
    rainbow: { rain: 0, flood: 0, rainbow: 1, phase: "rainbow" },
  };
  return previews[q ?? ""] ?? null;
})();

/** Set by the touring road while the player is out there. */
export const hills = { inside: false };
/** Share of the extra hill showers that reaches the player. Crossing the border takes 20 s. */
let near: number | undefined;

let cache: { at: number; w: Weather } = { at: 0, w: CLEAR_WEATHER };
let clearUntil = 0;
/**
 * Waking up: the storm you went to bed in has passed (for this player) until the next weather slot.
 * shortcut: local only, other players still see the shared rain; move to the server if it must be shared.
 */
export function clearSkyAfterSleep(now = Date.now()) {
  if (weatherAt(now, hills.inside).rain <= 0) return;
  clearUntil = (Math.floor(now / WEATHER_SLOT_MS) + 1) * WEATHER_SLOT_MS;
  cache = { at: now, w: CLEAR_WEATHER };
}
/** Current weather, recomputed at most every 500 ms (callers run per frame). */
export function currentWeather(): Weather {
  if (forced) return forced;
  const now = Date.now();
  if (now < clearUntil) return CLEAR_WEATHER;
  if (now - cache.at > 500) {
    const step = Math.min(1, (now - cache.at) / 20_000);
    near =
      near === undefined
        ? Number(hills.inside)
        : Math.min(1, Math.max(0, near + (hills.inside ? step : -step)));
    const city = weatherAt(now);
    let w = city;
    if (near && city.phase === "clear") {
      const { rain, flood, rainbow, phase } = weatherAt(now, true);
      w = { rain: rain * near, flood: flood * near, rainbow: rainbow * near, phase };
    }
    cache = { at: now, w };
  }
  return cache.w;
}
/** 0 dry, 1 full. Puddles outlast the rain by up to 15 minutes. */
export const puddleLevel = () =>
  forced ? (forced.phase === "clear" ? 0 : 1) : hillPuddles(Date.now());
const hillPuddles = (now: number) => Math.max(puddlesAt(now), (near ?? 0) * puddlesAt(now, true));
