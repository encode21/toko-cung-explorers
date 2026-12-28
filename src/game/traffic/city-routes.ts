import { roadEdge } from "../world/transjakarta.ts";
import { HI } from "../world/bundaran-hi.ts";
import { JAKARTA_ROADS } from "../world/jakarta.ts";
import { pathLength, type TrafficLane } from "../world/outdoor-layout.ts";
import { smoothRoadPath } from "../world/road-path.ts";

// West, north, east, south streets. Four left turns keep traffic in the kerb lane,
// clear of the busway and the elevated stretch of Gatot Subroto over Sudirman.
const blocks = [
  ["senayan", "slipi", "kebon-kacang", "sudirman", "senayan"],
  ["benhil", "slipi", "benhil", "gelora", "gatsu"],
  ["scbd", "scbd-barat", "gatsu", "mampang", "senopati"],
  ["mampang", "mampang-dalam", "mampang-v", "mampang", "tegal-parang"],
  ["bangka", "mampang", "tendean", "bangka", "tegal-parang"],
  ["kuningan", "karet-semanggi", "bonjol", "rasuna", "gatsu"],
  ["tebet", "rasuna", "bonjol", "tebet", "gatsu"],
  ["thamrin", "thamrin", "wahid-hasyim", "sabang", "bonjol"],
  ["monas", "merdeka-barat", "merdeka-utara", "merdeka-timur", "merdeka-selatan"],
  ["menteng", "cut-mutiah", "pahlawan", "kramat", "bonjol"],
  ["blokm", "bulungan", "trunojoyo", "polim", "barito"],
  ["kebayoran", "polim", "senayan", "sisingamangaraja", "melawai"],
  ["pancoran", "pasar-minggu", "tebet-barat", "sutoyo", "haryono"],
  ["cawang", "pasar-minggu", "haryono", "sutoyo", "dewi-sartika"],
  ["kemang", "antasari", "kemang", "warung-jati", "simatupang"],
  ["pejaten", "warung-jati", "kemang", "pasar-minggu", "simatupang"],
  ["ragunan", "cilandak-kko", "harsono", "kebagusan", "sagu"],
] as const;
const roads = new Map(JAKARTA_ROADS.map((r) => [r.id, r]));
const street = (id: string) => roads.get(id)!;
const inset = (id: string, side: number, at: number) => roadEdge(street(id), side, at) - 1.6;
export const isPatrol = (id: string) => id === "jakarta-senayan-0" || id === "jakarta-scbd-0";
const paint = ["#658ba8", "#ebebe5", "#a84039", "#494f58", "#b3c2c4", "#ffffff"];
// Everyday cars only. The Civic is the fastest of them; see `rareCar` for the exceptions.
const models = [
  "baja-ev",
  "family-mpv",
  "angkot",
  "baja-ev",
  "city-car",
  "family-mpv",
  "baja-ev",
  "sedan",
] as const;

// Only activate complete circuits on the current map, including during district rollouts.
export const CITY_ROUTES = blocks
  .filter(([, ...ids]) => ids.every((id) => roads.has(id)))
  .map(([id, west, north, east, south], index) => {
    const midX = (street(west).x + street(east).x) / 2,
      legZ = [street(south).z, (street(north).z + street(south).z) / 2];
    // A bus corridor may widen only part of a leg; the kerb lane keeps to its narrowest edge.
    const kerb = (id: string, side: number) => Math.min(...legZ.map((z) => inset(id, side, z)));
    const left = street(west).x + kerb(west, 1),
      right = street(east).x - kerb(east, -1);
    const top = street(north).z + inset(north, 1, midX),
      bottom = street(south).z - inset(south, -1, midX);
    const start = { x: left, z: (top + bottom) / 2 };
    const points = smoothRoadPath(
      [
        start,
        // Turn inside the HI ring so the outer bumper clears the pavement at both exits.
        ...(id === "thamrin"
          ? [
              { x: left, z: HI.z - 18 },
              { x: HI.x + 12, z: HI.z - 12 },
              { x: HI.x + 18, z: bottom },
            ]
          : [{ x: left, z: bottom }]),
        { x: right, z: bottom },
        ...(id === "senayan"
          ? [
              { x: right, z: HI.z + 18 },
              { x: HI.x - 12, z: HI.z + 12 },
              { x: HI.x - 18, z: top },
            ]
          : [{ x: right, z: top }]),
        { x: left, z: top },
        start,
      ],
      5,
    );
    const lane: TrafficLane = { id: "jakarta-" + id, speed: 7.5, points, loop: true };
    const length = pathLength(points);
    const count = Math.ceil(length / 165);
    const cars = Array.from({ length: count }, (_, i) => {
      const id = lane.id + "-" + i;
      const variant = isPatrol(id) ? ("sedan" as const) : models[(i + index) % models.length]!;
      return {
        id,
        offset: (length * (i + 0.35)) / count,
        color: isPatrol(id)
          ? "#f5f7fc"
          : variant === "angkot"
            ? "#ffffff"
            : paint[(i + index) % paint.length]!,
        variant,
      };
    });
    return { lane, cars, left, right, top, bottom };
  });
export const CITY_CARS = new Map(
  CITY_ROUTES.flatMap(({ lane, cars }) => cars.map((c) => [c.id, lane.id] as const)),
);

export function nearCircuit(r: (typeof CITY_ROUTES)[number], x: number, z: number, margin: number) {
  return (
    x > r.left - margin &&
    x < r.right + margin &&
    z > r.top - margin &&
    z < r.bottom + margin &&
    Math.min(x - r.left, r.right - x, z - r.top, r.bottom - z) < margin
  );
}
