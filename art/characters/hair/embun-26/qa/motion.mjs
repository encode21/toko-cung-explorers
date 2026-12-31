// Sample each clip at two cadences. Vertices on the inner fringe must move
// exactly with the head. This is a playback test, not a frame-rate benchmark.
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
const [path, cage] = process.argv.slice(2);
const raw = readFileSync(path),
  tags = JSON.parse(readFileSync(cage)).regions;
const { scene, animations } = await new GLTFLoader()
  .register(() => ({
    name: "QA",
    loadMaterial: async () => new T.MeshBasicMaterial(),
  }))
  .parseAsync(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength), "");
const mesh = scene.getObjectByName("Embun26_Hair"),
  mixer = new T.AnimationMixer(scene);
const skeleton = mesh.skeleton,
  head = skeleton.bones.findIndex((b) => b.name === "mixamorigHead_06");
const a = mesh.geometry.attributes;
assert.equal(tags.length, a.position.count);
const fringe = [],
  tips = [];
for (let i = 0; i < tags.length; i++) {
  const [kind, k, t] = tags[i];
  if (kind === "fold" || (kind === "inside" && Math.abs(k) <= 12)) {
    fringe.push(i);
    assert(a.skinIndex.getX(i) === head && a.skinWeight.getX(i) === 1);
  } else if ((kind === "end" || kind === "accent" || kind === "sideTurn") && t === 1) tips.push(i);
}
assert(fringe.length && tips.length);
const pin = new T.Matrix4(),
  v = new T.Vector3(),
  w = new T.Vector3();
let total = 0,
  drift = 0,
  maxDiff = 0;
const stats = [];
for (const clip of animations) {
  let result = [];
  for (const hz of [30, 60]) {
    const action = mixer.clipAction(clip).reset().setLoop(T.LoopOnce, 1);
    action.clampWhenFinished = true;
    action.play();
    let samples = 0;
    for (let j = 0; j <= Math.floor(clip.duration * hz); j++) {
      action.time = j / hz;
      mixer.update(0);
      scene.updateMatrixWorld(true);
      pin.multiplyMatrices(skeleton.bones[head].matrixWorld, skeleton.boneInverses[head]);
      let current = [];
      for (const i of fringe) {
        mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
        w.fromBufferAttribute(a.position, i).applyMatrix4(pin);
        drift = Math.max(drift, v.distanceTo(w));
      }
      for (const i of tips) {
        mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
        assert(Number.isFinite(v.lengthSq()));
        current.push(v.x, v.y, v.z);
      }
      if (hz === 30) result.push(current);
      else if (j % 2 === 0)
        for (let k = 0; k < current.length; k++)
          maxDiff = Math.max(maxDiff, Math.abs(current[k] - result[j / 2][k]));
      samples++;
      total++;
    }
    stats.push({ clip: clip.name, hz, samples });
    action.stop();
  }
}
assert(animations.length === 52 && drift < 1e-6 && maxDiff < 1e-6);
console.log(
  JSON.stringify(
    {
      clips: animations.length,
      frames: total,
      foreheadVertices: fringe.length,
      tipVertices: tips.length,
      rootMaxDrift: drift,
      tipMaxDiffAtSameTime: maxDiff,
      stats,
    },
    null,
    2,
  ),
);
