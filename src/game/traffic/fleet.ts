/** Stable IDs and distances along the same roads for host, followers and late joiners. */
export const AMBIENT_FLEET = [
  { id: "city-loop", lane: 0, offset: 260, variant: "city-car", color: "#d7604b" },
  { id: "city-mpv", lane: 0, offset: 380, variant: "family-mpv", color: "#eeeae4" },
  { id: "city-north", lane: 1, offset: 240, variant: "sedan", color: "#547faa" },
  { id: "city-west", lane: 1, offset: 100, variant: "angkot", color: "#ffffff" },
  { id: "city-east", lane: 2, offset: 180, variant: "baja-ev", color: "#c1c5c8" },
  { id: "city-sport", lane: 2, offset: 340, variant: "baja-ev", color: "#2f3640" },
  { id: "city-ring", lane: 3, offset: 20, variant: "city-car", color: "#7fbfc7" },
  { id: "city-market", lane: 3, offset: 240, variant: "family-mpv", color: "#596375" },
] as const;
/** Dream cars seen now and then among the everyday traffic. */
export const RARE_CARS = [
  { variant: "sport", color: "#1847b8" },
  { variant: "cung-supra", color: "#b51d28" },
  { variant: "cung-rx7", color: "#ffc324" },
] as const;
const HOUR = 3_600_000;

/**
 * About one car in fifty, so roughly two in the whole city, and different ones every hour.
 * It depends only on the shared clock, so every player meets the same car.
 */
export function rareCar(id: string, now: number, host?: { rare?: string | undefined } | null) {
  // A late joiner can arrive in a different hour from the one that started this circuit.
  if (host) return RARE_CARS.find((car) => car.variant === host.rare);
  let hash = Math.floor(now / HOUR);
  for (const c of id) hash = Math.imul(hash ^ c.charCodeAt(0), 0x5bd1e995) >>> 0;
  hash = Math.imul(hash ^ (hash >>> 15), 0x5bd1e995) >>> 0;
  return hash % 50 ? undefined : RARE_CARS[Math.floor(hash / 50) % RARE_CARS.length];
}
export const VEHICLE_IDS: readonly string[] = [...AMBIENT_FLEET.map((v) => v.id), "delivery"];
