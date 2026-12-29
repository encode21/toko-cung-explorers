import { Mesh, type Object3D } from "three";
// Project the ground normal into each joint only during sideways tricks. This
// follows the actual ear tips and paws even in a scaled or rotated preview.
export function lowestPoint(part: Object3D, x: number, y: number, z: number): number {
  part.updateMatrix();
  const m = part.matrix.elements;
  const dx = x * m[0] + y * m[1] + z * m[2],
    dy = x * m[4] + y * m[5] + z * m[6],
    dz = x * m[8] + y * m[9] + z * m[10];
  let floor = Infinity;
  if (part instanceof Mesh) {
    const position = part.geometry.getAttribute("position");
    for (let i = 0; i < position.count; i++)
      floor = Math.min(
        floor,
        dx * position.getX(i) + dy * position.getY(i) + dz * position.getZ(i),
      );
  }
  for (const child of part.children) floor = Math.min(floor, lowestPoint(child, dx, dy, dz));
  return floor + x * m[12] + y * m[13] + z * m[14];
}
