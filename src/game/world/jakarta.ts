import {
  BRIDGE_HALF_LENGTH,
  CARRIAGEWAY,
  GATSU_Z,
  SUDIRMAN_X,
  SEMANGGI,
  SEMANGGI_RAMPS,
  RAMP_WIDTH,
} from "./semanggi.ts";
export * from "./semanggi.ts";
import { JAKARTA_LAND } from "./expansion-plan.ts";
import {
  contains,
  intersects,
  rect,
  subtract,
  type Bounds,
  type RoadSegment,
} from "./outdoor-layout.ts";

/**
 * Jakarta streets north of Mampang. Kept apart from ROAD_SEGMENTS so the town's per-metre curbs,
 * markings and walk graph do not grow by kilometres; Jakarta draws its own merged roads.
 */
export type JakartaRoad = RoadSegment & {
  name: string;
  lanes: number;
  busway?: boolean;
  kind?: "local" | "gang";
};
const road = (
  id: string,
  name: string,
  axis: "x" | "z",
  fixed: number,
  from: number,
  to: number,
  profile: number | "local" | "gang",
  busway = false,
): JakartaRoad => ({
  id,
  name,
  axis,
  x: axis === "x" ? (from + to) / 2 : fixed,
  z: axis === "z" ? (from + to) / 2 : fixed,
  length: Math.abs(to - from),
  // A gang shares a single carriageway. Local streets have two narrow traffic lanes.
  ...(typeof profile === "number"
    ? { lanes: profile, width: profile * 3.2 + (busway ? 4 : 0) }
    : { kind: profile, lanes: profile === "gang" ? 1 : 2, width: profile === "gang" ? 4 : 6.4 }),
  busway,
});
export const RASUNA_X = 380;
export const BONJOL_Z = -1000;
export const MERDEKA = { minX: -300, maxX: -20, minZ: -1530, maxZ: -1230 } as const;
export const MONAS = { x: -160, z: -1380 } as const;

