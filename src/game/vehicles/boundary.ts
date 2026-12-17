import { coastDistance, waterAt } from "../swimming/model";
import { playOutside } from "../world/expansion-plan";
import { BASE_BRAKE_RATE, type RidePose } from "./model";

/** Positive outside the driveable area; check the footprint, not only its centre. */
/** `allowed` marks extra driveable ground off the city grid (the gang scene). */
export function boundaryDepth(
  p: RidePose,
  half: readonly number[],
  allowed?: (x: number, z: number) => boolean,
) {
  let depth = -Infinity;
  const sin = Math.sin(p.yaw),
    cos = Math.cos(p.yaw);
  for (const x of [-half[0]!, 0, half[0]!]) {
    for (const z of [-half[2]!, 0, half[2]!]) {
      const px = p.x + x * cos + z * sin;
      const pz = p.z - x * sin + z * cos;
      if (allowed?.(px, pz)) {
        depth = Math.max(depth, -1);
        continue;
      }
      const waterDepth = (waterAt(px, pz)?.depth ?? 0) - 0.5;
      depth = Math.max(
        depth,
        playOutside(px, pz) + 2,
        // Deep ocean has constant depth; coastline distance still decreases when reversing home.
        waterDepth + (waterDepth > 0 ? Math.max(0, coastDistance(px, pz)) : 0),
      );
    }
  }
  return depth;
}

export function approachingBoundary(
  p: RidePose,
  half: readonly number[],
  allowed?: (x: number, z: number) => boolean,
) {
  const direction = p.speed < -0.1 ? -1 : 1;
  // Keep dense checks near the bumper and look up to one braking distance ahead.
  // The base brake rate leaves a margin as braking gets stronger at speed.
  const horizon = Math.max(10, (p.speed * p.speed) / (2 * BASE_BRAKE_RATE));
  const steps = horizon > 10 ? 11 : 5;
  for (let i = 0; i <= steps; i++) {
    const distance = i <= 5 ? i * 2 : 10 + ((i - 5) / 6) * (horizon - 10);
    if (
      boundaryDepth(
        {
          ...p,
          x: p.x + Math.sin(p.yaw) * distance * direction,
          z: p.z + Math.cos(p.yaw) * distance * direction,
        },
        half,
        allowed,
      ) > 0
    )
      return true;
  }
  return false;
}
