import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector3 } from "three";
import { companionRig } from "../src/game/pets/companion.ts";

const pose = { speed: 7, sit: 0, roll: 0, happy: Infinity };
const mounts = ["naga", "feniks", "pegasus", "naga_mecha", "naga_merah"];
for (const kind of mounts) {
  test(kind + " matches its beat to movement through boost, dive, climb and landing", (t) => {
    const rig = companionRig(kind, 3, 1, true);
    t.after(() => rig.dispose());
    const serpentine = kind === "naga_merah";
    const left = rig.root.getObjectByName("WingLeft");
    const right = rig.root.getObjectByName("WingRight");
    const part = serpentine ? rig.root.getObjectByName("DragonSpine").skeleton.bones[4] : left;
    const flight = { glide: 0, climb: 0, beat: false };
    const state = { ...pose, flight };
    let frame = 0,
      angle = 0,
      previousBeat = -Infinity;
    const rotation = part.quaternion.clone();
    function sample(glide, climb, flying = true) {
      flight.glide = glide;
      flight.climb = climb;
      let min = Infinity,
        max = -Infinity,
        sweep = 0,
        beats = 0;
      for (let i = 0; i < 300; i++) {
        rig.animate(++frame / 60, 1 / 60, state, flying);
        if (frame > 1) assert.ok(rotation.angleTo(part.quaternion) < 0.31, "pose jumped");
        rotation.copy(part.quaternion);
        if (!serpentine) assert.ok(Math.abs(left.rotation.z + right.rotation.z) < 1e-6);
        if (!flying) assert.equal(flight.beat, false);
        const next = serpentine ? part.rotation.x : left.rotation.z;
        if (i >= 60) {
          min = Math.min(min, next);
          max = Math.max(max, next);
          sweep += part.rotation.y / 240;
          if (flight.beat) {
            assert.ok(next < angle, "beat on upstroke");
            assert.ok(frame - previousBeat > 30, "duplicate beat");
            previousBeat = frame;
            beats++;
          }
        }
        angle = next;
      }
      return { swing: max - min, sweep, beats };
    }
    const cruise = sample(0, 0);
    const boost = sample(1, 0);
    const dive = sample(1, -1);
    // Test the deformed membrane and feathers, not just the shoulder.
    if (left) {
      rig.root.updateMatrixWorld();
      const toBody = rig.body.matrixWorld.clone().invert();
      const v = new Vector3();
      left.traverseVisible((mesh) => {
        if (!mesh.isMesh || !mesh.geometry.attributes.color) return;
        for (let j = 0; j < mesh.geometry.attributes.position.count; j++) {
          mesh.getVertexPosition(j, v).applyMatrix4(mesh.matrixWorld).applyMatrix4(toBody);
          assert.ok(v.x > 0, "folded wing crossed the spine");
        }
      });
    }
    const climb = sample(1, 1);
    sample(0, 0, false);
    assert.ok(cruise.beats >= 2 && climb.beats > cruise.beats);
    assert.ok(boost.swing < 0.55 * cruise.swing);
    assert.ok(climb.swing > 0.9 * cruise.swing);
    if (serpentine) {
      assert.ok(boost.beats >= 2 && dive.beats >= 2, "body wave continues in glide");
    } else {
      assert.equal(boost.beats + dive.beats, 0);
      assert.ok(dive.sweep > boost.sweep + 0.5);
    }
  });
}

test("flight input leaves a walking mount and a free companion unchanged", () => {
  for (const kind of mounts)
    for (const mounted of [true, false]) {
      const rig = companionRig(kind, 3, 1, mounted);
      const reference = companionRig(kind, 3, 1, mounted);
      const flight = { glide: 1, climb: -1, beat: false };
      try {
        for (let i = 0; i < 120; i++) {
          rig.animate(i / 60, 1 / 60, { ...pose, flight }, false);
          reference.animate(i / 60, 1 / 60, pose, false);
          assert.equal(flight.beat, false);
        }
        for (const name of ["WingLeft", "DragonTail"]) {
          const part = rig.root.getObjectByName(name);
          if (part)
            assert.deepEqual(
              part.quaternion.toArray(),
              reference.root.getObjectByName(name).quaternion.toArray(),
            );
        }
        assert.deepEqual(rig.body.position.toArray(), reference.body.position.toArray());
      } finally {
        rig.dispose();
        reference.dispose();
      }
    }
});

test("all four legs fold smoothly at speed and open again when slowing down", () => {
  for (const kind of ["pegasus", "naga", "naga_mecha", "naga_merah"]) {
    const rig = companionRig(kind, 3, 3, true);
    try {
      const joints = ["FrontLeft", "FrontRight", "RearLeft", "RearRight"].map((side) => {
        const part = (suffix) => rig.root.getObjectByName(side + suffix);
        if (kind === "naga_merah") return part("Claw").skeleton.bones[2];
        if (kind === "naga") return part("Knee");
        return part(kind === "pegasus" ? "Hoof" : "Paw").parent;
      });
      let frame = 0;
      const angles = () => joints.map((joint) => Math.abs(joint.rotation.x));
      function sample(glide, climb) {
        const flight = { glide, climb, beat: false };
        let previous = angles();
        for (let i = 0; i < 90; i++) {
          rig.animate(++frame / 60, 1 / 60, { ...pose, speed: glide ? 13 : 7, flight }, true);
          const next = angles();
          if (frame > 90)
            for (let j = 0; j < 4; j++)
              assert.ok(Math.abs(next[j] - previous[j]) < 0.19, kind + " sudden change");
          previous = next;
        }
        return previous;
      }
      const cruise = sample(0, 0);
      for (const climb of [0, 1, -1]) {
        const fast = sample(1, climb);
        for (let i = 0; i < 4; i++)
          assert.ok(fast[i] > cruise[i] + 0.55, kind + " needs a tighter fold");
      }
      const relaxed = sample(0, 0);
      for (let i = 0; i < 4; i++)
        assert.ok(Math.abs(relaxed[i] - cruise[i]) < 0.24, kind + " did not relax");
    } finally {
      rig.dispose();
    }
  }
});
