import { onHiRoad } from "../src/game/world/bundaran-hi.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { Patrol, reportBump, patrolBumps, chaseTarget } from "../src/game/traffic/pursuit.ts";
import { STOP, besideDoor, heldAt, officerWalk } from "../src/game/traffic/police-stop.ts";
import { PATROL_WAGON } from "../src/game/traffic/patrol-car.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";
import { vehiclesOverlap } from "../src/game/traffic/traffic-math.ts";
import { CITY_ROUTES, isPatrol } from "../src/game/traffic/city-routes.ts";
import { samplePath, pathLength, contains } from "../src/game/world/outdoor-layout.ts";
import { JAKARTA_GROUND_ROADS } from "../src/game/world/jakarta.ts";

const id = "jakarta-scbd-0";
const bump = { vehicle: "car", driver: "me", at: 1000 };
const home = { x: 1.6, y: 0, z: -400, yaw: 0, speed: 0 };
const cop = { ...home, dx: 0, dz: 1 };
const free = () => false;
const pursuit = () => {
  const p = new Patrol();
  p.start(bump, cop, 1000);
  return p;
};

test("only a nearby patrol and the current driver in the same world can trigger a pursuit", () => {
  const ride = {
    id: "car",
    pose: home,
    occupants: [{ connectionId: "me", seat: 0, status: "active" }],
  };
  reportBump("jakarta-scbd-1", bump, cop, home);
  for (const invalid of [{ x: 100 }, { y: 5 }, { gang: 1 }])
    reportBump(id, bump, cop, { ...home, ...invalid });
  assert.equal(patrolBumps.size, 0);
  reportBump(id, bump, cop, home);
  assert.equal(patrolBumps.get(id), bump);
  patrolBumps.clear();
  assert.equal(chaseTarget(bump, [ride], new Map()), home);
  assert.equal(chaseTarget({ ...bump, driver: "other" }, [ride], new Map()), undefined);
  assert.equal(chaseTarget(bump, [ride], new Map([["car", { ...home, gang: 3 }]])), undefined);
  ride.occupants[0].seat = 1;
  assert.equal(chaseTarget(bump, [ride], new Map()), undefined);
  const p = new Patrol();
  p.start(bump, cop, 5000);
  assert.equal(p.state, null);
});

test("patrol follows a bend through SCBD, stops behind driver, returns to the original circuit", () => {
  const p = pursuit();
  const goal = { ...home, x: 60, z: -330.8, yaw: Math.PI / 2 };
  let speed = 0,
    near = false,
    released = false;
  for (let i = 0; i < 1100 && p.state; i++) {
    const prev = { ...p.state };
    speed = p.step(goal, home, speed, 1000 + 50 * i, 0.05, free);
    const point = p.state ?? home;
    assert.ok(Math.hypot(point.x - prev.x, point.z - prev.z) <= 1.41);
    assert.ok(
      JAKARTA_GROUND_ROADS.some((r) => contains(r.bounds, point)),
      JSON.stringify(point),
    );
    if (p.state?.stoppedAt) near = true;
    if (near && !p.state?.driver) released = true;
  }
  assert.ok(near && released);
  assert.equal(p.state, null);
});

test("patrol stays on asphalt when a moving driver turns near a ramp or a side street", () => {
  for (const { cars, lane } of CITY_ROUTES.filter((r) => isPatrol(r.cars[0].id))) {
    const length = pathLength(lane.points);
    const sample = (distance) => {
      const p = samplePath(lane.points, distance % length);
      return { ...p, y: 0, yaw: Math.atan2(p.dx, p.dz), speed: 13 };
    };
    const origin = sample(0),
      patrol = new Patrol();
    patrol.start(bump, origin, 1000);
    let speed = 0;
    for (let i = 0; i * 0.65 < length; i++) {
      const goal = sample(5 + i * 0.65);
      speed = patrol.step(goal, origin, speed, 1000 + i * 50, 0.05, free);
      const car = patrol.state;
      assert.ok(car?.driver && Math.hypot(car.x - goal.x, car.z - goal.z) < 60, lane.id);
      assert.ok(
        onHiRoad(car) || JAKARTA_GROUND_ROADS.some((r) => contains(r.bounds, car)),
        lane.id,
      );
    }
  }
});