export const JAKARTA_ROADS: JakartaRoad[] = [
  // Starts at the town's tee stub on Jalan Lingkar Utara (outdoor-layout "mampang-stub").
  road("mampang", "Jl. Mampang Prapatan", "z", 104, -33.4, GATSU_Z, 4),
  road("gatsu", "Jl. Gatot Subroto", "x", GATSU_Z, -494.4, 612.4, 6),
  road("sudirman", "Jl. Jend. Sudirman", "z", SUDIRMAN_X, -270, BONJOL_Z, 6),
  road("rasuna", "Jl. HR Rasuna Said", "z", RASUNA_X, GATSU_Z, BONJOL_Z, 4, true),
  road("bonjol", "Jl. Imam Bonjol", "x", BONJOL_Z, SUDIRMAN_X, 612.4, 4),
  road("thamrin", "Jl. MH Thamrin", "z", SUDIRMAN_X, BONJOL_Z, MERDEKA.maxZ, 6),
  road("senopati", "Jl. Senopati", "x", -326, SUDIRMAN_X, 254, 4),
  road("senayan", "Jl. Asia Afrika", "x", -270, -494.4, SUDIRMAN_X + 9.6, 4),
  road("slipi", "Jl. S. Parman", "z", -488, -270, -1180, 4),
  road("tebet", "Jl. Prof. Dr. Soepomo", "z", 606, -370, -1000, 4),
  road(
    "merdeka-selatan",
    "Jl. Medan Merdeka Selatan",
    "x",
    MERDEKA.maxZ,
    MERDEKA.minX - 6.4,
    MERDEKA.maxX + 6.4,
    4,
  ),
  road(
    "merdeka-utara",
    "Jl. Medan Merdeka Utara",
    "x",
    MERDEKA.minZ,
    MERDEKA.minX - 6.4,
    MERDEKA.maxX + 6.4,
    4,
  ),
  road(
    "merdeka-barat",
    "Jl. Medan Merdeka Barat",
    "z",
    MERDEKA.minX,
    MERDEKA.minZ,
    MERDEKA.maxZ,
    4,
  ),
  road(
    "merdeka-timur",
    "Jl. Medan Merdeka Timur",
    "z",
    MERDEKA.maxX,
    MERDEKA.minZ,
    MERDEKA.maxZ,
    4,
  ),

  // South of Semanggi. Both sides of the interchange feed back into Sudirman on the ground.
  road("scbd", "Jl. Lingkar SCBD", "x", -400, 0, 104, "local"),
  road("scbd-barat", "Jl. Tulodong Atas", "z", 0, GATSU_Z, -326, "local"),
  road("scbd-timur", "Jl. Tulodong Bawah", "z", 55, -400, -326, "local"),
  road("pintu-satu", "Jl. Pintu Satu Senayan", "x", -326, -488, SUDIRMAN_X, "local"),
  road("gelora", "Jl. Gerbang Pemuda", "z", -340, -650, -270, "local"),
  road("palmerah", "Jl. Palmerah Selatan", "x", -396, -488, -340, "local"),
  road("palmerah-dalam", "Gg. Palmerah Dalam", "z", -414, -396, -270, "gang"),

  // Staggered cross streets and short through alleys behind the Mampang shopfronts.
  road("tendean", "Jl. Kapten Tendean", "x", -370, 104, 612.4, "local"),
  road("bangka", "Jl. Bangka Raya", "z", 254, GATSU_Z, -90, "local"),
  road("tegal-parang", "Jl. Tegal Parang", "x", -90, 44.8, 257.2, "local"),
  road("mampang-dalam", "Jl. Mampang Prapatan Dalam", "z", 48, -214, -90, "local"),
  road("mampang-v", "Jl. Mampang Prapatan V", "x", -214, 44.8, 254, "local"),
  road("bugar", "Gg. Bugar", "x", -151, 48, 104, "gang"),
  road("pelita", "Gg. Pelita", "z", 166, -326, -90, "gang"),
  road("melati", "Gg. Melati", "x", -138, 166, 254, "gang"),
  road("damai", "Gg. Damai", "x", -275, 104, 254, "gang"),
  road("kuningan-barat", "Jl. Kuningan Barat", "z", 338, GATSU_Z, -370, "local"),
  road("pancoran", "Jl. Pancoran Barat", "z", 502, GATSU_Z, -370, "local"),
  road("pancoran-dalam", "Gg. Pancoran Dalam", "x", -418, 502, 606, "gang"),

  road("jembatan-utara", "Jl. Jembatan Utara", "z", -30, -300, -326, "local"),
  road("mampang-barat", "Jl. Mampang Barat", "z", 72, -33.4, -90, "local"),
  road("mampang-timur", "Jl. Mampang Timur", "z", 136, -33.4, -90, "local"),
  road("tegal-selatan", "Jl. Tegal Parang Selatan", "x", -55, 136, 254, "local"),
  road("bangka-selatan", "Jl. Bangka Selatan", "z", 254, -55, -90, "local"),

  // Bendungan Hilir, Pejompongan and Karet. Leave the bridge approaches clear.
  road("benhil", "Jl. Bendungan Hilir", "x", -650, -488, SUDIRMAN_X, "local"),
  road("bendungan-jatiluhur", "Jl. Bendungan Jatiluhur", "x", -568, -488, -340, "local"),
  road("bendungan-asahan", "Gg. Asahan", "z", -401, -568, -650, "gang"),
  road("pejompongan", "Jl. Pejompongan Raya", "x", -791, -488, SUDIRMAN_X, "local"),
  road("penjernihan", "Jl. Penjernihan", "z", -302, -650, -1000, "local"),
  road("pam-baru", "Gg. PAM Baru", "z", -421, -650, -791, "gang"),
  road("danau-toba", "Gg. Danau Toba", "x", -733, -421, -302, "gang"),
  road("karet", "Jl. Karet Pasar Baru", "x", -896, -488, 69, "local"),
  road("karet-timur", "Gg. Karet Timur", "z", -238, -791, -896, "gang"),
  road("kebon-kacang", "Jl. Kebon Kacang", "x", BONJOL_Z, -488, SUDIRMAN_X, "local"),

  // Setiabudi and the Mega Kuningan loop. Keep crossings clear of both Rasuna halte.
  road("mas-mansyur", "Jl. KH Mas Mansyur", "x", -702, SUDIRMAN_X, RASUNA_X, 4),
  road("karet-semanggi", "Jl. Karet Semanggi", "z", 69, GATSU_Z, -1000, "local"),
  road("karet-pedurenan", "Jl. Karet Pedurenan", "x", -565, 69, RASUNA_X, "local"),
  road("lingkar-kuningan", "Jl. Lingkar Mega Kuningan", "z", 222, GATSU_Z, -702, "local"),
  road("anggrek", "Gg. Anggrek", "z", 149, -565, -702, "gang"),
  road("karet-kuningan", "Gg. Karet Kuningan", "x", -625, 69, 222, "gang"),
  road("setiabudi", "Jl. Setiabudi Raya", "x", -806, -55, RASUNA_X, "local"),
  road("setiabudi-barat", "Jl. Setiabudi Barat", "z", -55, -702, -896, "local"),
  road("setiabudi-timur", "Jl. Setiabudi Timur", "z", 245, -702, -1000, "local"),
  road("setiabudi-satu", "Gg. Setiabudi I", "z", 161, -702, -916, "gang"),
  road("setiabudi-dua", "Gg. Setiabudi II", "x", -916, 69, 245, "gang"),
  road("casablanca", "Jl. Casablanca", "x", -702, RASUNA_X, 606, "local"),
  road("patra", "Jl. Patra Kuningan", "z", 491, GATSU_Z, -702, "local"),
  road("patra-dalam", "Gg. Patra Dalam", "x", -584, 491, 606, "gang"),
  road("menteng-atas", "Jl. Menteng Atas", "z", 529, -702, -1000, "local"),
  road("menteng-dalam", "Jl. Menteng Dalam", "x", -927, RASUNA_X, 606, "local"),
  road("sawo", "Gg. Sawo", "x", -811, 529, 606, "gang"),

  // Links to Medan Merdeka, with shorter residential blocks behind the Menteng boulevards.
  road("wahid-hasyim", "Jl. KH Wahid Hasyim", "x", -1117, -488, 410, "local"),
  road("tanah-abang", "Jl. Tanah Abang", "z", -384, -1000, -1472, "local"),
  road("jati-baru", "Jl. Jati Baru", "x", -1180, -494.4, -384, "local"),
  road("abdul-muis", "Jl. Abdul Muis", "x", -1322, -384, MERDEKA.minX, "local"),
  road("veteran", "Jl. Veteran", "x", -1472, -387.2, MERDEKA.minX, "local"),
  road("kebon-sirih", "Jl. Kebon Sirih", "x", -1230, MERDEKA.maxX, 558, "local"),
  road("sabang", "Jl. H. Agus Salim", "z", 95, -1000, -1230, "local"),
  road("jaksa", "Gg. Jaksa", "z", 165, -1117, -1230, "gang"),
  road("cut-mutiah", "Jl. Cut Mutiah", "z", 272, -1000, -1460, "local"),
  road("cikini", "Jl. Cikini Raya", "z", 410, -1000, -1230, "local"),
  road("kramat", "Jl. Kramat Raya", "z", 558, -1000, -1460, "local"),
  road("ciliman", "Gg. Ciliman", "x", -1138, 410, 558, "gang"),
  road("kwitang", "Jl. Kwitang Raya", "x", -1348, MERDEKA.maxX, 558, "local"),
  road("pahlawan", "Jl. Pahlawan", "x", -1460, MERDEKA.maxX, 561.2, "local"),
  road("pejambon", "Jl. Pejambon", "z", 140, -1230, -1460, "local"),
  road("bambu", "Gg. Bambu", "z", 369, -1348, -1460, "gang"),
];
export const roadBounds = (r: RoadSegment): Bounds =>
  rect(r.x, r.z, r.axis === "x" ? r.length : r.width, r.axis === "z" ? r.length : r.width);
