import { test } from "node:test";
import assert from "node:assert/strict";
import { PerspectiveCamera, Vector3 } from "three";
import { largeAdult, kinds } from "../src/game/pets/model.ts";
import { mountType } from "../src/game/pets/ride.ts";
import { ZOOM_MIN, ZOOM_MAX } from "../src/game/player/camera-zoom.ts";
import { mountCamera, walkingDistance } from "../src/game/player/walk-camera.ts";

function checkZoom(distance, orbit) {
  assert.equal(distance(ZOOM_MIN), orbit * ZOOM_MIN);
  assert.equal(distance(ZOOM_MAX), orbit * ZOOM_MAX);
  assert.ok(distance(1) < orbit);
  let previous = distance(ZOOM_MIN);
  for (let i = 1; i <= 110; i++) {
    const d = distance(ZOOM_MIN + i / 100);
    assert.ok(d > previous, "pinching out should always move the camera back");
    previous = d;
  }
}

test("outdoor follow is closer at rest and the walking figure clears the landscape HUD", () => {
  checkZoom(walkingDistance, 5.6);
  const d = walkingDistance(1);
  for (const aspect of [844 / 390, 1024 / 768]) {
    const camera = new PerspectiveCamera(58, aspect, 0.1, 300);
    const focus = 0.83 + 0.42;
    camera.position.set(0, focus + 0.35 + 0.85 * d * Math.sin(0.18), d * Math.cos(0.18));
    camera.lookAt(0, focus, 0);
    camera.updateMatrixWorld();
    const screenY = (y) => (1 - new Vector3(0, y, 0).project(camera).y) / 2;
    assert.ok(screenY(0) - screenY(1.8) > 0.34);
    assert.ok(screenY(2.2) > 0.22 && screenY(0) < 0.82);
  }
});

test("ground and flying mounts frame the rider closer while keeping their full zoom range", () => {
  for (const kind of kinds) {
    const mode = mountType(kind);
    if (mode !== "land" && mode !== "air") continue;
    const camera = mountCamera(kind);
    const large = largeAdult(kind, 3);
    checkZoom((zoom) => camera.distance(zoom, false, 0), large?.camera ?? 5.7);
    assert.equal(camera.distance(1, false, 0), camera.distance(1, false, 1));
    assert.ok(camera.lift(1, false) < camera.lift(ZOOM_MAX, false));
    if (mode === "air") {
      const air = large ? large.camera + 0.65 : 7.3;
      checkZoom((zoom) => camera.distance(zoom, true, 0), air);
      checkZoom((zoom) => camera.distance(zoom, true, 1), air + 1.15);
      assert.ok(camera.distance(1, true, 1) > camera.distance(1, true, 0));
      assert.ok(camera.distance(1, true, 0) > camera.distance(1, false, 0));
    }
  }
});

test("long tails get extra room, and being carried off-centre keeps the original view", () => {
  const d = (kind) => mountCamera(kind).distance(1, false, 0);
  assert.ok(d("naga_merah") > d("naga"));
  assert.ok(d("naga") > d("naga_mecha"));
  assert.ok(d("naga_mecha") > d("raptor"));
  assert.equal(d("gorila"), 5.7);
  assert.equal(mountCamera("gorila").lift(1, false), 1.17);
});
