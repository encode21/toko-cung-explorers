import { inSeribu, SERIBU_DECKS, seribuFloorY, shoreDistance } from "../seribu/model.ts";
import { inBromo, onSand } from "../bromo/model.ts";
import { gangGroundAt } from "../gang/ground.ts";
import { inMandalika, offshore } from "../mandalika/model.ts";
import { MOUNTAIN_COAST, isMountainPosition, mountainGroundHeight } from "../mountain/model.ts";
import { beachFloorY, CITY_BEACH_BOUNDS, inBeach } from "../swimming/model.ts";
import { JAKARTA_LAND } from "../world/expansion-plan.ts";
import { contains } from "../world/outdoor-layout.ts";
import { SNOW_ENABLED } from "../world/snow.ts";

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
  if (inSeribu(x, z)) {
    const d = shoreDistance(x, z);
    return d <= 0 &&
      d > -10 &&
      Math.abs(y - seribuFloorY(x, z)) < 0.12 &&
      !SERIBU_DECKS.some(
        (deck) => Math.abs(deck.x - x) <= deck.width / 2 && Math.abs(deck.z - z) <= deck.depth / 2,
      )
      ? { kind: "sand", y }
      : null;
  }
  if (inMandalika(x, z)) {
    const sea = offshore(x, z);
    return sea <= 0 && sea > -14 ? { kind: "sand", y } : null;
  }
  const gang = gangGroundAt(x, z);
  if (gang) {
    if (gang.kind === "hard" || Math.abs(y - gang.y) > 0.11) return null;
    return { kind: gang.kind, y: gang.kind === "sand" ? y : gang.y };
  }
  if (isMountainPosition(x, z)) {
    const beach =
      x > MOUNTAIN_COAST.minX && x < MOUNTAIN_COAST.maxX && z > MOUNTAIN_COAST.plateauEndZ;
    return beach && Math.abs(y - mountainGroundHeight(x, z)) < 0.15 ? { kind: "sand", y } : null;
  }
  if (y > 0.1) return null;
  if (inBeach(x, z) || contains(CITY_BEACH_BOUNDS, feet))
    return Math.abs(y - beachFloorY(x, z)) < 0.1 ? { kind: "sand", y } : null;
  return SNOW_ENABLED && y > -0.1 && JAKARTA_LAND.some((land) => contains(land, { x, z }))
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
  const side = f.left ? 0.1 : -0.1;
  const x = feet.x + Math.cos(heading) * side;
  const z = feet.z - Math.sin(heading) * side;
  const ground = softGroundAt({ x, y: feet.y, z });
  if (!ground) return;
  f.steps[f.cursor] = {
    x,
    y: ground.y,
    z,
    heading,
    normal,
    snow: ground.kind === "snow",
    left: f.left,
    at: now,
  };
  f.cursor = (f.cursor + 1) % FOOTPRINTS;
  f.version++;
}
