import { SERIBU_BOATS, SERIBU_DECKS, shoreDistance, SX, SZ } from "./model.ts";
import { SPEEDBOAT_DOCKS } from "./speedboat-docks.ts";
import { nearSeribuYacht } from "./yacht-dock.ts";

type Point = { x: number; z: number };
export type JetSkiPose = Point & { yaw: number; speed: number; lean: number };

// m/s, below the island's 14 m/s server position limit.
export const JET_SKI_MAX_SPEED = 13;
const REVERSE_SPEED = 3.4;
const HULL = 1.9; // Clears the stern even when pivoting in place.
const speedboats = [SPEEDBOAT_DOCKS.seribu, ...SERIBU_BOATS];

export function jetSkiClear(x: number, z: number, parked?: Point) {
  // The island has physical boundary walls at ±153 m. The reef slopes down 28 cm/m.
  if (Math.abs(x - SX) > 150 || Math.abs(z - SZ) > 150 || shoreDistance(x, z) < 3.2) return false;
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
    const dx = Math.sin(yaw) * speed * h;
    const dz = Math.cos(yaw) * speed * h;
    if (speed !== 0) {
      if (jetSkiClear(x + dx, z + dz, parked)) {
        x += dx;
        z += dz;
      } else if (Math.abs(dx) > 1e-7 && jetSkiClear(x + dx, z, parked)) {
        x += dx;
        speed *= Math.abs(Math.sin(yaw));
      } else if (Math.abs(dz) > 1e-7 && jetSkiClear(x, z + dz, parked)) {
        z += dz;
        speed *= Math.abs(Math.cos(yaw));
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
