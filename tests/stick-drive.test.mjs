import test from "node:test";
import assert from "node:assert/strict";
import { truckStickDrive } from "../src/game/player/stick-drive.ts";

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test("delivery truck: stick up drives straight, gas follows push distance", () => {
  const s = truckStickDrive(0, -0.5);
  close(s.throttle, 0.5);
  close(s.steer, 0);
});

test("delivery truck: stick left alone drives forward while turning left", () => {
  const s = truckStickDrive(-1, 0);
  close(s.throttle, 1);
  close(s.steer, -1);
  const r = truckStickDrive(0.6, 0);
  close(r.throttle, 0.6);
  close(r.steer, 1);
});

test("delivery truck: diagonal is half steer at full gas", () => {
  const s = truckStickDrive(Math.SQRT1_2, -Math.SQRT1_2);
  close(s.throttle, 1);
  close(s.steer, 0.5);
});

test("delivery truck: down-sideways still turns forward at full lock", () => {
  const s = truckStickDrive(-0.8, 0.5);
  assert.ok(s.throttle > 0);
  close(s.steer, -1);
});

test("delivery truck: stick down means reverse", () => {
  const s = truckStickDrive(0, 1);
  close(s.throttle, -1);
  close(s.steer, 0);
  const d = truckStickDrive(-0.2, 0.9);
  assert.ok(d.throttle < 0 && d.steer < 0 && d.steer >= -1);
});

test("delivery truck: centered stick does nothing", () => {
  assert.deepEqual(truckStickDrive(0, 0), { throttle: 0, steer: 0 });
});
