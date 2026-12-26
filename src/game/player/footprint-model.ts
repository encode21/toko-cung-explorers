import { inBromo, onSand } from "../bromo/model.ts";
import { edgeDistance } from "../gang/beach.ts";
import { isGangPosition, useGang } from "../gang/store.ts";
import { inMandalika, offshore } from "../mandalika/model.ts";
import { MOUNTAIN_COAST, isMountainPosition, mountainGroundHeight } from "../mountain/model.ts";
import { beachFloorY, CITY_BEACH_BOUNDS, inBeach } from "../swimming/model.ts";
import { JAKARTA_LAND } from "../world/expansion-plan.ts";
import { contains } from "../world/outdoor-layout.ts";

export const FOOTPRINTS = 48;
export const FOOTPRINT_SECONDS = 14;
export type SoftGround = { kind: "snow" | "sand"; y: number };
type Spot = { x: number; y: number; z: number };

/**
 * Snowy lawns and loose sand keep a print; `feet` stands on the support at feet.y.
 * Lawn prints lie on the lawn itself, below every road and paving slab, so depth hides them there.
 */
export function softGroundAt(feet: Spot): SoftGround | null {
  const { x, y, z } = feet;
  if (inBromo(x, z)) return onSand(x, z) ? { kind: "sand", y } : null;
  if (inMandalika(x, z)) {
    const sea = offshore(x, z);
    return sea <= 0 && sea > -14 ? { kind: "sand", y } : null;
  }
  if (isGangPosition(x, z)) {
    const data = useGang.getState().data!;
    const [ox, oy, oz] = data.layout.origin;
    const end = 10 + Math.ceil(data.houses.length / 2) * data.layout.house_spacing;
    if (edgeDistance(x - ox, z - oz, end) > -3) return { kind: "sand", y };
    return Math.abs(y - oy) < 0.1 ? { kind: "snow", y: oy } : null;
  }
  if (isMountainPosition(x, z)) {
    const beach =
      x > MOUNTAIN_COAST.minX && x < MOUNTAIN_COAST.maxX && z > MOUNTAIN_COAST.plateauEndZ;
    return beach && Math.abs(y - mountainGroundHeight(x, z)) < 0.15 ? { kind: "sand", y } : null;
  }
  if (y > 0.1) return null;
  if (inBeach(x, z) || contains(CITY_BEACH_BOUNDS, feet))
    return Math.abs(y - beachFloorY(x, z)) < 0.1 ? { kind: "sand", y } : null;
  return y > -0.1 && JAKARTA_LAND.some((land) => contains(land, { x, z }))
    ? { kind: "snow", y: LAWN_Y }
    : null;
}
/** Top of the Jakarta lawn mesh (JakartaScene GROUND_Y); the physics floor sits at 0. */
const LAWN_Y = -0.04;

/** Ring of recent steps, drawn by <Footprints>. Only the local player leaves them. */
export const footprints = {
  steps: [] as {
    x: number;
    y: number;
    z: number;
    heading: number;
    normal: Spot;
    snow: boolean;
    left: boolean;
    at: number;
  }[],
  cursor: 0,
  version: 0,
  travel: 0,
  left: false,
};

/** Add grounded travel; one print per stride, alternating feet either side of the path. */
export function trackFootprints(
  feet: Spot,
  heading: number,
  normal: Spot,
  travel: number,
  running: boolean,
  now: number,
) {
  const f = footprints;
  f.travel += travel;
  if (f.travel < (running ? 0.92 : 0.58)) return;
  f.travel = 0;
  f.left = !f.left;
  const ground = softGroundAt(feet);
  if (!ground) return;
  const side = f.left ? 0.1 : -0.1;
  f.steps[f.cursor] = {
    x: feet.x + Math.cos(heading) * side,
    y: ground.y,
    z: feet.z - Math.sin(heading) * side,
    heading,
    normal,
    snow: ground.kind === "snow",
    left: f.left,
    at: now,
  };
  f.cursor = (f.cursor + 1) % FOOTPRINTS;
  f.version++;
}
