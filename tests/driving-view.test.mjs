import assert from "node:assert/strict";
import test from "node:test";
import { drivingView } from "../src/ui/minimap/driving-view.ts";

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, a + " != " + b);

test("the car stays below centre and the road ahead stays up through a whole turn", () => {
  for (const size of [128, 200]) {
    for (let i = -8; i <= 8; i++) {
      const yaw = (i * Math.PI) / 8;
      const x = 77,
        z = -52;
      const view = drivingView({ x, z, yaw }, size, 200);
      const center = view.project(x, z);
      close(center.x, size / 2);
      assert.ok(center.y > size / 2 && center.y < size * 0.7);
      const ahead = view.project(x + 40 * Math.sin(yaw), z + 40 * Math.cos(yaw));
      close(ahead.x, center.x);
      close(ahead.y, center.y - 40 * view.scale);
      const right = view.project(x - 40 * Math.cos(yaw), z + 40 * Math.sin(yaw));
      close(right.x, center.x + 40 * view.scale);
      close(right.y, center.y);
    }
  }
});

test("north moves around the compass rim and zoom changes only the road scale", () => {
  for (const [yaw, nx, ny] of [
    [0, 100, 190],
    [Math.PI / 2, 10, 100],
    [Math.PI, 100, 10],
    [-Math.PI / 2, 190, 100],
  ]) {
    const pose = { x: 0, z: 0, yaw };
    const near = drivingView(pose, 200, 200);
    const far = drivingView(pose, 200, 400);
    for (const view of [near, far]) {
      close(view.northX, nx);
      close(view.northY, ny);
      assert.deepEqual(view.project(0, 0), { x: 100, y: 122 });
    }
    close(far.scale, near.scale / 2);
  }
});
