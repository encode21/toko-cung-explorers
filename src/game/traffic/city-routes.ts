import { roadEdge } from "../world/transjakarta.ts";
import { HI } from "../world/bundaran-hi.ts";
import { JAKARTA_ROADS, JAKARTA_WALKS } from "../world/jakarta.ts";
import { pathLength, type TrafficLane } from "../world/outdoor-layout.ts";
import { smoothRoadPath } from "../world/road-path.ts";
import type { Passer } from "../npc/Passers";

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
const paint = ["#658ba8", "#ebebe5", "#a84039", "#494f58", "#b3c2c4", "#418f85"];
const models = ["sedan", "family-mpv", "city-car", "sport", "double-cabin", "angkot"] as const;

// Only activate complete circuits on the current map, including during district rollouts.
export const CITY_ROUTES = blocks
  .filter(([, ...ids]) => ids.every((id) => roads.has(id)))
  .map(([id, west, north, east, south], index) => {
    const midX = (street(west).x + street(east).x) / 2;
    const left = street(west).x + inset(west, 1, street(south).z),
      right = street(east).x - inset(east, -1, street(south).z);
    const top = street(north).z + inset(north, 1, midX),
      bottom = street(south).z - inset(south, -1, midX);
    const start = { x: left, z: (top + bottom) / 2 };
    const points = smoothRoadPath(
      [
        start,
        ...(id === "thamrin"
          ? [
              { x: left, z: HI.z - 22 },
              { x: HI.x + 14, z: HI.z - 14 },
              { x: HI.x + 22, z: bottom },
            ]
          : [{ x: left, z: bottom }]),
        { x: right, z: bottom },
        ...(id === "senayan"
          ? [
              { x: right, z: HI.z + 22 },
              { x: HI.x - 14, z: HI.z + 13 },
              { x: HI.x - 22, z: top },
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
    const cars = Array.from({ length: count }, (_, i) => ({
      id: lane.id + "-" + i,
      offset: (length * (i + 0.35)) / count,
      color: isPatrol(lane.id + "-" + i) ? "#f5f7fc" : paint[(i + index) % paint.length]!,
      variant: isPatrol(lane.id + "-" + i)
        ? ("sedan" as const)
        : models[(i + index) % models.length]!,
    }));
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

// Sidewalk bounds are already split at junctions and flyovers. Leave both ends clear.
const looks = [
  "npc-shopper-1",
  "npc-pedestrian-2",
  "npc-hijab-a",
  "npc-shopper-2",
  "npc-pedestrian-1",
  "npc-hijab-b",
];
export const CITY_WALKERS: Passer[] = JAKARTA_WALKS.flatMap(
  ({ bounds: b, axis, side, road }, i) => {
    const alongX = axis === "x";
    const length = alongX ? b.maxX - b.minX : b.maxZ - b.minZ;
    const width = alongX ? b.maxZ - b.minZ : b.maxX - b.minX;
    if (length < 22 || width < 1.5) return [];
    const count = Math.ceil(length / 72);
    const mid = alongX ? (b.minX + b.maxX) / 2 : (b.minZ + b.maxZ) / 2;
    const stairs = road.id === "sudirman" || roadEdge(road, side, mid) > road.width / 2;
    const point = (t: number): [number, number] => {
      const shift = side * (stairs ? 1.38 : width > 3 ? -0.4 : -0.17);
      return alongX
        ? [b.minX + t, (b.minZ + b.maxZ) / 2 + shift]
        : [(b.minX + b.maxX) / 2 + shift, b.minZ + t];
    };
    return Array.from({ length: count }, (_, k) => ({
      id: `walk-${i}-${k}`,
      street: true,
      avatar: looks[(i * 5 + k) % looks.length]!,
      from: point((length * k) / count + 2),
      to: point((length * (k + 1)) / count - 2),
      speed: 1.05 + ((i + 3 * k) % 6) * 0.09,
      offset: i * 13 + k * 7,
    }));
  },
);
