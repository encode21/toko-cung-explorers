import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  Group,
  Matrix4,
  Mesh,
  Vector3,
  type Object3D,
} from "three";
import type { GlbCarModel } from "./car";

// Metres in the body frame (+Z forward). These are rim centres, not the avatar's
// wrist targets. Both LODs use the same column. The drivable angkot is procedural.
export type Column = {
  hub: [number, number, number];
  tilt: number;
  radius: number;
  depth?: number;
};

export const COLUMNS = {
  "baja-ev": { hub: [0.456, 1.049, 0.355], tilt: 0.39, radius: 0.23 },
  "bromo-jeep": { hub: [0.4265, 1.3825, 0.486], tilt: 0.35, radius: 0.195 },
  "city-car": { hub: [0.415, 1.118, 0.361], tilt: 0.305, radius: 0.22, depth: 0.06 },
  "cung-imperial": { hub: [0.442, 1.134, 0.494], tilt: 0.421, radius: 0.199 },
  "cung-m4-csl": { hub: [0.417, 1.024, 0.39], tilt: 0.373, radius: 0.186 },
  "cung-raptor": { hub: [0.475, 1.473, 0.938], tilt: 0.308, radius: 0.161 },
  "cung-supra": { hub: [0.402, 0.928, 0.144], tilt: 0.308, radius: 0.19 },
  "cung-nsx": { hub: [-0.4093, 0.849, 0.4693], tilt: 0.409, radius: 0.201, depth: 0.084 },
  "cung-eclipse-gsx": { hub: [0.4368, 0.9535, 0.224], tilt: 0.398, radius: 0.193, depth: 0.083 },
  "cung-rx7": { hub: [-0.431, 0.915, 0.185], tilt: 0.364, radius: 0.176 },
  "cung-taycan": { hub: [0.544, 1.019, 0.639], tilt: 0.406, radius: 0.186 },
  "cung-mini": { hub: [0.401, 1.053, 0.18], tilt: 0.29, radius: 0.205, depth: 0.075 },
  "cung-velocity": { hub: [0.384, 0.853, 0.508], tilt: 0.293, radius: 0.19 },
  "family-mpv": { hub: [-0.414, 1.348, 0.635], tilt: 0.431, radius: 0.201 },
  "luxury-van": { hub: [-0.44, 1.301, 0.722], tilt: 0.434, radius: 0.182 },
  sedan: { hub: [0.427, 1.058, 0.465], tilt: 0.324, radius: 0.204 },
  sport: { hub: [-0.43458, 1.075, 0.36855], tilt: 0.372, radius: 0.19, depth: 0.18 },
  truck: { hub: [0.49, 1.45, 2.16], tilt: 0.776, radius: 0.221, depth: 0.06 },
} satisfies Record<Exclude<GlbCarModel, "angkot"> | "bromo-jeep", Column>;

