import { pakisLink, roadLevel } from "../touring/model.ts";
import { pakisBank, pakisGround } from "../touring/pakis.ts";
import { gates, returnPoint } from "../arena/gates.ts";
import roads from "./roads.json" with { type: "json" };
import { ngadasHeight, prepareNgadas } from "./ngadas.ts";
import { detailCrater } from "./crater-relief.ts";
import { bump, stone } from "./track.ts";
import type { RidePose, RideVehicle } from "../vehicles/model";
import { useToll, type BoothId } from "./toll.ts";

export type Point = [number, number];
export const routes = roads as Record<"malang" | "sand" | "summit" | "cemoro" | "walk", Point[]>;
export const malangVillage = (z: number) =>
  Math.abs(z - 1320) < 200 || Math.abs(z + 810) < 130 || Math.abs(z - 380) < 130;
export const post = [-8500, 850.83, -1800] as const;
export const stairsGuide = { x: -5417.8, z: -5799 } as const;
export const landmarks = [
  ["GT Pakis", -8500, 2300],
  ["Tumpang", -8560, 1320],
  ["Ngadas", -8870, -810],
  ["Pos Jemplang", -8500, -1800],
  ["Savana", -5430, -1377],
  ["Bukit Teletubbies", -3700, -1990],
  ["Kemah Savana", -3602, -2311],
  ["Pasir Berbisik", -3850, -5200],
  ["Lautan Pasir", -4196, -6990],
  ["Cemoro Lawang", -4069, -7740],
  [gates[1].label, gates[1].position[0], gates[1].position[2]],
  ["Parkir Kawah", -4930, -6410],
  ["Pura Luhur Poten", -5281, -6465],
  ["Kawah Bromo", -5446, -5717],
  ["Gunung Batok", -6047, -6309],
  ["Widodaren", -7300, -6920],
  ["Dingklik", -7200, -8324],
  ["Bukit Cinta", -6860, -8580],
  ["Bukit King Kong", -5880, -9330],
  ["Penanjakan 1", -5610, -9650],
] as const;

/** Places a visitor can return to once reached. Keep in step with WorldBromo::CHECKPOINTS. */
export const checkpoints: Record<string, readonly [string, number, number, number]> = {
  tol: ["Tol Malang", -8504, 370.83, 3342.5],
  pakis: ["GT Pakis", -8502.3, 378.86, 2233.7],
  tumpang: ["Tumpang", -8560.3, 485.65, 1320.3],
  ngadas: ["Ngadas", -8870, 734.85, -809.6],
  jemplang: ["Pos Jemplang", ...post],
  savana: ["Savana", -5434.7, 778.2, -1368.8],
  teletubbies: ["Bukit Teletubbies", -3705.5, 599.57, -1858.9],
  kemah: ["Kemah Savana", -3601.9, 583.13, -2311.4],
  berbisik: ["Pasir Berbisik", -3846, 616.89, -5201.2],
  lautan: ["Lautan Pasir", -4182.3, 627.09, -6992.4],
  cemoro: ["Cemoro Lawang", -4087.7, 710.58, -7753.6],
  kawah: ["Parkir Kawah", -4930, 635.83, -6410],
  widodaren: ["Widodaren", -7292.9, 643.77, -6942.4],
  dingklik: ["Dingklik", -7201.8, 940.79, -8322.7],
  cinta: ["Bukit Cinta", -6858.2, 1016.47, -8588.1],
  kingkong: ["Bukit King Kong", -5872.1, 1177.8, -9328.3],
  penanjakan: ["Penanjakan 1", -5610, 1260.83, -9650],
};

