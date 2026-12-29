import { test } from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import { companionRig } from "../src/game/pets/companion.ts";
import { breeds } from "../src/game/pets/dogCoats.ts";
import { animatePet } from "../src/game/pets/tricks.ts";

const idle = { speed: 0, sit: 0, roll: 0, happy: Infinity };
const eyePair = (rig) =>
  (rig.root.getObjectByName("HuskyEyes") ?? rig.root.getObjectByName("Eyes")).children[0];

for (const kind of ["shiba", "husky", ...breeds]) {
  test(kind + " shares iris textures but blinks independently through all ages", () => {
    const other = companionRig(kind, 3, 1, false, 1);
    const reference = eyePair(other);
    const point = new Vector3();
    assert.ok(reference.material.map?.isTexture);
    for (let stage = 0; stage < 4; stage++) {
      const rig = companionRig(kind, stage);
      const eyes = eyePair(rig);
      const { position, uv } = eyes.geometry.attributes;
      const initial = position.array.slice(),
        initialUV = uv.array.slice();
      assert.equal(eyes.material.map, reference.material.map);
      assert.notEqual(eyes.geometry, reference.geometry);

      for (const progress of [0.09, 0.15, 0.22, 0.5]) {
        rig.root.position.set(0, 0, 0);
        animatePet(rig, 2, 1 / 60, 0, idle, { id: "playDead", progress });
        for (let i = 0; i < position.count; i++) {
          assert.ok(
            eyes.geometry.boundingSphere.containsPoint(point.fromBufferAttribute(position, i)),
          );
        }
      }
      assert.ok(eyes.parent.scale.y < 0.1);
      assert.equal(reference.parent.scale.y, 1);
      assert.notDeepEqual(uv.array, initialUV);
      rig.root.position.set(0, 0, 0);
      animatePet(rig, 2, 1 / 60, 0, idle);
      assert.deepEqual(position.array, initial);
      assert.deepEqual(uv.array, initialUV);
      rig.dispose();
    }
    other.dispose();
  });
}
