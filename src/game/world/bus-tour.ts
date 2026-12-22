import { EXPANSION_DESTINATIONS } from "./expansion-plan.ts";

// Places a passenger can see from the bus window. Interior rooms (x = -3000) and the
// toll gate/airport pair are left out.
const SIGHTS = EXPANSION_DESTINATIONS.filter(
  (d) => "detail" in d && d.detail && d.position[0] > -2000 && d.id !== "venue-airport",
).map((d) => ({
  id: d.id,
  label: d.label,
  detail: d.detail as string,
  x: d.position[0],
  z: d.position[2],
}));

/** The nearest unseen sight within view of the bus, or null. */
export function busSight(x: number, z: number, seen: ReadonlySet<string>, radius = 60) {
  let best: (typeof SIGHTS)[number] | null = null,
    nearest = radius;
  for (const s of SIGHTS) {
    const d = Math.hypot(s.x - x, s.z - z);
    if (d < nearest && !seen.has(s.id)) {
      nearest = d;
      best = s;
    }
  }
  return best;
}