export const poten = [-5281, 650.8, -6465] as const;
/** Approach the temple and crater on foot, outside the walls and the crater exclusion zone. */
export function landmarkSpawn(name: (typeof landmarks)[number][0]): [number, number, number] {
  if (name === gates[1].label) return returnPoint(gates[1]);
  if (name === "Pura Luhur Poten") return [poten[0], 651.61, poten[2] + 44];
  if (name === "Kawah Bromo") return [-5418, 741.91, -5802];
  if (name === "Gunung Batok") return [-6057, 930.01, -6311];
  const [, x, y, z] = Object.values(checkpoints).find(([label]) => label === name)!;
  return [x, y, z];
}

/** Sections of the two mountain roads that still cross open sand. */
const paved = (route: Point[], x: number, z: number) =>
  route.findIndex((p) => Math.hypot(p[0] - x, p[1] - z) < 14);
export const pavedFrom = {
  summit: paved(routes.summit, -7621, -7042),
  cemoro: paved(routes.cemoro, -3919, -7040),
};
/** Buildings inside open driving areas: x, z, half width, half depth. */
export const solids = [
  [poten[0], poten[2], 47, 40],
  [-5586, -9643, 12, 4.5], // Penanjakan terraces
  [-5596, -9629.5, 16.5, 9.5], // Sunrise terrace
  [-5638, -9662, 4, 9.5], // Penanjakan stalls
  [-4900, -6366, 18, 4], // Crater stalls
  [-4975, -6393, 3.4, 17], // Waiting jeeps
] as const;

export function inBromo(x: number, z: number) {
  return x >= -9900 && x <= -900 && z >= -9900 && z <= 3600 && (z < -400 || x < -7400);
}
export function atPost(x: number, z: number) {
  return Math.hypot(x - post[0], z - post[2]) <= 60;
}

let heights: Uint16Array | undefined;
export function setHeightData(data: ArrayBuffer) {
  if (data.byteLength !== 901 * 1351 * 2) throw new Error("Medan Bromo tidak lengkap.");
  heights = new Uint16Array(data.slice(0));
  detailCrater(heights);
  prepareNgadas(heights, nearRoad);
  // Carry the Malang road into the junction and ease the main road through it without a step.
  for (let x = -9540; x < -8430; x += 10) {
    const road = roadLevel(Math.min(8450, x + 16945), 7284)! - (x >= -8520 ? 0.04 : 0.18);
    for (let z = 2110; z <= 2250; z += 10) {
      const k = ((z + 9900) / 10) * 901 + (x + 9900) / 10,
        share = pakisGround(x, z);
      const level = (road - pakisBank(x) * (z - 2180)) * 50;
      if (share) heights[k] = Math.round(heights[k]! + (level - heights[k]!) * share);
    }
  }
  // Raise a continuous shoulder on Batok, leaving the cleft and its two
  // walkable floor cells open. Both the physics mesh and the map sample this grid.
  const [x, y, z] = gates[1].position;
  for (let dx = -75; dx <= 5; dx += 10) {
    for (let dz = -75; dz <= 75; dz += 10) {
      const k = ((z + dz + 9900) / 10) * 901 + (x + dx + 9900) / 10;
      if (Math.abs(dz) === 5 && dx >= -15) heights[k] = y * 50;
      else if (dx < 0) {
        const ridge = Math.min(1, (80 - Math.abs(dz)) / 52);
        const split = Math.abs(dz) === 5 ? Math.min(1, (-dx - 15) / 38) : 1;
        const rise = (12 - dx * 0.32 + 2 * Math.sin(dz * 0.13)) * ridge * split;
        heights[k] = Math.max(heights[k]!, (y + rise) * 50);
      }
    }
  }
}
let loading: Promise<void> | undefined;
export function loadBromo() {
  if (heights) return Promise.resolve();
  return (loading ??= fetchTerrain().finally(() => {
    loading = undefined;
  }));
}
async function fetchTerrain() {
  const res = await fetch("/assets/bromo/height.bin?v=cemoro-2");
  if (!res.ok) throw new Error("Medan Bromo belum tersedia.");
  setHeightData(await res.arrayBuffer());
}

