import {
  advanceRide,
  passengerCameraSide,
  rideAnimation,
  rideSeatPose,
  rideSteering,
  standsInJeep,
} from "../src/game/vehicles/model.ts";
import { besideRoad } from "../src/game/bromo/offroad.ts";
import { rentals } from "../src/game/bromo/places.ts";
import { vehiclePerformance } from "../src/game/vehicles/performance.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  inBromo,
  routes,
  elevation,
  drivable,
  canSummon,
  tollCrossing,
  setHeightData,
  landmarks,
  landmarkSpawn,
  walkingCheckpoint,
  poten,
} from "../src/game/bromo/model.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";
import { atReader, TAP_SECONDS, tollCar, tollLimit, tollTunnel } from "../src/game/bromo/toll.ts";
import { boundaryDepth, bromoWarning } from "../src/game/vehicles/boundary.ts";

setHeightData(readFileSync(new URL("../public/assets/bromo/height.bin", import.meta.url)).buffer);

test("all Bromo map arrivals are safe on foot after terrain loads", () => {
  for (const [name] of landmarks)
    assert.ok(walkingCheckpoint(besideRoad(landmarkSpawn(name))), name);
});

test("only the Cawang–Malang vehicle crossing uses the tunnel in either direction", () => {
  const cawang = [681, 1, 17];
  const malang = [-8503, 371, 3340];
  assert.equal(tollTunnel(cawang, malang), "Malang");
  assert.equal(tollTunnel(cawang, [-8503, 371, 3148]), "Malang", "a queue of 24 stopped cars");
  assert.equal(tollTunnel([-8497, 371, 3376], [676, 1, 23]), "Jakarta");
  assert.equal(tollTunnel(cawang, [2960, 1, -3030]), undefined);
  assert.equal(tollTunnel([2950, 1, -3050], [676, 1, 23]), undefined);
  assert.equal(tollTunnel([0, 1, 12], malang), undefined);
  assert.equal(tollTunnel(cawang, cawang), undefined);
});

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
  assert.equal(tollCrossing(car, false, "cawang"), null);
  assert.equal(tollCrossing(car, true, null), null, "unpaid cars stay in Jakarta");
  const to = tollCrossing(car, true, "cawang");
  assert.ok(inBromo(to.x, to.z));
  assert.equal(elevation(to.x, to.z), to.y);
  assert.equal(tollCrossing(to, true, "cawang"), null);
  const home = { ...to, x: -8497, z: 3376, yaw: 0, speed: 10 };
  assert.equal(tollCrossing(home, true, "cawang"), null, "the way home is paid at Pakis");
  const back = tollCrossing(home, true, "pakis");
  assert.equal(inBromo(back.x, back.z), false);
  assert.equal(tollCrossing(back, true, "pakis"), null);
  assert.ok(tollCrossing({ ...home, x: -8503 }, true, "pakis"), "either lane leaves for Jakarta");
});

test("only the back row of an open jeep is for standing", () => {
  for (const { paint, top } of rentals)
    for (const seat of [0, 1, 2, 3, 4, 5])
      assert.equal(
        standsInJeep({ model: "bromo-jeep", color: paint }, seat),
        top === "open" && seat >= 4,
      );
  const ride = (color) => ({
    model: "bromo-jeep",
    color,
    occupants: [{ connectionId: "me", seat: 4, status: "active" }],
  });
  const p = { x: 0, y: 850, z: 0, yaw: 0 };
  const open = ride("#22272d");
  const hard = ride("#c8321f");
  assert.equal(rideAnimation(open, "me", 0), "Idle");
  assert.equal(rideAnimation(hard, "me", 0), "RidePassenger");
  // Feet rest on the deck, 0.85 m above the ground.
  assert.ok(Math.abs(rideSeatPose(open, p, "me").y - 0.83 - 850.85) < 1e-6);
  assert.ok(rideSeatPose(hard, p, "me").y < rideSeatPose(open, p, "me").y);
});

