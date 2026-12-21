import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { createExplorerRig } from "../src/game/avatar/explorer-rig.ts";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { createDrinkCup, updateDrinkCup } from "../src/game/avatar/drink-cup.ts";
import { explorerClips } from "../src/game/avatar/explorer-clips.ts";
import { FOOD_POSES, mealClip } from "../src/game/avatar/meal.ts";
import { withSeatedDrink, createSocialClips } from "../src/game/avatar/social-clips.ts";
import { createDanceClips } from "../src/game/club/dance-clips.ts";
const bytes = await readFile(
  new URL("../public/assets/characters/toko-cung-explorer.glb", import.meta.url),
);
const asset = await new GLTFLoader().parseAsync(
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  "",
);
test("wave reaches above the shoulder, has wrist articulation and returns to a neutral pose", () => {
  const rig = createExplorerRig(asset.scene, createSocialClips(true));
  const action = rig.actions.get("Wave").setLoop(T.LoopOnce, 1);
  action.clampWhenFinished = true;
  action.play();
  rig.mixer.setTime(1.2);
  rig.scene.updateMatrixWorld(true);
  const palm = rig.scene.getObjectByName("RightWrist").getWorldPosition(new T.Vector3());
  const shoulder = rig.scene.getObjectByName("RightArm").getWorldPosition(new T.Vector3());
  assert(palm.y > shoulder.y + 0.15);
  assert(palm.x > shoulder.x + 0.2, "raised hand stays outside torso");
  assert(createSocialClips(true)[0].tracks.some((t) => t.name === "RightWrist.quaternion"));
  rig.mixer.setTime(2.4);
  for (const name of ["RightArm", "RightElbow", "RightWrist"])
    assert(rig.scene.getObjectByName(name).quaternion.angleTo(new T.Quaternion()) < 0.001);
  rig.dispose();
});
test("sip carries an attached cup toward the face without translating the player root", () => {
  const rig = createExplorerRig(asset.scene, createSocialClips(true));
  rig.actions.get("Drink").play();
  rig.mixer.setTime(1.4);
  rig.scene.updateMatrixWorld(true);
  const cup = rig.scene.getObjectByName("DrinkCup");
  assert.equal(cup.parent.name, "RightWrist");
  const position = cup.getWorldPosition(new T.Vector3());
  assert(position.y > 1.5 && position.y < 2.1);
  assert(position.z > 0.2);
  assert.deepEqual(rig.scene.position.toArray(), [0, 0, 0]);
  rig.dispose();
});
test("all eight dance loops have continuous seams, bounded joint velocity and reusable clips", () => {
  for (const explorer of [false, true]) {
    const clips = createDanceClips(explorer);
    assert.equal(clips, createDanceClips(explorer), "clips are shared across players");
    assert.equal(clips.length, 8);
    for (const clip of clips)
      for (const track of clip.tracks) {
        // The base rig resets its root orientation after transitioning from a seated pose.
        if (track.name.startsWith("Root.")) {
          assert.equal(track.name, "Root.quaternion");
          for (let i = 0; i < track.values.length; i += 4)
            assert.deepEqual(Array.from(track.values.slice(i, i + 4)), [0, 0, 0, 1]);
        }
        const size = track.getValueSize();
        const first = Array.from(track.values.slice(0, size));
        const last = Array.from(track.values.slice(-size));
        first.forEach((v, i) =>
          assert(Math.abs(v - last[i]) < 0.00001, clip.name + " seamless loop"),
        );
        if (size === 4) {
          for (let i = 4; i < track.values.length; i += 4) {
            const a = new T.Quaternion().fromArray(track.values, i - 4);
            const b = new T.Quaternion().fromArray(track.values, i);
            assert(a.angleTo(b) < 0.15, clip.name + " bounded per-frame motion");
          }
        }
      }
  }
});

