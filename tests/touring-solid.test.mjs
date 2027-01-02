import test from "node:test";
import assert from "node:assert/strict";
import { Group, Object3D, Vector3 } from "three";
import { beam, raise, registerRaised } from "../src/game/touring/raised.ts";
import { createCones, hitCone, stepCone } from "../src/game/touring/roadside/cone-motion.ts";
import {
  clearOf,
  createMechanic,
  endTyreWork,
  punctured,
  startTyreWork,
  stepMechanic,
  tyreName,
  tyrePlace,
  tyrePose,
  tyreWalkSpeed,
  TYRE_SECONDS,
} from "../src/game/touring/roadside/tyre-work.ts";
import { createBodyPose } from "../src/game/avatar/body-pose.ts";
import { fallLimbs } from "../src/game/vehicles/fall-motion.ts";
import { shiftCut } from "../src/game/vehicles/bike-feel.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";
import { nearestRest, restAreas, roadLevel } from "../src/game/touring/model.ts";
import { PAKIS_MOUTH } from "../src/game/touring/pakis.ts";

test("a kerb lifts the wheel gradually and stops counting once its chunk unloads", () => {
  const remove = registerRaised([beam([0, 5.2, 0], [0, 5.2, 10], 0.15)]);
  const at = (x) => raise(x, 5, 5);
  assert.ok(Math.abs(at(0) - 5.2) < 1e-6);
  assert.equal(at(2), 5);
  for (let x = -2; x < 2; x += 0.02) assert.ok(Math.abs(at(x + 0.02) - at(x)) < 0.03, `${x}`);
  // A beam never pulls the ground down.
  assert.equal(raise(0, 5, 6), 6);
  remove();
  assert.equal(at(0), 5);
});

test("a cone falls away from the car, comes to rest on the road and is put back up", () => {
  const [cone] = createCones([[0, 0]]);
  const half = [0.9, 2.2];
  assert.ok(!hitCone(cone, { x: 3, z: 0, yaw: 0, speed: 10 }, half));
  assert.ok(!hitCone(cone, { x: 0, z: -2, yaw: 0, speed: 0 }, half));
  assert.ok(hitCone(cone, { x: 0, z: -2, yaw: 0, speed: 10 }, half));
  for (let t = 0; t < 8; t += 1 / 60) {
    stepCone(cone, 1 / 60);
    assert.ok(cone.y >= 0);
  }
  assert.ok(cone.tilt > 1.3 && cone.z > 1 && cone.y < 0.2);
  assert.equal(stepCone(cone, 1 / 60), false);
  for (let t = 0; t < 40; t += 0.1) stepCone(cone, 0.1);
  assert.deepEqual([cone.x, cone.y, cone.z, cone.tilt, cone.down], [0, 0, 0, 0, false]);
  // Thrown onto a landslide, it lies on top of the soil.
  hitCone(cone, { x: 0, z: -2, yaw: 0, speed: 10 }, half);
  for (let t = 0; t < 8; t += 1 / 60) stepCone(cone, 1 / 60, 0.6);
  assert.ok(cone.y > 0.6 && cone.y < 0.8);
});

test("nails take both tyres of one side, a pothole one, and every wheel has a place to squat", () => {
  const pose = { x: 10, y: 0, z: 5, yaw: 0.7, speed: 0 };
  for (const [model, { wheels, collision }] of Object.entries(VEHICLE_DEFINITIONS)) {
    if (!wheels?.length) continue;
    const bike = Math.abs(wheels[0][0]) < 0.1;
    for (const x of new Set(wheels.map((w) => w[0]))) {
      const nails = punctured(model, x, "paku");
      assert.equal(punctured(model, x, "lubang").length, 1, model);
      if (bike) assert.match(tyreName(model, nails[0]), /^Ban belakang$/);
      else assert.ok(nails.every((i) => wheels[i][0] === x));
    }
    wheels.forEach((_, i) => {
      for (const from of [
        [10, 0, 0],
        [10, 0, 10],
      ]) {
        const { spot, hub } = tyrePlace(model, pose, i, from);
        assert.ok(clearOf(pose, collision.half)(spot, spot), `${model} ${i}`);
        assert.ok(Math.hypot(spot[0] - hub[0], spot[2] - hub[2]) < 1.3, `${model} ${i}`);
      }
    });
  }
});

