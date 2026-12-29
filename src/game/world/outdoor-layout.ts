import { CATHEDRAL, CITY_HALL, COASTAL_PARKING, MOSQUE_SITE } from "./civic-layout.ts";
import { MONAS_WORKSHOP, PARK_GATE, WORKSHOPS, type DistrictId } from "./expansion-plan.ts";
import { smoothRoadPath } from "./road-path.ts";
import { NIAGA_LOT, NIAGA_VENUE, SHOWROOM_ENTRY, SHOWROOM_LOT } from "../showroom/layout.ts";
/** Shared meter-based plan: renderers, traffic, minimap and validation consume this data. */
export type Point = { x: number; z: number };
export type Bounds = { minX: number; maxX: number; minZ: number; maxZ: number };
export type Zone = Bounds & {
  id: string;
  kind: "road" | "sidewalk" | "parking" | "pedestrian" | "green" | "driveway";
};
export const rect = (x: number, z: number, w: number, d: number): Bounds => ({
  minX: x - w / 2,
  maxX: x + w / 2,
  minZ: z - d / 2,
  maxZ: z + d / 2,
});
export function intersects(a: Bounds, b: Bounds, margin = 0) {
  return (
    a.minX < b.maxX + margin &&
    a.maxX > b.minX - margin &&
    a.minZ < b.maxZ + margin &&
    a.maxZ > b.minZ - margin
  );
}
export function contains(a: Bounds, p: Point, margin = 0) {
  return (
    p.x >= a.minX + margin &&
    p.x <= a.maxX - margin &&
    p.z >= a.minZ + margin &&
    p.z <= a.maxZ - margin
  );
}
export function subtract(a: Bounds, b: Bounds): Bounds[] {
  if (!intersects(a, b)) return [a];
  const x0 = Math.max(a.minX, b.minX),
    x1 = Math.min(a.maxX, b.maxX),
    z0 = Math.max(a.minZ, b.minZ),
    z1 = Math.min(a.maxZ, b.maxZ);
  return [
    { minX: a.minX, maxX: x0, minZ: a.minZ, maxZ: a.maxZ },
    { minX: x1, maxX: a.maxX, minZ: a.minZ, maxZ: a.maxZ },
    { minX: x0, maxX: x1, minZ: a.minZ, maxZ: z0 },
    { minX: x0, maxX: x1, minZ: z1, maxZ: a.maxZ },
  ].filter((r) => r.maxX - r.minX > 0.01 && r.maxZ - r.minZ > 0.01);
}
export interface RoadSegment {
  id: string;
  axis: "x" | "z";
  x: number;
  z: number;
  length: number;
  width: number;
}
export const ROAD_SEGMENTS: RoadSegment[] = [
  // Jalan Utama: 4 lanes (2 each way) in front of Toko Cung, crossed by the JPO near the halte.
  { id: "utama", axis: "x", x: 42, z: 20, length: 220, width: 12.8 },
  { id: "kampung", axis: "z", x: -30, z: 20, length: 176, width: 6.4 },
  { id: "taman", axis: "z", x: 22, z: -6, length: 52, width: 6.4 },
  { id: "gudang", axis: "x", x: -4, z: -32, length: 52, width: 6.4 },
  { id: "lingkar-barat", axis: "z", x: 72, z: 48, length: 144, width: 6.4 },
  { id: "lingkar-timur", axis: "z", x: 136, z: 48, length: 144, width: 6.4 },
  { id: "lingkar-utara", axis: "x", x: 104, z: -24, length: 64, width: 6.4 },
  { id: "lingkar-selatan", axis: "x", x: 104, z: 120, length: 64, width: 6.4 },
  { id: "bus-turnaround", axis: "x", x: -20, z: 87, length: 28, width: 24 },
  { id: "bus-merge", axis: "x", x: -29.5, z: 72, length: 13, width: 14 },
  // Jl. Mampang Prapatan leaves the town here; the rest is drawn by Jakarta (jakarta.ts).
  { id: "mampang-stub", axis: "z", x: 104, z: -28.6, length: 9.6, width: 12.8 },
  { id: "mampang-barat-stub", axis: "z", x: 72, z: -28.6, length: 9.6, width: 6.4 },
  { id: "ragunan-stub", axis: "z", x: 72, z: 126, length: 12, width: 6.4 },
  { id: "mampang-timur-stub", axis: "z", x: 136, z: -28.6, length: 9.6, width: 6.4 },
];
export const CORE_ROAD_SEGMENTS = ROAD_SEGMENTS.slice(0, 4);
export const JUNCTION_RADIUS = 9;
export const INTERSECTIONS = [
  { x: -30, z: 20, type: "cross" },
  { x: 22, z: 20, type: "tee" },
  { x: -30, z: -32, type: "tee" },
  { x: 22, z: -32, type: "corner" },
  { x: 72, z: 20, type: "cross" },
  { x: 136, z: 20, type: "cross" },
  { x: 72, z: -24, type: "tee" },
  { x: 136, z: -24, type: "tee" },
  { x: 72, z: 120, type: "tee" },
  { x: 136, z: 120, type: "corner" },
  { x: 104, z: -24, type: "tee" },
] as const;
/** A junction is as wide as the widest road crossing it on each axis (Jalan Utama is 12.8 m). */
function junctionSize(p: { x: number; z: number }) {
  const through = (axis: "x" | "z") =>
    ROAD_SEGMENTS.filter((r) =>
      r.axis === axis
        ? axis === "x"
          ? r.z === p.z && Math.abs(r.x - p.x) <= r.length / 2
          : r.x === p.x && Math.abs(r.z - p.z) <= r.length / 2
        : false,
    ).reduce((w, r) => Math.max(w, r.width), 6.4);
  return { x: through("z"), z: through("x") };
}
export const ROADS: Zone[] = [
  ...ROAD_SEGMENTS.map((r) => ({
    ...rect(r.x, r.z, r.axis === "x" ? r.length : r.width, r.axis === "z" ? r.length : r.width),
    id: r.id,
    kind: "road" as const,
  })),
  ...INTERSECTIONS.map((p, i) => ({
    ...rect(p.x, p.z, junctionSize(p).x, junctionSize(p).z),
    id: `junction-${i}`,
    kind: "road" as const,
  })),
];
export const CROSSWALKS = [
  { id: "pasar", ...rect(104, 20, 3, 12.8) },
  { id: "barat", ...rect(-23, 20, 3, 12.8) },
  { id: "timur", ...rect(15, 20, 3, 12.8) },
  { id: "gang", ...rect(-30, 12, 6.4, 3) },
];
// Four metres across the sidewalk plus 0.6 m to the shutter ramp.
export const MONAS_WORKSHOP_DRIVE: Zone = {
  id: WORKSHOPS[1].id,
  kind: "driveway",
  ...rect(MONAS_WORKSHOP.x, MONAS_WORKSHOP.z - MONAS_WORKSHOP.depth / 2 - 3.3, 4.9, 4.6),
};
export const DRIVEWAYS: Zone[] = [
  ...[92, 112].map((z): Zone => ({
    id: `coastal-parking-${z}`,
    kind: "driveway",
    ...rect(77, z, 10, 4),
  })),
  { id: "delivery", kind: "driveway", ...rect(13, 15.3, 24, 4.6) },
  { id: "parking-entry", kind: "driveway", ...rect(-11.8, 13.7, 4.4, 7.8) },
  { id: "rear-access", kind: "driveway", ...rect(12, -26, 10, 5) },
  { id: "loading-entry", kind: "driveway", ...rect(14, -28, 6.4, 9) },
  { id: "pickup-entry", kind: "driveway", ...rect(15.5, 10, 4, 12) },
  // Open the west curb where the Bangka streets join the park loop.
  { id: "taman-entry", kind: "driveway", ...rect(67.8, 80, 2, 4) },
  { id: "bangka-entry", kind: "driveway", ...rect(67.8, 120, 2, 6.4) },
  // Open the curbs to both workshops. The last metre is the sloped door threshold.
  { id: "bengkel-jaya", kind: "driveway", ...rect(-24.4, -20, 4.8, 4.9) },
  MONAS_WORKSHOP_DRIVE,
];
const sidewalkStrips = [
  ...ROAD_SEGMENTS.flatMap((r) =>
    [-1, 1].map((side) =>
      r.axis === "x"
        ? rect(r.x, r.z + side * (r.width / 2 + 1), r.length, 2)
        : rect(r.x + side * (r.width / 2 + 1), r.z, 2, r.length),
    ),
  ),
  ...INTERSECTIONS.map((p) => rect(p.x, p.z, junctionSize(p).x + 4, junctionSize(p).z + 4)),
  // Back lane behind infill-south (appended so earlier walk ids stay stable).
  rect(14.75, 56.75, 76.5, 1.5),
  // Beach-side entrance to Konveksi Nusantara, joined to the back lane.
  rect(35, 55.75, 3.2, 1.5),
];
export const SIDEWALKS: Zone[] = sidewalkStrips
  .flatMap((strip) =>
    [...ROADS, ...DRIVEWAYS].reduce(
      (pieces, cut) => pieces.flatMap((p) => subtract(p, cut)),
      [strip],
    ),
  )
  .map((b, i) => ({ ...b, id: `walk-${i}`, kind: "sidewalk" }));
