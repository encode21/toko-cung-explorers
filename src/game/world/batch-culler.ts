import * as THREE from "three";

type Placed = { p: [number, number, number]; s: [number, number, number] };

/** Metres around the camera where casters stay drawn: their shadows reach into the view from behind it. */
const CASTER_KEEP = 90;
/** Slack for a camera that moves again between the cull and the draw. */
const MARGIN = 8;

/** Group parts by the `cell`-metre square of ground holding their centre. */
export function gridCells<T extends Placed>(items: readonly T[], cell: number) {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = `${Math.floor(item.p[0] / cell)},${Math.floor(item.p[2] / cell)}`;
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return [...groups.values()];
}

const viewProjection = new THREE.Matrix4();
const frustum = new THREE.Frustum();

/**
 * Keeps one instanced mesh (one draw call) but draws only the cells near or inside the view.
 * Create it once every instance of `cells`, in order, has been written to the mesh.
 */
export function batchCuller(
  mesh: THREE.InstancedMesh,
  cells: readonly (readonly Placed[])[],
  geometryRadius: number,
) {
  const buffers = [mesh.instanceMatrix];
  // Three only allocates colours after setColorAt. A departing street can have zero trees.
  if (mesh.instanceColor) buffers.push(mesh.instanceColor);
  const frames = mesh.geometry.getAttribute("instanceFrame");
  if (frames instanceof THREE.InstancedBufferAttribute) buffers.push(frames);
  const sources = buffers.map((buffer) => buffer.array.slice());
  let first = 0;
  const runs = cells.map((items) => {
    const box = new THREE.Box3();
    const reach = new THREE.Vector3();
    for (const { p, s } of items) {
      const center = new THREE.Vector3(...p);
      reach.setScalar(Math.hypot(...s) * geometryRadius);
      box.expandByPoint(center.clone().add(reach)).expandByPoint(center.sub(reach));
    }
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    sphere.radius += MARGIN;
    const run = { first, count: items.length, sphere, drawn: true };
    first += items.length;
    return run;
  });
  mesh.count = first;
  mesh.computeBoundingSphere();
  for (const buffer of buffers) buffer.setUsage(THREE.DynamicDrawUsage);

  return (camera: THREE.Camera) => {
    const keep = mesh.castShadow ? CASTER_KEEP : 0;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(
      viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    let changed = false;
    for (const run of runs) {
      const drawn =
        run.sphere.distanceToPoint(camera.position) < keep || frustum.intersectsSphere(run.sphere);
      if (drawn !== run.drawn) changed = true;
      run.drawn = drawn;
    }
    if (!changed) return;
    let count = 0;
    for (const run of runs) {
      if (!run.drawn) continue;
      const end = run.first + run.count;
      for (let i = 0; i < buffers.length; i++) {
        const buffer = buffers[i]!,
          size = buffer.itemSize;
        buffer.array.set(sources[i]!.subarray(run.first * size, end * size), count * size);
      }
      count += run.count;
    }
    mesh.count = count;
    for (const buffer of buffers) {
      buffer.clearUpdateRanges();
      buffer.addUpdateRange(0, count * buffer.itemSize);
      buffer.needsUpdate = true;
    }
  };
}
