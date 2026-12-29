import assert from "node:assert/strict";
import { test } from "node:test";
import { Box3, Color, Vector3 } from "three";
import { companionRig } from "../src/game/pets/companion.ts";
import { decodePet, levelFor, petLook } from "../src/game/pets/model.ts";
import plates from "../src/game/pets/pegasus-plates.json" with { type: "json" };

// Check the baked surfaces on the moving parts, not just a flag on the rig.
function hasPaint(mesh, hex) {
  const color = new Color(hex);
  const attr = mesh.geometry.getAttribute("color");
  const paint = new Color();
  for (let i = 0; i < attr.count; i++) {
    paint.fromBufferAttribute(attr, i);
    if (paint.getHex() === color.getHex()) return true;
  }
  return false;
}

test("Pegasus equips its armor at level 30 with or without earned accessories and a rider", () => {
  for (const bond of [0, 75, 225, 434, 435, 450]) {
    for (const reward of [null, "collar", "scarf"]) {
      const levels = reward ? [{ reward, reached: true }] : [];
      const { kind, stage, accessory } = decodePet(petLook({ kind: "pegasus", bond, levels }));
      const adult = levelFor(bond) === 30;
      for (const mounted of adult ? [false, true] : [false]) {
        const rig = companionRig(kind, stage, accessory, mounted);
        try {
          const head = rig.root.getObjectByName("Head").children[0];
          assert.equal(hasPaint(head, "#139eea"), adult, "bridle inlay");
          assert.equal(hasPaint(rig.body.children[0], "#995331"), adult, "saddle leather");
          for (const side of ["FrontLeft", "FrontRight", "RearLeft", "RearRight"]) {
            const leg = rig.root.getObjectByName(side + "Coat");
            assert.equal(hasPaint(leg, "#ccdaea"), adult, side + " greave");
            assert.equal(
              hasPaint(leg, "#995331"),
              adult && side.startsWith("Front"),
              side + " bracer",
            );
          }
        } finally {
          rig.dispose();
        }
      }
    }
  }
});

test("Blender panels retain valid indexed triangles after quantization", () => {
  for (const panel of [...plates.head, ...plates.body]) {
    const { vertices, indices } = panel;
    assert.equal(vertices.length % 3, 0);
    assert.equal(indices.length % 3, 0);
    const a = new Vector3(),
      b = new Vector3(),
      c = new Vector3();
    for (let j = 0; j < indices.length; j += 3) {
      a.fromArray(vertices, indices[j] * 3);
      b.fromArray(vertices, indices[j + 1] * 3);
      c.fromArray(vertices, indices[j + 2] * 3);
      assert.ok(b.sub(a).cross(c.sub(a)).lengthSq() > 0, "collapsed triangle");
    }
    assert.ok(vertices.every(Number.isSafeInteger));
    assert.ok(indices.every((i) => Number.isSafeInteger(i) && i >= 0 && i < vertices.length / 3));
  }
});

test("the wings fold below the saddle without dragging during a gallop", (t) => {
  const rig = companionRig("pegasus", 3, 3, true);
  t.after(() => rig.dispose());
  const wings = ["WingLeft", "WingRight"].map((name) => rig.root.getObjectByName(name));
  const bounds = new Box3();
  for (let i = 0; i < 180; i++) {
    rig.animate(i / 60, 1 / 60, { sit: 0, roll: 0, speed: 8, happy: Infinity });
    rig.root.updateMatrixWorld(true);
    for (const wing of wings) {
      assert.ok(wing.position.y < 0);
      assert.ok(bounds.setFromObject(wing, true).min.y > 0);
    }
  }
});

test("Pegasus keeps a consistent head to body length ratio as it grows", (t) => {
  const length = (mesh) => new Box3().setFromObject(mesh, true).getSize(new Vector3()).z;
  const proportions = [];
  for (let stage = 0; stage <= 3; stage++) {
    const rig = companionRig("pegasus", stage);
    t.after(() => rig.dispose());
    rig.root.updateMatrixWorld(true);
    const skull = rig.root.getObjectByName("Head").children[0];
    proportions.push(length(skull) / length(rig.body.children[0]));
  }
  assert.ok(Math.max(...proportions) - Math.min(...proportions) < 0.04);
});

test("Pegasus plants a nearly straight foreleg and bends it in flight", (t) => {
  const rig = companionRig("pegasus", 3, 3, true);
  t.after(() => rig.dispose());
  const hooves = ["FrontLeftHoof", "FrontRightHoof"].map((name) => rig.root.getObjectByName(name));
  // Measure the actual joint angle, independent of the pitch of the torso.
  function bend(hoof) {
    const knee = hoof.parent.getWorldPosition(new Vector3());
    const upper = knee.clone().sub(hoof.parent.parent.getWorldPosition(new Vector3()));
    const lower = hoof.getWorldPosition(new Vector3()).sub(knee);
    return (upper.angleTo(lower) * 180) / Math.PI;
  }
  const pose = { sit: 0, roll: 0, speed: 0, happy: Infinity };
  for (let frame = 0; frame < 360; frame++) {
    const flying = frame >= 120 && frame < 240;
    pose.speed = frame < 60 || frame >= 240 ? 0 : 8;
    rig.animate(frame / 60, 1 / 60, pose, flying);
    for (const hoof of hooves) {
      const angle = bend(hoof);
      if (frame < 60 || frame >= 300) assert.ok(angle < 10, "standing");
      if (frame >= 60 && frame < 120) assert.ok(angle < 80, "gallop");
      if (frame >= 180 && frame < 240) assert.ok(angle > 65 && angle < 90, "hover");
    }
  }
});