export const PARKING: Zone[] = [
  { id: "market-parking-west", kind: "parking", ...rect(81, 8, 5, 6) },
  { id: "market-parking-east", kind: "parking", ...rect(127, 8, 5, 6) },
  { id: "park-parking", kind: "parking", ...COASTAL_PARKING },
  { id: "customer-parking", kind: "parking", ...rect(-9, 7.8, 10, 6.4) },
  { id: "motor-parking", kind: "parking", ...rect(12.5, 5.7, 5, 3) },
  { id: "loading-yard", kind: "parking", ...rect(0, -26, 19, 5) },
];
export const PEDESTRIAN_PAVING_Y = 0.065;
// The club forecourt joins the sidewalk to the slab beneath the entrance.
export const CLUB_FORECOURT: Zone = {
  id: "club-forecourt",
  kind: "pedestrian",
  ...rect(22, 28.25, 7, 3.7),
};
export const SHOWROOM_FORECOURT: Zone = {
  id: "showroom-walk",
  kind: "pedestrian",
  ...rect(SHOWROOM_LOT.x, SHOWROOM_ENTRY.position[2] - 1.675, 4.8, 1.35),
};
export const NIAGA_FORECOURT: Zone = {
  id: "niaga-walk",
  kind: "pedestrian",
  ...rect(NIAGA_LOT.x, NIAGA_VENUE.entry.position[2] - 1.675, 4.8, 1.35),
};
export const PEDESTRIAN: Zone[] = [
  { id: "alun-alun", kind: "pedestrian", ...rect(104, 40, 46, 24) },
  { id: "park-walk", kind: "pedestrian", ...rect(PARK_GATE.x, PARK_GATE.z - 4, 42, 4) },
  { id: "park-gate-walk", kind: "pedestrian", ...rect(PARK_GATE.x, 112.4, 3.8, 4.8) },
  { id: "concert-plaza", kind: "pedestrian", ...rect(41, -1, 28, 26) },
  { id: "entry-walk", kind: "pedestrian", ...rect(0, 6.95, 3.2, 7.5) },
  { id: "shop-front-walk", kind: "pedestrian", ...rect(0.9, 11.7, 35.8, 2) },
  { id: "store-apron", kind: "pedestrian", ...rect(0, 3.8, 21, 1.6) },
  { id: "customer-court", kind: "pedestrian", ...rect(3.2, 7.6, 13.6, 6) },
  { id: "loading-walk-link", kind: "pedestrian", ...rect(10.4, -23, 2, 2) },
  { id: "service-walk", kind: "pedestrian", ...rect(10.4, -9.75, 2, 25.5) },
  // Back-to-back blocks: back-row doors face these car-free lanes (no ROAD_SEGMENTS / traffic).
  { id: "back-lane-south", kind: "pedestrian", ...rect(14.75, 59.1, 76.5, 3.2) },
  { id: "back-lane-north", kind: "pedestrian", ...rect(2.5, -61.65, 52, 2.3) },
  // The west footpath is split at the Jalan Utama crossing.
  { id: "back-lane-west-0", kind: "pedestrian", ...rect(-60.75, -5.25, 2.5, 37.5) },
  { id: "back-lane-west-1", kind: "pedestrian", ...rect(-60.75, 40.5, 2.5, 29) },
  CLUB_FORECOURT,
  SHOWROOM_FORECOURT,
  NIAGA_FORECOURT,
];
export const GREEN: Zone[] = [];
export const RESERVED = [...ROADS, ...SIDEWALKS, ...DRIVEWAYS, ...PARKING, ...PEDESTRIAN, ...GREEN];
export const SPAWN_CLEARANCE = rect(0, 12, 3, 3);
export const PARTNER_CENTERS: [number, number][] = [
  [-17, 35],
  [-4, 35],
  [9, 35],
  [22, 35],
  [35, 35],
  [48, 35],
  [35, 50.5],
  [-44, 35],
];
export interface BuildingLot {
  id: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  rotation: number;
  kind: "store" | "house" | "ruko" | "cafe" | "laundry" | "workshop";
  label: string;
  color: string;
  district?: DistrictId;
}
export function buildingBounds(lot: BuildingLot, includeDetails = true): Bounds {
  const pad = includeDetails && lot.kind !== "store" ? 1 : 0;
  const turned = Math.abs(Math.sin(lot.rotation)) > 0.5;
  return rect(
    lot.x,
    lot.z,
    (turned ? lot.depth : lot.width) + pad * 2,
    (turned ? lot.width : lot.depth) + pad * 2,
  );
}
export const BUILDING_LOTS: BuildingLot[] = [
  SHOWROOM_LOT,
  NIAGA_LOT,
  {
    id: "cathedral",
    ...CATHEDRAL,
    kind: "ruko",
    label: "Gereja Katedral Jakarta",
    color: "#bca790",
  },
  {
    id: "city-hall",
    ...CITY_HALL,
    kind: "ruko",
    label: "Kantor Wali Kota",
    color: "#b8a08c",
  },
  ...[88, 104, 120].map((x, i): BuildingLot => ({
    id: `market-${i}`,
    x,
    z: -6,
    width: 14,
    depth: 10,
    height: 6.9,
    rotation: 0,
    kind: "ruko",
    label: ["Sayur & Buah", "Warung Warga", "Kedai Kopi"][i]!,
    color: ["#d6e0d1", "#e5cbb4", "#e0d8cc"][i]!,
    district: "market",
  })),
  {
    id: "toko-cung",
    x: 0,
    z: -9.5,
    width: 18,
    depth: 25,
    height: 12.8,
    rotation: 0,
    kind: "store",
    label: "TOKO CUNG",
    color: "#727f84",
  },
  // partner-5 (timur Cung Motor) kini dealer Cung Niaga (NIAGA_LOT).
  ...PARTNER_CENTERS.flatMap(([x, z], i): BuildingLot[] =>
    i === 5
      ? []
      : [
          {
            id: `partner-${i}`,
            ...(i === 4
              ? MOSQUE_SITE
              : {
                  x,
                  z,
                  width: i === 3 ? 8 : 10.6,
                  depth: 7,
                  height: i === 3 ? 5.4 : 8.7 + (i % 3) * 0.4,
                  rotation: i === 6 ? 0 : Math.PI,
                }),
            kind: "ruko",
            label: [
              "Rumah Makan Minang",
              "Cung Elektronik",
              "Apotek Warga",
              "Mitra Toko Cung",
              "Masjid Istiqlal",
              "Mie Ayam & Bakso",
              "Konveksi Nusantara",
              "Ruko Disewakan",
            ][i]!,
            color: ["#e6d9bd", "#d2ded6", "#dfc9b5"][i % 3]!,
          },
        ],
  ),
  { ...MONAS_WORKSHOP, kind: "workshop", label: WORKSHOPS[1].label, color: "#d2ded6" },
  ...[-20, -7, 6].flatMap((z, i): BuildingLot[] => [
    {
      id: `residential-west-${i}`,
      x: -44,
      // The last house sits by 4-lane Jalan Utama (12.8 m): narrower and pulled back.
      z: i === 2 ? 5 : z,
      width: i === 2 ? 7.5 : 10.5,
      depth: 6,
      height: i === 1 ? 5.8 : 3.1,
      rotation: Math.PI / 2,
      kind: "house",
      label: "Rumah Warga",
      color: ["#e9d6bd", "#cedbd6", "#e8d4cd"][i]!,
    },
    {
      id: `kampung-shop-${i}`,
      x: -18,
      z: i === 2 ? 5 : z,
      width: i === 2 ? 9.1 : 10.5,
      depth: 6,
      height: i === 2 ? 9.5 : 6.6 + i * 0.35,
      rotation: -Math.PI / 2,
      kind: i === 0 ? "workshop" : i === 1 ? "laundry" : "cafe",
      label: ["Bengkel Jaya", "Laundry Bersih", "Cung Pet House"][i]!,
      color: "#e5dbc6",
    },
  ]),
  ...[-16, -3, 10].map((x, i): BuildingLot => ({
    id: `rear-house-${i}`,
    x,
    z: -44,
    width: 10.5,
    depth: 6,
    height: 3.1,
    rotation: 0,
    kind: "house",
    label: "Rumah Warga",
    color: i % 2 ? "#d6e0d1" : "#e5cbb4",
  })),

  // Infill follows dry-land parcels behind the existing frontage; roads and venue anchors stay fixed.
  ...[-17, -4, 9, 22, 48].map((x, i): BuildingLot => ({
    id: `infill-south-${i}`,
    x: i === 4 ? 47 : x,
    z: 51,
    width: i === 4 ? 8 : 10.6,
    depth: 8,
    height: 8.4 + (i % 3) * 0.6,
    rotation: 0,
    kind: "ruko",
    label: ["Toko Kain", "Warung Nusantara", "Jasa Fotokopi", "Toko Sepatu", "Roti & Kue"][i]!,
    color: "#c5c4b9",
  })),
  ...[-18, -5, 8, 35, 49].map((z, i): BuildingLot => ({
    id: `infill-west-${i}`,
    x: -55,
    z: i === 2 ? 6 : z,
    width: i === 2 ? 7.5 : 10.2,
    depth: 7,
    height: i % 2 ? 5.8 : 3.2,
    rotation: -Math.PI / 2,
    kind: "house",
    label: "Rumah Warga",
    color: "#b9c0b0",
  })),
  {
    id: "infill-west-corner",
    x: -44,
    z: 49,
    width: 10.2,
    depth: 7,
    height: 6.8,
    rotation: Math.PI / 2,
    kind: "ruko",
    label: "Toko Sembako",
    color: "#c9b8a6",
  },
  ...[-17, -4, 9, 22].map((x, i): BuildingLot => ({
    id: `infill-north-${i}`,
    x,
    z: -56,
    width: 10.5,
    depth: 7,
    height: i % 2 ? 5.8 : 3.2,
    rotation: Math.PI,
    kind: "house",
    label: "Rumah Warga",
    color: "#b9c0b0",
  })),
  ...[88, 104, 120].map((x, i): BuildingLot => ({
    id: `infill-market-${i}`,
    x,
    z: -15.2,
    width: 14,
    depth: 3.4,
    height: 5.9,
    rotation: Math.PI,
    kind: "ruko",
    label: ["Pasar Pagi", "Warung Kelontong", "Perabot Rumah"][i]!,
    color: "#c6b6a2",
    district: "market",
  })),
  // Perumahan Timur: outer side of Jalan Lingkar Timur, fronts on its sidewalk; appended so warung lot indexes stay stable.
  ...[-18, -5, 8, 32, 45, 58, 71, 84, 97, 110].map((z, i): BuildingLot => ({
    id: `perumahan-timur-${i}`,
    x: 144.8,
    // The two houses beside 4-lane Jalan Utama are narrower and pulled back from it.
    z: i === 2 ? 6 : i === 3 ? 34 : z,
    width: i === 2 || i === 3 ? 7.5 : 10.5,
    depth: 5,
    height: i % 3 === 1 ? 5.8 : 3.1,
    rotation: -Math.PI / 2,
    kind: "house",
    label: "Rumah Warga",
    color: ["#e9d6bd", "#cedbd6", "#e8d4cd"][i % 3]!,
    district: z < 56 ? "market" : "park",
  })),
];
export function validateLots(lots: readonly BuildingLot[] = BUILDING_LOTS): string[] {
  const errors: string[] = [];
  lots.forEach((lot, i) => {
    const b = buildingBounds(lot);
    for (const zone of RESERVED)
      if (intersects(b, zone)) errors.push(`${lot.id} overlaps ${zone.id}`);
    if (intersects(b, SPAWN_CLEARANCE)) errors.push(`${lot.id} blocks spawn`);
    for (const other of lots.slice(0, i))
      if (intersects(b, buildingBounds(other))) errors.push(`${lot.id} overlaps ${other.id}`);
  });
  return errors;
}

