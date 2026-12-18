import { advanceRide, rideSteering } from "../src/game/vehicles/model.ts";
import { vehiclePerformance } from "../src/game/vehicles/performance.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  inBromo,
  routes,
  elevation,
  drivable,
  tollCrossing,
  setHeightData,
} from "../src/game/bromo/model.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";
import { boundaryDepth } from "../src/game/vehicles/boundary.ts";

setHeightData(readFileSync(new URL("../public/assets/bromo/height.bin", import.meta.url)).buffer);

test("Bromo is separate from existing worlds and the gate keeps the incoming lane clear", () => {
  for (const p of [
    [-3000, 0],
    [-3000, 1500],
    [900, 0],
    [0, 0],
    [6000, 3000],
  ])
    assert.equal(inBromo(...p), false);
  const car = { x: 683, y: 0, z: 17, yaw: Math.PI / 2, speed: 10 };
  assert.equal(tollCrossing(car, false), null);
  const to = tollCrossing(car, true);
  assert.ok(inBromo(to.x, to.z));
  assert.equal(elevation(to.x, to.z), to.y);
  assert.equal(tollCrossing(to, true), null);
  const back = tollCrossing({ ...to, x: -8497, z: 3376, yaw: 0, speed: 10 }, true);
  assert.equal(inBromo(back.x, back.z), false);
  assert.equal(tollCrossing(back, true), null);
});

test("Hardtop holds six. All driving centre lines support the whole vehicle and use the Blender grid", () => {
  assert.equal(VEHICLE_DEFINITIONS["bromo-jeep"].seats.length, 6);
  for (const [id, path] of Object.entries(routes)) {
    if (id === "walk") continue;
    const jeep = id !== "malang";
    const { half } = VEHICLE_DEFINITIONS[jeep ? "bromo-jeep" : "family-mpv"].collision;
    let metres = 0;
    for (let i = 1; i < path.length; i++) {
      const [x, z] = path[i],
        [px, pz] = path[i - 1];
      if (z > 3380) continue;
      const distance = Math.hypot(x - px, z - pz);
      const p = { x, z, y: elevation(x, z), speed: 12, yaw: Math.atan2(x - px, z - pz) };
      metres += distance;
      assert.ok(p.y > 200 && p.y <= 1300);
      assert.ok(Math.abs(p.y - elevation(px, pz)) / distance < 0.35, id + " grade at " + [x, z]);
      assert.ok(
        boundaryDepth(p, half, (a, b) =>
          drivable(a, b, { model: jeep ? "bromo-jeep" : "family-mpv", personal: true }),
        ) <= 0,
        id + " blocked at " + [x, z],
      );
    }
    assert.ok(metres > 5000);
  }
  assert.equal(drivable(-4930, -6410, { model: "family-mpv", personal: true }), false);
  assert.equal(drivable(-8500, 2700, { model: "bromo-jeep", personal: true }), false);
  assert.equal(drivable(-5400, -5400, { model: "bromo-jeep", personal: true }), false);
  assert.equal(elevation(-5610, -9650), 1260);
  assert.equal(elevation(-8500, -1800), 850);
});

test("only the private Ford can use both the motorway and the jeep routes", () => {
  const raptor = { model: "cung-raptor", personal: true };
  const definition = VEHICLE_DEFINITIONS[raptor.model];
  assert.equal(definition.seats.length, 4);
  for (const [x, z] of [
    [-8500, -1900],
    [-4000, -6040],
    [-4930, -6410],
    [-5610, -9650],
  ]) {
    assert.equal(drivable(x, z, raptor), true);
    assert.equal(drivable(x, z, { ...raptor, personal: false }), false);
    assert.equal(drivable(x, z, { model: "double-cabin", personal: true }), false);
  }
  assert.equal(drivable(-5400, -5400, raptor), false);
  for (const path of [routes.malang, routes.sand, routes.summit]) {
    for (let i = 1; i < path.length; i++) {
      const [x, z] = path[i],
        [px, pz] = path[i - 1];
      if (z > 3380) continue;
      for (const turn of [0, Math.PI]) {
        const pose = {
          x,
          z,
          y: elevation(x, z),
          speed: 12,
          yaw: Math.atan2(x - px, z - pz) + turn,
        };
        assert.ok(
          boundaryDepth(pose, definition.collision.half, (a, b) => drivable(a, b, raptor)) <= 0,
          "Ford blocked at " + [x, z],
        );
      }
    }
  }
});

test("family MPV reaches Pakis in 30–45 s at 125 km/h and Jemplang in 3–5 min at 80 km/h uphill", (t) => {
  let p = tollCrossing({ x: 683, z: 17, yaw: Math.PI / 2, speed: 10 }, true);
  const dt = 1 / 30,
    spec = vehiclePerformance("family-mpv");
  let seconds = 0;
  while (p.z > 2300 && seconds < 46) {
    p = advanceRide(
      p,
      { throttle: 125 / spec.topKmh, steer: 0, brake: false },
      dt,
      false,
      false,
      spec,
    );
    seconds += dt;
  }
  assert.ok(seconds >= 30 && seconds <= 45);
  assert.equal(Math.round(p.speed * 3.6), 125);
  t.diagnostic("Toll " + Math.round(seconds) + " s");
  for (const [name, road] of Object.entries(routes)) {
    if (name === "walk") continue;
    const jeep = name !== "malang",
      model = jeep ? "bromo-jeep" : "family-mpv";
    const start = jeep ? 0 : road.findIndex(([, z]) => z <= 2300);
    const path = road.slice(start);
    const [x, z] = path[0],
      [x2, z2] = path[1],
      dt = 1 / 30;
    const spec = vehiclePerformance(model);
    let p = {
      x: jeep ? x : x - 3,
      z,
      y: elevation(x, z),
      speed: 0,
      yaw: Math.atan2(x2 - x, z2 - z),
    };
    let i = 1,
      steer = 0,
      seconds = 0;
    while (i < path.length && seconds < 1200) {
      const [tx, tz] = path[i],
        distance = Math.hypot(tx - p.x, tz - p.z);
      if (distance < 17) {
        i++;
        continue;
      }
      const delta = Math.atan2(tx - p.x, tz - p.z) - p.yaw;
      // Steer toward a sample at least 17 m ahead, using the normal steering filter.
      const lock = (2 * Math.sin(-delta) * (5.1 + 0.021 * p.speed * p.speed)) / distance;
      steer = rideSteering(steer, lock / 0.72, dt, false);
      p = advanceRide(
        p,
        { throttle: (jeep ? 54 : 80) / spec.topKmh, steer, brake: false },
        dt,
        false,
        false,
        spec,
      );
      p.y = elevation(p.x, p.z);
      const depth = boundaryDepth(p, VEHICLE_DEFINITIONS[model].collision.half, (a, b) =>
        drivable(a, b, { model, personal: true }),
      );
      assert.ok(depth <= 0, `${name} blocked at sample ${i}`);
      seconds += dt;
    }
    assert.equal(i, path.length, name);
    if (!jeep) assert.ok(seconds >= 180 && seconds <= 300);
    t.diagnostic(`${name} ${Math.round(seconds)} s`);
  }
});
