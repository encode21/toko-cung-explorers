import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { AnimationMixer, Group, MeshBasicMaterial, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { aetherAssetUrl, dyeIlluga } from "../src/game/avatar/aether-hair.ts";
import { createAetherCombat } from "../src/game/avatar/aether-combat.ts";
import { readParachuteGrip } from "../src/game/avatar/hand-grip.ts";
import { braceArm, swordHand, shieldHand } from "../src/game/arena/two-hands.ts";
import { dungeonStride } from "../src/game/arena/dungeon-motion.ts";
import { roleMotion } from "../src/game/arena/role-motion.ts";

async function character(hair) {
  const file = await readFile(new URL("../public" + aetherAssetUrl(hair), import.meta.url));
  const { scene, animations } = await new GLTFLoader()
    .register(() => ({ name: "SkipImages", loadMaterial: async () => new MeshBasicMaterial() }))
    .parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength), "");
  // World prop sockets must not be mistaken for the underlying Mixamo hand.
  for (const side of ["Left", "Right"]) {
    const socket = new Group();
    socket.name = side + "Hand";
    scene.getObjectByName("AetherGrip" + side[0]).add(socket);
  }
  const clips = new Map(animations.map((clip) => [clip.name, clip]));
  const combat = createAetherCombat(scene, clips);
  const mixer = new AnimationMixer(scene);
  mixer.clipAction(clips.get("Run")).play();
  const actor = new Group();
  actor.rotation.y = 1.75;
  actor.position.set(16, -2, 28);
  const body = new Group();
  actor.add(body);
  body.add(scene);
  const point = (name) =>
    body.worldToLocal(scene.getObjectByName(name).getWorldPosition(new Vector3()));
  return { combat, mixer, body, scene, point };
}

const close = (a, b) => assert.ok(a.distanceTo(b) < 1e-5, `${a.toArray()} != ${b.toArray()}`);

function testAether(title, check) {
  for (const style of ["short", "salon-illuga"])
    test(title + " (" + style + ")", async () => check(await character(style)));
}

testAether("FPS grips stay at both Aether palms through crouch and reload", (actor) => {
  const { combat, mixer, body, scene, point } = actor;
  for (const amount of [0, 0.25, 0.75, 1, 0.45, 0]) {
    mixer.update(0.04);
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
          ),
        );
        braceArm(rig, side, body, target);
        const grip = new Vector3();
        assert.ok(readParachuteGrip(rig, side, body, grip));
        close(grip, target);
        expected.set(hand, target);
      }
    }, amount);
    for (const [hand, target] of expected) close(point("AetherGrip" + hand), target);
    combat.restore();
    for (const [bone, p, q] of original) {
      assert.ok(bone.position.equals(p) && bone.quaternion.equals(q), bone.name);
    }
  }
});

testAether("all five Kaldera roles keep weapons attached during melee", (actor) => {
  const { combat, mixer, body, point } = actor;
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
      mixer.update(1 / 30);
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
      close(point("AetherGripR"), handle(blade, 0.075));
      if (offhand) close(point("AetherGripL"), handle(offhand, dual ? 0.075 : 0));
      close(point("mixamorigRightFoot_062"), point("LeftFoot"));
      close(point("mixamorigLeftFoot_058"), point("RightFoot"));
    }
    combat.restore();
  }
});

test("Illuga dyes stay local to the wearer and restore the shared unlit material", async () => {
  const { scene } = await character("salon-illuga");
  const hair = scene.getObjectByName("Illuga_Hair");
  const original = hair.material;
  const other = hair.clone();
  for (const color of [undefined, "#a6a3a4", "#A6A3A4", "invalid"]) {
    assert.equal(dyeIlluga(scene, color), undefined);
    assert.equal(hair.material, original);
  }
  const undo = dyeIlluga(scene, "#4a2f22");
  assert.notEqual(hair.material, original);
  assert.ok(!hair.material.color.equals(original.color));
  assert.equal(other.material, original);
  undo();
  assert.equal(hair.material, original);

  const reset = dyeIlluga(scene, "#21233F");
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