/** Candidate points are inset from curb/lot edges, then checked against occupancy at recovery. */
export const WALKABLE_POINTS: Point[] = [...SIDEWALKS, ...PEDESTRIAN].flatMap((b) => {
  const points: Point[] = [];
  for (let x = b.minX + 0.65; x <= b.maxX - 0.65; x += 1.5)
    for (let z = b.minZ + 0.65; z <= b.maxZ - 0.65; z += 1.5)
      if (
        b.id.startsWith("back-lane") ||
        (Math.abs(x) < 52 && Math.abs(z) < 51) ||
        (x > 60 && x < 148 && z > -32 && z < 132)
      )
        points.push({ x, z });
  return points;
});
export function findNearestWalkablePosition(
  p: Point,
  occupied: (p: Point) => boolean = () => false,
  points: readonly Point[] = WALKABLE_POINTS,
): Point | undefined {
  let best: Point | undefined;
  let distance = Infinity;
  for (const point of points) {
    const d = Math.hypot(point.x - p.x, point.z - p.z);
    if (d < distance && !occupied(point)) {
      best = point;
      distance = d;
    }
  }
  return best;
}

export interface TrafficLane {
  id: string;
  points: Point[];
  speed: number;
  loop: boolean;
}
/** Graph nodes use the same segment centers as rendered junctions. Left-hand traffic, WIB locale. */
const front = ROAD_SEGMENTS[0]!,
  left = ROAD_SEGMENTS[1]!,
  right = ROAD_SEGMENTS[2]!,
  rear = ROAD_SEGMENTS[3]!;