// Sample the exact NW–SE triangle split used by both Rapier and the detailed terrain.
export function terrain(x: number, z: number) {
  if (!heights) return 370;
  const bed = ngadasHeight(x, z);
  if (bed !== undefined) return bed;
  const u = Math.max(0, Math.min(900, (x + 9900) / 10)),
    v = Math.max(0, Math.min(1350, (z + 9900) / 10));
  const i = Math.min(899, Math.floor(u)),
    j = Math.min(1349, Math.floor(v));
  const k = j * 901 + i,
    a = u - i,
    b = v - j;
  return (
    (heights[k]! * (1 - Math.max(a, b)) +
      heights[k + 902]! * Math.min(a, b) +
      heights[k + (a > b ? 1 : 901)]! * Math.abs(a - b)) /
    50
  );
}

/** The surface people and cars stand on: the terrain plus the humps and small rocks on the sand road. */
export const elevation = (x: number, z: number) => terrain(x, z) + bump(x, z) + stone(x, z);

export const cemoroFarmland = (x: number, z: number) => x > -4700 && z < -7650;
export const onPlain = (x: number, z: number, y: number) =>
  y < 720 && x > -7860 && z > -8260 && z < -2650 && !cemoroFarmland(x, z);

/** Loose sand coverage, fading into savanna grass and the slopes above the plain. */
export function plainSand(x: number, z: number, y: number) {
  if (!onPlain(x, z, y)) return 0;
  const t = Math.max(0, Math.min(1, (z + 190 * Math.sin(0.009 * x) + 4300) / 1350));
  return Math.min(1, (720 - y) / 58) * (1 - t * t * (3 - 2 * t));
}

const cells = new Map<number, Point[]>();
const key = (x: number, z: number) => Math.floor(x / 32) * 1000 + Math.floor(z / 32);
for (const route of [routes.malang, routes.sand, routes.summit, routes.cemoro]) {
  for (const p of route) {
    for (const i of [-32, 0, 32])
      for (const j of [-32, 0, 32]) {
        const id = key(p[0] + i, p[1] + j);
        if (!cells.has(id)) cells.set(id, []);
        cells.get(id)!.push(p);
      }
  }
}
export function nearRoad(x: number, z: number, r: number) {
  return !!cells.get(key(x, z))?.some(([a, b]) => (a - x) ** 2 + (b - z) ** 2 < r * r);
}

// Reuse the road cells for tyre contacts. Include the sandy approach to Cemoro Lawang
// and exclude the paved stretches even where they cross the sand plain.
const sandNodes = new Set([
  ...routes.sand,
  ...routes.summit.slice(0, pavedFrom.summit),
  ...routes.cemoro.slice(0, pavedFrom.cemoro),
]);
export function onSand(x: number, z: number) {
  if (!inBromo(x, z) || atPost(x, z)) return false;
  let track = false;
  for (const p of cells.get(key(x, z)) ?? []) {
    const d2 = (p[0] - x) ** 2 + (p[1] - z) ** 2;
    if (d2 > 7 ** 2) continue;
    if (sandNodes.has(p)) track = true;
    else if (d2 < 6 ** 2) return false;
  }
  return track || plainSand(x, z, terrain(x, z)) > 0.42;
}

export type BromoVehicle = Pick<RideVehicle, "model" | "personal">;

export function canExploreBromo(
  vehicle: BromoVehicle,
): vehicle is BromoVehicle &
  ({ model: "bromo-jeep" } | { model: "cung-raptor" | "sport-bike"; personal: true }) {
  return (
    vehicle.model === "bromo-jeep" ||
    (!!vehicle.personal && (vehicle.model === "cung-raptor" || vehicle.model === "sport-bike"))
  );
}

