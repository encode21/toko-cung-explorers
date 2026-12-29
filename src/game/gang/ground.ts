import { GANG_BRIDGE_LENGTH } from "../world/bridges.ts";
import { contains, type Bounds } from "../world/outdoor-layout.ts";
import { ROAD_STYLE } from "../world/road-surfaces.ts";
import { SNOW_ENABLED } from "../world/snow.ts";
import { LAND_START, LAWN_INSET, edgeDistance, gangBeachY } from "./beach.ts";
import { GANG_SIDEWALK_EDGE, housePose, type GangData } from "./model.ts";
import { isGangPosition, useGang } from "./store.ts";

export const GANG_CURB = { center: 3.25, width: 0.13 };

/** Local metres, shared by the visible paving, shoe placement and snow prints. */
function buildPaving({ layout, houses }: GangData) {
  const end = 10 + Math.ceil(houses.length / 2) * layout.house_spacing;
  const minZ = LAND_START - GANG_BRIDGE_LENGTH;
  const maxZ = end + GANG_BRIDGE_LENGTH;
  const half = ROAD_STYLE.width / 2;
  const road = { minX: -half, maxX: half, minZ, maxZ };
  const walks: Bounds[] = [
    { minX: -GANG_SIDEWALK_EDGE, maxX: -half, minZ, maxZ },
    { minX: half, maxX: GANG_SIDEWALK_EDGE, minZ, maxZ },
  ];
  for (const house of houses) {
    const { x, z } = housePose(house.number, layout);
    walks.push({
      minX: x < 0 ? -10 : GANG_SIDEWALK_EDGE,
      maxX: x < 0 ? -GANG_SIDEWALK_EDGE : 10,
      minZ: z - 2,
      maxZ: z + 2,
    });
  }
  return { road, walks, end };
}

let cached: { data: GangData; paving: ReturnType<typeof buildPaving> } | undefined;
export function gangPaving(data: GangData) {
  if (cached?.data !== data) cached = { data, paving: buildPaving(data) };
  return cached.paving;
}

/** The physics slab stays flat. The walks and asphalt sit above it. */
export function gangGroundAt(x: number, z: number) {
  if (!isGangPosition(x, z)) return null;
  const data = useGang.getState().data!;
  const [ox, oy, oz] = data.layout.origin;
  const { road, walks, end } = gangPaving(data);
  const local = { x: x - ox, z: z - oz };
  const across = Math.abs(local.x);
  if (Math.abs(across - GANG_CURB.center) <= GANG_CURB.width / 2)
    return { kind: "hard", y: oy + ROAD_STYLE.curbY + ROAD_STYLE.curbHeight / 2 } as const;
  if (contains(road, local)) return { kind: "hard", y: oy + ROAD_STYLE.asphaltY } as const;
  if (walks.some((b) => contains(b, local)))
    return { kind: SNOW_ENABLED ? "snow" : "hard", y: oy + ROAD_STYLE.sidewalkY } as const;
  // The turning pad extends beyond the walks on either side of the last houses.
  if (across <= 7 && Math.abs(local.z - (end - 12)) <= 11)
    return { kind: "hard", y: oy + 0.012 } as const;
  const edge = edgeDistance(local.x, local.z, end);
  return {
    kind: edge > -3 ? "sand" : SNOW_ENABLED ? "snow" : "hard",
    y: oy + (edge > -LAWN_INSET ? gangBeachY(local.x, local.z, end) : 0),
  } as const;
}
