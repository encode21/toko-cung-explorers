import test from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import { BoardingCamera } from "../src/game/player/boarding-camera.ts";
import { VEHICLE_DEFINITIONS, vehicleSeatAnchor } from "../src/game/vehicles/definitions.ts";
import {
  boardingDoor,
  syncBoardingClocks,
  transitionProgress,
} from "../src/game/vehicles/boarding.ts";
import { doorAngle, rideSeatPose, slideDoor } from "../src/game/vehicles/model.ts";

const pose = { x: 0, y: 0, z: 0, yaw: 0, speed: 0 };
function ride(model, index, phase) {
  const door = VEHICLE_DEFINITIONS[model].seats[index].door;
  const transition = { phase, startedAt: 0, durationMs: 2000, from: door, to: door };
  const seat = { seat: index, connectionId: "me", status: "active", transition };
  return { model, id: "car", pose, occupants: [seat] };
}
const point = ({ x, y, z }) => new Vector3(x, y, z);

test("the first step starts at the live character position and heading", () => {
  const car = ride("sedan", 0, "entering");
  const [x, y, z] = car.occupants[0].transition.to;
  const origin = { x: x + 0.21, y: y - 0.1, z: z - 0.19, ry: -1.6 };
  const start = rideSeatPose(car, pose, "me", 0, undefined, origin);
  assert.ok(point(start).distanceTo(point(origin)) < 1e-8);
  assert.ok(Math.abs(start.ry - origin.ry) < 1e-8);
  assert.deepEqual(
    rideSeatPose(car, pose, "me", 2000, undefined, origin),
    vehicleSeatAnchor("sedan", pose, 0),
  );
});

test("entry and exit retrace a smooth path through the correct open panel for each seat", () => {
  for (const [model, { seats }] of Object.entries(VEHICLE_DEFINITIONS)) {
    for (const [index, spec] of seats.entries()) {
      const door = seats[spec.doorSeat ?? index];
      if (!door.hinge) continue;
      const enter = ride(model, index, "entering");
      const leave = ride(model, index, "exiting");
      for (const car of [enter, leave]) {
        const seat = car.occupants[0];
        assert.equal(boardingDoor(car, seat), door);
        for (const ms of [0, 1000, 2000]) {
          const open = ms === 1000;
          if (door.slide) {
            const pos = { x: 0, z: 0 };
            slideDoor(pos, door.slide, seat, ms);
            assert.deepEqual(pos, open ? door.slide : { x: 0, z: 0 });
          } else assert.equal(doorAngle(seat, ms), open ? 1.05 : 0);
        }
      }
      let previous = new Vector3(...spec.door);
      for (let ms = 0; ms <= 2000; ms += 10) {
        const a = point(rideSeatPose(enter, pose, "me", ms));
        const b = point(rideSeatPose(leave, pose, "me", 2000 - ms));
        assert.ok(a.distanceTo(b) < 1e-8, model);
        assert.ok(a.distanceTo(previous) < 0.07, model);
        previous = a;
      }
      assert.deepEqual(previous, point(vehicleSeatAnchor(model, pose, index)));
    }
  }
});

const chaseEye = new Vector3(0, 2.74, -7.22);
const chaseFocus = new Vector3(0, 1.95, 0);
function shot(car, eye = chaseEye.clone(), focus = chaseFocus.clone()) {
  const camera = new BoardingCamera();
  const tick = (ms, snapshot = car) =>
    camera.update(snapshot, snapshot.occupants[0], pose, ms, eye, focus, chaseEye, chaseFocus);
  return { tick, eye, focus };
}

test("camera follows the occupied side and joins the chase view without a cut", () => {
  for (const model of ["sedan", "family-mpv"]) {
    const side = Math.sign(VEHICLE_DEFINITIONS[model].seats[0].door[0]);
    const entering = shot(ride(model, 0, "entering"), new Vector3(3, 2, -4), new Vector3(1, 1, 0));
    const exiting = shot(ride(model, 0, "exiting"));
    for (const view of [entering, exiting]) {
      const eye = view.eye.clone(),
        focus = view.focus.clone();
      assert.ok(view.tick(0));
      assert.ok(view.eye.distanceTo(eye) < 1e-8);
      assert.deepEqual(view.focus, focus);
      view.tick(1100);
      assert.ok(view.eye.x * side > 2 && view.focus.x * side > 0);
      view.tick(2000);
    }
    assert.ok(entering.eye.distanceTo(chaseEye) < 1e-8);
    assert.ok(entering.focus.distanceTo(chaseFocus) < 1e-8);
    assert.ok(exiting.eye.x * side > 2);
  }
});