export const JAKARTA_ROAD_RECTS = JAKARTA_ROADS.map(roadBounds);
// Keep the plan footprint for the map, but leave no fake at-grade intersection
// or asphalt colliders underneath the elevated section of Gatot Subroto.
const flyover = rect(SEMANGGI.x, SEMANGGI.z, 2 * BRIDGE_HALF_LENGTH, 2 * CARRIAGEWAY + 10);
export const JAKARTA_GROUND_ROADS = JAKARTA_ROADS.flatMap((road, i) =>
  (road.id === "gatsu" ? subtract(JAKARTA_ROAD_RECTS[i]!, flyover) : [JAKARTA_ROAD_RECTS[i]!]).map(
    (bounds) => ({ road, bounds }),
  ),
);
const sidewalkWidth = (r: JakartaRoad) => (r.kind === "gang" ? 0 : r.kind === "local" ? 1.75 : 4);
/** Sidewalk strips along both sides, cut wherever another road crosses. Gang are shared surfaces. */
export const JAKARTA_WALKS = JAKARTA_ROADS.flatMap((r) => {
  const w = sidewalkWidth(r);
  if (!w) return [];
  return [-1, 1].flatMap((side) => {
    const strip =
      r.axis === "x"
        ? rect(r.x, r.z + side * (r.width / 2 + w / 2), r.length, w)
        : rect(r.x + side * (r.width / 2 + w / 2), r.z, w, r.length);
    return JAKARTA_GROUND_ROADS.reduce(
      (pieces, { bounds }) => pieces.flatMap((p) => subtract(p, bounds)),
      subtract(strip, flyover).flatMap((p) =>
        subtract(p, rect(SEMANGGI.x, SEMANGGI.z, 28, 2 * BRIDGE_HALF_LENGTH)),
      ),
    ).map((bounds) => ({ bounds, axis: r.axis, side }));
  });
});
export const JAKARTA_SIDEWALKS = JAKARTA_WALKS.map((walk) => walk.bounds);

