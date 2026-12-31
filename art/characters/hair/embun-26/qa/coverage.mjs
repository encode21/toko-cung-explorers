// node qa/coverage.mjs Aether-Embun26.glb [--dense]
// Reproduce Embun's six radial coverage checks. Rebuild a short-lived BVH
// per pose to test the same skinned surface without drawing or loading images.
// A miss can expose the open head. A hit alone cannot certify no shallow
// seam, overlap, eye obstruction or detached strand in a rendered view.
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshBVH } from "three-mesh-bvh";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const [path, flag] = process.argv.slice(2);
assert(path && (!flag || flag === "--dense"), "node coverage.mjs Aether-Embun26.glb [--dense]");
const data = readFileSync(path);
const { scene, animations } = await new GLTFLoader()
  .register(() => ({
    name: "SkipTextures",
    loadMaterial: async () => new T.MeshBasicMaterial(),
  }))
  .parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength), "");
const head = scene.getObjectByName("mixamorigHead_06");
assert(head?.isBone, "Expected the Aether head joint");
const meshes = [];
scene.traverse((m) => {
  if (m.isMesh) meshes.push(m);
});
assert(
  meshes.filter((m) => /^Embun2[56]_Hair$/.test(m.name)).length === 1,
  "Expected a single Embun hair mesh",
);

const mixer = new T.AnimationMixer(scene);
const origin = new T.Vector3(0, 18.55 - 16.70474243, 0.23 - 0.1452865);
const step = flag ? 1 : 3;
const tests = [];
for (let a = step * 0.5; a < 360; a += step) {
  const rear = a > 90 && a < 270;
  for (let b = rear ? -42 + step * 0.5 : -21 + step * 0.5; b < 90; b += step) {
    const yaw = T.MathUtils.degToRad(a),
      pitch = T.MathUtils.degToRad(b);
    const d = new T.Vector3(
      Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch),
      Math.cos(yaw) * Math.cos(pitch),
    );
    tests.push([new T.Ray(origin, d), a, b]);
  }
}
assert.equal(tests.length, 4860 * (3 / step) ** 2);

function headVolume() {
  const worldToHead = head.matrixWorld.clone().invert();
  const positions = [],
    indices = [];
  const point = new T.Vector3();
  for (const m of meshes) {
    const bindToHead = worldToHead.clone().multiply(m.matrixWorld);
    const start = positions.length / 3;
    for (let i = 0; i < m.geometry.attributes.position.count; i++) {
      m.getVertexPosition(i, point).applyMatrix4(bindToHead);
      positions.push(point.x, point.y, point.z);
    }
    const id = m.geometry.index.array;
    for (let i = 0; i < id.length; i += 3) {
      const a = start + id[i],
        b = start + id[i + 1],
        c = start + id[i + 2];
      if (Math.max(positions[3 * a + 1], positions[3 * b + 1], positions[3 * c + 1]) > 0.5)
        indices.push(a, b, c);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  return new MeshBVH(geometry);
}
for (const [name, fraction] of [
  ["Idle", 0.1],
  ["Run", 0.3],
  ["Jump", 0.4],
  ["RideDrive", 0.5],
  ["RideBike", 0.3],
  ["RideMount", 0.65],
]) {
  const clip = animations.find((clip) => clip.name === name);
  assert(clip, "Missing " + name);
  mixer.stopAllAction();
  mixer.clipAction(clip).play();
  mixer.setTime(clip.duration * fraction);
  scene.updateMatrixWorld(true);
  const surface = headVolume();
  const misses = [];
  for (const [ray, yaw, pitch] of tests) {
    if (!surface.raycastFirst(ray, T.DoubleSide, 0, 2.25)) misses.push([yaw, pitch]);
  }
  console.log(name, tests.length, misses.length, JSON.stringify(misses.slice(0, 8)));
  if (misses.length) process.exitCode = 1;
}
