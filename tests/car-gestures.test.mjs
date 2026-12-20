import assert from "node:assert/strict";
import test from "node:test";
import { setCarIgnition, useCarControls } from "../src/game/vehicles/car-controls.ts";
import { createCarGestures } from "../src/ui/hud/car-gestures.ts";

const controls = useCarControls.getState;
const button = (action) => ({
  dataset: { vehicleDriveAction: action },
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }),
});

test("the most recent direction wins without dropping the other thumb's gas", () => {
  setCarIgnition("car");
  const input = createCarGestures();
  input.start(button("gas"), 0, 0, 0);
  input.start(button("left"), 1, 0, 0);
  assert.equal(controls().steer, -1);
  input.start(button("right"), 2, 0, 0);
  assert.equal(controls().steer, 1);
  input.end(2);
  assert.equal(controls().steer, -1);
  assert.ok(controls().gas);
  input.reset();
  assert.equal(controls().steer, 0);
  assert.equal(controls().gas, false);
  input.start(button("right"), 3, 0, 0);
  input.end(3);
  assert.equal(controls().steer, 0);
  setCarIgnition(null);
});

test("bike pedals work without starting a car engine", () => {
  setCarIgnition(null);
  const bike = createCarGestures(true);
  bike.start(button("gas"), 1, 0, 0);
  assert.equal(controls().gas, true);
  bike.end(1);
  assert.equal(controls().gas, false);
  assert.equal(controls().vehicleId, null);
  createCarGestures().start(button("gas"), 1, 0, 0);
  assert.equal(controls().gas, false);
});

test("a steering drag and pedals track separate fingers until release or cancel", () => {
  setCarIgnition("car");
  const gestures = createCarGestures();
  assert.equal(gestures.start(button("ignition"), 0, 0, 0), false);
  gestures.start(button("steering"), 0, 50, 50);
  gestures.start(button("gas"), 1, 0, 0);
  gestures.start(button("brake"), 2, 0, 0);
  gestures.move(0, 29, 50);
  gestures.move(1, 100, 90);
  gestures.end(8);
  assert.equal(controls().steer, -0.5);
  assert.equal(controls().gas, true);
  assert.equal(controls().brake, true);
  gestures.end(2);
  assert.equal(controls().brake, false);
  assert.equal(controls().gas, true);
  gestures.move(0, 200, 0);
  assert.equal(controls().steer, 1);
  gestures.reset();
  gestures.move(0, 0, 0);
  assert.equal(controls().steer, 0);
  assert.equal(controls().gas, false);
  assert.equal(controls().vehicleId, "car");
  setCarIgnition(null);
  gestures.start(button("gas"), 3, 0, 0);
  assert.equal(controls().gas, false);
});

test("the rim follows short turns across the angle wrap and springs back on release", () => {
  const gestures = createCarGestures();
  gestures.start(button("steering"), 1, 0, 55);
  gestures.move(1, 0, 45);
  assert.ok(controls().steer > 0 && controls().steer < 0.2);
  gestures.move(1, 0, 75);
  assert.ok(controls().steer < 0 && controls().steer > -0.3);
  gestures.end(1);
  assert.equal(controls().steer, 0);
});
