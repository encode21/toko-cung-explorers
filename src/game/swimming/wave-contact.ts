import { MathUtils, Triangle, Vector3, type Mesh } from "three";

export const OCEAN_SCALE = [0.005, 0.005, 0.003] as const;

/** Bind a ripple to one triangle at impact. Sample only those three morphed
 * heights per frame, leaving avatar buoyancy and collision on the still surface. */
export function waveContacts(mesh: Mesh, horizon: number) {
  const positions = mesh.geometry.getAttribute("position");
  const index = mesh.geometry.index!;
  const vertex = new Vector3();
  // Mirror the horizon stretch in WaterMaterial on the undeformed XY grid.
  const grid = Array.from({ length: positions.count }, (_, i) => {
    const x = positions.getX(i),
      y = positions.getY(i);
    const u = MathUtils.smoothstep(Math.abs(x), 8200, 11000);
    const v = MathUtils.smoothstep(Math.abs(y), 14200, 19000);
    return {
      point: new Vector3(
        x * OCEAN_SCALE[0] + Math.sign(x) * u * u * horizon,
        -y * OCEAN_SCALE[1] - Math.sign(y) * v * v * horizon,
        0,
      ),
      height: () => mesh.getVertexPosition(i, vertex).z * OCEAN_SCALE[2] * (1 - Math.max(u, v)),
    };
  });
  return (x: number, y: number, z: number) => {
    const origin = mesh.parent!.position;
    if (Math.abs(y - origin.y) > 0.05) return; // Lake and flood contacts stay level.
    const p = new Vector3(x - origin.x, z - origin.z, 0),
      weights = new Vector3();
    for (let i = 0; i < index.count; i += 3) {
      const a = grid[index.getX(i)]!,
        b = grid[index.getX(i + 1)]!,
        c = grid[index.getX(i + 2)]!;
      if (
        !Triangle.getBarycoord(p, a.point, b.point, c.point, weights) ||
        weights.x < 0 ||
        weights.y < 0 ||
        weights.z < 0
      )
        continue;
      return () => a.height() * weights.x + b.height() * weights.y + c.height() * weights.z;
    }
    return undefined;
  };
}
