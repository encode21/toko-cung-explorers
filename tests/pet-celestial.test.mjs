import assert from "node:assert/strict";
import { test } from "node:test";
import { Box3, Group, Vector3 } from "three";
import { readPet, weightedBounds } from "./pet-assets.mjs";
import { positionRider, worldPetRig } from "../src/game/pets/companion.ts";

const idle = { speed: 0, roll: 0, happy: Infinity, sit: 0 };
function tick(rig, pose = {}, flight = false) {
  rig.animate(0, 1 / 60, { ...idle, ...pose }, flight);
  rig.root.updateMatrixWorld(true);
}

test("all 12 Celestial GLBs preserve the skin bindings and clips through decimation", async () => {
  for (const folder of ["0/", "1/", ""]) {
    const expected = folder
      ? "Blink Breathing Fly Happy Hover Idle Landing Run Sleep TailSway Takeoff Walk WingFlap"
      : "Fly Glide Hover Idle Jump Land Rest Roar Run TakeOff Walk";
    let reference,
      previous = Infinity;
    for (const level of [0, 1, 2, 3]) {
      const { scene, animations } = await readPet(
        "/assets/pets/celestial/" + folder + "LOD" + level + ".glb",
      );
      assert.equal(
        animations
          .map((c) => c.name)
          .sort()
          .join(" "),
        expected,
      );
      const parts = scene.getObjectsByProperty("isSkinnedMesh", true);
      const count = parts.reduce((n, m) => n + m.geometry.index.count / 3, 0);
      assert.ok(count > 0 && count < previous);
      previous = count;
      const layout = {
        bones: parts.map((m) =>
          m.skeleton.bones.map((b, i) => [b.name, m.skeleton.boneInverses[i].toArray()]),
        ),
        clips: animations.map((c) => [c.duration, c.tracks.map((t) => t.name)]),
      };
      reference ??= layout;
      assert.deepEqual(layout, reference);
      assert.equal(Boolean(scene.getObjectByName("Halo")), !folder);
    }
  }
});

test("Bayi and Junior match the blue dragon's height and keep both hands above ground", async (t) => {
  for (const stage of [0, 1]) {
    const rig = worldPetRig("celestial", stage, 1),
      blue = worldPetRig("naga", stage, 1);
    t.after(() => {
      rig.dispose();
      blue.dispose();
    });
    const peak = async (pet) => {
      await pet.ready;
      let height = 0;
      for (let i = 0; i < 96; i++) {
        pet.animate(i / 24, 1 / 24, idle);
        pet.root.updateMatrixWorld(true);
        height = Math.max(height, new Box3().setFromObject(pet.root.children[0], true).max.y);
      }
      return height;
    };
    const own = await peak(rig),
      other = await peak(blue);
    assert.ok(Math.abs(own - other) < 0.006);
    for (const distance of [3, 40]) {
      tick(rig, { distance });
      await rig.ready;
      const sides = ["L", "R"].map((side) => ({
        hand: weightedBounds(rig, (n) => n === "ForePaw" + side),
        foot: weightedBounds(rig, (n) => n === "HindPaw" + side),
      }));
      const scale = rig.root.scale.x;
      for (const speed of [0, 1.2, 3.6, 7.4, 9]) {
        const pose = { speed, distance };
        for (let i = 0; i < 55; i++) tick(rig, pose);
        const planted = new Set();
        for (let i = 0; i < 84; i++) {
          tick(rig, pose);
          for (const side of sides) {
            const floor = side.foot().min.y / scale;
            assert.ok(side.hand().min.y / scale > 0.16);
            assert.ok(floor > -0.009);
            if (floor < 0.01) planted.add(side);
          }
        }
        assert.equal(planted.size, 2);
      }
    }
  }
});

test("the four LODs preserve the live rig, flight phase and saddle in both directions", async (t) => {
  for (const stage of [0, 1, 2, 3]) {
    const mounted = stage === 3;
    const rig = worldPetRig("celestial", stage, 1, mounted);
    t.after(() => rig.dispose());
    const { root } = rig;
    const rider = new Group(),
      centre = new Vector3();
    let head;
    for (const [level, distance] of [
      [0, 3],
      [1, 14],
      [2, 26],
      [3, 40],
      [3, 32],
      [2, 28],
      [1, 14],
      [0, 3],
    ]) {
      const flying = mounted && distance > 3;
      const pose = {
        distance,
        speed: flying ? 13.5 : 1.2,
        flight: { glide: flying ? 1 : 0, climb: 0, beat: false },
      };
      tick(rig, pose, flying);
      await rig.ready;
      assert.equal(root.userData.lod, level);
      head ??= root.getObjectByName("Head");
      assert.equal(root.getObjectByName("Head"), head);
      const saddle = root.getObjectByName("CelestialSaddle");
      assert.equal(Boolean(saddle), mounted);
      for (let i = 0; i < 46; i++) {
        tick(rig, pose, flying);
        if (!mounted) continue;
        positionRider(rider, rig);
        assert.ok(saddle.getWorldPosition(centre).distanceTo(rider.position) < 1e-6);
        assert.ok(centre.y > 1 && centre.y < 2.5);
      }
    }
  }
});
