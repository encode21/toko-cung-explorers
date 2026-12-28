import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import * as T from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import {
  createJumpClips,
  isHandFreeJump,
  jumpWithCarryPose,
} from "../src/game/avatar/jump-clips.ts";

for (const model of ["chibi-v4", "base-avatar-v2"]) {
  test(model + ": jumping with a trophy keeps both hands in the carrying pose", async () => {
    const bytes = await readFile(
      new URL("../public/assets/characters/" + model + ".glb", import.meta.url),
    );
    const asset = await new GLTFLoader()
      .setMeshoptDecoder(MeshoptDecoder)
      .parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), "");
    const mixer = new T.AnimationMixer(asset.scene);
    const clips =
      model === "chibi-v4" ? asset.animations : [...asset.animations, ...createJumpClips()];
    const actions = new Map(clips.map((clip) => [clip.name, mixer.clipAction(clip)]));
    const rig = { mixer, actions };
    const grip = (actions.get("CarryIdle") ?? actions.get("CarryBox")).getClip();
    for (const name of ["JumpAnticipation", "Jump", "JumpFall", "JumpLand"]) {
      assert.equal(isHandFreeJump(name), true);
      assert.equal(
        jumpWithCarryPose(rig, name, () => false),
        undefined,
      );
      const jump = actions.get(name).getClip();
      const held = jumpWithCarryPose(rig, name, () => true);
      assert.equal(
        held,
        jumpWithCarryPose(rig, name, () => true),
      );
      assert.equal(held.getClip().duration, jump.duration);
      assert.equal(held.getClip().name, jump.name);
      for (const side of ["Left", "Right"]) {
        const arm = side + (model === "chibi-v4" ? "Arm" : "UpperArm") + ".quaternion";
        const knee = side + (model === "chibi-v4" ? "Knee" : "LowerLeg") + ".quaternion";
        const get = (clip, key) => clip.tracks.find((track) => track.name === key);
        assert.ok(get(grip, arm) && get(jump, knee));
        assert.equal(get(held.getClip(), arm), get(grip, arm));
        assert.equal(get(held.getClip(), knee), get(jump, knee));
        assert.notEqual(get(jump, arm), get(held.getClip(), arm));
      }
    }
    for (const name of ["Parachute", "Swim", "RideDrive"]) {
      assert.equal(isHandFreeJump(name), false);
      assert.equal(
        jumpWithCarryPose(rig, name, () => true),
        undefined,
      );
    }
    mixer.uncacheRoot(asset.scene);
  });
}
