import type { OutdoorPart } from "./OutdoorBatch.tsx";
import type { BenchSpot } from "./street-props.ts";
import { BARN } from "../barn/model.ts";
import { CAWANG_BASE } from "../arena/gates.ts";
import { HALTE_JPO_ZONES } from "./halte-jpo.ts";
import { BUILDING_LOTS, RESERVED, buildingBounds } from "./outdoor-layout.ts";
import { HI } from "./bundaran-hi.ts";
import { GBK, GBK_GATES, GBK_PARK } from "./gbk-layout.ts";
import { GBK_TREES, obstructs } from "./gbk-trees.ts";
import { CIVIC_TERRACES } from "./civic-layout.ts";
import { MERDEKA_TREES, onMerdekaWalk } from "./merdeka.ts";
import {
  BLOK_M,
  EXPANSION_DESTINATIONS,
  JAKARTA_LAND,
  MONAS,
  WEST_COAST_X,
  WORKSHOPS,
} from "./expansion-plan.ts";
import {
  JAKARTA_BLOCKS,
  JAKARTA_DISTRICTS,
  type JakartaDistrictId,
  JAKARTA_ROAD_RECTS,
  JAKARTA_SIDEWALKS,
  PANCORAN_PLAZA,
  RAGUNAN_PARK,
  SEMANGGI,
  TOWN_RESERVE,
  TOURING_EXIT,
  VISITOR_PARKING,
  nearSemanggiRamp,
} from "./jakarta.ts";
import { LRT_PIERS, inLrtStation } from "./lrt-layout.ts";
import { inBridgeApproach } from "./transjakarta.ts";

const hash = (x: number, z: number) => {
  const n = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return n - Math.floor(n);
};
type Box = { minX: number; maxX: number; minZ: number; maxZ: number };
const inside = (b: Box, x: number, z: number, margin: number) =>
  x > b.minX - margin && x < b.maxX + margin && z > b.minZ - margin && z < b.maxZ + margin;

/** Ground that no road, building, station or parking bay uses. */
export function freeGround(x: number, z: number, margin: number) {
  return (
    Math.hypot(x - HI.x, z - HI.z) > 31 + margin &&
    !inside(TOURING_EXIT, x, z, margin) &&
    !JAKARTA_ROAD_RECTS.some((b) => inside(b, x, z, margin)) &&
    !JAKARTA_SIDEWALKS.some((b) => inside(b, x, z, margin)) &&
    !JAKARTA_BLOCKS.some((b) =>
      inside(
        { minX: b.x - b.w / 2, maxX: b.x + b.w / 2, minZ: b.z - b.d / 2, maxZ: b.z + b.d / 2 },
        x,
        z,
        margin + 2.2,
      ),
    ) &&
    !VISITOR_PARKING.some(
      ({ access, bounds }) => inside(access, x, z, margin) || inside(bounds, x, z, margin),
    ) &&
    // The guideway runs straight between piers, so keep crowns out from under it.
    !LRT_PIERS.some((p) => Math.hypot(p.x - x, p.z - z) < 11 + margin) &&
    !inLrtStation(x, z, margin + 1) &&
    !inBridgeApproach(x, z) &&
    !nearSemanggiRamp(x, z, 4.5 + margin) &&
    !EXPANSION_DESTINATIONS.some(
      ({ position: [a, , b] }) => Math.hypot(a - x, b - z) < 5 + margin,
    ) &&
    !WORKSHOPS.some(({ position: [a, , b] }) => Math.hypot(a - x, b - z) < 32)
  );
}

type Area = {
  id: string;
  label: string;
  x: number;
  z: number;
  reach: number;
  /** Metres between lots; wider keeps lawns open. */
  step?: number;
  squares: number;
  free: (x: number, z: number, margin: number) => boolean;
};
const clearOf = (list: OutdoorPart[], x: number, z: number, gap: number) =>
  list.every(({ p }) => Math.hypot(p[0] - x, p[2] - z) > gap);
