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
const lastView = new THREE.Matrix4();
const corner = new THREE.Vector3();
const corners = Array.from({ length: 8 }, () => new THREE.Vector3());
const cameraAt = new THREE.Vector3();
let revision = 0;

function viewCorner(i: number, camera: THREE.Camera, out: THREE.Vector3) {
  return out.set(i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1).unproject(camera);
}

// The chase camera changes its FOV with speed. Reuse the padded cells while the entire
// view (all eight corners) and shadow origin stay within half the available margin.
function sampleView(camera: THREE.Camera) {
  camera.updateMatrixWorld();
  viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  if (revision && viewProjection.equals(lastView)) return revision;
  lastView.copy(viewProjection);
  const slack = (MARGIN / 2) ** 2;
  let moved = !revision || cameraAt.distanceToSquared(camera.position) > slack;
  for (let i = 0; !moved && i < corners.length; i++) {
    moved = viewCorner(i, camera, corner).distanceToSquared(corners[i]!) > slack;
  }
  if (moved) {
    cameraAt.copy(camera.position);
    for (let i = 0; i < corners.length; i++) viewCorner(i, camera, corners[i]!);
    frustum.setFromProjectionMatrix(viewProjection);
    revision++;
  }
  return revision;
}

/**
 * Tracks which cells are near or inside the view. `update` reports whether any of them changed.
 * Create it once every instance of `cells`, in order, has been written to the mesh.
 */
export function cellView(
  mesh: THREE.InstancedMesh,
  cells: readonly (readonly Placed[])[],
  /** Needed when a parent moves the batch away from the world origin. */
  world?: THREE.Matrix4,
) {
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  const part = new THREE.Box3();
  const transform = new THREE.Matrix4();
  let first = 0;
  const runs = cells.map((items) => {
    const box = new THREE.Box3();
    // A long kerb should not keep a whole block visible on either side of the street.
    for (let i = 0; i < items.length; i++) {
      mesh.getMatrixAt(first + i, transform);
      if (world) transform.premultiply(world);
      box.union(part.copy(mesh.geometry.boundingBox!).applyMatrix4(transform));
    }
    box.expandByScalar(MARGIN);
    const run = { first, count: items.length, box, drawn: true };
    first += items.length;
    return run;
  });

  const origin = new THREE.Vector3();
  if (world) origin.setFromMatrixPosition(world);
  const delta = new THREE.Vector3();
  let previous = 0;
  let lastKeep: number | undefined;
  const update = (camera: THREE.Camera, shadows = true) => {
    // A whole stretch of road can change coordinate frames between two draws.
    delta.setFromMatrixPosition(world ?? mesh.matrixWorld).sub(origin);
    if (delta.lengthSq() > 0) {
      for (const run of runs) run.box.translate(delta);
      origin.add(delta);
      previous = 0;
    }
    const keep = mesh.castShadow && shadows ? CASTER_KEEP : 0;
    const view = sampleView(camera);
    if (previous === view && lastKeep === keep) return false;
    previous = view;
    lastKeep = keep;
    let changed = false;
    for (const run of runs) {
      const drawn =
        frustum.intersectsBox(run.box) ||
        (keep > 0 && run.box.distanceToPoint(camera.position) < keep);
      if (drawn !== run.drawn) changed = true;
      run.drawn = drawn;
    }
    return changed;
  };
  return { runs, update };
}

/** Keeps one instanced mesh (one draw call) but draws only the cells near or inside the view. */
export function batchCuller(mesh: THREE.InstancedMesh, cells: readonly (readonly Placed[])[]) {
  const buffers = [mesh.instanceMatrix];
  // Three only allocates colours after setColorAt. A departing street can have zero trees.
  if (mesh.instanceColor) buffers.push(mesh.instanceColor);
  const frames = mesh.geometry.getAttribute("instanceFrame");
  if (frames instanceof THREE.InstancedBufferAttribute) buffers.push(frames);
  const sources = buffers.map((buffer) => buffer.array.slice());
  const { runs, update } = cellView(mesh, cells);
  mesh.count = runs.reduce((n, run) => n + run.count, 0);
  mesh.computeBoundingSphere();
  for (const buffer of buffers) buffer.setUsage(THREE.DynamicDrawUsage);

  return (camera: THREE.Camera, shadows = true) => {
    if (!update(camera, shadows)) return;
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