// GLBs batch the wheel with other parts by material. Keep only whole connected
// islands inside the wheel volume. A stalk or column extending out stays fixed,
// even where it meets the hub. Vertex 0 of the union-find is the outside set.
function wheelIndices(geometry: BufferGeometry, toHub: Matrix4, radius: number, depth: number) {
  const index = geometry.index;
  if (!index) return;
  const position = geometry.getAttribute("position");
  const point = new Vector3();
  const limit = (radius + 0.04) ** 2;
  const parent = new Uint32Array(position.count + 1);
  let found = false;
  for (let i = 0; i < position.count; i++) {
    const { x, y, z } = point.fromBufferAttribute(position, i).applyMatrix4(toHub);
    if (z > -0.08 && z < depth && x * x + y * y < limit) {
      parent[i + 1] = i + 1;
      found = true;
    }
  }
  if (!found) return;
  function root(i: number) {
    while (i !== parent[i]) {
      parent[i] = parent[parent[i]!]!;
      i = parent[i]!;
    }
    return i;
  }
  const faces = index.array;
  for (let i = 0; i < faces.length; i += 3) {
    if (!parent[faces[i]! + 1] && !parent[faces[i + 1]! + 1] && !parent[faces[i + 2]! + 1])
      continue;
    const a = root(faces[i]! + 1),
      b = root(faces[i + 1]! + 1),
      c = root(faces[i + 2]! + 1);
    parent[a] = parent[b] = parent[c] = Math.min(a, b, c);
  }
  // Partition into typed arrays once. Large interiors contain hundreds of
  // thousands of vertices, so avoid expanding the dashboard into JS numbers.
  let count = 0;
  for (let i = 0; i < faces.length; i += 3) {
    const first = faces[i]! + 1;
    parent[first] = root(first);
    if (parent[first]) count += 3;
  }
  if (!count) return;
  const moving = faces.slice(0, count);
  const fixed = faces.slice(count);
  let a = 0,
    b = 0;
  for (let i = 0; i < faces.length; i += 3) {
    const onWheel = parent[faces[i]! + 1];
    const result = onWheel ? moving : fixed;
    const j = onWheel ? a : b;
    result[j] = faces[i]!;
    result[j + 1] = faces[i + 1]!;
    result[j + 2] = faces[i + 2]!;
    if (onWheel) a += 3;
    else b += 3;
  }
  return { moving, fixed };
}

// Cache the split for this GLB, never scene objects or the player's materials.
const splits = new WeakMap<
  BufferGeometry,
  {
    column: Column;
    indices: ReturnType<typeof wheelIndices>;
  }
>();

/** Mount on the local cabin clone only. Never edit or dispose the loader cache. */
export function attachSteeringWheel(body: Object3D, wheel: Group, column: Column) {
  const restore: (() => void)[] = [];
  body.updateWorldMatrix(true, true);
  const toHub = new Matrix4()
    .makeRotationX(column.tilt)
    .setPosition(...column.hub)
    .invert()
    .multiply(body.matrixWorld.clone().invert());
  const extent = column.radius + 0.04;
  const depth = column.depth ?? 0.118;
  const volume = new Box3(new Vector3(-extent, -extent, -0.08), new Vector3(extent, extent, depth));
  const bounds = new Box3();
  // The R34 has a dedicated wheel assembly, including the centre badge and release.
  const assembly = body.getObjectByName("r34-steering") ?? body;
  assembly.traverse((mesh) => {
    if (!(mesh instanceof Mesh)) return;
    const original: BufferGeometry = mesh.geometry;
    const transform = new Matrix4().multiplyMatrices(toHub, mesh.matrixWorld);
    if (
      original.boundingBox &&
      !bounds.copy(original.boundingBox).applyMatrix4(transform).intersectsBox(volume)
    )
      return;
    // The body is static in GLB space. Exclude moving or shared wheel/door rigs.
    if (mesh.name.startsWith("gt-") && !mesh.name.startsWith("gt-body-")) return;
    let cached = splits.get(original);
    if (cached?.column !== column) {
      cached = { column, indices: wheelIndices(original, transform, column.radius, depth) };
      splits.set(original, cached);
    }
    const { indices } = cached;
    if (!indices) return;
    const fixed = original.clone();
    fixed.setIndex(new BufferAttribute(indices.fixed, 1));
    mesh.geometry = fixed;
    // Both pieces share one private set of attributes, including quantised UVs.
    const turning = new BufferGeometry();
    turning.attributes = fixed.attributes;
    turning.setIndex(new BufferAttribute(indices.moving, 1));
    const piece = new Mesh(turning, mesh.material);
    piece.matrixAutoUpdate = false;
    piece.matrix.copy(transform);
    piece.receiveShadow = mesh.receiveShadow;
    wheel.add(piece);
    restore.push(() => {
      wheel.remove(piece);
      mesh.geometry = original;
      turning.dispose();
      fixed.dispose();
    });
  });
  return () => restore.forEach((undo) => undo());
}