const LANDMARK_AREAS: Area[] = [
  { id: "hi", label: "Bundaran HI", x: HI.x, z: HI.z, reach: 210, squares: 10, free: freeGround },
  {
    // The interchange plants its own leaves, so this only fills the lots around it.
    id: "smg",
    label: "Semanggi",
    ...SEMANGGI,
    reach: 210,
    squares: 6,
    free: (x, z, margin) =>
      Math.max(Math.abs(x - SEMANGGI.x), Math.abs(z - SEMANGGI.z)) > 142 + margin &&
      !inside(GBK_PARK, x, z, margin) &&
      freeGround(x, z, margin),
  },
  {
    id: "gbk",
    label: "GBK",
    x: GBK.x,
    z: GBK.z,
    reach: 147,
    squares: 8,
    free: (x, z, margin) =>
      inside(GBK_PARK, x, z, -margin) &&
      Math.hypot((x - GBK.x) / (60 + margin), (z - GBK.z) / (64 + margin)) > 1 &&
      !obstructs(x, z, margin) &&
      ![GBK_GATES.basketball, GBK_GATES.tennis].some(
        ({ center: [a, b], size: [w, d] }) =>
          Math.abs(x - a) < w / 2 + 3 + margin && Math.abs(z - b) < d / 2 + 3 + margin,
      ) &&
      clearOf(GBK_TREES, x, z, 2.2 + margin) &&
      freeGround(x, z, margin),
  },
  {
    id: "monas",
    label: "Medan Merdeka",
    ...MONAS,
    reach: 200,
    step: 14,
    squares: 8,
    free: (x, z, margin) =>
      JAKARTA_LAND.some((b) => inside(b, x, z, -4 - margin)) &&
      !CIVIC_TERRACES.some(({ bounds }) => inside(bounds, x, z, 2 + margin)) &&
      !onMerdekaWalk(x, z, 1.4 + margin) &&
      clearOf(MERDEKA_TREES, x, z, 3 + margin) &&
      freeGround(x, z, margin),
  },
  {
    id: "blokm",
    label: "Blok M",
    ...BLOK_M,
    reach: 150,
    step: 9,
    squares: 6,
    // Stop short of the beach.
    free: (x, z, margin) => x > WEST_COAST_X + 20 + margin && freeGround(x, z, margin),
  },
  {
    // West of here the lots already belong to Semanggi.
    id: "scbd",
    label: "SCBD",
    x: 30,
    z: -370,
    reach: 145,
    squares: 7,
    free: (x, z, margin) =>
      Math.hypot(x - SEMANGGI.x, z - SEMANGGI.z) > 220 && freeGround(x, z, margin),
  },
  {
    id: "kuningan",
    label: "Kuningan",
    x: 380,
    z: -600,
    reach: 175,
    step: 11,
    squares: 8,
    free: freeGround,
  },
];

/** Lots of the old town, the plazas, the hidden warehouse and the toll road keep their own ground. */
const KEEP_CLEAR: Box[] = [
  ...TOWN_RESERVE,
  PANCORAN_PLAZA,
  RAGUNAN_PARK,
  CAWANG_BASE,
  { minX: BARN.x - 11, maxX: BARN.x + 11, minZ: BARN.z - 9, maxZ: BARN.z + 20 },
  { minX: 636, maxX: 724, minZ: -30, maxZ: 60 },
];
/** The rest of the city, planted only where no landmark area already is. */
const district = (id: JakartaDistrictId, squares: number): Area => {
  const b = JAKARTA_DISTRICTS.find((d) => d.id === id)!;
  const x = (b.minX + b.maxX) / 2,
    z = (b.minZ + b.maxZ) / 2;
  return {
    // Prefixed: venues such as Kemang padel already own ids like bench-kemang-0.
    id: "lot-" + id,
    label: b.name,
    x,
    z,
    reach: Math.hypot(b.maxX - x, b.maxZ - z),
    step: 14,
    squares,
    free: (px, pz, margin) =>
      inside(b, px, pz, 0) &&
      px > WEST_COAST_X + 20 + margin &&
      JAKARTA_LAND.some((l) => inside(l, px, pz, -4 - margin)) &&
      !LANDMARK_AREAS.some((a) => Math.hypot(px - a.x, pz - a.z) < a.reach + 6) &&
      !KEEP_CLEAR.some((k) => inside(k, px, pz, 2 + margin)) &&
      freeGround(px, pz, margin),
  };
};
/** Old-town ground that plays host to something: Toko Cung, the market, the concert, the helipad,
 * the alun-alun games and the city park. */
