import { HI } from "./bundaran-hi.ts";
import { CATHEDRAL, CITY_HALL, MAYOR_POSITION, MOSQUE_SITE } from "./civic-layout.ts";
import { ALL_SITES } from "../venues/layout.ts";
/** Additive east-town parcels; the original town and quest coordinates stay fixed. */
export const DISTRICTS = [
  { id: "market", name: "Pasar & Alun-alun", minX: 60, maxX: 148, minZ: -32, maxZ: 56 },
  { id: "park", name: "Taman Kota", minX: 60, maxX: 148, minZ: 56, maxZ: 132 },
] as const;
export type DistrictId = (typeof DISTRICTS)[number]["id"];
/** Mampang is the origin. North is -z and all Jakarta districts share one dry mainland. */
export const WEST_COAST_X = -540;
export const JAKARTA_LAND = [
  { minX: WEST_COAST_X, maxX: 660, minZ: -1560, maxZ: -310 },
  { minX: WEST_COAST_X, maxX: 724, minZ: -310, maxZ: 454 },
  { minX: -372, maxX: 520, minZ: 454, maxZ: 602 },
  { minX: -216, maxX: 386, minZ: 602, maxZ: 892 },
] as const;
/** Overlap the play limits at internal seams for vehicle footprints. Only the west coast opens to swimmers. */
export const PLAY_AREAS = [
  JAKARTA_LAND[0],
  { ...JAKARTA_LAND[0], minZ: -322, maxZ: -298 },
  JAKARTA_LAND[1],
  { ...JAKARTA_LAND[2], minZ: 442 },
  { ...JAKARTA_LAND[3], minZ: 590 },
  { minX: WEST_COAST_X - 110, maxX: WEST_COAST_X + 10, minZ: -116, maxZ: 94 },
] as const;
/** Positive outside every play area (metres past the nearest edge), negative inside. */
export function playOutside(x: number, z: number) {
  return Math.min(
    ...PLAY_AREAS.map((b) => Math.max(b.minX - x, x - b.maxX, b.minZ - z, z - b.maxZ)),
  );
}
export const PARK_GATE = { x: 106, z: 112 } as const;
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
export { GBK } from "./gbk-layout.ts";
export const MONAS = { x: -160, z: -1380 } as const;
// The enclosed museum shares its x/z footprint with both open observation decks.
export function inMonasMuseum([x, y, z]: readonly [number, number, number]) {
  return y >= 4 && y < 10 && Math.abs(x - MONAS.x) <= 10.5 && Math.abs(z - MONAS.z) <= 10.5;
}
export const PANCORAN = { x: 448, z: -8 } as const;
export const BLOK_M = { x: -416, z: -42 } as const;
export const RAGUNAN = { x: 72, z: 632 } as const;
// South side of Medan Merdeka Selatan, facing Monas across the road.
export const MONAS_WORKSHOP = {
  id: "workshop-monas",
  x: -126,
  z: -1214.5,
  width: 10.6,
  depth: 7,
  height: 6.4,
  rotation: Math.PI,
} as const;
export const WORKSHOPS = [
  {
    id: "bengkel-jaya",
    lotId: "kampung-shop-0",
    label: "Bengkel Jaya",
    detail: "Servis motor dan mobil · Barat Toko Cung",
    position: [-24, 0, -20],
  },
  {
    id: "bengkel-jaya-selatan",
    lotId: MONAS_WORKSHOP.id,
    label: "Bengkel Jaya Monas",
    detail: "Servis motor dan mobil · Jl. Medan Merdeka Selatan",
    position: [MONAS_WORKSHOP.x, 0, MONAS_WORKSHOP.z - MONAS_WORKSHOP.depth / 2 - 3.5],
  },
] as const;
export const EXPANSION_DESTINATIONS = [
  ...WORKSHOPS,
  ...ALL_SITES,
  {
    id: "venue-touring",
    label: "Jalur Puncak",
    detail: "Touring ke Malang lewat Ciwidey dengan motor atau mobil pribadi.",
    position: [-158, 0, 844],
  },
  {
    id: "venue-bromo",
    label: "Gerbang Tol Cawang",
    detail: "Bawa mobil pribadi atau ikut teman menuju Malang dan Bromo.",
    position: [676, 0, 17],
  },
  {
    id: "venue-airport",
    label: "Bandara Soekarno-Hatta",
    detail:
      "Bawa mobil pribadi lewat Tol Cawang dan pilih Bandara sebelum gardu, atau ikut teman. Parkir, lalu check-in di terminal untuk terbang ke Malang atau lanjut ke Bromo.",
    position: [676, 0, 17],
  },
  {
    id: "venue-mampang",
    label: "Mampang",
    detail: "Jl. Mampang Prapatan, pusat kota di utara Toko Cung.",
    position: [95.6, 0, -176],
  },
  {
    id: "venue-blok-m",
    label: "Blok M",
    detail: "Pertokoan Melawai di Jl. Panglima Polim, dekat Stasiun LRT Blok M.",
    position: [BLOK_M.x + 8.4, 0, BLOK_M.z],
    marker: [BLOK_M.x, BLOK_M.z],
  },
  {
    id: "venue-gun",
    label: "Markas Cawang",
    detail: "Arena Gun di balik gerbang hitam, ujung boulevard. Masuk gratis.",
    position: [298, 0, -46],
  },
  {
    id: "venue-cawang",
    label: "Cawang",
    detail: "Simpang Jl. MT Haryono dan Jl. Mayjen Sutoyo di timur Pancoran.",
    position: [642, 0, 9],
  },
  {
    id: "venue-pancoran",
    label: "Patung Pancoran",
    detail: "Monumen Dirgantara di sisi utara Jl. MT Haryono, arah Cawang.",
    position: [PANCORAN.x, 0, 8.4],
    marker: [PANCORAN.x, PANCORAN.z],
  },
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
    id: "venue-bundaran-hi",
    label: "Bundaran HI",
    detail:
      "Monumen Selamat Datang dan air mancur di simpang Thamrin–Sudirman, dekat halte TransJakarta.",
    position: [HI.x + 27, 0.085, HI.z + 9.5],
    marker: [HI.x, HI.z],
  },
  {
    id: "venue-monas",
    label: "Monas",
    detail: "Museum, pelataran cawan dan lift ke puncak · 115 m",
    position: [MONAS.x, 0, MONAS.z + 34.5],
    marker: [MONAS.x, MONAS.z],
  },
  {
    id: "venue-mosque",
    label: "Masjid Istiqlal",
    detail: "Di seberang Jl. Medan Merdeka Timur, berhadapan dengan Katedral.",
    position: [MOSQUE_SITE.x + 13.5, 0.1, MOSQUE_SITE.z],
    marker: [MOSQUE_SITE.x, MOSQUE_SITE.z],
  },
  {
    id: "venue-cathedral",
    label: "Gereja Katedral Jakarta",
    detail: "Di seberang Masjid Istiqlal, Jl. Katedral.",
    position: [CATHEDRAL.x - 13.5, 0.06, CATHEDRAL.z],
    marker: [CATHEDRAL.x, CATHEDRAL.z],
  },
  {
    id: "venue-city-hall",
    label: "Kantor Wali Kota",
    detail: "Temui Pak Wali Kota di halaman kantor di Jl. Pahlawan, dekat Katedral.",
    position: MAYOR_POSITION,
    marker: [CITY_HALL.x, CITY_HALL.z],
  },
] as const;
export function districtDistance(x: number, z: number, b: (typeof DISTRICTS)[number]) {
  return Math.hypot(Math.max(b.minX - x, 0, x - b.maxX), Math.max(b.minZ - z, 0, z - b.maxZ));
}
