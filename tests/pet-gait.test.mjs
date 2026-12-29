import { test } from "node:test";
import assert from "node:assert/strict";
import { Box3, Vector3 } from "three";
import { companionRig } from "../src/game/pets/companion.ts";
import { GroundGait } from "../src/game/pets/gait.ts";

const animals = [
  "doberman",
  "poodle",
  "samoyed",
  "shiba",
  "husky",
  "oyen",
  "persia",
  "kucing",
  "naga",
];
const names = ["FrontLeft", "RearLeft", "FrontRight", "RearRight"];

test("the gait clock keeps its cadence at different frame rates and blends into a sprint", () => {
  for (const fps of [20, 30, 60, 120]) {
    const gait = new GroundGait(0.523);
    for (let i = 0; i < fps * 2; i++) gait.advance(1.2, 1 / fps);
    const start = gait.wave;
    for (let i = 0; i < fps * 0.8; i++) gait.advance(1.2, 1 / fps);
    assert.ok(Math.abs(Math.sin(gait.wave - start)) < 0.06);
    let flight = false;
    for (let i = 0; i < 2 * fps; i++) {
      const wave = gait.wave;
      gait.advance(3.9, 1 / fps);
      const step = (gait.wave - wave + 2 * Math.PI) % (2 * Math.PI);
      assert.ok(step > 0 && step < (2 * Math.PI * 3.11) / fps);
      if ([1, -1].every((side) => gait.paw(true, side).lift > 0 && gait.paw(false, side).lift > 0))
        flight = true;
    }
    assert.ok(flight, "expected an airborne interval at a gallop");
    for (let i = 0; i < fps; i++) gait.advance(0, 1 / fps);
    assert.ok(gait.moving < 0.0001);
  }
});

test("paw tracks stay separate across all ages, and hocks bend in the anatomical direction", () => {
  for (const kind of animals)
    for (let stage = 0; stage <= 3; stage++) {
      const rig = companionRig(kind, stage);
      try {
        const paws = names.map((name) => rig.root.getObjectByName(name + "Paw"));
        const boxes = paws.map(() => new Box3());
        for (const speed of [1.2, 2.2, 3.9, 0])
          for (let i = 0; i < 60; i++) {
            rig.animate(i / 60, 1 / 60, { speed, sit: 0, roll: 0, happy: Infinity });
            rig.root.updateMatrixWorld();
            for (const [index, paw] of paws.entries()) {
              const box = boxes[index].setFromObject(paw, true);
              assert.ok(
                box.min.y > -0.005,
                kind + " " + stage + " " + paw.name + " clipped the floor",
              );
              if (index % 2) {
                const angle = Math.PI + paw.parent.rotation.x;
                assert.ok(
                  angle >= (91 * Math.PI) / 180 && angle <= (146 * Math.PI) / 180,
                  kind + " hock",
                );
                assert.ok(
                  !box.intersectsBox(boxes[index - 1]),
                  kind + " " + stage + " " + paw.name + " hit forepaw at " + speed,
                );
              }
            }
          }
      } finally {
        rig.dispose();
      }
    }
});

test("a planted paw holds its world position while moving or carrying a rider", () => {
  for (const kind of animals)
    for (const [speed, mounted] of [
      [1.2, false],
      [3.9, false],
      [7, true],
    ]) {
      const rig = companionRig(kind, 3, 1, mounted && kind === "naga");
      try {
        const legs = names.map((name) => ({
          paw: rig.root.getObjectByName(name + "Paw"),
          prev: null,
          count: 0,
        }));
        const pos = new Vector3();
        const dt = 1 / 60;
        for (let i = 0; i < 240; i++) {
          rig.root.position.z = i * speed * dt;
          rig.animate(i * dt, dt, { speed, sit: 0, roll: 0, happy: Infinity });
          if (i < 95) continue;
          rig.root.updateMatrixWorld();
          for (const leg of legs) {
            const foot = leg.paw;
            const flat = Math.abs(foot.matrixWorld.elements[6]) < 1e-7;
            if (!flat) {
              leg.prev = null;
              continue;
            }
            pos.setFromMatrixPosition(foot.matrixWorld);
            if (leg.prev) {
              assert.ok(
                pos.distanceTo(leg.prev) < 0.0001,
                kind + " " + speed + " " + foot.name + " slid",
              );
              leg.count++;
            }
            leg.prev = pos.clone();
          }
        }
        for (const leg of legs)
          assert.ok(leg.count > 5, kind + " " + speed + " " + leg.paw.name + " missing stance");
      } finally {
        rig.dispose();
      }
    }
});