export const ROAD_NODES = {
  ringWest: { x: 72, z: 20 },
  ringEast: { x: 136, z: 20 },
  ringNW: { x: 72, z: -24 },
  ringNE: { x: 136, z: -24 },
  ringSW: { x: 72, z: 120 },
  ringSE: { x: 136, z: 120 },
  west: { x: -280, z: front.z },
  east: { x: 280, z: front.z },
  north: { x: left.x, z: -280 },
  south: { x: left.x, z: 96 },
  frontLeft: { x: left.x, z: front.z },
  frontRight: { x: right.x, z: front.z },
  rearLeft: { x: left.x, z: rear.z },
  rearRight: { x: right.x, z: rear.z },
  parkingEntry: { x: -12, z: front.z },
  parking: { x: -12, z: 12 },
  pickupEntry: { x: 7, z: front.z },
  pickup: { x: 12, z: 15.3 },
  loadingEntry: { x: 14, z: rear.z },
  loading: { x: 14, z: -26 },
  loadingYard: { x: 8, z: -26 },
} satisfies Record<string, Point>;
export type RoadNodeId = keyof typeof ROAD_NODES;
export const ROAD_EDGES: [RoadNodeId, RoadNodeId][] = [
  ["west", "frontLeft"],
  ["frontLeft", "parkingEntry"],
  ["parkingEntry", "pickupEntry"],
  ["pickupEntry", "frontRight"],
  ["frontRight", "ringWest"],
  ["ringWest", "ringEast"],
  ["ringEast", "east"],
  ["ringWest", "ringNW"],
  ["ringNW", "ringNE"],
  ["ringNE", "ringEast"],
  ["ringEast", "ringSE"],
  ["ringSE", "ringSW"],
  ["ringSW", "ringWest"],
  ["north", "rearLeft"],
  ["rearLeft", "frontLeft"],
  ["frontLeft", "south"],
  ["rearLeft", "loadingEntry"],
  ["loadingEntry", "rearRight"],
  ["rearRight", "frontRight"],
  ["parkingEntry", "parking"],
  ["pickupEntry", "pickup"],
  ["loadingEntry", "loading"],
  ["loading", "loadingYard"],
];
/**
 * Route builders offset graph roads into their correct left-hand lanes. Side roads are 2 lanes (6.4 m);
 * on 4-lane Jalan Utama traffic keeps to the inner lanes and the outer south lane is the delivery bay.
 */
