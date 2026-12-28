import { PLAYER_VISUAL_DROP } from "../world/street-props.ts";
import type { BedPose } from "./interaction-layout.ts";

type Position = { x: number; y: number; z: number };

// Vertical difference from the base rig during LieDown on a mattress.
export const EXPLORER_BED_LIE_Y = -0.14;
const STEP_SECONDS = 0.72;
const TURN_SECONDS = 0.32;
const LIE_SECONDS = 0.92;
const WALK_SPEED = 2.5;
const CLEARANCE = 0.45;
const lerp = (from: number, to: number, t: number) => from + (to - from) * t;
const smooth = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

/** A short walk to the closest accessible edge, then a step up and a hold in LieDown. */
export function createHomeBedMotion(start: Position, bed: BedPose) {
  const { dimensions } = bed;
  const [x, y, z] = bed.position;
  const floor = y + PLAYER_VISUAL_DROP;
  const [mx, , mz] = bed.point(0, 0, 0.12);
  const mattress = { x: mx, y: floor + dimensions.top + 0.01, z: mz };
  const sin = Math.sin(bed.yaw),
    cos = Math.cos(bed.yaw);
  const dx = (start.x - x) * cos - (start.z - z) * sin;
  const dz = (start.x - x) * sin + (start.z - z) * cos;
  const onBed =
    Math.abs(dx) <= dimensions.halfWidth &&
    Math.abs(dz) <= dimensions.halfDepth &&
    start.y > floor + dimensions.top - 0.12;
  const fromSide = Math.abs(dx) >= dimensions.halfWidth && dz < dimensions.halfDepth;
  // The editor reserves an exit at the side or foot of the bed. A side approach can be next to a wall or
  // a nightstand, so only use it for the animation, never for the wake-up pose.
  const [fx, , fz] = bed.access[0]!;
  const floorEdge = { x: fx, y: floor, z: fz };
  const [sx, , sz] = bed.point(Math.sign(dx) * (dimensions.halfWidth + CLEARANCE), 0, 0);
  const edge = onBed ? start : fromSide ? { x: sx, y: floor, z: sz } : floorEdge;
  const walkDistance = Math.hypot(edge.x - start.x, edge.z - start.z);
  const walkSeconds = walkDistance / WALK_SPEED;
  const walkYaw = Math.atan2(edge.x - start.x, edge.z - start.z);
  const stepYaw = Math.atan2(mattress.x - edge.x, mattress.z - edge.z);
  const lieStart = walkSeconds + STEP_SECONDS + TURN_SECONDS;
  let elapsed = 0;

  return {
    floorEdge,
    update(delta: number) {
      elapsed += delta;
      if (elapsed < walkSeconds) {
        const t = elapsed / walkSeconds;
        return {
          position: {
            x: lerp(start.x, edge.x, t),
            y: lerp(start.y, edge.y, t),
            z: lerp(start.z, edge.z, t),
          },
          yaw: walkYaw,
          moving: true,
          lying: false,
          ready: false,
        };
      }

      const step = (elapsed - walkSeconds) / STEP_SECONDS;
      const across = smooth((step - 0.16) / 0.84);
      return {
        position: {
          x: lerp(edge.x, mattress.x, across),
          y: lerp(edge.y, mattress.y, smooth(step / 0.62)),
          z: lerp(edge.z, mattress.z, across),
        },
        yaw: step < 1 ? stepYaw : bed.yaw,
        moving: step < 1,
        lying: elapsed >= lieStart,
        ready: elapsed >= lieStart + LIE_SECONDS,
      };
    },
  };
}