test("the repairer visits every flat tyre without walking through the car, then goes home", () => {
  const pose = { x: 0, y: 0, z: 0, yaw: 0, speed: 0 };
  const service = { model: "sedan", pose, tyres: [1, 0, 3], gone: false };
  const { half } = VEHICLE_DEFINITIONS.sedan.collision;
  const m = createMechanic(5, 0, 0);
  const seen = new Map();
  let time = 0;
  while (!stepMechanic(m, 1 / 30, service) && time < 90) {
    time += 1 / 30;
    assert.ok(Math.abs(m.x) > half[0] || Math.abs(m.z) > half[2], `${m.x}, ${m.z}`);
    if (m.hub && m.worked) seen.set(m.tyre, (seen.get(m.tyre) ?? 0) + 1 / 30);
  }
  assert.ok(time < 60, `${time}`);
  assert.deepEqual([...seen.keys()], [0, 1, 2]);
  for (const worked of seen.values()) assert.ok(Math.abs(worked - TYRE_SECONDS) < 0.1);
  assert.ok(Math.hypot(m.x - 5, m.z) < 0.15);
  // Driving off halfway sends the repairer home.
  const left = createMechanic(5, 0, 0);
  for (let i = 0; i < 90; i++) stepMechanic(left, 1 / 30, service);
  let done = false;
  for (let i = 0; i < 600 && !done; i++)
    done = stepMechanic(left, 1 / 30, { ...service, gone: true });
  assert.ok(done && Math.hypot(left.x - 5, left.z) < 0.15);
});

test("the walk to a wheel ends quietly when the player teleports or boards", () => {
  for (const leave of ["teleport", "board"]) {
    const stops = [];
    let riding = false;
    startTyreWork({
      place: () => ({ hub: [3, 0.4, 0], spot: [2, 0.93, 0] }),
      path: (_, spot) => [spot],
      ready: () => !riding,
      arrive: () => assert.fail("arrived"),
      stop: (blocked) => {
        stops.push(blocked);
        endTyreWork();
      },
    });
    const walk = (x) => tyreWalkSpeed({ x, y: 0.93, z: 0 }, 1 / 60, new Vector3(), !riding, false);
    assert.ok(walk(0) > 0, leave);
    if (leave === "board") riding = true;
    assert.equal(walk(leave === "board" ? 0 : 900), 0);
    assert.deepEqual(stops, [false], leave);
    assert.equal(walk(0), 0);
  }
});

/** The explorer has no spine joints, unlike the other avatars. */
function rig(spine) {
  const scene = new Group();
  const bone = (name, parent, x, y) => {
    const o = new Object3D();
    o.name = name;
    o.position.set(x, y, 0);
    parent.add(o);
    return o;
  };
  const hips = bone(spine ? "Hips" : "Body", scene, 0, 0.5);
  const chest = spine ? bone("Spine", hips, 0, 0.2) : hips;
  bone("Head", chest, 0, spine ? 0.25 : 0.45);
  for (const [side, x] of [
    ["Left", 0.1],
    ["Right", -0.1],
  ]) {
    bone(`${side}Foot`, bone(`${side}Knee`, bone(`${side}Leg`, hips, x, 0), 0, -0.22), 0, -0.22);
    bone(`${side}Elbow`, bone(`${side}Arm`, chest, x * 2, spine ? 0.2 : 0.4), x * 1.5, 0);
  }
  return scene;
}

test("a limp or squatting body rests on the road on every skeleton", () => {
  for (const spine of [true, false])
    for (const pose of [
      { ...fallLimbs(0.5, true, 1), weight: 1, ground: 0, contact: 1 },
      { ...fallLimbs(0.5, false, 1), weight: 1, ground: 0, contact: 1 },
      tyrePose([0, 0.4, 0.5], { x: 0, z: 0 }, 0, 1),
    ]) {
      const scene = rig(spine);
      createBodyPose(scene).apply(pose);
      scene.updateWorldMatrix(true, true);
      const heights = [];
      scene.traverse((o) => o.name && heights.push(o.getWorldPosition(new Vector3()).y));
      assert.ok(Math.min(...heights) > -0.02, `${Math.min(...heights)}`);
      assert.ok(Math.min(...heights) < 0.3 && Math.max(...heights) < 1.3, `${heights}`);
    }
});

test("only a moving vehicle with a fresh upshift feels the gear change", () => {
  const box = { lift: 1, upshiftAge: 0.1 };
  assert.equal(shiftCut(box, 20), 1);
  assert.equal(shiftCut(box, 0), 0);
  assert.equal(shiftCut({ ...box, upshiftAge: 1 }, 20), 0);
  assert.equal(shiftCut(undefined, 20), 0);
});

test("recovery on the road leads to the closest rest area, never back to the city", () => {
  for (const rest of restAreas.slice(1)) {
    const [x, , z] = rest.center;
    assert.equal(nearestRest(x + 5, z), rest);
  }
  assert.notEqual(nearestRest(restAreas[0].center[0], restAreas[0].center[2]), restAreas[0]);
});

test("the Malang road joins the main road without a step", () => {
  for (let z = 7278; z <= 7290; z += 2) {
    let last;
    for (let x = PAKIS_MOUTH - 60; x < PAKIS_MOUTH + 16; x += 0.5) {
      const y = roadLevel(x, z);
      if (y !== undefined && y !== null && last !== undefined)
        assert.ok(Math.abs(y - last) < 0.08, `${x}, ${z}: ${last} → ${y}`);
      last = y ?? undefined;
    }
    assert.ok(last !== undefined, `${z}`);
  }
});
