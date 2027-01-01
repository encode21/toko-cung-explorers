import { lakeCell, lakeWater } from "../touring/patenggang.ts";
import { seaWater } from "../touring/coast.ts";
import {
  inSeribu,
  lagoonDistance,
  POOL_Y,
  SERIBU_SEA,
  seribuFloorY,
  shoreDistance,
  suitePoolWater,
} from "../seribu/model.ts";
import { inMandalika, offshore, SEA_Y } from "../mandalika/model.ts";
import { CITY_LAKE, JAKARTA_LAND, playOutside, WEST_COAST_X } from "../world/expansion-plan.ts";
import {
  edgeDistance,
  gangBeachY,
  gangCoastContains,
  GANG_SEA_Y,
  GANG_SHORE,
} from "../gang/beach.ts";
import {
  MOUNTAIN_COAST,
  MOUNTAIN_BOUNDS,
  isMountainPosition,
  mountainGroundHeight,
} from "../mountain/model.ts";
export const OCEAN_VISUAL_EXTENT = 2000;
/** Only the western swimming area needs a sloped bed. The rest of Jakarta is solid ground. */
export const BEACH_BOUNDS = { minX: -600, maxX: -526, minZ: -104, maxZ: 68 };
export const CITY_BEACH_BOUNDS = {
  minX: WEST_COAST_X - 30,
  maxX: WEST_COAST_X,
  minZ: -24,
  maxZ: 10,
};
export const CITY_LAND = [...JAKARTA_LAND, CITY_BEACH_BOUNDS];
/** Sea sits 1.2 m below the town so the coast visibly slopes down to it (like the mountain coast). */
export const BEACH = { kind: "ocean" as const, x: -567, z: -42, surface: -1.2, depth: 4.2 };
/** Metres offshore (coastDistance) where the sloped seabed meets the sea surface. */
export const CITY_WATERLINE = (12 * (-0.04 - BEACH.surface)) / (BEACH.depth + 0.04);
export const MOUNTAIN_WATER = {
  kind: "ocean" as const,
  mountain: true as const,
  x: (MOUNTAIN_COAST.minX + MOUNTAIN_COAST.maxX) / 2,
  z: MOUNTAIN_COAST.shoreZ,
  surface: MOUNTAIN_COAST.waterLevel,
  depth: 3,
  bounds: MOUNTAIN_BOUNDS,
};
export const WATER_BODIES = [{ ...BEACH, bounds: BEACH_BOUNDS }, CITY_LAKE, MOUNTAIN_WATER];
export type WaterBody = (typeof WATER_BODIES)[number];
/** Positive offshore, negative inland. */
export function coastDistance(x: number, z: number) {
  let d = Infinity;
  for (const b of CITY_LAND) {
    const dx = Math.max(b.minX - x, x - b.maxX),
      dz = Math.max(b.minZ - z, z - b.maxZ);
    // Round the exposed headland while keeping the street and approach level.
    const coast =
      b === CITY_BEACH_BOUNDS && x < b.minX + 7 && dz > -7
        ? Math.hypot(dx + 7, dz + 7) - 7
        : Math.max(dx, dz);
    d = Math.min(d, coast);
  }
  return d;
}
export const waterRadius = (x: number, z: number, body: WaterBody) =>
  "mountain" in body
    ? isMountainPosition(x, z) && mountainGroundHeight(x, z) < body.surface
      ? 0
      : 2
    : body.kind === "ocean"
      ? 1 - coastDistance(x, z) / 12
      : Math.hypot((x - body.x) / body.rx, (z - body.z) / body.rz);
