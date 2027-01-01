import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { Bone, Group, PerspectiveCamera, Vector3 } from "three";
import {
  craterLook,
  craterOrbit,
  craterPitch,
  createCraterGaze,
} from "../src/game/bromo/crater-view.ts";
import { walkingDistance } from "../src/game/player/walk-camera.ts";
import { vent } from "../src/game/bromo/crater-relief.ts";
import { setHeightData, terrain } from "../src/game/bromo/model.ts";

setHeightData(readFileSync(new URL("../public/assets/bromo/height.bin", import.meta.url)).buffer);
const bottom = new Vector3(vent.x, terrain(vent.x, vent.z), vent.z);

function view(x, z, drag, zoom = 1) {
  const weight = craterLook(x, z);
  const pitch = craterPitch(0.18 + 0.0042 * drag, weight);
  const back = new Vector3(x - vent.x, 0, z - vent.z).normalize();
  const pivot = new Vector3(x, terrain(x, z) + 0.83 + 0.42, z);
  const camera = new PerspectiveCamera(58, 16 / 9, 0.1, 28500);
  const distance = walkingDistance(zoom);
  const advance = craterOrbit(camera.position, pivot, back, pitch, distance, weight);
  assert.ok(camera.position.clone().sub(pivot).dot(back) > 0, "camera crosses the player");
  camera.lookAt(pivot.addScaledVector(back, -advance));
  if (pitch < 0) camera.rotateX(-pitch);
  camera.updateMatrixWorld();
  return camera;
}

test("vertical drag reaches the sky and the inner wall without changing the city orbit", () => {
  assert.equal(craterLook(-5428, -5783), 1);
  assert.equal(craterLook(-8500, -1800), 0);
  assert.equal(craterLook(-4958, -6352), 0);
  assert.equal(craterLook(0, 0), 0);
  for (const zoom of [0.5, 1, 1.6]) {
    let previous = Infinity;
    for (let drag = -420; drag <= 420; drag += 5) {
      const direction = view(-5446, -5713, drag, zoom).getWorldDirection(new Vector3());
      if (drag === -420) assert.ok(direction.y > 0.95);
      assert.ok(direction.y <= previous + 1e-6, "tilt direction reversed");
      previous = direction.y;
    }
    assert.ok(previous < -0.84);
  }
});

test("the vent is in frame and the terrain clears the sightline from behind the lookout fence", () => {
  for (const [x, z] of [
    [-5446, -5713],
    [-5441, -5715],
    [-5402, -5704],
    [-5405, -5704],
    [-5426, -5709],
    [-5375, -5698],
    [-5463, -5710],
  ]) {
    for (const zoom of [0.5, 1, 1.6]) {
      for (const drag of [225, 420]) {
        const camera = view(x, z, drag, zoom);
        const projected = bottom.clone().project(camera);
        assert.ok(Math.abs(projected.x) < 0.01 && Math.abs(projected.y) < 1 && projected.z < 1);
        const sample = new Vector3();
        for (let i = 0; i < 500; i++) {
          sample.lerpVectors(camera.position, bottom, i / 500);
          assert.ok(
            sample.y > terrain(sample.x, sample.z),
            `blocked from ${x},${z} at zoom ${zoom}`,
          );
        }
      }
    }
  }
});

test("the local head follows the gaze and hands the exact pose back to animation each frame", () => {
  const gaze = createCraterGaze();
  const body = new Group(),
    head = new Bone();
  head.name = "Head";
  body.add(head);
  head.rotation.set(0.08, 0.1, -0.1);
  const original = head.quaternion.clone();
  for (const sign of [-1, 1]) {
    gaze.set(sign * 1.5, 1);
    for (let i = 0; i < 60; i++) {
      gaze.apply(body);
      const face = new Vector3(0, 0, 1).applyQuaternion(head.quaternion);
      assert.ok(sign * face.y < -0.36);
      gaze.restore();
      assert.ok(head.quaternion.equals(original));
    }
  }
  gaze.set(0, 0);
  gaze.apply(body);
  assert.ok(head.quaternion.equals(original));
});
