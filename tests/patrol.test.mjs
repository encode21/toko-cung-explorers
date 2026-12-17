import { onHiRoad } from "../src/game/world/bundaran-hi.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { Patrol, reportBump, patrolBumps, chaseTarget } from "../src/game/traffic/pursuit.ts";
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
  for (const invalid of [{ x: 50 }, { y: 5 }, { gang: 1 }])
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

test("a stop needs three continuous seconds and survives a change of traffic host", () => {
  const p = pursuit(),
    target = { ...home, z: -392 };
  p.step(target, home, 0, 1000, 0.05, free);
  p.step({ ...target, speed: 1 }, home, 0, 3800, 0.05, free);
  p.step(target, home, 0, 3900, 0.05, free);
  const follower = new Patrol();
  follower.adopt(p.state);
  follower.step(target, home, 0, 6899, 0.05, free);
  assert.equal(follower.state.driver, "me");
  follower.step(target, home, 0, 6900, 0.05, free);
  assert.ok(!follower.state?.driver);
  assert.equal(p.state.driver, "me");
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
