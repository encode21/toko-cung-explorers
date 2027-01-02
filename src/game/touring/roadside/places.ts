import {
  nearJunction,
  atStop,
  biome,
  pointAt,
  segments,
  type Point,
  type Route,
} from "../model.ts";
import { lots } from "../estate.ts";
import { sites } from "./events.ts";

/** What the touring road sells. WorldRoadside::MENU on the server holds the same prices. */
export const MENU = {
  kopi: {
    meal: "Drink",
    label: "Kopi",
    description: "Kopi tubruk panas, pas buat istirahat di jalan.",
    price: 10000,
    toast: "Kopi panas siap! Duduk dulu di bangku.",
  },
  mi: {
    meal: "EatNoodles",
    label: "Mi rebus",
    description: "Mi rebus telur dengan cabai rawit.",
    price: 20000,
    toast: "Mi rebus siap! Duduk dulu di bangku.",
  },
  sate: {
    meal: "EatSatay",
    label: "Sate maranggi",
    description: "Sate maranggi bakar dengan sambal tomat.",
    price: 25000,
    toast: "Sate maranggi siap! Duduk dulu di bangku.",
  },
} as const;
export type Dish = keyof typeof MENU;
export const PATCH_PRICE = 15000;

/** A point on a lot: x to the right along the porch, z towards the road. */
const local = ([a, b, c]: Point, yaw: number, x: number, y: number, z: number): Point => [
  a + x * Math.cos(yaw) + z * Math.sin(yaw),
  b + y,
  c - x * Math.sin(yaw) + z * Math.cos(yaw),
];
const FLOOR = 0.29;

export type RoadStall = {
  id: string;
  title: string;
  route: Route;
  /** Metres from the start of the route. */
  at: number;
  dishes: readonly Dish[];
  /** Middle of the porch, on the floor. */
  p: Point;
  counter: Point;
  table: Point;
  keeper: Point;
  yaw: number;
  benches: Point[];
};
const metres = new Map<string, number>();
let sum = 0;
for (const s of segments) {
  if (!s.i) sum = 0;
  metres.set(s.route + s.i, sum);
  sum += s.len;
}
export const stalls: RoadStall[] = lots.flatMap(({ kind, p, yaw, side, segment: s }) => {
  if (kind !== "Warung" && kind !== "Kedai") return [];
  const at = (x: number, z: number) => local(p, yaw, x, FLOOR, z);
  return {
    id: `${s.route}-${s.i}-${side > 0 ? "a" : "b"}`,
    title: kind === "Kedai" ? "Sate Maranggi" : "Warung Kopi",
    route: s.route,
    at: Math.round(metres.get(s.route + s.i)!),
    dishes: kind === "Kedai" ? (["kopi", "sate"] as const) : (["kopi", "mi"] as const),
    p: at(0, 5),
    counter: at(-2.84, 5.2),
    table: at(1.46, 5.2),
    keeper: at(0, 2.6),
    yaw,
    benches: [at(0, 4.6), at(2.92, 4.6)],
  };
});
export const stallById = new Map(stalls.map((s) => [s.id, s]));
export const parcelTargets = (from: RoadStall) =>
  stalls.filter(
    (s) =>
      s.route === from.route &&
      Math.abs(s.at - from.at) >= 1200 &&
      Math.abs(s.at - from.at) <= 4500,
  );

const clear = (x: number, z: number, r: number) =>
  !nearJunction(x, z, 50) &&
  !atStop(x, z) &&
  sites.every(({ p }) => Math.hypot(p[0] - x, p[2] - z) > r);

/** Tambal ban stands about 900 m apart on the verge, clear of every porch. */
export type Workshop = { id: string; p: Point; yaw: number };
export const workshops: Workshop[] = [];
/** Road edges that stay open so that people can walk in: route, segment and side. */
export const entrances = new Set(
  lots
    .filter((l) => l.kind === "Warung" || l.kind === "Kedai")
    .map((l) => l.segment.route + l.segment.i + l.side),
);
/** Loose boards with nails and potholes, in one lane only so that a rider can steer around them. */
export type Hazard = { id: number; kind: "paku" | "lubang"; p: Point; yaw: number; side: number };
export const hazards: Hazard[] = [];
let workshopAt = 0,
  hazardAt = 0,
  route: Route | undefined;
for (const s of segments) {
  const at = metres.get(s.route + s.i)!;
  if (s.route !== route) {
    route = s.route;
    workshopAt = at + 250;
    hazardAt = at + 640;
  }
  if (s.route === "town" || biome(s) === "town") continue;
  const yaw = Math.atan2(s.dx, s.dz);
  if (at >= workshopAt) {
    const side = biome(s) === "coast" || workshops.length % 2 ? 1 : -1;
    const p = pointAt(s, side * 8.2, 0.5);
    if (
      clear(p[0], p[2], 90) &&
      lots.every((l) => Math.hypot(l.p[0] - p[0], l.p[2] - p[2]) > 9.5)
    ) {
      p[1] -= 0.22;
      workshops.push({ id: `${s.route}-${s.i}`, p, yaw: yaw - (side * Math.PI) / 2 });
      entrances.add(s.route + s.i + side);
      workshopAt = at + 900;
    }
  }
  if (at >= hazardAt) {
    const side = (s.i * 7) % 3 === 1 ? -1 : 1;
    const p = pointAt(s, side * 2.5, 0.5);
    if (clear(p[0], p[2], 110)) {
      p[1] += 0.03;
      hazards.push({
        id: hazards.length,
        kind: hazards.length % 2 ? "lubang" : "paku",
        p,
        yaw,
        side,
      });
      hazardAt = at + 780;
    }
  }
}
export const holes = hazards.filter((h) => h.kind === "lubang");
const nearestTo = <T extends { p: Point }>(list: readonly T[], x: number, z: number) => {
  let best: T | undefined,
    distance = Infinity;
  for (const item of list) {
    const d = Math.hypot(item.p[0] - x, item.p[2] - z);
    if (d < distance) [best, distance] = [item, d];
  }
  return best && { item: best, distance };
};
export const nearestWorkshop = (x: number, z: number) => nearestTo(workshops, x, z);
export const nearestStall = (x: number, z: number) => nearestTo(stalls, x, z);

const RADIUS = { paku: 0.75, lubang: 0.62 };
/** The hazard that a tyre rolled over between two frames, if any. */
export function rolledOver(
  from: { x: number; z: number },
  to: { x: number; z: number; y: number },
  yaw: number,
  tyres: readonly number[],
) {
  for (const h of hazards) {
    const dx = h.p[0] - to.x,
      dz = h.p[2] - to.z;
    if (Math.abs(dx) > 9 || Math.abs(dz) > 9 || Math.abs(h.p[1] - to.y) > 2) continue;
    const sin = Math.sin(yaw),
      cos = Math.cos(yaw);
    const along = dx * sin + dz * cos,
      across = dx * cos - dz * sin;
    const step = Math.hypot(to.x - from.x, to.z - from.z);
    const r = RADIUS[h.kind];
    if (along < r && along > -step - r && tyres.some((x) => Math.abs(across - x) < r)) return h;
  }
  return undefined;
}
