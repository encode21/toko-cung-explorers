import type { aquariums } from "./aquarium-models";

type Tank = (typeof aquariums)[string];

// Fish face +X. Even the longest tails stay within 0.82 model units of the
// pivot, so reserve that radius on both axes for the U-turn at either end.
export function swimLane({ space }: Tank, sizeCm: number, index: number, count: number) {
  const { width, height, depth, base, z } = space;
  // In a school, pairs circle side by side at the same pace. Leave a long
  // middle lane for the fifth fish instead of converging on a single point.
  const paired = count >= 3 && (index < 2 || (count >= 4 && index < 4));
  const row = count === 1 || index === 4 ? 0 : index < (count === 2 ? 1 : 2) ? 1 : -1;
  const x = paired ? width * (index % 2 ? 0.225 : -0.225) : 0;
  const scale =
    Math.min(
      width / (count === 1 ? 2.4 : paired ? 5.1 : 3.4),
      depth * 0.53,
      height * (count === 1 ? 0.78 : count === 5 ? 0.405 : 0.46),
    ) *
    (0.65 + 0.35 * Math.sqrt(Math.min(1, sizeCm / 120)));
  return {
    scale,
    x,
    xRadius: width / 2 - Math.abs(x) - scale * 0.82,
    zRadius: depth / 2 - scale * 0.82,
    y: base + height * (0.5 + row * (count === 5 ? 0.255 : 0.212)),
    z,
    bob: height * 0.028,
    phase: count === 2 ? 0.65 + index * Math.PI : row < 0 ? Math.PI : 0,
    rate: 0.54 + row * 0.074,
  };
}

export function swimPose(lane: ReturnType<typeof swimLane>, seconds: number) {
  const angle = lane.phase + seconds * lane.rate;
  const sin = Math.sin(angle),
    cos = Math.cos(angle);
  return {
    x: lane.x + lane.xRadius * sin,
    y: lane.y + lane.bob * Math.sin(angle * 2),
    z: lane.z + lane.zRadius * cos,
    yaw: Math.atan2(sin * Math.max(0.24, lane.zRadius / lane.xRadius), cos),
  };
}
