import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import * as T from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import {
  createExplorerRig,
  EXPLORER_SCALE,
  EXPLORER_URL,
} from "../src/game/avatar/explorer-rig.ts";
import { readParachuteGrip } from "../src/game/avatar/hand-grip.ts";
import { createRodGrip } from "../src/game/fishing/rod-grip.ts";
import { castFloat, rodGeometry, stringLine } from "../src/game/fishing/rod-model.ts";

for (const explorer of [true, false]) {
  const asset = explorer ? EXPLORER_URL : "/assets/characters/base-avatar-v2.glb";
  test("shoulder rod stays gripped through turns, gait changes and casts on " + asset, async () => {
    const bytes = await readFile(new URL("../public" + asset, import.meta.url));
    const glb = await new GLTFLoader()
      .setMeshoptDecoder(MeshoptDecoder)
      .parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), "");
    const rig = explorer ? createExplorerRig(glb.scene, glb.animations) : null;
    rig?.apply();
    const scene = rig?.scene ?? glb.scene;
    const mixer = rig?.mixer ?? new T.AnimationMixer(scene);
    const root = new T.Group(),
      space = new T.Group(),
      character = new T.Group(),
      pole = new T.Group(),
      reel = new T.Group();
    root.add(space, character);
    character.add(scene);
    space.add(pole);
    pole.add(reel);
    if (explorer) character.scale.setScalar(EXPLORER_SCALE);
    const grip = createRodGrip(),
      palm = new T.Vector3(),
      tip = new T.Vector3();
    const upper = scene.getObjectByName(explorer ? "RightArm" : "RightUpperArm");
    const free = scene.getObjectByName(explorer ? "LeftArm" : "LeftUpperArm");
    for (const gait of ["Idle", "Walk", "Run"]) {
      mixer.stopAllAction();
      const clip = glb.animations.find((c) => c.name === gait);
      mixer.clipAction(clip).play();
      for (let frame = 0; frame < 12; frame++) {
        root.position.set(-1547, 0.2, -61);
        root.rotation.y = (2 * Math.PI * frame) / 12;
        mixer.setTime((frame * clip.duration) / 12);
        rig?.updateProportions(gait);
        const before = upper.quaternion.clone(),
          other = free.quaternion.clone();
        assert.ok(grip.carry(character, space, pole, reel));
        assert.ok(free.quaternion.equals(other), "free arm keeps its walking cycle");
        assert.ok(readParachuteGrip(character, "Right", space, palm));
        assert.ok(palm.distanceTo(pole.position) < 1e-6);
        assert.ok(palm.z > 0.12, "grip in front of the body");
        tip.set(0, 2.46, 0).applyQuaternion(pole.quaternion).add(pole.position);
        assert.ok(
          tip.z < -1.7 && tip.y > palm.y + 0.28 && tip.y < palm.y + 1,
          "rod extends backwards, slightly uphill",
        );
        const shoulder = space.worldToLocal(upper.getWorldPosition(new T.Vector3()));
        const above = palm.clone().lerp(tip, (shoulder.z - palm.z) / (tip.z - palm.z));
        assert.ok(above.y > shoulder.y && above.y < shoulder.y + 0.14, "rests at shoulder height");
        assert.ok(Math.abs(above.x) > Math.abs(shoulder.x) - 0.01, "pole clears the neck");
        grip.restore();
        assert.ok(upper.quaternion.equals(before));
        grip.fish(character, space, pole, reel, 1.29, 0);
        assert.ok(readParachuteGrip(character, "Right", space, palm));
        assert.ok(palm.distanceTo(pole.position) < 1e-5, "remote cast stays in hand");
        grip.restore();
        assert.ok(upper.quaternion.equals(before) && free.quaternion.equals(other));
      }
    }
    rig?.dispose();
  });
}

test("line joins the animated tip to the float through flight and landing", () => {
  const hand = new T.Group(),
    tip = new T.Vector3(),
    end = new T.Vector3();
  hand.position.set(0.16, 1, 0.25);
  hand.rotation.x = 1.29;
  const line = new T.Line(
    new T.BufferGeometry().setAttribute(
      "position",
      new T.BufferAttribute(new Float32Array(16 * 3), 3),
    ),
  );
  for (const t of [0, 0.5, 1]) {
    castFloat(hand, tip, end, 7, -1.26, t, false);
    stringLine(line, tip, end, 0.15);
    const p = line.geometry.getAttribute("position");
    assert.ok(new T.Vector3().fromBufferAttribute(p, 0).distanceTo(tip) < 1e-5);
    assert.ok(new T.Vector3().fromBufferAttribute(p, p.count - 1).distanceTo(end) < 1e-5);
    if (t === 0.5) assert.ok(end.y > 1 && end.z > tip.z);
    if (t === 1) assert.ok(Math.abs(end.y + 1.26) < 1e-5 && end.z === 7);
  }
  line.geometry.dispose();
  line.material.dispose();
});

test("rod variants use batched colours for the same pole, reel and float", () => {
  for (const duck of [false, true]) {
    const parts = rodGeometry("#2362ca", "#16d8ec", duck);
    for (const part of Object.values(parts)) {
      assert.equal(part.getAttribute("color").count, part.getAttribute("position").count);
      assert.equal(part.groups.length, 0);
      part.dispose();
    }
  }
});