/** Sparse sidewalk spots (every 6 m) for teleports and recovery; the town keeps its dense grid. */
export const JAKARTA_WALKABLE = JAKARTA_SIDEWALKS.flatMap((b) => {
  const points: { x: number; z: number }[] = [];
  const cx = (b.minX + b.maxX) / 2,
    cz = (b.minZ + b.maxZ) / 2;
  if (b.maxX - b.minX > b.maxZ - b.minZ)
    for (let x = b.minX + 1; x <= b.maxX - 1; x += 6) points.push({ x, z: cz });
  else for (let z = b.minZ + 1; z <= b.maxZ - 1; z += 6) points.push({ x: cx, z });
  return points;
});

export const JAKARTA_DISTRICTS = [
  { id: "scbd", name: "SCBD", minX: -160, maxX: 164, minZ: -480, maxZ: -310 },
  { id: "mampang", name: "Mampang Prapatan", minX: 20, maxX: 300, minZ: -480, maxZ: -30 },
  { id: "senayan", name: "Senayan", minX: -540, maxX: -72, minZ: -480, maxZ: -240 },
  { id: "semanggi", name: "Semanggi – Sudirman", minX: -322, maxX: 69, minZ: -1000, maxZ: -480 },
  { id: "benhil", name: "Bendungan Hilir", minX: -540, maxX: -322, minZ: -1000, maxZ: -480 },
  { id: "kuningan", name: "Kuningan", minX: 69, maxX: 491, minZ: -1000, maxZ: -480 },
  { id: "tebet", name: "Tebet", minX: 300, maxX: 660, minZ: -1000, maxZ: -310 },
  { id: "monas", name: "Monas", minX: -540, maxX: 50, minZ: -1560, maxZ: -1000 },
  { id: "menteng", name: "Menteng", minX: 50, maxX: 660, minZ: -1560, maxZ: -1000 },
] as const;
export type JakartaDistrictId = (typeof JAKARTA_DISTRICTS)[number]["id"];

/** Open ground kept clear of buildings: the Monas park and the Semanggi cloverleaf. */
export const JAKARTA_OPEN: Bounds[] = [
  {
    minX: MERDEKA.minX + 6,
    maxX: MERDEKA.maxX - 6,
    minZ: MERDEKA.minZ + 6,
    maxZ: MERDEKA.maxZ - 6,
  },
  rect(SEMANGGI.x, SEMANGGI.z, 280, 280),
];

export type BlockKind = "tower" | "office" | "mall" | "ruko" | "civic";
export interface JakartaBlock {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  kind: BlockKind;
  color: string;
  front: "north" | "south" | "east" | "west";
  residential?: boolean;
}
const STYLE: Record<
  JakartaDistrictId,
  { kind: BlockKind; h: [number, number]; size: [number, number] }
> = {
  mampang: { kind: "ruko", h: [7, 14], size: [12, 16] },
  scbd: { kind: "tower", h: [100, 220], size: [23, 30] },
  senayan: { kind: "office", h: [26, 72], size: [22, 32] },
  benhil: { kind: "office", h: [17, 55], size: [20, 30] },
  tebet: { kind: "ruko", h: [8, 20], size: [14, 21] },
  menteng: { kind: "civic", h: [9, 24], size: [22, 28] },
  semanggi: { kind: "office", h: [45, 110], size: [26, 34] },
  kuningan: { kind: "tower", h: [60, 160], size: [24, 32] },
  monas: { kind: "civic", h: [12, 26], size: [30, 40] },
};
const PALETTE: Record<BlockKind, string[]> = {
  tower: ["#8fa7b4", "#6f8b9c", "#a9bcc4", "#7d93a0", "#b7c2c4"],
  office: ["#c9c3b5", "#9aa9b0", "#b8b0a2", "#8899a3"],
  mall: ["#d8cfc0", "#c2b8a6"],
  ruko: ["#d9c7a6", "#c98f6b", "#e2d6bd", "#b9a58a", "#d0b48d"],
  civic: ["#ece4d2", "#ddd3bd", "#e6dcc8"],
};
/** Deterministic hash in [0, 1). */
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const districtAt = (x: number, z: number) => JAKARTA_DISTRICTS.find((d) => contains(d, { x, z }));
const onLand = (b: Bounds) =>
  JAKARTA_LAND.some(
    (l) =>
      b.minX >= l.minX + 2 && b.maxX <= l.maxX - 2 && b.minZ >= l.minZ + 2 && b.maxZ <= l.maxZ - 2,
  );