test("the officer needs one continuous stop, which survives a change of traffic host", () => {
  const p = pursuit(),
    target = { ...home, z: -392 };
  p.step(target, home, 0, 1000, 0.05, free);
  p.step({ ...target, speed: 1 }, home, 0, 3800, 0.05, free);
  p.step(target, home, 0, 3900, 0.05, free);
  const follower = new Patrol();
  follower.adopt(p.state);
  follower.step(target, home, 0, 3900 + STOP.leave, 0.05, free);
  // After the talk the driver may go without being chased again.
  follower.step({ ...target, speed: 9 }, home, 0, 3899 + STOP.end, 0.05, free);
  assert.equal(follower.state.driver, "me");
  assert.equal(follower.state.stoppedAt, 3900);
  follower.step(target, home, 0, 3900 + STOP.end, 0.05, free);
  assert.ok(!follower.state?.driver);
  assert.equal(p.state.driver, "me");
});

test("the car is held from three seconds after stopping until the officer is done", () => {
  assert.equal(heldAt(0, 5000), false);
  assert.equal(heldAt(undefined, 5000), false);
  assert.equal(heldAt(1000, 3999), false);
  assert.equal(heldAt(1000, 4000), true);
  assert.equal(heldAt(1000, 999 + STOP.leave), true);
  assert.equal(heldAt(1000, 1000 + STOP.leave), false);
});

test("patrol brakes for obstacles and releases a driver who leaves or stays beyond 120 m", () => {
  const p = pursuit(),
    target = { ...home, z: -200, speed: 10 };
  assert.equal(
    p.step(target, home, 10, 1000, 0.05, () => true),
    0,
  );
  assert.equal(p.state.z, home.z);
  p.step(target, home, 0, 8999, 0.05, () => true);
  assert.equal(p.state.driver, "me");
  p.step(target, home, 0, 9000, 0.05, free);
  assert.equal(p.state, null);
  const bridge = pursuit();
  for (const now of [1000, 4500]) bridge.step({ ...home, y: 6 }, home, 0, now, 0.05, free);
  assert.equal(bridge.state.driver, "me");
  const onFoot = pursuit();
  onFoot.step(undefined, home, 0, 1000, 0.05, free);
  assert.equal(onFoot.state, null);
  assert.equal(vehiclesOverlap(cop, { ...cop, y: 6 }), false);
});

test("a driver who runs the checkpoint is chased from the gate along the road", () => {
  const far = { ...cop, x: -400, z: -998 };
  const runner = { x: -155, y: 0, z: -620, yaw: 0, speed: 12 };
  reportBump("jakarta-scbd-0", bump, far, runner);
  reportBump("jakarta-senayan-0", bump, far, { ...runner, x: -300 });
  assert.equal(patrolBumps.size, 0);
  reportBump("jakarta-senayan-0", bump, far, runner);
  const p = new Patrol();
  p.start(patrolBumps.get("jakarta-senayan-0"), far, 1000);
  patrolBumps.clear();
  assert.equal(p.state.z, -672);
  let speed = 0;
  const parked = { ...runner, z: -560, speed: 0 };
  for (let i = 0; i < 600 && !p.state.stoppedAt; i++) {
    speed = p.step(parked, home, speed, 1000 + 50 * i, 0.05, free);
    assert.ok(JAKARTA_GROUND_ROADS.some((r) => contains(r.bounds, p.state)));
  }
  assert.ok(p.state.stoppedAt);
});

test("the officer walks round every car to its driver and back without crossing the body", () => {
  const patrol = { x: 0, z: -11, yaw: 0 };
  for (const model of ["sedan", "sport", "luxury-van", "motorcycle"]) {
    for (const yaw of [0, 0.4, Math.PI]) {
      const car = VEHICLE_DEFINITIONS[model];
      const ride = { x: 0, z: 0, yaw };
      const at = (age) => officerWalk(age, patrol, PATROL_WAGON, ride, car);
      assert.equal(at(STOP.walk - 1), null);
      assert.equal(at(STOP.end), null);
      const talk = at(STOP.talk);
      assert.ok(talk.talking && !talk.moving);
      const window = besideDoor(ride, car);
      assert.deepEqual([talk.x, talk.z], [window.x, window.z]);
      let last = at(STOP.walk);
      for (let age = STOP.walk; age < STOP.end; age += 50) {
        const p = at(age);
        assert.ok(Math.hypot(p.x - last.x, p.z - last.z) < 0.35, "no jumps");
        const x = p.x * Math.cos(yaw) - p.z * Math.sin(yaw),
          z = p.x * Math.sin(yaw) + p.z * Math.cos(yaw);
        assert.ok(
          Math.abs(x) > car.collision.half[0] + 0.3 || Math.abs(z) > car.collision.half[2] + 0.3,
          `${model} ${yaw} ${age}`,
        );
        last = p;
      }
    }
  }
});
