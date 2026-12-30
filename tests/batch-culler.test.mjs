import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { batchCuller, cellView, gridCells } from "../src/game/world/batch-culler.ts";

const parts = Array.from({ length: 1200 }, (_, i) => ({
  p: [(i % 40) * 30 - 600, 1, Math.floor(i / 40) * 40 - 600],
  s: [i % 7 === 0 ? 60 : 1, 2, 1],
  i,
}));
function setup(castShadow) {
  const cells = gridCells(parts, 64);
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), undefined, parts.length);
  mesh.castShadow = castShadow;
  const frames = new THREE.InstancedBufferAttribute(new Float32Array(parts.length * 4), 4);
  mesh.geometry.setAttribute("instanceFrame", frames);
  const o = new THREE.Object3D();
  cells.flat().forEach((part, n) => {
    o.position.set(...part.p);
    o.scale.set(...part.s);
    o.updateMatrix();
    mesh.setMatrixAt(n, o.matrix);
    frames.setXYZW(n, part.i, part.p[2], part.s[0], part.s[2]);
    mesh.setColorAt(n, new THREE.Color(part.i, 0, 0));
  });
  return { mesh, cull: batchCuller(mesh, cells) };
}
/** Part index -> drawn position, read back from the buffers the GPU gets. */
function drawn(mesh) {
  const found = new Map();
  for (let n = 0; n < mesh.count; n++) {
    const at = mesh.instanceMatrix.array.slice(n * 16 + 12, n * 16 + 15);
    const index = mesh.instanceColor.array[n * 3];
    assert.equal(mesh.geometry.getAttribute("instanceFrame").getX(n), index);
    found.set(index, [...at]);
  }
  return found;
}

test("leaving the gang can clear the canopy before the house has loaded", () => {
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(), undefined, 0);
  assert.equal(mesh.instanceColor, null);
  const cull = batchCuller(mesh, gridCells([], 32));
  cull(new THREE.PerspectiveCamera());
  assert.equal(mesh.count, 0);
});

test("culled batches keep every part the camera can see, with its own place and colour", () => {
  const { mesh, cull } = setup(false);
  const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 420);
  const frustum = new THREE.Frustum();
  const box = new THREE.Box3();
  for (let step = 0; step < 24; step++) {
    camera.position.set(step * 40 - 480, 4, step * 13 - 100);
    camera.rotation.y = step * 0.9;
    cull(camera);
    const shown = drawn(mesh);
    assert.equal(shown.size, mesh.count, "no part drawn twice");
    assert.ok(mesh.count < parts.length / 2, `still draws ${mesh.count} of ${parts.length}`);
    for (const [i, at] of shown) assert.deepEqual(at, parts[i].p);
    frustum.setFromProjectionMatrix(
      new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    for (const { p, s, i } of parts) {
      box.setFromCenterAndSize(new THREE.Vector3(...p), new THREE.Vector3(...s));
      if (frustum.intersectsBox(box)) assert.ok(shown.has(i), `part ${i} vanished from view`);
    }
  }
});

test("shadow casters near the camera stay drawn when they are behind it", () => {
  const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 420);
  const { mesh, cull } = setup(true);
  cull(camera);
  const shown = drawn(mesh);
  for (const { p, i } of parts)
    if (Math.hypot(p[0], p[2]) < 80) assert.ok(shown.has(i), `caster ${i} lost its shadow`);
});

test("a still camera does not upload the buffers again", () => {
  const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 420);
  const { mesh, cull } = setup(false);
  cull(camera);
  const version = mesh.instanceMatrix.version;
  cull(camera);
  assert.equal(mesh.instanceMatrix.version, version);
});

test("city batches share a view across small changes in driving speed and position", (t) => {
  const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 420);
  const { cull } = setup(false);
  const other = setup(true);
  const projection = t.mock.method(THREE.Frustum.prototype, "setFromProjectionMatrix");
  camera.position.set(100, 4, 200);
  cull(camera);
  for (let i = 1; i <= 30; i++) {
    camera.position.z = 200 - i / 10;
    camera.fov = 58 + i / 1000;
    camera.updateProjectionMatrix();
    cull(camera);
    other.cull(camera);
  }
  assert.equal(projection.mock.callCount(), 1);
  camera.position.z = 195;
  cull(camera);
  camera.rotation.y = 0.2;
  cull(camera);
  camera.fov = 80;
  camera.updateProjectionMatrix();
  cull(camera);
  assert.equal(projection.mock.callCount(), 4);
});

test("long rotated strips stay visible, offscreen casters follow the shadow setting", () => {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), undefined, 2);
  const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 260);
  const items = [
    { p: [0, 0, 50], s: [80, 1, 1] },
    { p: [0, 0, 50], s: [140, 1, 1] },
  ];
  const o = new THREE.Object3D();
  items.forEach(({ p, s }, i) => {
    o.position.set(...p);
    o.scale.set(...s);
    o.rotation.y = (i * Math.PI) / 2;
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    mesh.setColorAt(i, new THREE.Color(i, 0, 0));
  });
  mesh.castShadow = true;
  const cull = batchCuller(
    mesh,
    items.map((item) => [item]),
  );
  cull(camera, false);
  assert.equal(mesh.count, 1);
  assert.equal(mesh.instanceColor.getX(0), 1);
  cull(camera, true);
  assert.equal(mesh.count, 2);
});

test("a batch inside a moved parent is culled where it stands in the world", () => {
  const items = [{ p: [0, 0, 0], s: [1, 1, 1] }];
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), undefined, 1);
  mesh.setMatrixAt(0, new THREE.Matrix4());
  const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 420);
  for (const [z, seen] of [
    [-100, true],
    [100, false],
  ]) {
    const view = cellView(mesh, [items], new THREE.Matrix4().makeTranslation(0, 0, z));
    view.update(camera);
    assert.equal(view.runs[0].drawn, seen);
  }
});
