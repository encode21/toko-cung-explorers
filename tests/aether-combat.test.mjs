import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { AnimationMixer, Group, MeshBasicMaterial, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { sharedAssetUrl, dyeFittedHair } from "../src/game/avatar/aether-hair.ts";
import { createTrialProportions, trialScale } from "../src/game/avatar/trial-proportions.ts";
import { createAetherCombat } from "../src/game/avatar/aether-combat.ts";
import { readParachuteGrip } from "../src/game/avatar/hand-grip.ts";
import { braceArm, swordHand, shieldHand } from "../src/game/arena/two-hands.ts";
import { dungeonStride } from "../src/game/arena/dungeon-motion.ts";
import { roleMotion } from "../src/game/arena/role-motion.ts";

async function character(hair, id, age = "adult", build = "regular") {
  const oguri = id === "oguri";
  const look = { age, build };
  const scale = trialScale(id, look);
  const path = sharedAssetUrl(id, hair);
  const file = await readFile(new URL("../public" + path, import.meta.url));
  const { scene, animations } = await new GLTFLoader()
    .register(() => ({ name: "SkipImages", loadMaterial: async () => new MeshBasicMaterial() }))
    .parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength), "");
  const grips = oguri
    ? { R: "Hand_Attach_R_0349", L: "Hand_Attach_L_0312" }
    : { R: "AetherGripR", L: "AetherGripL" };
  const feet = oguri
    ? { R: "Ankle_R_045", L: "Ankle_L_029" }
    : { R: "mixamorigRightFoot_062", L: "mixamorigLeftFoot_058" };
  // World prop sockets must not be mistaken for the rig's original hand.
  for (const side of ["Left", "Right"]) {
    const socket = new Group();
    socket.name = side + "Hand";
    scene.getObjectByName(grips[side[0]]).add(socket);
  }
  const clips = new Map(animations.map((clip) => [clip.name, clip]));
  const combat = createAetherCombat(scene, clips);
  const proportions = createTrialProportions(scene, id);
  const mixer = new AnimationMixer(scene);
  mixer.clipAction(clips.get("Run")).play();
  const actor = new Group();
  actor.rotation.y = 1.75;
  actor.position.set(16, -2, 28);
  const body = new Group();
  actor.add(body);
  body.add(scene);
  scene.scale.setScalar(scale);
  const point = (name) =>
    body.worldToLocal(scene.getObjectByName(name).getWorldPosition(new Vector3()));
  return {
    combat,
    advance(dt) {
      proportions.restore();
      mixer.update(dt);
      proportions.apply(look, "Run");
    },
    body,
    scene,
    point,
    scale,
    grip: (hand) => point(grips[hand]),
    ankle: (hand) => point(feet[hand]),
  };
}

const close = (a, b) => assert.ok(a.distanceTo(b) < 1e-5, `${a.toArray()} != ${b.toArray()}`);

function testCombat(title, check) {
  for (const [model, age, build, hair] of [
    ["aether", "adult", "regular", "short"],
    ["aether", "child", "slim", "short"],
    ["aether", "adult", "regular", "salon-aether-short"],
    ["aether", "child", "slim", "salon-aether-short"],
    ["aether", "adult", "regular", "salon-illuga"],
    ["aether", "child", "heavy", "salon-illuga"],
    ["oguri", "adult", "muscular", "short"],
    ["oguri", "child", "slim", "short"],
    ["oguri", "adult", "regular", "salon-aether-short"],
    ["oguri", "child", "slim", "salon-aether-short"],
    ["oguri", "adult", "regular", "salon-illuga"],
    ["oguri", "child", "heavy", "salon-illuga"],
  ])
    test([title, model, age, build, hair].join(" · "), async () =>
      check(await character(hair, model, age, build)),
    );
}