const laneOffset = left.width / 4;
const eastZ = front.z - laneOffset,
  westZ = front.z + laneOffset;
export const TRAFFIC_LANES: TrafficLane[] = [
  {
    id: "neighborhood",
    points: smoothRoadPath(
      [
        { x: ROAD_NODES.west.x, z: eastZ },
        { x: right.x - laneOffset, z: eastZ },
        { x: right.x - laneOffset, z: rear.z + laneOffset },
        { x: left.x + laneOffset, z: rear.z + laneOffset },
        { x: left.x + laneOffset, z: ROAD_NODES.south.z },
      ],
      2,
    ),
    speed: 6,
    loop: true,
  },
  {
    id: "west-to-north",
    points: smoothRoadPath(
      [
        { x: ROAD_NODES.east.x, z: westZ },
        { x: left.x - laneOffset, z: westZ },
        { x: left.x - laneOffset, z: ROAD_NODES.north.z },
      ],
      5,
    ),
    speed: 6.5,
    loop: true,
  },
  {
    id: "eastbound",
    points: [
      { x: ROAD_NODES.west.x, z: eastZ },
      { x: ROAD_NODES.east.x, z: eastZ },
    ],
    speed: 6,
    loop: true,
  },
];
// Closed left-hand loop, seam on a straight so host handoff never teleports at a corner.
TRAFFIC_LANES.push({
  id: "jalan-lingkar",
  speed: 6,
  loop: true,
  points: smoothRoadPath(
    [
      { x: 73.6, z: 48 },
      { x: 73.6, z: 118.4 },
      { x: 134.4, z: 118.4 },
      { x: 134.4, z: -22.4 },
      { x: 73.6, z: -22.4 },
      { x: 73.6, z: 48 },
    ],
    5,
  ),
});
export const DELIVERY_IN: TrafficLane = {
  id: "delivery-in",
  points: smoothRoadPath(
    [
      { x: ROAD_NODES.west.x, z: eastZ },
      { x: 2, z: eastZ },
      { x: 7, z: ROAD_NODES.pickup.z },
      ROAD_NODES.pickup,
    ],
    2,
  ),
  speed: 4,
  loop: false,
};
export const DELIVERY_OUT: TrafficLane = {
  id: "delivery-out",
  points: smoothRoadPath(
    [
      ROAD_NODES.pickup,
      { x: 19, z: ROAD_NODES.pickup.z },
      { x: 24, z: eastZ },
      { x: ROAD_NODES.east.x, z: eastZ },
    ],
    2,
  ),
  speed: 4,
  loop: false,
};
export function pathLength(points: readonly Point[]) {
  return points
    .slice(1)
    .reduce((sum, p, i) => sum + Math.hypot(p.x - points[i]!.x, p.z - points[i]!.z), 0);
}
export function samplePath(points: readonly Point[], distance: number) {
  let left = Math.max(0, distance);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!,
      b = points[i]!,
      len = Math.hypot(b.x - a.x, b.z - a.z);
    if (left <= len || i === points.length - 1) {
      if (len < 0.000001) continue;
      const t = Math.min(1, left / len);
      return {
        x: a.x + (b.x - a.x) * t,
        z: a.z + (b.z - a.z) * t,
        dx: (b.x - a.x) / len,
        dz: (b.z - a.z) / len,
      };
    }
    left -= len;
  }
  return { ...points[0]!, dx: 1, dz: 0 };
}
