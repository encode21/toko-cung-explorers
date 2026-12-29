import { test } from "node:test";
import assert from "node:assert/strict";
import { Box3 } from "three";
import { worldPetRig } from "../src/game/pets/companion.ts";
import { animatePet, barkBeats } from "../src/game/pets/tricks.ts";

const idle = { speed: 0, sit: 0, roll: 0, happy: Infinity };

test("Husky head width grows within the range of the other dogs at each age", () => {
  let previous = 0;
  for (const stage of [0, 1, 2, 3]) {
    const width = (kind) => {
      const rig = worldPetRig(kind, stage, 1);
      rig.root.updateMatrixWorld(true);
      const head = rig.root.getObjectByName(kind === "husky" ? "HuskyHead" : "Head");
      const box = new Box3().setFromObject(head, true);
      rig.dispose();
      return box.max.x - box.min.x;
    };
    const peers = ["shiba", "samoyed", "poodle", "doberman"].map(width);
    const husky = width("husky");
    assert.ok(husky > previous, `Head width did not increase at stage ${stage}`);
    assert.ok(
      husky >= Math.min(...peers) && husky <= Math.max(...peers),
      `Stage ${stage}: Husky ${husky}, other dogs ${peers.join(", ")}`,
    );
    previous = husky;
  }
});

test("Husky balances on the floor through rolls, play dead and standing at every age", () => {
  const box = new Box3();
  for (const stage of [0, 1, 2, 3]) {
    const rig = worldPetRig("husky", stage, 3);
    for (const id of ["roll", "playDead", "stand"]) {
      for (let i = 0; i <= 40; i++) {
        rig.root.position.set(0, 1, 0);
        animatePet(rig, 1.4 + i / 20, 1 / 20, 0.8, idle, { id, progress: i / 40 });
        rig.root.updateMatrixWorld();
        const ground = box.setFromObject(rig.body, true).min.y;
        assert.ok(Math.abs(ground - 1) < 0.004, [stage, id, i, ground].join(" "));
      }
    }
    rig.dispose();
  }
});

test("Husky expressions and posture reset when tricks are interrupted", () => {
  const rig = worldPetRig("husky", 3, 1);
  const head = rig.root.getObjectByName("HuskyHead");
  const tongue = rig.root.getObjectByName("HuskyTongue");
  const eyes = rig.root.getObjectByName("HuskyEyes");
  const pose = (id, progress) => {
    rig.root.position.set(0, 0, 0);
    animatePet(rig, 2, 1 / 60, 0, idle, id ? { id, progress } : undefined);
    rig.root.updateMatrixWorld();
  };
  pose();
  const initial = head.matrixWorld.clone();
  pose("bark", barkBeats[0]);
  assert.ok(tongue.scale.y < 0.8);
  pose("playDead", 0.5);
  assert.ok(eyes.scale.y < 0.1);
  pose("roll", 0.5);
  assert.ok(!head.matrixWorld.equals(initial));
  pose();
  assert.ok(head.matrixWorld.equals(initial));
  assert.equal(tongue.scale.y, 1);
  assert.equal(eyes.scale.y, 1);
  rig.dispose();
});
