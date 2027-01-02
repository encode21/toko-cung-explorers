import test from "node:test";
import assert from "node:assert/strict";
import { Group, Object3D, Vector3 } from "three";
import { createBodyPose } from "../src/game/avatar/body-pose.ts";

/** Standing stick figure with 42 cm thighs and shins. */
function figure() {
  const scene = new Group();
  const bone = (name, parent, x, y, z = 0) => {
    const b = new Object3D();
    b.name = name;
    b.position.set(x, y, z);
    parent.add(b);
    return b;
  };
  const hips = bone("Hips", scene, 0, 0.93);
  bone("Head", bone("Neck", bone("Spine", hips, 0, 0.2), 0, 0.2), 0, 0.1);
  for (const [side, x] of [
    ["Left", 0.1],
    ["Right", -0.1],
  ])
    bone(side + "Foot", bone(side + "Leg", bone(side + "UpLeg", hips, x, 0), 0, -0.42), 0, -0.42);
  return scene;
}
const at = (scene, name) => scene.getObjectByName(name).getWorldPosition(new Vector3());

test("a seated body rests on the seat with its soles on the floor, and hangs its legs from a bar stool", () => {
  const scene = figure();
  const body = createBodyPose(scene);
  for (const side of ["Left", "Right"]) {
    scene.getObjectByName(side + "UpLeg").rotation.x = -1.5;
    scene.getObjectByName(side + "Leg").rotation.x = 1.4;
  }
  scene.position.y = 5.2;
  for (const top of [5.39, 5.51, 5.57]) {
    body.rest(1, { top, floor: 5 });
    assert.ok(Math.abs(at(scene, "LeftUpLeg").y - top - 0.15) < 1e-6);
    for (const side of ["Left", "Right"]) {
      assert.ok(Math.abs(at(scene, side + "Foot").y - 5.09) < 0.002);
      assert.ok(at(scene, side + "Leg").z > 0.3, "knees point ahead");
    }
    body.restore();
  }
  const width = (kind) => {
    body.rest(1, { top: 5.51, floor: 5 }, true, kind);
    const gap = (name) => at(scene, "Left" + name).x - at(scene, "Right" + name).x;
    const gaps = [gap("Leg"), gap("Foot")];
    body.restore();
    return gaps;
  };
  const wide = width("wide"),
    closed = width("closed");
  assert.ok(wide[0] > 0.4 && wide[1] > 0.4 && closed[0] < 0.25 && closed[1] < 0.2);
  body.rest(1, { top: 5.89, floor: 5 });
  assert.ok(at(scene, "LeftFoot").y > 5.3);
  body.restore();
  assert.ok(Math.abs(at(scene, "Hips").y - 6.13) < 1e-6, "the clip gets its own pose back");
});
