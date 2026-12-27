import type { OutdoorPart } from "./OutdoorBatch";
import { MERDEKA } from "./jakarta.ts";
import {
  DRIVEWAYS,
  PARKING,
  PEDESTRIAN,
  PEDESTRIAN_PAVING_Y,
  ROADS,
  SIDEWALKS,
  intersects,
  rect,
  subtract,
  type Bounds,
} from "./outdoor-layout.ts";
import { ROAD_STYLE, CITY_WALK_STRIPS, ROAD_EXTENSIONS } from "./road-surfaces.ts";

export type LightPaving = {
  base: number;
  layers: { y: number; areas: Bounds[] }[];
};

// Highest first. The forecourt tile joints rise to -0.023 m, below the entrance mat.
export const cityPaving: LightPaving = {
  base: -0.023,
  layers: [
    {
      y: ROAD_STYLE.sidewalkY,
      areas: [...SIDEWALKS, ...CITY_WALK_STRIPS.map((walk) => walk.bounds)],
    },
    { y: PEDESTRIAN_PAVING_Y, areas: PEDESTRIAN },
    { y: 0.0495, areas: [...DRIVEWAYS, ...PARKING] },
    { y: ROAD_STYLE.asphaltY, areas: [...ROADS, ...ROAD_EXTENSIONS] },
    { y: -0.002, areas: [MERDEKA] },
  ],
};

/** Split a flat light only where the floor changes. Keep the original ellipse across all cuts. */
export function projectPool(pool: OutdoorPart, paving: LightPaving) {
  const [x, , z] = pool.p;
  const turned = Math.abs(Math.sin(pool.ry ?? 0)) > 0.5;
  const width = pool.s[turned ? 2 : 0],
    depth = pool.s[turned ? 0 : 2];
  const frame: [number, number, number, number] = [x, z, width, depth];
  const bounds = rect(x, z, width, depth);
  const tiles: OutdoorPart[] = [];
  function add({ minX, maxX, minZ, maxZ }: Bounds, y: number) {
    tiles.push({
      p: [(minX + maxX) / 2, y + 0.003, (minZ + maxZ) / 2],
      s: [maxX - minX, 1, maxZ - minZ],
      color: pool.color,
      frame,
    });
  }
  let remaining = [bounds];
  for (const { areas, y } of paving.layers) {
    for (const area of areas) {
      if (!intersects(area, bounds)) continue;
      remaining = remaining.flatMap((part) => {
        if (!intersects(part, area)) return [part];
        add(
          {
            minX: Math.max(part.minX, area.minX),
            maxX: Math.min(part.maxX, area.maxX),
            minZ: Math.max(part.minZ, area.minZ),
            maxZ: Math.min(part.maxZ, area.maxZ),
          },
          y,
        );
        return subtract(part, area);
      });
      if (!remaining.length) return tiles;
    }
  }
  for (const part of remaining) add(part, paving.base);
  return tiles;
}
