import type Rapier from "@dimforge/rapier3d-compat";
import type { Collider, Vector, World } from "@dimforge/rapier3d-compat";
import { CRATER_RISE_LIMIT, CRATER_SUPPORT_MARGIN, craterStairVelocity } from "../bromo/crater.ts";
import { PLAYER_VISUAL_DROP as STAND_Y } from "../world/street-props.ts";

type Support = {
  homeStairs?: boolean;
  showroomStairs?: boolean;
  bromoStairs?: boolean;
  seribuStairs?: boolean;
  mountainTrail?: boolean;
};

// The club switchback has the steepest regular flight (rise 2.86, run 4.06).
// A tilted wall or a side face must never pull the capsule up.
const FOOT_RADIUS = 0.38;
const MIN_UP = 0.8;
// The marked Seribu pool exit is steeper (normal.y ≈ 0.771).
const POOL_EXIT_UP = 0.75;
const FLAT = 0.999999;
const GROUND_REACH = STAND_Y + 0.075;
const RAMP_REACH = STAND_Y + CRATER_SUPPORT_MARGIN;

/** Reuse a single ray for the floor and the uphill landing check. */
export function createGroundProbe(rapier: typeof Rapier, world: World, groups: number) {
  const ray = new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
  const flags = rapier.QueryFilterFlags.ONLY_FIXED | rapier.QueryFilterFlags.EXCLUDE_SENSORS;
  function cast(x: number, y: number, z: number, reach: number) {
    ray.origin.x = x;
    ray.origin.y = y;
    ray.origin.z = z;
    return world.castRayAndGetNormal(ray, reach, true, flags, groups);
  }
  function rampBox(collider: Collider) {
    if (collider.shapeType() !== rapier.ShapeType.Cuboid) return false;
    // Exclude rails, posts and thin trim on the same fixed body as the flight.
    const half = collider.halfExtents();
    return half.x >= 0.7 && half.z >= 0.7 && half.y <= 0.35;
  }

  function sample(
    p: Vector,
    velocity: Vector,
    airRide: boolean,
    wasAirborne: boolean,
    leftSlope: boolean,
  ) {
    const floor = cast(p.x, p.y, p.z, airRide ? STAND_Y + 4.5 : RAMP_REACH);
    const terrain = floor?.collider.parent()?.userData as Support | undefined;
    const ny = floor?.normal.y ?? 0;
    const tagged =
      terrain?.homeStairs ||
      terrain?.showroomStairs ||
      terrain?.bromoStairs ||
      terrain?.seribuStairs;
    // JPO, BRT, LRT, club, mall and dungeon use ordinary inclined boxes.
    const slope = !!floor && ny >= (terrain?.seribuStairs ? POOL_EXIT_UP : MIN_UP) && ny < FLAT;
    const inclined = slope && (tagged || rampBox(floor.collider));
    // At the bottom the front of the capsule hits the incline before its
    // centre crosses the join. Accept that small lift only next to a ramp.
    let edge = leftSlope && (ny >= FLAT || (ny > 0.5 && ny < POOL_EXIT_UP));
    if (
      !edge &&
      !airRide &&
      !wasAirborne &&
      ny >= FLAT &&
      velocity.y > 0.6 &&
      velocity.y <= CRATER_RISE_LIMIT
    ) {
      const step = 0.3 / Math.max(0.01, Math.hypot(velocity.x, velocity.z));
      const ahead = cast(p.x + step * velocity.x, p.y, p.z + step * velocity.z, RAMP_REACH);
      edge = !!ahead && ahead.normal.y >= MIN_UP && ahead.normal.y < FLAT;
    }
    const assisted = !airRide && (inclined || edge || (!!tagged && ny >= FLAT));
    // A deliberate jump must leave the extra landing margin before it can
    // reacquire support. The rounded foot rests radius/normal.y above a ramp.
    const reach = !assisted
      ? GROUND_REACH
      : wasAirborne
        ? STAND_Y + FOOT_RADIUS * (1 / ny - 1) + 0.018
        : RAMP_REACH;
    const riseLimit =
      assisted && !wasAirborne
        ? CRATER_RISE_LIMIT
        : slope && (inclined || terrain?.mountainTrail)
          ? Math.max(0.6, craterStairVelocity(floor.normal, velocity) + (wasAirborne ? 0 : 0.6))
          : 0.6;
    const grounded = !!floor && ny > 0.5 && floor.timeOfImpact <= reach && velocity.y <= riseLimit;
    return { floor, grounded, slope, assisted, riseLimit };
  }

  function vertical(p: Vector, normal: Vector, x: number, z: number, dt: number, previous: number) {
    if (normal.y >= FLAT || normal.y < POOL_EXIT_UP) return Math.min(0, previous);
    const rise = craterStairVelocity(normal, { x, z });
    if (rise <= 0) return rise;
    // Probe below the rounded toe at the next tick, leaving 15 mm to contacts
    // so the last uphill impulse cannot launch the body above the landing.
    const ahead = cast(
      p.x + x * dt - FOOT_RADIUS * normal.x,
      p.y,
      p.z + z * dt - FOOT_RADIUS * normal.z,
      RAMP_REACH,
    );
    if (ahead && ahead.normal.y >= FLAT)
      return Math.min(rise, Math.max(0, STAND_Y - ahead.timeOfImpact - 0.015) / dt);
    return rise;
  }

  // A fast landing can cross the floor in a single tick even with CCD enabled.
  // Limit only the last fall step over continuous, level ground. Never pull a
  // player back up at a ledge, on a stair, or toward a former takeoff height.
  function landingVertical(
    p: Vector,
    floor: NonNullable<ReturnType<typeof cast>>,
    x: number,
    z: number,
    previous: number,
  ) {
    const gap = floor.timeOfImpact - STAND_Y;
    if (previous >= 0 || gap < 0 || floor.normal.y < FLAT) return previous;
    const dt = world.timestep;
    if (gap > (-previous - world.gravity.y * dt) * dt) return previous;
    const next = cast(p.x + x * dt, p.y, p.z + z * dt, RAMP_REACH);
    if (!next || next.normal.y < FLAT || Math.abs(next.timeOfImpact - floor.timeOfImpact) > 0.002)
      return previous;
    // Rapier integrates gravity before each of its n substeps. The mean
    // velocity includes gravity over (1 + 1/n) / 2 of a tick.
    const gravity = world.gravity.y * dt * (1 + 1 / world.numSolverIterations) * 0.5;
    return Math.max(previous, Math.min(0, -gap / dt - gravity));
  }
  return { sample, vertical, landingVertical };
}