testCombat("FPS grips stay at both palms through crouch and reload", (actor) => {
  const { combat, advance, body, scene, point, scale } = actor;
  for (const amount of [0, 0.25, 0.75, 1, 0.45, 0]) {
    advance(0.04);
    const original = [];
    scene.traverse((o) => {
      if (o.isBone) original.push([o, o.position.clone(), o.quaternion.clone()]);
    });
    const expected = new Map();
    combat.apply((rig) => {
      for (const [side, hand] of [
        [swordHand, "R"],
        [shieldHand, "L"],
      ]) {
        const target = point(side + "Arm").add(
          new Vector3(
            hand === "R" ? 0.1 : -0.12,
            -0.12 - amount * 0.07,
            hand === "R" ? 0.23 : 0.34,
          ).multiplyScalar(scale),
        );
        braceArm(rig, side, body, target);
        const grip = new Vector3();
        assert.ok(readParachuteGrip(rig, side, body, grip));
        close(grip, target);
        expected.set(hand, target);
      }
    }, amount);
    for (const [hand, target] of expected) close(actor.grip(hand), target);
    combat.restore();
    for (const [bone, p, q] of original) {
      assert.ok(bone.position.equals(p) && bone.quaternion.equals(q), bone.name);
    }
  }
});

testCombat("all five Kaldera roles keep weapons attached during melee", (actor) => {
  const { combat, advance, body, point } = actor;
  const blade = new Group(),
    other = new Group();
  body.add(blade, other);
  body.scale.y = 0.91;
  for (const role of ["Fighter", "Tanker", "Assassin", "Mage", "Support"]) {
    const dual = role === "Assassin";
    const offhand = dual || role === "Tanker" ? other : null;
    let stride;
    for (let frame = 0; frame <= 12; frame++) {
      const t = frame / 12;
      const motion = role === "Fighter" ? undefined : roleMotion(role, "cut", t, t, 0, 0, 0, 0.5);
      body.rotation.set(0.2, 0.75 * t, 0.12);
      stride?.restore();
      combat.restore();
      advance(1 / 30);
      combat.apply((rig) => {
        stride ??= dungeonStride(rig);
        stride.apply(body.quaternion, new Vector3(2, 0, 5), 0.14, t, 0, motion);
        stride.wield(
          body,
          blade,
          "cut",
          t,
          false,
          0,
          0,
          0,
          1 / 30,
          offhand,
          dual,
          role === "Fighter" || role === "Tanker",
          motion,
        );
      });
      const handle = (o, y) => body.worldToLocal(o.localToWorld(new Vector3(0, y, 0)));
      close(actor.grip("R"), handle(blade, 0.075));
      if (offhand) close(actor.grip("L"), handle(offhand, dual ? 0.075 : 0));
      close(actor.ankle("R"), point("LeftFoot"));
      close(actor.ankle("L"), point("RightFoot"));
    }
    combat.restore();
  }
});

for (const id of ["aether", "oguri"])
  for (const [style, mesh, base] of [
    ["salon-illuga", "Illuga_Hair", "#a6a3a4"],
    ["salon-aether-short", "AetherShort_Hair", "#f6dca4"],
  ])
    test(`${style} dyes stay local to the wearer and restore the shared unlit material · ${id}`, async () => {
      const { scene } = await character(style, id);
      const hair = scene.getObjectByName(mesh);
      const original = hair.material;
      const other = hair.clone();
      for (const color of [undefined, base, base.toUpperCase(), "invalid"]) {
        assert.equal(dyeFittedHair(scene, style, color), undefined);
        assert.equal(hair.material, original);
      }
      const undo = dyeFittedHair(scene, style, "#4a2f22");
      assert.notEqual(hair.material, original);
      assert.ok(!hair.material.color.equals(original.color));
      assert.equal(other.material, original);
      undo();
      assert.equal(hair.material, original);

      const reset = dyeFittedHair(scene, style, "#21233F");
      const shader = {
        uniforms: {},
        vertexShader: "#include <begin_vertex>",
        fragmentShader: "#include <map_fragment>",
      };
      hair.material.onBeforeCompile(shader);
      assert.match(shader.vertexShader, /vHairDepth/);
      assert.match(shader.fragmentShader, /mix\(hairRoot, hairTip/);
      assert.ok(shader.uniforms.hairTip.value.b > shader.uniforms.hairRoot.value.b);
      reset();
      assert.equal(hair.material, original);
    });
