import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { sharedAssetUrl } from "../src/game/avatar/aether-hair.ts";
import { bindTrialRod, trialCarryJump } from "../src/game/avatar/trial-carry.ts";
import { trialJump } from "../src/game/avatar/trial-stride.ts";
import { trialScale } from "../src/game/avatar/trial-proportions.ts";
import { readParachuteGrip } from "../src/game/avatar/hand-grip.ts";
import { createCartonGrip } from "../src/game/avatar/carton-grip.ts";
import { createRodGrip } from "../src/game/fishing/rod-grip.ts";
import { visibleRod } from "../src/game/fishing/display.ts";
import { setLocalNetAnim, getLocalParcel } from "../src/net/local-pose.ts";

const phases = ["JumpAnticipation", "Jump", "JumpFall", "JumpLand"];

for (const id of ["aether", "oguri"]) {
  test(
    id + " keeps both hands under a parcel or fish during jumps, and one hand on a rod",
    async () => {
      const bytes = await readFile(new URL("../public" + sharedAssetUrl(id), import.meta.url));
      const loader = new GLTFLoader().register(() => ({
        name: "NoMaps",
        loadMaterial: async () => new T.MeshBasicMaterial(),
      }));
      const { scene, animations } = await loader.parseAsync(
        bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
        "",
      );
      const get = (name) => animations.find((c) => c.name === name);
      const rig = new T.Group(),
        actor = new T.Group(),
        carton = new T.Group(),
        pole = new T.Group(),
        reel = new T.Group();
      rig.add(scene);
      actor.add(rig, carton, pole);
      pole.add(reel);
      for (const side of ["Left", "Right"]) {
        const hand = new T.Group();
        hand.name = side + "Hand";
        hand.position.set(0, 0.04, -0.007);
        const key =
          id === "aether"
            ? "AetherGrip" + side[0]
            : side === "Left"
              ? "Hand_Attach_L_0312"
              : "Hand_Attach_R_0349";
        scene.getObjectByName(key).add(hand);
      }
      bindTrialRod(scene, get("CarryIdle"));
      const mixer = new T.AnimationMixer(scene),
        box = createCartonGrip(),
        rod = createRodGrip();
      const left = new T.Vector3(),
        right = new T.Vector3();
      const arm = id === "oguri" ? "Arm_R_0345" : "mixamorigRightArm_033";
      const active = scene.getObjectByName(arm);
      const free = scene.getObjectByName(id === "oguri" ? "Arm_L_0308" : "mixamorigLeftArm_09");
      for (const phase of phases)
        for (const lead of [-1, 0, 1]) {
          actor.rotation.y = 0;
          scene.scale.setScalar(1);
          const jump = trialJump(scene, id, get(phase), lead);
          const held = trialCarryJump(jump, get("CarryIdle"));
          assert.equal(held, trialCarryJump(jump, get("CarryIdle")));
          assert.equal(held.name, jump.name);
          assert.equal(held.duration, jump.duration);
          const track = (clip, key) => clip.tracks.find((t) => t.name === key + ".quaternion");
          assert.equal(track(held, arm), track(get("CarryIdle"), arm));
          const knee = id === "oguri" ? "Knee_L_028" : "mixamorigLeftLeg_057";
          assert.equal(track(held, knee), track(jump, knee));
          for (const age of ["adult", "child"]) {
            scene.scale.setScalar(trialScale(id, { age }));
            actor.rotation.y = age === "adult" ? -1.28 : 2.18;
            for (const clip of [held, jump]) {
              mixer.stopAllAction();
              mixer.clipAction(clip).setLoop(T.LoopOnce, 1).play().clampWhenFinished = true;
              for (let i = 0; i < 8; i++) {
                mixer.setTime((clip.duration * i) / 8);
                if (clip === held) {
                  assert.ok(box(carton), phase + " carton remains visible");
                  assert.ok(readParachuteGrip(rig, "Left", actor, left));
                  assert.ok(readParachuteGrip(rig, "Right", actor, right));
                  assert.ok(Math.min(left.z, right.z) > 0.15);
                  assert.ok(left.lerp(right, 0.5).distanceTo(carton.position) < 0.09);
                } else {
                  const before = active.quaternion.clone(),
                    other = free.quaternion.clone();
                  assert.ok(rod.carry(rig, actor, pole, reel));
                  assert.ok(readParachuteGrip(rig, "Right", actor, right));
                  assert.ok(right.distanceTo(pole.position) < 1e-5 && right.z > 0.12);
                  const shoulder = actor.worldToLocal(active.getWorldPosition(new T.Vector3()));
                  const tip = new T.Vector3(0, 2.46, 0)
                    .applyQuaternion(pole.quaternion)
                    .add(pole.position);
                  const above = right.clone().lerp(tip, (shoulder.z - right.z) / (tip.z - right.z));
                  assert.ok(above.y > shoulder.y && above.y < shoulder.y + 0.14);
                  assert.ok(Math.abs(above.x) > Math.abs(shoulder.x) - 0.01);
                  assert.ok(tip.z < -1.65);
                  assert.ok(free.quaternion.equals(other));
                  rod.restore();
                  assert.ok(active.quaternion.equals(before));
                }
              }
            }
          }
          mixer.stopAllAction();
        }
    },
  );
}
test("parcel and rod state clear between actions and parachutes require empty hands", () => {
  const rod = { mode: "carry", rodId: "bamboo" };
  for (const phase of phases) {
    setLocalNetAnim(phase, null, null, undefined, true);
    assert.equal(getLocalParcel(), true);
    assert.equal(visibleRod(rod, phase), rod);
    assert.equal(visibleRod({ ...rod, mode: "cast" }, phase), null);
  }
  setLocalNetAnim("Parachute");
  assert.equal(getLocalParcel(), false);
  assert.equal(visibleRod(rod, "Parachute"), null);
});
