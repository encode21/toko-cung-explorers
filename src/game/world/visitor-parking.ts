import { roadEdge } from "./transjakarta.ts";
import { PARKING, rect, type RoadSegment } from "./outdoor-layout.ts";

export const BAY_WIDTH = 3.3;
export const BAY_DEPTH = 6.4;

// Public approaches on Jalan Utama. Keep clear of the bus shelter and the shop canopy post.
export const TOWN_PARKING = [
  {
    bounds: PARKING.find((p) => p.id === "market-parking-west")!,
    entrance: { x: 81, z: 13.6 },
    places: ["venue-market"],
  },
  {
    bounds: PARKING.find((p) => p.id === "customer-parking")!,
    entrance: { x: -6.9, z: 13.6 },
    places: [
      "map-store",
      "prolog-restock",
      "map-place-supplier-0",
      "map-place-supplier-1",
      "map-place-supplier-2",
    ],
  },
];

// Street, distance along the world axis, side of street, number of bays, shared entrances.
// Keep the original loading yard and personal garage spaces in outdoor-layout.
const plan: [string, number, -1 | 1, number, ...string[]][] = [
  ["senayan", -388, -1, 6, "venue-gbk"],
  ["slipi", -347, 1, 4, "venue-tennis", "venue-madya"],
  ["palmerah", -428, 1, 4, "venue-basketball"],
  ["pintu-gbk", -344, -1, 7, "venue-istora"],
  ["pintu-gbk", -371, -1, 6, "venue-akuatik"],
  ["pintu-gbk", -357, 1, 13],
  ["tendean", 164, 1, 4, "venue-republic"],
  ["kemang-ii", 176, -1, 3, "venue-kemang"],
  ["senayan", -448, 1, 4, "venue-sva"],
  ["lingkar-kuningan", -512, 1, 3, "venue-fork"],
  ["cikoko", -128, -1, 3, "venue-station"],
  ["harsono", 91, 1, 6, "venue-ragunan"],
  ["merdeka-selatan", -183, -1, 6, "venue-monas"],
  ["mampang", -176, -1, 4, "venue-mampang"],
  ["polim", -34.5, 1, 3, "venue-blok-m"],
  ["sutoyo", -4, -1, 4, "venue-cawang"],
  ["haryono", 433, -1, 3, "venue-pancoran"],
  ["scbd", 20, 1, 4, "venue-scbd"],
  ["sudirman", -555, 1, 3, "venue-semanggi"],
  ["rasuna", -740, 1, 4, "venue-kuningan"],
  ["pesisir", -38, 1, 3, "venue-fishing"],
  ["pesisir", 1, 1, 4, "venue-beach"],
  ["lingkar-barat", 62, -1, 3, "venue-helicopter"],
  ["pahlawan", 42, 1, 3, "venue-city-hall"],
  ["pahlawan", 8, -1, 4, "venue-mosque", "venue-cathedral"],
  ["lingkar-timur", 59, -1, 3, "venue-square"],
  ["utama", 61, -1, 3, "venue-concert", "venue-club"],
  [
    "utama",
    61.5,
    1,
    2,
    "venue-showroom",
    "venue-niaga",
    "map-place-courier-JNE",
    "map-place-courier-GoSend",
  ],
  ["bangka-taman", 39, -1, 3, "map-place-courier-Deliveree"],
  ["bangka-selatan", -14, -1, 4, "gang-gate", "prolog-gate"],
  ["kampung", -54, -1, 3, "bengkel-jaya"],
  ["merdeka-selatan", -111, 1, 2, "bengkel-jaya-selatan"],
  ["melawai", -73, 1, 2],
  ["lingkar-utara", 120.5, -1, 3],
  ["lingkar-timur", 85, -1, 3],
  ["taman", -22, 1, 2],
  ["melawai", -73, -1, 2],
  ["rasuna", -837, -1, 3, "tj-rasuna"],
  ["bonjol", 324, 1, 3, "tj-menteng"],
  ["bonjol", 134, 1, 3, "tj-bonjol"],
  ["bonjol", -80, 1, 3, "tj-thamrin", "venue-bundaran-hi"],
  ["sudirman", -861, 1, 3, "tj-sudirman"],
  ["mas-mansyur", -111, -1, 3, "tj-semanggi"],
  ["mas-mansyur", 94, -1, 3, "tj-mansyur"],
  ["mas-mansyur", 296, -1, 3, "tj-kuningan"],
  ["warung-jati", 469, -1, 3, "tj-warung-jati"],
  ["kemang", -26, 1, 3, "tj-kemang"],
  ["antasari", 442, -1, 3, "tj-antasari"],
  ["simatupang", -49, -1, 3, "tj-simatupang"],
  ["haryono", 590, 1, 3, "tj-cawang"],
  ["pasar-minggu", 50, 1, 3, "tj-pasar-minggu"],
  ["dewi-sartika", 505, -1, 3, "tj-dewi-sartika"],
  ["sutoyo", 90, -1, 3, "tj-cawang-sentral"],
  ["lingkar-selatan", 91, 1, 4, "venue-park"],
  ["gudang", 20, -1, 2, "map-warehouse"],
  ["haryono", 315, -1, 3, "venue-gun"],
  // Flank the Cawang cinema while leaving its central pedestrian entrance clear.
  ["haryono", 345.6, -1, 3, "venue-cinema"],
  ["haryono", 378.2, -1, 3, "venue-cinema"],
];

export function visitorParking(
  roads: (RoadSegment & { kind?: string; lanes?: number; sidewalk?: number })[],
) {
  return plan.map(([id, along, side, count, ...places]) => {
    const street = roads.find((r) => r.id === id && Math.abs(r[r.axis] - along) <= r.length / 2)!;
    const horizontal = street.axis === "x";
    const offset = roadEdge(street, side, along);
    const edge = (horizontal ? street.z : street.x) + side * offset;
    const walk =
      offset > street.width / 2
        ? 4
        : (street.sidewalk ??
          (street.kind === "gang" ? 0 : street.kind === "local" ? 1.75 : street.lanes ? 4 : 2));
    const width = count * BAY_WIDTH + 0.8;
    const area = (offset: number, depth: number) =>
      horizontal
        ? rect(along, edge + side * offset, width, depth)
        : rect(edge + side * offset, along, depth, width);
    const distance = walk + BAY_DEPTH / 2;
    return {
      places,
      count,
      width,
      bounds: area(distance, BAY_DEPTH),
      entrance: horizontal ? { x: along, z: edge } : { x: edge, z: along },
      access: area((walk + BAY_DEPTH) / 2, walk + BAY_DEPTH),
      yaw: horizontal ? (side === 1 ? Math.PI : 0) : (-side * Math.PI) / 2,
      x: horizontal ? along : edge + side * distance,
      z: horizontal ? edge + side * distance : along,
    };
  });
}
