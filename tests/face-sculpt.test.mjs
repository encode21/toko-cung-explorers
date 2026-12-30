import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Box3, Matrix4, Vector3 } from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { EXPLORER_URL, createExplorerRig } from "../src/game/avatar/explorer-rig.ts";
import { DEFAULT_EXPLORER } from "../src/identity/explorer.ts";
import { wardrobeIdle } from "../src/game/avatar/wardrobe-idle.ts";

const data = await readFile(new URL("../public" + EXPLORER_URL, import.meta.url));
const source = await new GLTFLoader()
  .setMeshoptDecoder(MeshoptDecoder)
  .parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength), "");

function face(t) {
  const rig = createExplorerRig(source.scene, source.animations);
  t.after(() => rig.dispose());
  rig.apply({ ...DEFAULT_EXPLORER, headwear: "none" });
  const head = rig.scene.getObjectByName("Head");
  function bounds(name) {
    head.updateWorldMatrix(true, true);
    const part = head.getObjectByName(name);
    const space = new Matrix4().copy(head.matrixWorld).invert().multiply(part.matrixWorld);
    const p = new Vector3(),
      box = new Box3();
    for (let i = 0; i < part.geometry.attributes.position.count; i++) {
      part.getVertexPosition(i, p).applyMatrix4(space);
      box.expandByPoint(p);
    }
    return box;
  }
  return { rig, head, bounds };
}

test("the exported head has rounded eye openings, readable profiles and a short chin", (t) => {
  const { bounds } = face(t);
  const center = bounds("Iris_1").getCenter(new Vector3());
  const d = center.x - bounds("Iris_-1").getCenter(new Vector3()).x;
  assert(d > 0.25 && d < 0.265);
  for (const side of [-1, 1]) {
    const eye = bounds("Head_eyes_" + side).getSize(new Vector3());
    assert(eye.x / eye.y > 1.03 && eye.x / eye.y < 1.16);
    assert(eye.z / d > 0.31, "the near eye wraps around the cheek in profile");
  }
  const chin = bounds("Head_skin").min.y;
  const smile = bounds("Head_V3_Smile").getCenter(new Vector3()).y;
  assert((center.y - smile) / d > 0.46 && (center.y - smile) / d < 0.57);
  assert((center.y - chin) / d > 0.91 && (center.y - chin) / d < 1.02);
});

test("both idle clips close every eye design independently without squashing the eye group", (t) => {
  const { rig, head, bounds } = face(t);
  const other = face(t);
  const lids = head.getObjectByName("Eyelids");
  const idle = rig.actions.get("Idle").getClip();
  const baseline = other.bounds("Iris_1");
  for (const clip of [idle, wardrobeIdle(idle, rig.scene)]) {
    rig.mixer.stopAllAction();
    rig.mixer.clipAction(clip).reset().play();
    const keys = clip.tracks.find((t) => t.name === "Iris_1.morphTargetInfluences");
    let count = 0;
    lids.traverse((o) => {
      if (!o.isMesh) return;
      assert.deepEqual(o.morphTargetDictionary, { halfBlink: 0, blink: 1 });
      count++;
    });
    assert.equal(count, 9);
    for (const [i, weight] of [
      [0, [0, 0]],
      [2, [1, 0]],
      [3, [0, 1]],
      [6, [0, 0]],
    ]) {
      rig.mixer.setTime(keys.times[i]);
      assert.equal(lids.scale.x, 1);
      assert.equal(lids.scale.y, 1);
      lids.traverse((o) => {
        if (o.isMesh) assert.deepEqual(o.morphTargetInfluences, weight);
      });
      if (i === 3) {
        for (const name of [
          "Head_eyes_1",
          "face-forest-eyes",
          "face-oasis-eyes",
          "face-gloomy-eyes",
        ]) {
          assert(bounds(name).getSize(new Vector3()).y < 0.04, name);
        }
      }
      assert(other.bounds("Iris_1").equals(baseline));
    }
  }
});

test("an appearance change during a blink preserves the animated eye weights", (t) => {
  const { rig, head } = face(t);
  const idle = rig.actions.get("Idle");
  idle.play();
  rig.mixer.setTime(1.77);
  const iris = head.getObjectByName("Iris_1");
  const before = [...iris.morphTargetInfluences];
  assert.equal(before[1], 1);
  for (const hair of ["salon-visor", "buzz", "hijab", "short"]) {
    rig.apply(
      { ...DEFAULT_EXPLORER, age: "child", headwear: hair === "buzz" ? "beanie" : "none" },
      false,
      { hair, expression: "smile" },
    );
    rig.updateHair(0, 0, "LOW");
    assert.deepEqual(iris.morphTargetInfluences, before);
  }
  rig.mixer.setTime(1.9);
  assert.deepEqual(iris.morphTargetInfluences, [0, 0]);
});