export function waterFloorY(x: number, z: number, body: WaterBody) {
  if ("mountain" in body) return mountainGroundHeight(x, z);
  const slope =
    body.kind === "ocean" ? coastDistance(x, z) / 12 : (1 - waterRadius(x, z, body)) / 0.6;
  return -0.04 - (body.depth + 0.04) * Math.min(1, Math.max(0, slope));
}
export const BEACH_DESTINATION = {
  id: "venue-beach" as const,
  label: "Pantai Cung",
  position: [-543, 0, 5] as [number, number, number],
  detail: "Pesisir barat · ikuti Jl. Melawai Raya melewati Blok M",
};
export const SWIM_SPEED = 2.8;
export const SWIM_ENTER_DEPTH = 1.05;
export const SWIM_EXIT_DEPTH = 0.72;
export const inBeach = (x: number, z: number) => coastDistance(x, z) > -2;
/** Shared by the actual triangulated floor, avatar grounding, depth queries, and tests. */
export function beachFloorY(x: number, z: number) {
  return waterFloorY(x, z, WATER_BODIES[0]!);
}
/** The surf is painted on the sand above the still sea, so lower feet standing in it to look wet. */
export function surfSink(x: number, feetY: number, z: number) {
  const b = BEACH_BOUNDS;
  if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ || !inBeach(x, z)) return 0;
  const floor = beachFloorY(x, z);
  if (feetY > floor + 0.3) return 0; // On the jetty, pier or a boat.
  const height = floor - BEACH.surface;
  const ankle = 0.22; // Toes point down the slope, so a shallower sink leaves them hanging.
  // Below the waterline the real sea takes over, keeping the wet depth continuous.
  if (height <= 0) return Math.max(0, ankle + height);
  const t = Math.min(1, Math.max(0, (height - 0.12) / 0.36));
  return ankle * (1 - t * t * (3 - 2 * t));
}
export interface WaterSample {
  exitDepth?: number;
  surface: number;
  floor: number;
  depth: number;
}
let gangCoast: { origin: [number, number, number]; end: number } | null = null;
/** Only the currently mounted Gang has water; never treat all far-away rooms as city ocean. */
export function setGangCoast(coast: typeof gangCoast) {
  gangCoast = coast;
}
/** Distance to breaking waves on either side of the waterline, including altitude. */
export function surfDistance(x: number, y: number, z: number) {
  if (inSeribu(x, z)) return Math.hypot(shoreDistance(x, z), y - SERIBU_SEA);
  if (inMandalika(x, z)) return Math.hypot(offshore(x, z), y - SEA_Y);
  if (gangCoast) {
    const { origin, end } = gangCoast;
    const edge = edgeDistance(x - origin[0], z - origin[2], end);
    return Math.hypot(edge - GANG_SHORE, y - origin[1] - GANG_SEA_Y);
  }
  if (isMountainPosition(x, z)) {
    const { minX, maxX, shoreZ, waterLevel } = MOUNTAIN_COAST;
    return Math.hypot(Math.max(0, minX - x, x - maxX), z - shoreZ, y - waterLevel);
  }
  // Only the western beach has breaking surf. Inland parcel boundaries aren't beaches.
  const shoreZ = Math.max(BEACH_BOUNDS.minZ, Math.min(BEACH_BOUNDS.maxZ, z));
  const shoreX = Math.min(x, WEST_COAST_X);
  return Math.hypot(
    coastDistance(shoreX, shoreZ) - CITY_WATERLINE,
    x - shoreX,
    z - shoreZ,
    y - BEACH.surface,
  );
}
export function waterAt(x: number, z: number): WaterSample | null {
  if (lakeCell(x, z)) return lakeWater(x, z);
  const sea = seaWater(x, z);
  if (sea) return sea;
  if (inSeribu(x, z)) {
    const pool = suitePoolWater(x, z);
    // Stand up before buoyancy holds the swimmer against the steep tiled rim.
    if (pool) return { ...pool, exitDepth: 1.02 };
    const floor = seribuFloorY(x, z);
    const surface = lagoonDistance(x, z) < 0 ? POOL_Y : SERIBU_SEA;
    return floor < surface ? { surface, floor, depth: surface - floor } : null;
  }
  if (inMandalika(x, z)) {
    const depth = offshore(x, z) * 0.21;
    return depth > 0 ? { surface: SEA_Y, floor: SEA_Y - depth, depth } : null;
  }
  if (gangCoast) {
    const localX = x - gangCoast.origin[0],
      localZ = z - gangCoast.origin[2];
    if (gangCoastContains(localX, localZ, gangCoast.end)) {
      const floor = gangCoast.origin[1] + gangBeachY(localX, localZ, gangCoast.end);
      const surface = gangCoast.origin[1] + GANG_SEA_Y;
      return surface > floor ? { surface, floor, depth: surface - floor } : null;
    }
  }
  if (isMountainPosition(x, z)) {
    const floor = mountainGroundHeight(x, z);
    const depth = MOUNTAIN_WATER.surface - floor;
    return depth > 0 ? { surface: MOUNTAIN_WATER.surface, floor, depth } : null;
  }
  // The city sea is walled at the play areas; far-off maps (Gang etc.) have their own water level.
  const pastCitySea = playOutside(x, z) > 0;
  for (const body of WATER_BODIES) {
    if (pastCitySea && body.kind === "ocean") continue;
    if (waterRadius(x, z, body) >= 1) continue;
    const floor = waterFloorY(x, z, body);
    const depth = body.surface - floor;
    if (depth > 0) return { surface: body.surface, floor, depth };
  }
  return null;
}
export function shouldSwim(water: WaterSample | null, feetY: number, previous: boolean) {
  if (!water || !Number.isFinite(feetY)) return false;
  return (
    water.depth >= (previous ? (water.exitDepth ?? SWIM_EXIT_DEPTH) : SWIM_ENTER_DEPTH) &&
    water.surface - feetY > (previous ? 0.45 : 0.9)
  );
}
export const SWIM_JUMP_SPEED = 10.2;
export type SwimPhase = "dry" | "swim" | "jump";
export type DiveMode = "ready" | "diving" | null;

/** Leave room for the entire capsule plus a little water above the head.
 * Different thresholds prevent the prompt flickering along a sloping beach. */
export function diveMode(
  previous: DiveMode,
  water: WaterSample | null,
  swimming: boolean,
  rise: boolean,
): DiveMode {
  if (!swimming || !water || water.depth < (previous ? 2.05 : 2.35)) return null;
  return previous === "diving" && !rise ? "diving" : "ready";
}

/** Aim for the middle of the water column in shallows and leave space under the swimmer. */
export function diveDepth(water: WaterSample) {
  return Math.min(2.55, Math.max(0.1, water.depth - 1.08));
}