const TOWN_ACTIVITY: Box[] = [
  { minX: -24, maxX: 19, minZ: -29, maxZ: 28 },
  { minX: 78, maxX: 130, minZ: -18, maxZ: 60 },
  { minX: 26, maxX: 56, minZ: -15, maxZ: 13 },
  { minX: 53, maxX: 74, minZ: 40, maxZ: 58 },
  { minX: 59, maxX: 150, minZ: 56, maxZ: 134 },
];
/** Room to walk around each building, with a deeper strip in front of its door. */
const TOWN_YARDS: Box[] = BUILDING_LOTS.flatMap((lot) => {
  const b = buildingBounds(lot);
  const ahead = lot.depth / 2 + 3;
  const x = lot.x + Math.sin(lot.rotation) * ahead,
    z = lot.z + Math.cos(lot.rotation) * ahead;
  return [b, { minX: x - 2.5, maxX: x + 2.5, minZ: z - 2.5, maxZ: z + 2.5 }];
});
const OLD_TOWN: Area = {
  id: "town",
  label: "Kota Lama",
  x: 42,
  z: 0,
  reach: 130,
  step: 9,
  squares: 5,
  free: (x, z, margin) =>
    TOWN_RESERVE.slice(0, 3).some((b) => inside(b, x, z, -margin)) &&
    !TOWN_ACTIVITY.some((b) => inside(b, x, z, margin)) &&
    !TOWN_YARDS.some((b) => inside(b, x, z, 0.8 + margin)) &&
    !HALTE_JPO_ZONES.some((b) => inside(b, x, z, 1 + margin)) &&
    // The verge along each street already has its own trees and lamps.
    !RESERVED.some((b) => inside(b, x, z, 1.2 + margin)) &&
    freeGround(x, z, margin),
};
export const PARK_AREAS: Area[] = [
  OLD_TOWN,
  ...LANDMARK_AREAS,
  district("menteng", 10),
  district("tebet", 8),
  district("cawang", 8),
  district("kemang", 12),
  district("ragunan", 5),
  district("mampang", 6),
  district("bangka", 6),
  district("benhil", 5),
];