for (const model of ["chibi-v4", "base-avatar-v2"]) {
  test(model + " keeps the seated root and legs while raising and lowering the drink", async () => {
    const bytes = await readFile(
      new URL("../public/assets/characters/" + model + ".glb", import.meta.url),
    );
    const { animations, scene } = await new GLTFLoader()
      .setMeshoptDecoder(MeshoptDecoder)
      .parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), "");
    const explorer = model === "chibi-v4";
    const sit = animations.find((c) => c.name === "Sit");
    const drink = explorer ? animations.find((c) => c.name === "Drink") : createSocialClips()[1];
    const [, , sip] = withSeatedDrink([sit, drink]);
    assert.equal(sip.name, "SitDrink");
    assert.equal(sip.tracks.length, new Set(sip.tracks.map((t) => t.name)).size);
    for (const track of sit.tracks) {
      if (/Leg|Knee|Hips|Body|Root|position/.test(track.name))
        assert.ok(sip.tracks.includes(track), track.name);
    }
    const cup = createDrinkCup(explorer);
    scene.getObjectByName(explorer ? "RightWrist" : "LeftHand").add(cup);
    const mixer = new T.AnimationMixer(scene);
    mixer.clipAction(sip).play();
    const sample = (time) => {
      mixer.setTime(time);
      updateDrinkCup(cup, scene, sip.name, time, explorer);
      return cup.getWorldPosition(new T.Vector3());
    };
    const low = sample(0);
    assert.equal(cup.visible, false);
    const raised = sample(1.5);
    assert.ok(cup.visible && raised.y > low.y + 0.3);
    assert.ok(
      new T.Vector3(0, 1, 0).applyQuaternion(cup.getWorldQuaternion(new T.Quaternion())).y > 0.9,
    );
    assert.ok(sample(3.15).y < raised.y - 0.3);
    assert.equal(cup.visible, false);
    assert.deepEqual(scene.position.toArray(), [0, 0, 0]);
  });
}

for (const model of ["chibi-v4", "base-avatar-v2"]) {
  test(
    model + " brings each food to the lips standing and seated without a coffee mug",
    async () => {
      const bytes = await readFile(
        new URL("../public/assets/characters/" + model + ".glb", import.meta.url),
      );
      const { animations, scene } = await new GLTFLoader()
        .setMeshoptDecoder(MeshoptDecoder)
        .parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), "");
      const explorer = model === "chibi-v4";
      const clips = withSeatedDrink(
        explorer
          ? explorerClips(animations, [])
          : [animations.find((c) => c.name === "Sit"), ...createSocialClips()],
      );
      const mixer = new T.AnimationMixer(scene);
      const held = createDrinkCup(explorer);
      const glass = held.geometry;
      const mouth = scene.getObjectByName(explorer ? "Head_V3_Smile" : "TalkMouth");
      scene.getObjectByName(explorer ? "RightWrist" : "LeftHand").add(held);
      const dishes = new Set();
      for (const prefix of ["", "Sit"]) {
        mixer.stopAllAction();
        const clip = clips.find((c) => c.name === mealClip(prefix + "EatSatay"));
        mixer.clipAction(clip).play();
        mixer.setTime(0.88);
        scene.updateMatrixWorld(true);
        const lips = new T.Box3().setFromObject(mouth, true).getCenter(new T.Vector3());
        for (const pose of FOOD_POSES) {
          updateDrinkCup(held, scene, prefix + pose, 0.88, explorer);
          assert(held.visible);
          assert.notEqual(held.geometry, glass);
          dishes.add(held.geometry);
          const tip = held.localToWorld(new T.Vector3(0, 0.235, 0));
          assert(tip.distanceTo(lips) < 0.055, prefix + pose);
        }
        updateDrinkCup(held, scene, "Idle", 0, explorer);
        assert.equal(held.visible, false);
      }
      assert.equal(dishes.size, FOOD_POSES.length);
    },
  );
}