test("jeep selfie follows the occupied side, excluding driver and seat transitions", () => {
  const rider = { connectionId: "me", status: "active", seat: 0 };
  const jeep = { model: "bromo-jeep", color: "#22272d", occupants: [rider] };
  assert.equal(passengerCameraSide(jeep, "me"), 0);
  for (const seat of [1, 2, 3, 4, 5]) {
    rider.seat = seat;
    assert.equal(passengerCameraSide(jeep, "me"), seat % 2 ? -1 : 1);
  }
  rider.transition = { phase: "exiting" };
  assert.equal(passengerCameraSide(jeep, "me"), 0);
  assert.equal(passengerCameraSide(jeep, "other"), 0);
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
    assert.ok(metres > (id === "cemoro" ? 1400 : 5000));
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
  for (const path of [routes.malang, routes.sand, routes.summit, routes.cemoro]) {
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

test("roads follow the surveyed OpenStreetMap corridor and landmarks sit beside them", () => {
  const reaches = (road, x, z, r) =>
    assert.ok(
      routes[road].some(([a, b]) => Math.hypot(a - x, b - z) < r),
      `${road} misses ${[x, z]}`,
    );
  for (const p of [
    [-5430, -1377],
    [-3593, -1885],
    [-3845, -4460],
    [-4196, -6950],
  ])
    reaches("sand", ...p, 30);
  for (const p of [
    [-7607, -7050],
    [-7200, -8324],
    [-6850, -8580],
    [-5880, -9330],
  ])
    reaches("summit", ...p, 30);
  reaches("cemoro", -4069, -7780, 30);
  reaches("walk", -5446, -5717, 10);
  // The road network is one connected trip: post, crater, sunrise, then the village.
  assert.deepEqual(routes.sand[0], [-8500, -1800]);
  assert.deepEqual(routes.sand.at(-1), routes.summit[0]);
  assert.deepEqual(routes.summit.at(-1), [-5610, -9650]);
  reaches("sand", ...routes.cemoro[0], 60);
  // WorldBromo::drive rejects a jeep south of this line before x = -8000.
  for (const [x, z] of routes.sand) assert.ok(x >= -8000 || z <= -1752, "server rejects " + [x, z]);
  for (const [name, x, z] of landmarks) assert.ok(inBromo(x, z), name);
  for (const model of ["bromo-jeep", "cung-raptor"])
    assert.equal(drivable(poten[0], poten[2], { model, personal: true }), false);
});

test("boundary warnings stay quiet on winding roads and explain the closed road at Jemplang", () => {
  const mpv = { model: "family-mpv", personal: true },
    jeep = { model: "bromo-jeep", personal: false },
    raptor = { model: "cung-raptor", personal: true };
  const along = (path, i, speed) => {
    const [x, z] = path[i],
      [a, b] = path[i + 1];
    return { x, z, y: elevation(x, z), speed, yaw: Math.atan2(a - x, b - z) };
  };
  const warn = (p, v) => bromoWarning(p, VEHICLE_DEFINITIONS[v.model].collision.half, v);
  for (const [name, v, speed] of [
    ["malang", mpv, 33],
    ["sand", raptor, 33],
    ["summit", raptor, 22],
    ["cemoro", raptor, 22],
    ["summit", jeep, 22],
  ])
    for (let i = 0; i < routes[name].length - 1; i++) {
      const p = along(routes[name], i, speed);
      // Jemplang itself is the one place an ordinary car should be told to stop.
      if (p.z > 3380 || (v === mpv && Math.hypot(p.x + 8500, p.z + 1800) < 130)) continue;
      assert.equal(warn(p, v), false, `${name} warns ${v.model} at ${[p.x, p.z]}`);
    }
  const exit = along(routes.sand, 6, 8);
  assert.equal(warn(exit, mpv), "closed");
  assert.equal(warn(exit, raptor), false);
  const home = { ...exit, x: -8500, z: -1750, yaw: 0 };
  assert.equal(warn(home, jeep), "closed");
  assert.equal(warn(home, mpv), false);
  const verge = along(routes.malang, 500, 8);
  assert.equal(
    warn(
      {
        ...verge,
        yaw: verge.yaw + Math.PI / 2,
        x: verge.x + 9 * Math.cos(verge.yaw),
        z: verge.z - 9 * Math.sin(verge.yaw),
      },
      mpv,
    ),
    false,
    "open land beside the access road",
  );
});

test("family MPV reaches Pakis in 30–45 s at 125 km/h and Jemplang in 3–5 min at 80 km/h uphill", (t) => {
  let p = tollCrossing({ x: 683, z: 17, yaw: Math.PI / 2, speed: 10 }, true, "cawang");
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

test("tour jeeps keep to the road in one smooth loop, clear of parked jeeps and people", async () => {
  const { convoy, convoyAt, LOOP } = await import("../src/game/bromo/convoy.ts");
  const { drivable } = await import("../src/game/bromo/model.ts");
  const { parked, people, personAt } = await import("../src/game/bromo/places.ts");
  assert.ok(convoy.length > 100);
  for (let u = 0; u < LOOP; u += 2) {
    const a = convoyAt(u),
      b = convoyAt(u + 2);
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 3, `jump at ${u}`);
    const turn = Math.abs(Math.atan2(Math.sin(a.yaw - b.yaw), Math.cos(a.yaw - b.yaw)));
    assert.ok(turn < 0.6, `spin at ${u}`);
    assert.ok(drivable(a.x, a.z, { model: "cung-raptor", personal: true }), `off road at ${u}`);
    for (const p of parked) assert.ok(Math.hypot(p.x - a.x, p.z - a.z) > 4, `parked jeep at ${u}`);
    for (const p of people)
      for (const t of p.to ? [0, 10, 20, 30, 40] : [0]) {
        const q = personAt(p, t);
        assert.ok(Math.hypot(q.x - a.x, q.z - a.z) > 2.2, `${p.id} at ${u}`);
      }
  }
});

test("toll traffic keeps its lanes from Jakarta to Jemplang and back", async () => {
  const { TOLL_LOOP, tollCars, tollCarAt, tollTravel } =
    await import("../src/game/bromo/toll-cars.ts");
  const { drivable } = await import("../src/game/bromo/model.ts");
  const { parked } = await import("../src/game/bromo/places.ts");
  assert.ok(tollCars.length > 60);
  for (const inner of [false, true])
    for (let t = 0; t < TOLL_LOOP - 0.5; t += 0.25) {
      const a = tollCarAt(t, inner),
        b = tollCarAt(t + 0.25, inner);
      assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 5.6, `jump at ${t}`);
      const turn = Math.abs(Math.atan2(Math.sin(a.yaw - b.yaw), Math.cos(a.yaw - b.yaw)));
      assert.ok(turn < 0.6, `spin at ${t}`);
      if (a.z > 2330) {
        if (a.z >= 2900 && Math.cos(a.yaw) < 0)
          assert.ok(a.x < -8505.5, "NPCs keep the arrival lane clear");
        // Left of the barrier in the driving direction, inside the painted edge.
        const side = (a.x + 8500) * Math.cos(a.yaw);
        assert.ok(side > 1.8 && side < 7.1, `lane ${side} at ${t}`);
      } else if (a.z < 3400)
        assert.ok(drivable(a.x, a.z, { model: "cung-raptor", personal: true }), `off road at ${t}`);
      for (const p of parked) assert.ok(Math.hypot(p.x - a.x, p.z - a.z) > 4, `parked at ${t}`);
    }
  const times = tollCars.map((c) => tollTravel(c, 4321)).sort((a, b) => a - b);
  times.forEach((t, i) => i && assert.ok(t - times[i - 1] > 5, "cars bunched together"));
});

test("personal Trail MX can be called on sand and ride to the summit after arrival", () => {
  const bike = { model: "sport-bike", personal: true };
  for (const [x, z] of [
    [-8500, -1800],
    [-4930, -6410],
  ]) {
    assert.ok(canSummon(x, z, bike.model));
    assert.ok(drivable(x, z, bike));
  }
  assert.ok(!canSummon(-4930, -6410, "scooter"));
  assert.ok(!drivable(-4930, -6410, { ...bike, personal: false }));
  assert.ok(!drivable(-5400, -5400, bike));
  assert.ok(!tollCar(bike));
  assert.ok(tollCar(bike, true));
});

test("every car stops at the Cawang reader, taps once and then drives through", () => {
  assert.ok(tollCar({ personal: true, model: "cung-raptor" }));
  assert.ok(!tollCar({ personal: true, model: "truck" }));
  for (const model of ["truck", "motorcycle"]) {
    assert.ok(tollCar({ personal: true, model }, true), "called in Bromo, it can drive home");
    const ride = { model, personal: true };
    assert.ok(drivable(-8504, 3342.5, ride) && drivable(...[-8500, -1800], ride));
    assert.ok(!drivable(-4930, -6410, ride), "the sand stays closed");
  }
  assert.ok(!tollCar({ personal: false, model: "cung-raptor" }));
  for (const fps of [20, 60])
    for (const kmh of [10, 60, 117, 300]) {
      const p = { x: 600, y: 0, z: 17, yaw: Math.PI / 2, speed: kmh / 3.6 };
      let tapped = null,
        stopped = 0,
        t = 0;
      for (; t < 60 && !tollCrossing(p, true, "cawang"); t += 1 / fps) {
        p.speed = Math.min(kmh / 3.6, p.speed + 6 / fps);
        p.x += p.speed / fps;
        // The server answers once the tap is done.
        const limit = tollLimit(p, tapped !== null && t - tapped >= TAP_SECONDS);
        if (limit === 0) tapped ??= t;
        p.speed = Math.min(p.speed, limit);
        if (atReader(p)) stopped += 1 / fps;
      }
      assert.ok(t < 60, `${kmh} km/h at ${fps} fps gets through`);
      assert.ok(stopped >= TAP_SECONDS - 0.1 && stopped < 2.5, `${kmh}/${fps}: ${stopped}`);
    }
  // Leaving through the return lane or reversing out is never held.
  assert.equal(tollLimit({ x: 673, y: 0, z: 23, yaw: -Math.PI / 2, speed: 9 }, false), Infinity);
});

test("the sand road has every kind of obstacle, spaced out and clear of the stops", async () => {
  const { obstacles, boulders, atStop, bump, surface } = await import("../src/game/bromo/track.ts");
  const { convoyAt, LOOP } = await import("../src/game/bromo/convoy.ts");
  assert.ok(obstacles.length >= 60);
  assert.equal(new Set(obstacles.map((o) => o.kind)).size, 6);
  obstacles.forEach((o, i) => {
    const next = obstacles[i + 1];
    if (next) assert.ok(Math.hypot(next.x - o.x, next.z - o.z) > o.length + 10, `crowded ${i}`);
    assert.ok(!atStop(o.x, o.z));
    const at = (u) => [o.x + u * Math.sin(o.yaw), o.z + u * Math.cos(o.yaw)];
    if (o.kind === "hump") assert.ok(bump(...at(o.length / 2)) > 1);
    if (o.kind === "soft" || o.kind === "wet") assert.ok(surface(...at(o.length / 2)).drag > 0);
    assert.equal(bump(...at(-2)), 0);
  });
  // Tour jeeps pass between the boulders.
  for (let u = 0; u < LOOP; u += 2) {
    const p = convoyAt(u);
    for (const [x, z, w] of boulders)
      assert.ok(Math.hypot(x - p.x, z - p.z) > w * 0.42 + 1.05, `rock ${x}`);
  }
});

test("small stones raise the road surface and larger boulders leave the lanes clear", async () => {
  const { obstacles, rocks, boulders, bump, gravel, stone } =
    await import("../src/game/bromo/track.ts");
  const sections = obstacles.filter((o) => o.kind === "rocks");
  assert.ok(rocks.length - boulders.length >= sections.length * 6);
  for (const [x, z] of rocks.filter((r) => !boulders.includes(r))) {
    assert.ok(stone(x, z) > 0.14 && stone(x, z) < 0.35);
    // Never a hump, or a fast car would fly off a pebble.
    assert.equal(bump(x, z), 0);
    // Wide enough for a jeep to reach it without touching a boulder.
    for (const [a, b, w] of boulders) assert.ok(Math.hypot(a - x, b - z) > w * 0.6 + 1.05);
  }
  for (const [x, z] of boulders) assert.ok(stone(x, z) < 0.05);
  // Mostly sand: stony patches, also beside the track, and none on asphalt.
  const ground = routes.sand.map(([x, z]) => gravel(x, z));
  const stony = ground.filter((g) => g > 0.4).length / ground.length;
  assert.ok(stony > 0.15 && stony < 0.5, `${stony}`);
  assert.ok(routes.sand.some(([x, z]) => gravel(x + 30, z) > 0.4));
  assert.equal(gravel(-5610, -9650), 0);
});

test("a slow car follows a hump, a fast one flies and always lands", async () => {
  const { obstacles, bump, hop } = await import("../src/game/bromo/track.ts");
  const o = obstacles.find((o) => o.kind === "hump" && o.z < -2600);
  const drive = (speed, fps) => {
    const at = (u) => [o.x + u * Math.sin(o.yaw), o.z + u * Math.cos(o.yaw)];
    const state = { vy: 0, air: 0 };
    let y = elevation(...at(-5)),
      high = 0,
      u = -5;
    for (; u < 90; u += speed / fps) {
      const ground = elevation(...at(u));
      y = hop(state, y, ground, bump(...at(u)) > 0.05, 1 / fps).y;
      assert.ok(y >= ground - 1e-6);
      high = Math.max(high, y - ground);
    }
    assert.equal(state.air, 0);
    return high;
  };
  for (const fps of [20, 60]) {
    assert.ok(drive(6, fps) < 0.02);
    assert.ok(drive(15, fps) > 0.2);
    assert.ok(drive(48, fps) < 4);
  }
});

test("savanna seats, stalls and parked jeeps stand on level ground off the road", async () => {
  const { BROMO_SEATS, fires, tents, trackStalls, parked, stalls } =
    await import("../src/game/bromo/places.ts");
  for (const { position } of BROMO_SEATS)
    if (position[2] < -1900)
      assert.ok(Math.abs(elevation(position[0], position[2]) - position[1]) < 0.06);
  for (const p of [...fires, ...tents, ...trackStalls])
    assert.ok(!routes.sand.some(([x, z]) => Math.hypot(x - p.x, z - p.z) < 14));
  for (const s of trackStalls)
    for (const jeep of parked) assert.ok(Math.hypot(jeep.x - s.x, jeep.z - s.z) > 4.5);
  assert.equal(new Set(stalls.map((s) => s.id)).size, stalls.length);
});

test("the pony film follows the crater path, stays above ground and ends at a standstill", async () => {
  const { film, shots, RIDE_SECONDS } = await import("../src/game/bromo/horse.ts");
  const { parked, people, stalls } = await import("../src/game/bromo/places.ts");
  let last = film(0);
  const start = stalls.find((s) => s.id === "kuda");
  assert.ok(Math.hypot(start.x - last.pony.x, start.z - last.pony.z) < 8);
  for (let t = 0.05; t <= RIDE_SECONDS; t += 0.05) {
    const now = film(t);
    const { pony, eye, look } = now;
    assert.ok(eye[1] > elevation(eye[0], eye[2]) + 0.4, `camera in the ground at ${t}`);
    assert.ok(Math.hypot(eye[0] - look[0], eye[2] - look[2]) > 1, `camera too close at ${t}`);
    assert.ok(Math.abs(pony.y - elevation(pony.x, pony.z)) < 0.3);
    assert.ok(Math.min(...routes.walk.map(([x, z]) => Math.hypot(x - pony.x, z - pony.z))) < 6);
    for (const p of [...parked, ...people])
      if (!p.to)
        assert.ok(Math.hypot(p.x - pony.x, p.z - pony.z) > 2, `${p.name ?? "jeep"} at ${t}`);
    if (now.shot === last.shot)
      assert.ok(Math.hypot(pony.x - last.pony.x, pony.z - last.pony.z) < 3 * 0.05, `rush at ${t}`);
    last = now;
  }
  assert.equal(last.shot, shots.length - 1);
  const end = film(RIDE_SECONDS).pony,
    before = film(RIDE_SECONDS - 1).pony;
  assert.ok(Math.hypot(end.x - before.x, end.z - before.z) < 0.01);
  assert.ok(Math.hypot(end.x + 5428, end.z + 5783) < 40);
});

test("leaving the lanes meets waves or boulders while the road itself stays level", async () => {
  const { verges, vergeStones, obstacles, bump, atStop, path } =
    await import("../src/game/bromo/track.ts");
  const { convoyAt, LOOP } = await import("../src/game/bromo/convoy.ts");
  const { rideRocks } = await import("../src/game/bromo/rock-contact.ts");
  const waves = verges.filter((o) => o.kind === "waves");
  assert.ok(waves.length >= 20 && verges.length - waves.length >= 20, `${verges.length} verges`);
  for (const o of waves) {
    const at = (u, v) => [
      o.x + u * Math.sin(o.yaw) + v * Math.cos(o.yaw),
      o.z + u * Math.cos(o.yaw) - v * Math.sin(o.yaw),
    ];
    for (const side of [-1, 1]) {
      const heights = Array.from({ length: 80 }, (_, i) => bump(...at(i * 0.6, side * 16)));
      assert.ok(Math.max(...heights) > 0.3 && Math.min(...heights) < 0.1);
      for (let u = 1; u < o.length; u += 2) assert.ok(bump(...at(u, side * 9)) < 0.05);
    }
  }
  // Every raised point on the driven line belongs to a signed obstacle.
  for (const [x, z] of path) {
    if (!bump(x, z)) continue;
    assert.ok(obstacles.some((o) => Math.hypot(x - o.x, z - o.z) < o.length + 9));
  }
  assert.equal(vergeStones.length, (verges.length - waves.length) * 14);
  for (const [x, z] of vergeStones) {
    assert.ok(!atStop(x, z), "stops stay open");
    assert.ok(rideRocks.some((r) => r.x === x && r.z === z));
  }
  for (let u = 0; u < LOOP; u += 5) {
    const p = convoyAt(u);
    for (const [x, z, w] of vergeStones) assert.ok(Math.hypot(p.x - x, p.z - z) > w / 2 + 1.4);
  }
});