/** Shade trees with planted beds beneath them on every open lot of an area. */
function plant({ x: cx, z: cz, reach, squares, step = 10.5, free }: Area) {
  const trees: OutdoorPart[] = [],
    hedges: OutdoorPart[] = [],
    beds: OutdoorPart[] = [],
    open: { x: number; z: number }[] = [];
  for (let i = -reach; i <= reach; i += step)
    for (let j = -reach; j <= reach; j += step) {
      const x = cx + i + 3 * (hash(i, j) - 0.5),
        z = cz + j + 3 * (hash(j, i) - 0.5);
      // A bed reaches 2.53 m from the middle of its lot.
      if (Math.hypot(i, j) > reach || !free(x, z, 2.55)) continue;
      const pick = hash(i + 7, j - 3);
      // Every fourth lot stays open so people and vehicles still get through.
      if (pick < 0.22) {
        if (free(x, z, 4.4)) open.push({ x, z });
        continue;
      }
      if (pick < 0.74) {
        const size = 1.15 + 0.5 * hash(j, i + 5);
        trees.push({
          p: [x, -0.04, z],
          s: [size, 0.9 + size * 0.25, size],
          ry: 6.28 * pick,
          color: pick < 0.45 ? "#9fca82" : "#acd29a",
        });
      }
      const ry = hash(i, j + 9) < 0.5 ? 0 : Math.PI / 2;
      const long = 3.2 + 1.4 * hash(j, i);
      const off = pick < 0.74 ? 1.9 : 0;
      const at = (along: number, across: number): [number, number] =>
        ry ? [x + across, z + along] : [x + along, z + across];
      const [bx, bz] = at(0, off);
      beds.push(
        { p: [bx, 0.06, bz], s: [long, 0.3, 1.25], ry, color: "#b9b4a8" },
        { p: [bx, 0.2, bz], s: [long - 0.24, 0.06, 1.01], ry, color: "#4d3f30" },
      );
      for (let k = 0; k < 4; k++) {
        const [hx, hz] = at((k - 1.5) * (long / 4.3), off);
        const tall = 0.75 + 0.35 * hash(k + i, j);
        hedges.push({
          p: [hx, 0.2 + tall * 0.42, hz],
          s: [1.15, tall, 1.05],
          ry: k * 2.1 + pick,
          color: k % 2 ? "#709545" : "#5f8d4c",
        });
      }
    }
  // The open lots nearest the landmark become small paved squares with a bench.
  const plazas = open
    .sort((a, b) => Math.hypot(a.x - cx, a.z - cz) - Math.hypot(b.x - cx, b.z - cz))
    .filter((p, i, all) => all.slice(0, i).every((q) => Math.hypot(p.x - q.x, p.z - q.z) > 18))
    .slice(0, squares)
    // Keep the rear of the cinema's west lot clear. Preserve the other bench IDs.
    .map((spot, index) => ({ ...spot, index }))
    .filter(({ x, z }) => Math.abs(x - 344.14) > 3.8 || Math.abs(z + 13.54) > 3.8);
  const paving = plazas.flatMap(({ x, z }) => [
    { p: [x, -0.07, z], s: [7.6, 0.1, 7.6], color: "#8f8a80" } as OutdoorPart,
    ...Array.from({ length: 25 }, (_, i): OutdoorPart => {
      const u = i % 5,
        v = Math.floor(i / 5);
      return {
        p: [x + (u - 2) * 1.44, -0.035, z + (v - 2) * 1.44],
        s: [1.4, 0.06, 1.4],
        color: (u + v) % 2 ? "#c4bba9" : "#bbb19e",
      };
    }),
  ]);
  for (const { x, z } of plazas)
    for (const side of [-1, 1]) {
      beds.push(
        { p: [x + side * 2.9, 0.3, z - 2.4], s: [1.1, 0.5, 1.1], color: "#b9b4a8" },
        { p: [x + side * 2.9, 0.54, z - 2.4], s: [0.9, 0.05, 0.9], color: "#4d3f30" },
      );
      hedges.push({
        p: [x + side * 2.9, 0.95, z - 2.4],
        s: [1.05, 0.95, 1.05],
        ry: x,
        color: "#5f8d4c",
      });
    }
  return { trees, hedges, beds, plazas, paving };
}
const planted = PARK_AREAS.map((area) => ({ area, ...plant(area) }));
/** Potted trees down both sides of the alun-alun, outside the lanes of its games and stage. */
const SQUARE_POTS = [83.6, 124.4].flatMap((x) => [33, 39.5, 46].map((z) => ({ x, z })));
const pots = SQUARE_POTS.flatMap(({ x, z }): OutdoorPart[] => [
  { p: [x, 0.33, z], s: [1.7, 0.56, 1.7], color: "#8d7b5d" },
  { p: [x, 0.62, z], s: [1.86, 0.1, 1.86], color: "#e8dcc4" },
  { p: [x, 0.66, z], s: [1.5, 0.05, 1.5], color: "#4d3f30" },
]);
const potted = SQUARE_POTS.map(({ x, z }): OutdoorPart => ({
  p: [x, 0.62, z],
  s: [0.85, 0.9, 0.85],
  ry: x + z,
  color: "#9fca82",
}));
export const POCKET_PARKS = {
  trees: planted.flatMap((p) => p.trees).concat(potted),
  hedges: planted.flatMap((p) => p.hedges),
  beds: planted.flatMap((p) => p.beds).concat(pots),
  paving: planted.flatMap((p) => p.paving),
};

/** Benches face the middle of their square. */
export const PARK_BENCHES = planted.flatMap(({ area, plazas }) =>
  plazas.map(({ x, z, index: i }): BenchSpot => ({
    id: `bench-${area.id}-${i}`,
    label: "Bangku " + area.label,
    position: [x, -0.005, z - 2.4],
    yaw: 0,
    radius: 1.7,
  })),
);