test("a near-opposite orbit keeps its direction as the door opens and snapshots refresh", () => {
  const car = ride("sedan", 0, "entering");
  const yaw = -0.62;
  const view = shot(
    car,
    new Vector3(4 * Math.sin(yaw), 2, 4 * Math.cos(yaw)),
    new Vector3(0, 1, 0),
  );
  const stable = shot(car, view.eye.clone(), view.focus.clone());
  for (let ms = 0; ms <= 2000; ms += 10) {
    const previous = view.eye.clone();
    view.tick(ms, structuredClone(car));
    stable.tick(ms);
    assert.ok(previous.distanceTo(view.eye) < 0.3, `orbit jumps at ${ms} ms`);
    assert.deepEqual(view.eye, stable.eye);
    assert.deepEqual(view.focus, stable.focus);
  }
});

test("riders step up from either side without a door and return along the same arc", () => {
  for (const model of ["motorcycle", "scooter", "sport-bike", "cung-eclipse"]) {
    for (const index of [0, 1]) {
      const enter = ride(model, index, "entering");
      const leave = ride(model, index, "exiting");
      const seat = enter.occupants[0];
      assert.equal(boardingDoor(enter, seat), undefined);
      const view = shot(enter);
      assert(view.tick(1000));
      assert(view.eye.distanceTo(chaseEye) > 1);
      let last = point(rideSeatPose(enter, pose, "me", 0));
      assert(last.distanceTo(new Vector3(...seat.transition.from)) < 1e-8);
      for (let ms = 0; ms <= 2000; ms += 10) {
        const a = rideSeatPose(enter, pose, "me", ms);
        const b = rideSeatPose(leave, pose, "me", 2000 - ms);
        assert(point(a).distanceTo(point(b)) < 1e-8);
        assert(Math.abs(a.ry - b.ry) < 1e-8);
        assert(point(a).distanceTo(last) < 0.035);
        last = point(a);
      }
      assert.deepEqual(last, point(vehicleSeatAnchor(model, pose, index)));
      const snapshot = structuredClone(enter);
      syncBoardingClocks([enter], [snapshot], -120);
      assert.deepEqual(
        rideSeatPose(snapshot, pose, "me", 880),
        rideSeatPose(enter, pose, "me", 1000),
      );
    }
  }
});

test("a rider mounting from the far side mirrors the usual approach", () => {
  const usual = ride("cung-eclipse", 0, "entering");
  const far = structuredClone(usual);
  const t = far.occupants[0].transition;
  t.from = t.to = [2 * pose.x - t.to[0], t.to[1], t.to[2]];
  for (let ms = 0; ms <= 2000; ms += 100) {
    const a = rideSeatPose(usual, pose, "me", ms);
    const b = rideSeatPose(far, pose, "me", ms);
    assert(Math.abs(a.x - pose.x + (b.x - pose.x)) < 1e-8);
    assert(Math.abs(a.ry - pose.yaw + (b.ry - pose.yaw)) < 1e-8);
  }
});

test("seated riders leave the current camera untouched", () => {
  for (const car of [ride("motorcycle", 0, "seated"), ride("sedan", 0, "seated")]) {
    const view = shot(car);
    assert.equal(view.tick(1000), false);
    assert.deepEqual(view.eye, chaseEye);
    assert.deepEqual(view.focus, chaseFocus);
  }
});

test("a delayed poll cannot rewind the door, character or camera, or bias the next phase", () => {
  const first = ride("sedan", 0, "entering");
  const second = structuredClone(first);
  const third = structuredClone(first);
  const reference = shot(first);
  const actual = shot(first);
  reference.tick(0);
  actual.tick(0);
  syncBoardingClocks([first], [second], -135);
  syncBoardingClocks([second], [third], 65);
  for (const [snapshot, ms] of [
    [second, 365],
    [third, 930],
  ]) {
    const expected = ms + (snapshot === second ? 135 : 70);
    const person = snapshot.occupants[0];
    assert.equal(person.transition.startedAt, 0);
    assert.equal(transitionProgress(person, ms), expected / 2000);
    assert.equal(doorAngle(person, ms), doorAngle(first.occupants[0], expected));
    assert.deepEqual(
      rideSeatPose(snapshot, pose, "me", ms),
      rideSeatPose(first, pose, "me", expected),
    );
    actual.tick(ms, snapshot);
    reference.tick(expected);
    assert.deepEqual(actual.eye, reference.eye);
  }
  const leave = ride("sedan", 0, "exiting");
  syncBoardingClocks([third], [leave], 35);
  assert.equal(transitionProgress(leave.occupants[0], 500), 0.25);
});
