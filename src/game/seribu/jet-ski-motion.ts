import {
  SERIBU_BOATS,
  SERIBU_DECKS,
  SERIBU_SEA,
  seribuFloorY,
  shoreDistance,
  SX,
  SZ,
} from "./model.ts";
import { SPEEDBOAT_DOCKS } from "./speedboat-docks.ts";
import { nearSeribuYacht } from "./yacht-dock.ts";

type Point = { x: number; z: number };
export type JetSkiPose = Point & { yaw: number; speed: number; lean: number };

// m/s, below the island's 14 m/s server position limit.
export const JET_SKI_MAX_SPEED = 13;
const REVERSE_SPEED = 3.4;
const HULL = 1.9; // Clears the stern even when pivoting in place.
// Signed distance from the waterline. Only the first strip of wet sand is reachable.
const BEACHED = -0.55;
const SHALLOWS = 6;
const speedboats = [SPEEDBOAT_DOCKS.seribu, ...SERIBU_BOATS];

export function jetSkiClear(x: number, z: number, parked?: Point) {
  // Hard boundaries and vessels stay solid. The sand slows the hull before this limit.
  if (Math.abs(x - SX) > 150 || Math.abs(z - SZ) > 150 || shoreDistance(x, z) < BEACHED)
    return false;
  if (parked && Math.hypot(x - parked.x, z - parked.z) < HULL * 2) return false;
  if (nearSeribuYacht(x, z, HULL)) return false;
  for (const d of SERIBU_DECKS) {
    if (Math.abs(x - d.x) < d.width / 2 + HULL && Math.abs(z - d.z) < d.depth / 2 + HULL)
      return false;
  }
  for (const b of speedboats) {
    if (Math.abs(x - b.x) < 1.85 + HULL && Math.abs(z - b.z) < 4.65 + HULL) return false;
  }
  return true;
}

const axis = (value: number) => Math.max(-1, Math.min(1, value));

// Ease off across the shoal. Allow gentle thrust back out to sea, including after
// pivoting on the sand. Snap only the final centimetre so a held throttle stays still.
function sandSpeed(x: number, z: number, speed: number, sin: number, cos: number) {
  if (speed === 0) return 0;
  const d = shoreDistance(x, z);
  if (d >= SHALLOWS) return speed;
  const remaining = d - BEACHED;
  const t = remaining <= 0.01 ? 0 : remaining / (SHALLOWS - BEACHED);
  const limit = JET_SKI_MAX_SPEED * t * (2 - t);
  const probe = Math.sign(speed) * 0.1;
  const outward = shoreDistance(x + sin * probe, z + cos * probe) - d;
  const escape = REVERSE_SPEED * Math.min(1, outward / 0.05);
  return Math.sign(speed) * Math.min(Math.abs(speed), Math.max(limit, escape));
}

// Sample the flat part of the keel (the bow curves up past 0.55 m). The same
// supports keep riders, parked colliders and remote hulls aligned on a sloping beach.
export function jetSkiTrim({
  x,
  z,
  yaw,
  speed = 0,
  lean = 0,
}: Point & {
  yaw: number;
  speed?: number;
  lean?: number;
}) {
  const d = shoreDistance(x, z);
  const pitch = -Math.max(speed, 0) * 0.005;
  if (d >= 3) return { y: SERIBU_SEA, pitch, roll: lean };

  const sin = Math.sin(yaw),
    cos = Math.cos(yaw);
  const support = (along: number, side: number) =>
    Math.max(
      SERIBU_SEA,
      seribuFloorY(x + sin * along + cos * side, z + cos * along - sin * side) + 0.23,
    );
  const stern = support(-1.6, 0),
    bow = support(0.55, 0);
  const afloat = Math.max(0, d / 3);
  return {
    y: stern + (bow - stern) * (1.6 / 2.15),
    pitch: Math.atan2(stern - bow, 2.15) + pitch * afloat,
    roll: Math.atan2(support(0, 0.55) - support(0, -0.55), 1.1) + lean * afloat,
  };
}

/** Local +Z is forward. Right input decreases yaw and banks the hull toward local −X. */
export function stepJetSki(
  pose: JetSkiPose,
  throttle: number,
  steer: number,
  dt: number,
  parked?: Point,
): JetSkiPose {
  if (!(dt > 0)) return pose;
  let { x, z, yaw, speed, lean } = pose;
  const turn = axis(steer);
  const target = axis(throttle) * (throttle < 0 ? REVERSE_SPEED : JET_SKI_MAX_SPEED);
  // Under 22 cm of travel per substep even when a frame stalls.
  const elapsed = Math.min(dt, 1);
  const steps = Math.ceil(elapsed * 60);
  const h = elapsed / steps;
  for (let i = 0; i < steps; i++) {
    const braking = target * speed < 0;
    const rate = braking ? 13 : Math.abs(speed) > Math.abs(target) ? 8 : 6.5;
    speed += Math.max(-rate * h, Math.min(rate * h, target - speed));
    const power = Math.abs(speed) / JET_SKI_MAX_SPEED;
    // Allow a tight turn from rest to back out of a berth or steer away from a wall.
    yaw -= turn * (2.1 - 0.68 * power) * h;
    const sin = Math.sin(yaw),
      cos = Math.cos(yaw);
    speed = sandSpeed(x, z, speed, sin, cos);
    const dx = sin * speed * h;
    const dz = cos * speed * h;
    if (speed !== 0) {
      if (jetSkiClear(x + dx, z + dz, parked)) {
        x += dx;
        z += dz;
      } else if (Math.abs(dx) > 1e-7 && jetSkiClear(x + dx, z, parked)) {
        x += dx;
        speed *= Math.abs(sin);
      } else if (Math.abs(dz) > 1e-7 && jetSkiClear(x, z + dz, parked)) {
        z += dz;
        speed *= Math.abs(cos);
      } else {
        // Close the last few centimetres on a direct hit. Otherwise the motor would
        // accelerate into the gap again and pulse as long as the throttle is held.
        for (let fraction = 0.5; Math.abs(speed) * h * fraction > 0.0001; fraction *= 0.5) {
          if (jetSkiClear(x + dx * fraction, z + dz * fraction, parked)) {
            x += dx * fraction;
            z += dz * fraction;
          }
        }
        speed = 0;
      }
    }
    lean += ((turn * 0.32 * speed) / JET_SKI_MAX_SPEED - lean) * (1 - Math.exp(-8 * h));
  }
  return { x, z, yaw, speed, lean };
}