/** Major streets take the tall plots first. Behind their frontage, local streets mix
 * shop rows and offices, and the shared alleys get lower residential houses. */
function frontage(): JakartaBlock[] {
  const blocks: JakartaBlock[] = [];
  const lots: Bounds[] = [];
  const clear = [...JAKARTA_ROAD_RECTS, ...JAKARTA_SIDEWALKS, ...JAKARTA_OPEN];
  let n = 0;
  for (const r of JAKARTA_ROADS) {
    const residential = r.kind === "gang";
    const verge = r.width / 2 + sidewalkWidth(r);
    for (const side of [-1, 1]) {
      const front = r.axis === "x" ? (side < 0 ? "south" : "north") : side < 0 ? "east" : "west";
      const at = (t: number, offset: number) =>
        r.axis === "x"
          ? { x: r.x + t, z: r.z + side * offset }
          : { x: r.x + side * offset, z: r.z + t };
      for (let t = -r.length / 2 + 5; t < r.length / 2 - 5;) {
        const probe = at(t + 6, verge + 10);
        const district = districtAt(probe.x, probe.z);
        n++;
        if (!district) {
          t += 15;
          continue;
        }
        const shop = r.kind === "local" && district.id !== "scbd" && hash(n + 0.3) < 0.36;
        const style = STYLE[shop || residential ? "mampang" : district.id];
        const span = style.size[1] - style.size[0];
        const width = residential ? 9 + 4 * hash(n) : style.size[0] + span * hash(n);
        const depth = residential ? 10 + 4 * hash(n + 0.5) : style.size[0] + span * hash(n + 0.5);
        const c = at(t + width / 2, verge + 2.5 + depth / 2);
        const w = r.axis === "x" ? width : depth;
        const d = r.axis === "x" ? depth : width;
        const b = rect(c.x, c.z, w, d);
        if (
          onLand(b) &&
          !clear.some((o) => intersects(b, o, 2)) &&
          !lots.some((o) => intersects(b, o, 2.5)) &&
          !nearRamp(b)
        ) {
          const kind = district.id === "scbd" && hash(n + 3) < 0.15 ? "mall" : style.kind;
          const palette = PALETTE[kind];
          const height = style.h[0] + hash(n + 1) ** 1.5 * (style.h[1] - style.h[0]);
          lots.push(b);
          blocks.push({
            id: `${district.id}-${blocks.length}`,
            ...c,
            w,
            d,
            h: residential ? 5 + 3 * hash(n + 1) : kind === "mall" ? 22 : height,
            kind,
            front,
            residential,
            color: palette[Math.floor(hash(n + 2) * palette.length)]!,
          });
        }
        t += width + (residential ? 2.75 : style.kind === "ruko" ? 3.5 : 6);
      }
    }
  }
  return blocks;
}

/** Empty when every block sits on land, off roads, sidewalks, open ground and other blocks. */
export function validateJakarta() {
  const errors: string[] = [];
  const clear = [...JAKARTA_ROAD_RECTS, ...JAKARTA_SIDEWALKS, ...JAKARTA_OPEN];
  JAKARTA_BLOCKS.forEach((b, i) => {
    const box = rect(b.x, b.z, b.w, b.d);
    if (!onLand(box)) errors.push(`${b.id} off land`);
    if (clear.some((o) => intersects(box, o))) errors.push(`${b.id} on road/open ground`);
    for (const o of JAKARTA_BLOCKS.slice(i + 1))
      if (intersects(box, rect(o.x, o.z, o.w, o.d))) errors.push(`${b.id} overlaps ${o.id}`);
  });
  const inland = (x: number, z: number) => JAKARTA_LAND.some((l) => contains(l, { x, z }, -0.01));
  JAKARTA_ROADS.forEach((r, i) => {
    const b = JAKARTA_ROAD_RECTS[i]!;
    const off: string[] = [];
    for (let x = b.minX; x <= b.maxX; x += 4)
      for (let z = b.minZ; z <= b.maxZ; z += 4) if (!inland(x, z)) off.push(`${x},${z}`);
    if (off.length) errors.push(`${r.id} off land at ${off[0]}`);
  });
  return errors;
}

const nearRamp = (b: Bounds) =>
  SEMANGGI_RAMPS.some((r) =>
    r.points.some(([x, z]) => contains(b, { x, z }, -(RAMP_WIDTH / 2 + 4))),
  );
/** Built after the ramps so frontage can keep clear of them. */
export const JAKARTA_BLOCKS = frontage();