/** Only actual barriers and access rules stop the vehicle sweep. */
export function canTraverse(x: number, z: number, vehicle: BromoVehicle) {
  if (!inBromo(x, z) || z > 3430) return false;
  if (pakisLink(x, z))
    return !!vehicle.personal && !["truck", "viar", "bromo-jeep"].includes(vehicle.model);
  if (atPost(x, z)) return true;
  // The server keeps rental jeeps north of z = -1740 here.
  if (z > -1745 && x < -8000) {
    if (vehicle.model === "bromo-jeep") return false;
  } else if (!canExploreBromo(vehicle)) return false;
  return !solids.some(([a, b, w, d]) => Math.abs(x - a) < w && Math.abs(z - b) < d);
}

export function outsideTerrain(x: number, z: number) {
  // Leave room for recovery before the server/world boundary.
  return z < -9840 || x < -9840 || x > -960 || (x > -7460 && z > -460);
}

/** Test the landing, independently of the gravel and rock suspension. */
export function hazardousGround(x: number, z: number, onFoot = false) {
  if (outsideTerrain(x, z)) return true;
  if (
    atPost(x, z) ||
    nearRoad(x, z, 6) ||
    // Include the flat sign and keeper area at the edge of the crater car park.
    Math.hypot(x + 4930, z + 6410) < 75 ||
    Math.hypot(x + 5610, z + 9650) < 36
  )
    return false;
  // The guide and the uphill dismount are in the vehicle exclusion zone.
  // Allow walking saves here only, still subject to the slope check below.
  const byGuide = onFoot && Math.hypot(x - stairsGuide.x, z - stairsGuide.z) <= 16;
  if (!byGuide && z > -6400 && Math.hypot(x + 5420, z + 5460) < 1060) return true;
  // A sustained slope steeper than about 32 degrees is unsafe.
  return (
    Math.hypot(terrain(x - 2, z) - terrain(x + 2, z), terrain(x, z - 2) - terrain(x, z + 2)) > 2.5
  );
}

/** A walking checkpoint belongs on the current terrain, clear of walls and the crater.
 * Never use terrain()'s placeholder height while the map is still loading. */
export function walkingCheckpoint(
  p: readonly [number, number, number] | null,
): [number, number, number] | null {
  if (!heights || !Array.isArray(p) || p.length !== 3 || !p.every(Number.isFinite)) return null;
  const [x, y, z] = p;
  if (!inBromo(x, z) || z > 3430 || hazardousGround(x, z, true)) return null;
  if (solids.some(([a, b, w, d]) => Math.abs(x - a) < w && Math.abs(z - b) < d)) return null;
  const standing = elevation(x, z) + 0.83;
  return Math.abs(y - standing) <= 0.6 ? [x, standing, z] : null;
}

export function drivable(x: number, z: number, vehicle: BromoVehicle) {
  return canTraverse(x, z, vehicle) && (!canExploreBromo(vehicle) || !hazardousGround(x, z));
}
/** Past Jemplang only personal off-road vehicles can be called. */
export const canSummon = (x: number, z: number, model: string) =>
  drivable(x, z, { model: model as BromoVehicle["model"], personal: true });
/** Pending portal destination. The first mobility reply assigns the car its free lane position. */
export const MALANG_ENTRY: RidePose = Object.freeze({
  x: -8503,
  y: 370,
  z: 3340,
  yaw: Math.PI,
  speed: 0,
  gang: null,
});
/** Only a car whose driver paid at the booth behind it crosses: Cawang one way, Pakis the other. */
export function tollCrossing(
  p: RidePose,
  personal: boolean,
  paid: BoothId | null = useToll.getState().paid,
): RidePose | null {
  if (!personal) return null;
  const vx = Math.sin(p.yaw) * p.speed,
    vz = Math.cos(p.yaw) * p.speed;
  if (paid === "cawang" && p.x >= 682 && p.x < 700 && Math.abs(p.z - 17) < 3.1 && vx > 0)
    return MALANG_ENTRY;
  if (paid === "pakis" && p.z >= 3375 && Math.abs(p.x + 8500) < 7 && vz > 0)
    return { x: 676, y: 0, z: 23, yaw: -Math.PI / 2, speed: 0, gang: null };
  return null;
}
