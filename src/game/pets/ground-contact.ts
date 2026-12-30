import { Mesh, type Object3D, type SkinnedMesh, type BufferGeometry } from "three";
type Span = { geometry: BufferGeometry; first: number; end: number };
const contacts = new WeakMap<Mesh, Span>();
const spans = new WeakMap<BufferGeometry, Map<number, Span>>();
// Merged rigid parts retain consecutive ranges in their original local coordinates.
export function bindContact(mesh: SkinnedMesh, drivers: Object3D[]) {
  const { geometry } = mesh;
  let parts = spans.get(geometry);
  if (!parts) {
    parts = new Map();
    const joints = geometry.getAttribute("skinIndex");
    for (let i = 0; i < joints.count;) {
      const first = i,
        id = joints.getX(i++);
      while (i < joints.count && joints.getX(i) === id) i++;
      parts.set(id, { geometry, first, end: i });
    }
    spans.set(geometry, parts);
  }
  for (const [id, range] of parts) {
    const driver = drivers[mesh.skeleton.bones[id]!.userData["driver"]];
    if (driver instanceof Mesh) contacts.set(driver, range);
  }
}

// Project the ground normal into each joint only during sideways tricks. This
// follows the actual ear tips and paws even in a scaled or rotated preview.
export function lowestPoint(part: Object3D, x: number, y: number, z: number): number {
  const height = projectFloor(part, x, y, z);
  // A trick can start before the first set of contact vertices arrives.
  return Number.isFinite(height) ? height : 0;
}
function projectFloor(part: Object3D, x: number, y: number, z: number): number {
  part.updateMatrix();
  const m = part.matrix.elements;
  const dx = x * m[0] + y * m[1] + z * m[2],
    dy = x * m[4] + y * m[5] + z * m[6],
    dz = x * m[8] + y * m[9] + z * m[10];
  let floor = Infinity;
  if (part instanceof Mesh) {
    const span = contacts.get(part);
    const position = (span?.geometry ?? part.geometry).getAttribute("position");
    const end = span?.end ?? position.count;
    for (let i = span?.first ?? 0; i < end; i++)
      floor = Math.min(
        floor,
        dx * position.getX(i) + dy * position.getY(i) + dz * position.getZ(i),
      );
  }
  for (const child of part.children) floor = Math.min(floor, projectFloor(child, dx, dy, dz));
  return floor + x * m[12] + y * m[13] + z * m[14];
}