/** A kick starts below the surface. Keep gravity in charge until the swimmer falls back in. */
export function swimPhase(
  previous: SwimPhase,
  water: WaterSample | null,
  feetY: number,
  vy: number,
  grounded: boolean,
  wantsJump: boolean,
): SwimPhase {
  if (!water) return "dry";
  if (previous === "jump" && vy > 0) return "jump";
  if (shouldSwim(water, feetY, previous === "swim"))
    return previous === "swim" && wantsJump ? "jump" : "swim";
  return previous === "jump" && !grounded ? "jump" : "dry";
}

type VelocityXZ = { x: number; z: number };
/** Ease into turns and glide to rest. Keep more momentum while clear of the water. */
export function swimVelocity(
  current: VelocityXZ,
  target: VelocityXZ,
  dt: number,
  jumping: boolean,
) {
  const steering = target.x !== 0 || target.z !== 0;
  const rate = steering ? 8.5 : jumping ? 1.8 : 6.8;
  const decay = Math.exp(-rate * dt);
  const x = target.x + (current.x - target.x) * decay;
  const z = target.z + (current.z - target.z) * decay;
  return !steering && Math.hypot(x, z) < 0.025 ? { x: 0, z: 0 } : { x, z };
}

/** Brake the entry plunge and ease back to floating height without snapping to the surface. */
export function swimVerticalVelocity(
  y: number,
  surface: number,
  vy: number,
  dt: number,
  depth = 0.1,
) {
  const desired = Math.max(-2, Math.min(3.2, (surface - depth - y) * 7));
  const entry = Math.max(-2, Math.min(3.2, vy));
  return desired + (entry - desired) * Math.exp(-18 * dt);
}
/** Reach the west footpath along the shop frontage, clear of the JPO stairs and bus apron. */
export function beachApproach(p: readonly number[]): [number, number, number] {
  if (p[0]! <= -529) {
    const x = p[0]!,
      z = p[2]!;
    // From either fishing deck return across the gangway before following the shore.
    if (x <= WEST_COAST_X && z <= -40) {
      if (z < -54) return [x < -558 ? -564 : -552, 0.2, -47];
      if (Math.abs(z + 47) > 1) return [x, 0.2, -47];
      return [-534, 0, -47];
    }
    if (z < -24) return [-534, 0, 0];
    return BEACH_DESTINATION.position;
  }
  // Keep to the curb side of the Melawai pavement, clear of oncoming pedestrians.
  if (p[0]! <= -62.5) {
    if (p[0]! > -68 && Math.abs(p[2]! - 13.2) > 0.5) return [-65, 0, 13.2];
    return [-530, 0, 13.2];
  }
  if (p[0]! > 27.1 && p[2]! < 10.2) return [26.2, 0, Math.max(-11.5, p[2]!)];
  if (p[0]! > 11) return p[2]! > -7.9 ? [26.2, 0, -8.5] : [10.4, 0, p[2]!];
  if (p[0]! > -10 && p[0]! < 10 && p[2]! < 3) return [p[0]! >= 0 ? 10.4 : -25.8, 0, p[2]!];
  if (Math.abs(p[2]! - 10.8) > 0.6) return [p[0]!, 0, 10.8];
  return [-64, 0, 10.8];
}
/** One grid is shared by rendering and Rapier, so there is no invisible flat floor under the water. */
export function beachTerrain(segments = 48, body: WaterBody = WATER_BODIES[0]!) {
  if (body.kind === "ocean") return coastalTerrain();
  const bounds = body.bounds;
  const vertices: number[] = [],
    indices: number[] = [];
  for (let iz = 0; iz <= segments; iz++)
    for (let ix = 0; ix <= segments; ix++) {
      const x = bounds.minX + ((bounds.maxX - bounds.minX) * ix) / segments;
      const z = bounds.minZ + ((bounds.maxZ - bounds.minZ) * iz) / segments;
      vertices.push(x, waterFloorY(x, z, body), z);
    }
  for (let iz = 0; iz < segments; iz++)
    for (let ix = 0; ix < segments; ix++) {
      const a = iz * (segments + 1) + ix,
        b = a + 1,
        c = a + segments + 1,
        d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
}

/** The two-metre grid includes every corner of the sandy headland. */
export function coastalTerrain() {
  const axis = (min: number, max: number) =>
    Array.from({ length: (max - min) / 2 + 1 }, (_, i) => min + i * 2);
  const xs = axis(BEACH_BOUNDS.minX, BEACH_BOUNDS.maxX);
  const zs = axis(BEACH_BOUNDS.minZ, BEACH_BOUNDS.maxZ);
  const vertices: number[] = [],
    indices: number[] = [];
  for (const z of zs) for (const x of xs) vertices.push(x, beachFloorY(x, z), z);
  for (let iz = 0; iz < zs.length - 1; iz++)
    for (let ix = 0; ix < xs.length - 1; ix++) {
      const a = iz * xs.length + ix,
        c = a + xs.length;
      indices.push(a, c, a + 1, a + 1, c, c + 1);
    }
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
}