test("Pegasus keeps the folded feathers and flowing tail off the floor at every age", (t) => {
  const bounds = new Box3();
  for (let stage = 0; stage <= 3; stage++) {
    const rig = companionRig("pegasus", stage, 3, stage === 3);
    t.after(() => rig.dispose());
    const parts = ["TailHair", "WingLeft", "WingRight"].map((name) =>
      rig.root.getObjectByName(name),
    );
    for (const sit of [0, 1]) {
      for (let frame = 0; frame < 150; frame += 3) {
        rig.animate(frame / 30, 1 / 30, { sit, speed: 0, roll: 0, happy: Infinity });
        rig.root.updateMatrixWorld(true);
        for (const part of parts) {
          assert.ok(bounds.setFromObject(part, true).min.y > 0, part.name + " at stage " + stage);
        }
      }
    }
  }
});

test("Pegasus flight feathers flex at their tips, settle during glides and mirror across the body", (t) => {
  const rig = companionRig("pegasus", 3, 1, true);
  t.after(() => rig.dispose());
  const left = rig.root.getObjectByName("WingLeftRemiges");
  const right = rig.root.getObjectByName("WingRightRemiges");
  const pos = left.geometry.getAttribute("position");
  let tip = 0;
  for (let i = 1; i < pos.count; i++) if (pos.getX(i) > pos.getX(tip)) tip = i;
  const a = new Vector3(),
    b = new Vector3();
  const flight = { glide: 0, climb: 0, beat: false };
  const pose = { sit: 0, roll: 0, happy: Infinity, speed: 8, flight };
  function flexRange(glide) {
    flight.glide = glide;
    let min = Infinity,
      max = -Infinity;
    for (let frame = 0; frame < 180; frame++) {
      rig.animate((frame + glide * 180) / 60, 1 / 60, pose, true);
      if (frame < 70) continue;
      rig.root.updateMatrixWorld(true);
      // Measure displacement in wrist space, independent of the shoulder stroke.
      left.getVertexPosition(tip, a);
      right.getVertexPosition(tip, b);
      b.x = -b.x;
      assert.ok(a.distanceTo(b) < 1e-5);
      min = Math.min(min, a.y);
      max = Math.max(max, a.y);
    }
    return max - min;
  }
  const flap = flexRange(0);
  assert.ok(flap > 0.1);
  assert.ok(flexRange(1) < flap * 0.15);
});

test("adult Pegasus has a high poll and a long, sloping muzzle under the bridle", (t) => {
  const rig = companionRig("pegasus", 3);
  t.after(() => rig.dispose());
  rig.root.updateMatrixWorld(true);
  const torso = new Box3().setFromObject(rig.body.children[0], true);
  const head = rig.root.getObjectByName("Head");
  const skull = new Box3().setFromObject(head.children[0], true);
  const length = torso.max.z - torso.min.z;
  const poll = head.getWorldPosition(new Vector3());
  assert.ok(poll.y > torso.max.y + 0.2 * length);
  assert.ok(poll.y - skull.min.y > 0.21 * length);
  assert.ok(skull.max.z > torso.max.z + 0.12 * length);
  assert.ok((skull.max.x - skull.min.x) / length < 0.28);
});

test("Pegasus raises its forelegs on ascent and relaxes them again in a hover", (t) => {
  const rig = companionRig("pegasus", 3, 3, true);
  t.after(() => rig.dispose());
  const flight = { climb: 0, glide: 0, beat: false };
  const pose = { speed: 0, sit: 0, roll: 0, happy: Infinity, flight };
  const feet = ["FrontLeftHoof", "FrontRightHoof"].map((name) => rig.root.getObjectByName(name));
  let frame = 0;
  function reach(climb) {
    flight.climb = climb;
    for (let i = 0; i < 100; i++) rig.animate(++frame / 60, 1 / 60, pose, true);
    rig.root.updateMatrixWorld(true);
    return feet.map((foot) => rig.body.worldToLocal(foot.getWorldPosition(new Vector3())));
  }
  const hover = reach(0),
    raised = reach(1),
    relaxed = reach(0);
  for (const i of [0, 1]) {
    assert.ok(raised[i].y > hover[i].y + 0.18);
    assert.ok(raised[i].z > hover[i].z + 0.12);
    assert.ok(relaxed[i].distanceTo(hover[i]) < 0.065);
  }
});
