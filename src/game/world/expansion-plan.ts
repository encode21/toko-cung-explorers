/** Additive east-town parcels; the original town and quest coordinates stay fixed. */
export const DISTRICTS = [
  { id: "market", name: "Pasar & Alun-alun", minX: 60, maxX: 148, minZ: -32, maxZ: 56 },
  { id: "park", name: "Taman Kota", minX: 60, maxX: 148, minZ: 56, maxZ: 132 },
] as const;
export type DistrictId = (typeof DISTRICTS)[number]["id"];
/**
 * Mainland north of Mampang (the original town), laid out like real Jakarta at a medium scale
 * (Toko Cung → Monas ≈ 1.4 km). North on the map is -z. The northern bridge crosses the bay to Senopati.
 */
export const JAKARTA_LAND = [
  { minX: 20, maxX: 300, minZ: -310, maxZ: -30 }, // Mampang Prapatan corridor
  { minX: -540, maxX: 660, minZ: -1560, maxZ: -310 }, // Jakarta mainland
  { minX: -540, maxX: -72, minZ: -310, maxZ: -240 }, // Senayan, west of the bay
  { minX: -72, maxX: 20, minZ: -310, maxZ: -300 }, // Senopati bridgehead
] as const;
/** Driveable/walkable areas; walls stand only on edges not shared with another area. */
export const PLAY_AREAS = [
  { minX: -220, maxX: 220, minZ: -220, maxZ: 220 },
  // A vehicle needs 2 m inside the play limit. Overlap the play rectangles at internal
  // seams without overlapping the rendered ground slabs or closing the bay.
  { ...JAKARTA_LAND[0], minZ: JAKARTA_LAND[0].minZ - 12 },
  JAKARTA_LAND[1],
  { ...JAKARTA_LAND[3], minZ: -316 },
  { minX: -38, maxX: -22, minZ: -316, maxZ: -210 }, // Keep only the bridge corridor open.
  { ...JAKARTA_LAND[2], minZ: JAKARTA_LAND[2].minZ - 12 },
] as const;
/** Positive outside every play area (metres past the nearest edge), negative inside. */
export function playOutside(x: number, z: number) {
  return Math.min(
    ...PLAY_AREAS.map((b) => Math.max(b.minX - x, x - b.maxX, b.minZ - z, z - b.maxZ)),
  );
}
export const PARK_GATE = { x: 106, z: 112 } as const;
export const MOSQUE_SITE = { x: PARK_GATE.x, z: 132 } as const;
export const CITY_LAKE = {
  kind: "pond" as const,
  x: 106,
  z: 88,
  rx: 12,
  rz: 9,
  surface: 0.025,
  depth: 2.2,
  bounds: { minX: 92, maxX: 120, minZ: 77, maxZ: 99 },
};
export const EXPANSION_DESTINATIONS = [
  {
    id: "venue-market",
    label: "Pasar Cung",
    detail: "Lapak warga di Jalan Lingkar",
    position: [104, 0, 7],
  },
  {
    id: "venue-square",
    label: "Alun-alun Cung",
    detail: "Panggung dan mini game bersama",
    position: [104, 0, 40],
  },
  {
    id: "venue-park",
    label: "Taman Kota",
    detail: "Danau dan taman warga",
    position: [106, 0, 106],
  },
  {
    id: "venue-scbd",
    label: "SCBD",
    detail: "Kawasan gedung pencakar langit",
    position: [0, 0, -400],
  },
  {
    id: "venue-semanggi",
    label: "Semanggi",
    detail: "Jl. Gatot Subroto melintas di atas Jl. Sudirman. Lewat kolong ke arah Senayan.",
    position: [-155, 0, -525],
  },
  {
    id: "venue-kuningan",
    label: "Kuningan",
    detail: "Jalan HR Rasuna Said",
    position: [380, 0, -740],
  },
  {
    id: "venue-monas",
    label: "Monas",
    detail: "Monumen Nasional, Jakarta Pusat",
    position: [-160, 0, -1300],
  },
] as const;
export function districtDistance(x: number, z: number, b: (typeof DISTRICTS)[number]) {
  return Math.hypot(Math.max(b.minX - x, 0, x - b.maxX), Math.max(b.minZ - z, 0, z - b.maxZ));
}
