import assert from "node:assert/strict";
import { test } from "node:test";
import { PerspectiveCamera, Vector3 } from "three";
import { PITCH_MIN, aimIndoorCamera } from "../src/game/player/walk-camera.ts";
import {
  CINEMA,
  CINEMA_SEATS,
  SCREEN,
  STUDIO_X,
  cinemaSeatView,
} from "../src/game/entertainment/layout.ts";

test("indoor look reaches the same elevation in open rooms and when pushed up against shelves", () => {
  const camera = new PerspectiveCamera(58, 844 / 390, 0.06, 300);
  const focus = new Vector3(0, 1.38, 0);
  const direction = new Vector3();
  // Normal boom, short collision fallback, stairs and level home/warung orbit.
  for (const [back, lift] of [
    [4.4, 0.35],
    [2.1, 1.6],
    [0.15, 1.3],
    [1, 0],
  ]) {
    for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const eye = focus.clone().add(new Vector3(Math.sin(yaw) * back, lift, Math.cos(yaw) * back));
      camera.position.copy(eye);
      let last = -Infinity;
      for (let i = 0; i <= 20; i++) {
        aimIndoorCamera(camera, focus, PITCH_MIN * (i / 20));
        camera.getWorldDirection(direction);
        const elevation = Math.asin(direction.y);
        assert.ok(elevation > last && elevation < Math.PI / 2);
        assert.ok(direction.x * Math.sin(yaw) + direction.z * Math.cos(yaw) < 0);
        assert.ok(camera.position.equals(eye));
        last = elevation;
      }
      assert.ok(Math.abs(last + PITCH_MIN) < 1e-6);
      aimIndoorCamera(camera, focus, 0.25);
      assert.ok(
        camera.getWorldDirection(direction).distanceTo(focus.clone().sub(eye).normalize()) < 1e-6,
      );
    }
  }
});

test("a cinema seat starts facing its own screen and accepts free yaw and pitch at eye level", () => {
  const camera = new PerspectiveCamera(58, 1024 / 768);
  for (const seat of CINEMA_SEATS) {
    const { x, y, z, yaw, pitch } = cinemaSeatView(seat);
    const target = new Vector3(
      CINEMA.block.x + seat.side * STUDIO_X,
      SCREEN.y,
      CINEMA.block.z + SCREEN.z,
    );
    camera.position.set(x, y, z);
    camera.rotation.set(-pitch, yaw, 0, "YXZ");
    const facing = camera.getWorldDirection(new Vector3());
    assert.ok(facing.distanceTo(target.sub(camera.position).normalize()) < 1e-6, seat.id);
    camera.rotation.set(-PITCH_MIN, yaw + Math.PI, 0, "YXZ");
    assert.ok(camera.getWorldDirection(facing).y > 0.98);
  }
});
