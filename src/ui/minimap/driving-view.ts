type MapPose = { x: number; z: number; yaw: number };

/** +Z faces south. Keep the car upright and leave more room for the next junction. */
export function drivingView(pose: MapPose, size: number, range: number) {
  const rotation = pose.yaw - Math.PI;
  const scale = size / range;
  const originX = size / 2;
  const originY = size * 0.61;
  const cos = Math.cos(rotation);
  const sin = Math.sin(rotation);
  return {
    rotation,
    scale,
    originX,
    originY,
    northX: originX + sin * (originX - 10),
    northY: size / 2 - cos * (originX - 10),
    project(x: number, z: number) {
      const dx = (x - pose.x) * scale;
      const dz = (z - pose.z) * scale;
      return { x: originX + dx * cos - dz * sin, y: originY + dx * sin + dz * cos };
    },
  };
}
