import type { Gate } from "../arena/gates";
import type { Vec3 } from "../world/layout";
import { GBK_ARENAS, GBK_GATES } from "../world/gbk-layout.ts";
type Sport = "padel" | "tennis" | "football" | "basketball" | "zoo";
type XZ = readonly [number, number];

function site<T extends string>(
  key: T,
  label: string,
  street: string,
  sport: Sport,
  courts: number,
  gate: XZ,
  center: XZ,
  size: XZ,
  color: string,
  index: number,
) {
  const price = sport === "zoo" ? 5000 : sport === "football" ? 150000 : 100000;
  const columns = Math.min(3, courts);
  const rows = courts ? Math.ceil(courts / columns) : 0;
  const singleCourt = sport === "tennis" || sport === "basketball";
  const width = { basketball: 42, zoo: 132, football: 66, tennis: 32, padel: columns * 16 + 8 }[
    sport
  ];
  const depth =
    sport === "zoo" ? 146 : sport === "football" ? 94 : singleCourt ? 52 : rows * 29 + 16;
  const z = index * 300;
  const yaw = Math.atan2(gate[0] - center[0], gate[1] - center[1]);
  const fee = "Rp" + price.toLocaleString("id-ID");
  return {
    id: `venue-${key}` as const,
    key,
    label,
    sport,
    indoor: sport === "basketball" || sport === "padel",
    courts,
    price,
    fee,
    color,
    street,
    detail: street + " · Tiket " + fee + " per kunjungan.",
    marker: center,
    size,
    yaw,
    position: [gate[0], 0, gate[1]] as const,
    returnPoint: [gate[0] + 2 * Math.sin(yaw), 0.91, gate[1] + 2 * Math.cos(yaw)] as [
      number,
      number,
      number,
    ],
    x: -3000,
    z,
    width,
    depth,
    spawn: [sport === "basketball" ? -2995 : -3000, 0.83, z + depth / 2 - 6] as [
      number,
      number,
      number,
    ],
    fields: Array.from({ length: courts }, (_, i) => ({
      x: ((i % columns) - (columns - 1) / 2) * 16,
      z: sport === "basketball" ? 0 : (Math.floor(i / columns) - (rows - 1) / 2) * 29 - 4,
    })),
  };
}
export const SITES = [
  site(
    "ragunan",
    "Taman Margasatwa Ragunan",
    "Gerbang Utara · Jl. Harsono RM",
    "zoo",
    0,
    [72, 626],
    [72, 632],
    [0, 0],
    "#317858",
    0,
  ),
  site(
    "republic",
    "Republic Padel – Premier",
    "Jl. Kapten Tendean, Mampang",
    "padel",
    9,
    [164, -378],
    [164, -393],
    [36, 26],
    "#175042",
    1,
  ),
  site(
    "kemang",
    "Padel Pro Kemang",
    "Jl. Kemang II",
    "padel",
    6,
    [-70, 176],
    [-56, 176],
    [22, 26],
    "#c95380",
    2,
  ),
  site(
    "sva",
    "SVA Senayan Padel Club",
    "STC Senayan Lt. 6 · Jl. Asia Afrika",
    "padel",
    3,
    [-451, -282],
    [-451, -298],
    [32, 26],
    "#33497a",
    3,
  ),
  site(
    "fork",
    "Fork Padel",
    "Lingkar Mega Kuningan",
    "padel",
    2,
    [215, -512],
    [201, -512],
    [22, 24],
    "#ca6330",
    4,
  ),
  site(
    "station",
    "Padel Station by VSports",
    "Cikoko, Pancoran",
    "padel",
    2,
    [485, -128],
    [499, -128],
    [22, 24],
    "#167984",
    5,
  ),
  site(
    "tennis",
    "Lapangan Tenis Outdoor 1 GBK",
    "Jl. Pintu Satu Senayan",
    "tennis",
    1,
    GBK_GATES.tennis.door,
    GBK_GATES.tennis.center,
    GBK_GATES.tennis.size,
    "#306c54",
    6,
  ),
  site(
    "gbk",
    "Stadion Utama GBK",
    "Gelora Bung Karno · Jl. Pintu Satu Senayan",
    "football",
    1,
    GBK_GATES.football.door,
    GBK_GATES.football.center,
    [0, 0],
    "#b33b38",
    7,
  ),
  site(
    "basketball",
    "Hall Basket GBK",
    "Gelora Bung Karno · Jl. Gerbang Pemuda, Senayan",
    "basketball",
    1,
    GBK_GATES.basketball.door,
    GBK_GATES.basketball.center,
    GBK_GATES.basketball.size,
    "#204677",
    8,
  ),
] as const;
export type Site = (typeof SITES)[number];
// Padel's first row sits 18.5 m from the hall posts. Tennis has more
// clearance and allows players to run two metres beyond the baseline.
export function racketCamera(sport: Site["sport"], sign: number) {
  const tennis = sport === "tennis";
  return { height: 11.5, z: sign * (tennis ? 20.75 : 17.25), focusZ: sign * (tennis ? 3 : 0.75) };
}

export const siteByKey = (key?: string) => SITES.find((s) => s.key === key);
export const ALL_SITES = [...SITES, ...GBK_ARENAS];
export type VenueGate = (typeof ALL_SITES)[number] | Gate;

// Local +Z points out of the gate. The nearest solid facade is 2 m behind the ring.
export function venueWalkTarget({ position: [x, y, z], yaw }: VenueGate): Vec3 {
  return [x - 1.35 * Math.sin(yaw), y, z - 1.35 * Math.cos(yaw)];
}

export function siteAt(x: number, z: number) {
  if (Math.abs(x + 3000) > 85) return;
  const site = ALL_SITES[Math.round(z / 300)];
  return site && Math.abs(z - site.z) < 90 ? site : undefined;
}
export const atGate = (
  site: { position: readonly [number, number, number] },
  p: readonly number[],
) =>
  Math.abs(p[1]! - site.position[1] - 0.83) < 1.8 &&
  Math.hypot(p[0]! - site.position[0], p[2]! - site.position[2]) <= 2.8;
export const HABITATS = [
  {
    name: "Danau Pelikan",
    x: -31,
    z: 42,
    info: "Kantung di bawah paruh pelikan membantu menangkap ikan dan menyaring air.",
  },
  {
    name: "Gajah Sumatera",
    x: -31,
    z: 0,
    info: "Gajah menggunakan belalai untuk mencium, mengambil makanan, dan menyemprotkan air.",
  },
  {
    name: "Harimau Sumatera",
    x: -31,
    z: -42,
    info: "Pola loreng tiap harimau berbeda. Loreng membantu mereka bersembunyi di antara pepohonan.",
  },
  {
    name: "Primata Schmutzer",
    x: 31,
    z: -42,
    info: "Orangutan memiliki lengan panjang untuk berpindah di antara dahan. Mereka membuat sarang dari ranting dan daun.",
  },
  {
    name: "Komodo",
    x: 31,
    z: 0,
    info: "Komodo menjulurkan lidah bercabang untuk mengenali aroma di sekitarnya. Mereka berjemur untuk menghangatkan tubuh.",
  },
  {
    name: "Tapir",
    x: 31,
    z: 42,
    info: "Hidung dan bibir atas tapir membentuk belalai pendek untuk meraih pucuk daun dan buah.",
  },
];
export const boardX = (x: number) => Math.sign(x) * 9;
