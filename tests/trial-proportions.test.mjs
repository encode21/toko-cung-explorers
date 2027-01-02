import { strict as assert } from "node:assert";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { AnimationMixer, Box3, MeshBasicMaterial, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { createTrialProportions, trialScale } from "../src/game/avatar/trial-proportions.ts";
import { sharedAssetUrl } from "../src/game/avatar/aether-hair.ts";
import { EXPLORER_AGES, EXPLORER_BUILDS } from "../src/identity/explorer.ts";

async function load(id, hair) {
  const bytes = await readFile(new URL("../public" + sharedAssetUrl(id, hair), import.meta.url));
  return new GLTFLoader()
    .register(() => ({ name: "SkipImages", loadMaterial: async () => new MeshBasicMaterial() }))
    .parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), "");
}

function actor(asset, id, phase = "Idle") {
  const scene = clone(asset.scene);
  const shape = createTrialProportions(scene, id);
  const mixer = new AnimationMixer(scene);
  mixer.clipAction(asset.animations.find((clip) => clip.name === phase)).play();
  mixer.update(0.2);
  const oguri = id === "oguri";
  const body = scene.getObjectByName(oguri ? "Object_710" : "Object_7");
  const head = scene.getObjectByName(oguri ? "Head_0108" : "mixamorigHead_06");
  const arm = scene.getObjectByName(oguri ? "Arm_L_0308" : "mixamorigLeftArm_09");
  function fit(look) {
    shape.restore();
    scene.scale.setScalar(trialScale(id, look));
    shape.apply(look, phase);
    scene.updateMatrixWorld(true);
  }
  return { scene, shape, mixer, body, head, arm, fit };
}

// Measure the skinned geometry, including the clothes. The bare result from
// an accessor's bounds would ignore animation, joint skinning and build.
function measure(actor) {
  const { scene, body, head, arm } = actor;
  const full = new Box3().setFromObject(scene, true);
  const width = new Box3(),
    point = new Vector3();
  const joints = body.geometry.attributes.skinIndex;
  for (let i = 0; i < joints.count; i++) {
    const bone = body.skeleton.bones[joints.getX(i)];
    if (/^(?:Waist_|mixamorigSpine_)/.test(bone.name))
      width.expandByPoint(body.getVertexPosition(i, point).applyMatrix4(body.matrixWorld));
  }
  return {
    height: full.max.y - full.min.y,
    sole: full.min.y,
    head: head.getWorldPosition(point).y,
    shoulder: arm.getWorldPosition(point).x,
    waist: width.getSize(point).x,
  };
}

for (const id of ["aether", "oguri"]) {
  const normal = await load(id);
  const styled = await load(id, "salon-illuga");
  const cropped = await load(id, "salon-aether-short");
  const senja = await load(id, "salon-senja");
  const awan = await load(id, "salon-awan");
  const lensa = await load(id, "salon-lensa");
  test(id + " shortens the neck along its own axis and restores it on every cut", () => {
    for (const asset of [normal, cropped, styled, senja, awan, lensa]) {
      const { head, scene, fit, shape } = actor(asset, id);
      const rest = head.position.clone();
      for (const age of ["adult", "child", "adult"]) {
        const look = { age, build: "regular" };
        scene.scale.setScalar(trialScale(id, look));
        const before = head.getWorldPosition(new Vector3());
        fit(look);
        const delta = before.distanceTo(head.getWorldPosition(new Vector3()));
        const expected = (id === "oguri" ? 0.022 : 0.026) * (age === "child" ? 0.75 / 0.88 : 1);
        assert.ok(Math.abs(delta - expected) < 0.001, id + " " + age + " " + delta);
        assert.ok(head.position.y < rest.y);
        assert.equal(head.position.x, rest.x);
        assert.equal(head.position.z, rest.z);
        shape.restore();
        assert.deepEqual(head.position, rest);
      }
    }
  });
  test(
    id + " fits the same adult and child heights, with stable feet and four distinct builds",
    () => {
      const regular = actor(normal, id);
      const alternatives = [actor(styled, id), actor(cropped, id)];
      for (const { id: age } of EXPLORER_AGES) {
        const sizes = {};
        for (const { id: build } of EXPLORER_BUILDS) {
          const look = { age, build };
          regular.fit(look);
          const a = measure(regular);
          const target = age === "child" ? 1.6225 : 1.8471;
          assert.ok(Math.abs(a.height - target) < 0.001, id + " " + age + " " + a.height);
          for (const style of alternatives) {
            style.fit(look);
            const b = measure(style);
            assert.ok(Math.abs(a.sole) < 0.001 && Math.abs(b.sole) < 0.001);
            // A cut can have a slightly different silhouette. Never move the body.
            for (const key of ["head", "shoulder", "waist"])
              assert.ok(Math.abs(a[key] - b[key]) < 0.0001, key);
            assert.ok(Math.abs(b.height - a.height) < 0.009);
          }
          sizes[build] = a;
        }
        assert.ok(sizes.slim.waist < 0.92 * sizes.regular.waist);
        assert.ok(sizes.heavy.waist > 1.18 * sizes.regular.waist);
        assert.ok(sizes.muscular.shoulder > 1.15 * sizes.regular.shoulder);
        assert.ok(sizes.heavy.waist > 1.1 * sizes.muscular.waist);
        assert.ok(sizes.muscular.shoulder > sizes.heavy.shoulder);
      }
    },
  );
  test(
    id + " can change shape repeatedly without drift, cross-player edits or broken seating",
    () => {
      const a = actor(styled, id),
        b = actor(styled, id);
      a.fit(undefined);
      b.fit(undefined);
      const start = measure(a);
      const binds = a.body.skeleton.boneInverses;
      const matrices = binds.map((m) => m.clone());
      a.fit({ age: "child", build: "heavy" });
      const adjusted = measure(a);
      assert.notDeepEqual(adjusted, start);
      const privateBinds = a.body.skeleton.boneInverses;
      assert.notEqual(privateBinds, binds);
      for (let i = 0; i < 60; i++) a.fit({ age: "child", build: "heavy" });
      assert.equal(a.body.skeleton.boneInverses, privateBinds);
      assert.deepEqual(measure(a), adjusted);
      assert.deepEqual(measure(b), start);
      assert.deepEqual(binds, matrices);
      a.fit({ age: "adult", build: "slim" });
      a.fit(undefined);
      assert.equal(a.body.skeleton.boneInverses, binds);
      assert.deepEqual(measure(a), start);
      for (const phase of ["Sit", "RideBike", "RideDrive", "RidePassenger", "RideMount"]) {
        const seated = actor(normal, id, phase);
        const height = id === "aether" ? 0.398 : 0.434;
        for (const { id: age } of EXPLORER_AGES) {
          seated.fit({ age, build: "muscular" });
          const contact = height * seated.scene.scale.y + seated.shape.seatOffset(phase);
          assert.ok(Math.abs(contact - height) < 1e-6);
          assert.equal(seated.shape.seatOffset("Walk"), 0);
        }
      }
    },
  );
}
