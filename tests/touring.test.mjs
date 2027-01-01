import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  activeBranch,
  restAreas,
  segments,
  nearest,
  nearJunction,
  paths,
  pointAt,
  roadLevel,
  onTour,
} from "../src/game/touring/model.ts";
import { bend, offset } from "../src/game/touring/curve.ts";
import { gravelContact, looseShoulder, shoulderDrop } from "../src/game/touring/gravel.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";
import { overCityWater } from "../src/game/vehicles/plunge.ts";
import { inMandalika } from "../src/game/mandalika/model.ts";
import { inBromo, canTraverse, setHeightData, terrain } from "../src/game/bromo/model.ts";
import { JAKARTA_BLOCKS, JAKARTA_SIDEWALKS } from "../src/game/world/jakarta.ts";
import { POCKET_PARKS } from "../src/game/world/pocket-parks.ts";
import { intersects, rect } from "../src/game/world/outdoor-layout.ts";

test("the Cilandak KKO exit keeps both lanes and shoulders clear past Jl. Sagu", () => {
  const [x, , z] = paths.main[0];
  const exit = rect(x, (892 + z) / 2, 15.2, 892 - z);
  for (const b of JAKARTA_BLOCKS) assert.ok(!intersects(exit, rect(b.x, b.z, b.w, b.d), 2), b.id);
  for (const walk of JAKARTA_SIDEWALKS) assert.ok(!intersects(exit, walk));
  for (const {
    p: [a, , b],
    s: [w, , d],
    ry,
  } of POCKET_PARKS.beds) {
    assert.ok(!intersects(exit, rect(a, b, ry ? d : w, ry ? w : d)));
  }
});

test("the two physical routes connect to Cilandak, Malang and Pakis without a jump", () => {
  assert.deepEqual(paths.main[0], [-158, 0, 850]);
  for (const r of ["high", "coast"]) {
    assert.deepEqual(paths.main.at(-1), paths[r][0]);
    assert.deepEqual(paths[r].at(-1), paths.town[0]);
    assert.equal(activeBranch(r, r === "high" ? "coast" : "high"), r);
    const km =
      1.6 +
      segments.filter((s) => ["main", r, "town"].includes(s.route)).reduce((n, s) => n + s.len, 0) /
        1000;
    const minutes = (km * 60) / 49;
    assert.ok(minutes >= 25 && minutes <= 35);
  }
  assert.deepEqual(paths.town.at(-1), paths.pakis[0]);
  for (const s of segments) {
    const [x, y, z] = s.a;
    assert.ok(!inMandalika(x, z));
    assert.ok(!inBromo(x, z) || s.route === "pakis");
    assert.ok(!overCityWater(x, z), `submerged at ${s.route} ${s.i}`);
    assert.ok(Math.abs(y - s.b[1]) / s.len < 0.16);
    assert.ok(Math.abs(nearest(x, z).y - y) < 0.1);
  }
});

test("private bike, family car and van footprints fit both lanes, including bends and rest stops", () => {
  for (const model of ["motorcycle", "family-mpv", "luxury-van"]) {
    const [w, , l] = VEHICLE_DEFINITIONS[model].collision.half;
    for (const s of segments)
      for (const lane of [-2.6, 2.6])
        for (const u of [-w, w])
          for (const v of [-l, l]) {
            const [x, , z] = pointAt(s, lane + u, v / s.len);
            if (z > 892) assert.ok(onTour(x, z), `${model}: ${s.route} ${s.i}`);
          }
    for (const {
      spawn: [x, y, z],
      yaw,
    } of restAreas.slice(1)) {
      for (const u of [-w, w])
        for (const v of [-l, l]) {
          const h = roadLevel(
            x + u * Math.cos(yaw) + v * Math.sin(yaw),
            z - u * Math.sin(yaw) + v * Math.cos(yaw),
          );
          assert.ok(Math.abs(h + 0.83 - y) < 0.08);
        }
    }
  }
});

test("Pakis shoulder supports return trips without granting access past Jemplang", () => {
  const bin = readFileSync(new URL("../public/assets/bromo/height.bin", import.meta.url));
  setHeightData(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength));
  for (const z of [2171, 2177, 2180, 2183, 2189])
    assert.ok(Math.abs(terrain(-8495, z) - roadLevel(-8495, z)) < 0.1);
  for (const model of ["motorcycle", "family-mpv"]) {
    const v = { model, personal: true };
    for (const [u, y, w] of paths.pakis.filter((p) => p[0] >= 7410)) {
      const x = u - 16945,
        z = w - 5104;
      assert.ok(canTraverse(x, z, v));
      assert.ok(Math.abs(terrain(x, z) - y) < 0.32, `terrain at ${x}`);
    }
    assert.ok(!canTraverse(-5435, -1368, v));
  }
});

test("Gunung Mas climbs to the Puncak ridge and descends toward Cipanas", () => {
  const main = paths.main;
  const ridge = main.slice(528, 571).reduce((a, b) => (a[1] > b[1] ? a : b));
  const climb = ridge[1] - main[316][1];
  assert.ok(climb > 110 && climb < 120);
  assert.ok(main[655][1] < ridge[1] - 10);
  assert.ok(main[369][1] < main[415][1] && main[415][1] < main[525][1]);
});

test("mapped tea slopes, hamlets and Blender buildings leave the carriageway clear", async () => {
  const { landUse, lots, hamlets } = await import("../src/game/touring/estate.ts");
  const [x, , z] = paths.main[480];
  assert.equal(landUse(x, z), 1);
  assert.ok(hamlets.length > 0);
  assert.ok(lots.some((l) => l.kind === "Teh"));
  for (const {
    p: [x, , z],
  } of lots)
    assert.ok(nearest(x, z).distance >= 15);
  const glb = readFileSync(new URL("../public/assets/touring/rumah.glb", import.meta.url));
  const json = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)));
  for (const kind of new Set(lots.map((l) => l.kind))) {
    assert.ok(json.nodes.find((n) => n.name === "GEO-" + kind));
  }
});

test("panorama requires a button at a scenic spot and slows for a stopped vehicle", async () => {
  const { startShot, endPanorama, usePanorama, followLane } =
    await import("../src/game/touring/panorama.ts");
  const s = segments[370];
  const [x, y, z] = pointAt(s, 2.4);
  const yaw = Math.atan2(s.dx, s.dz),
    pose = { x, y, z, yaw, speed: 10 };
  assert.equal(usePanorama.getState().shot, null);
  assert.ok(startShot("ride", { ...pose, x: 0, z: 0 }));
  assert.ok(startShot("ride", { ...pose, speed: 15 }));
  assert.equal(usePanorama.getState().shot, null);
  assert.equal(startShot("ride", pose), undefined);
  assert.equal(usePanorama.getState().shot.id, "ride");
  const lead = { ...pose, x: x + 6 * Math.sin(yaw), z: z + 6 * Math.cos(yaw), speed: 0 };
  const input = followLane(pose, 1, true, false, [pose, lead]);
  assert.equal(input.speed, 0);
  assert.ok(input.brake);
  const npc = followLane(
    pose,
    1,
    false,
    false,
    [],
    [{ x: lead.x, y, z: lead.z, dx: Math.sin(yaw), dz: Math.cos(yaw), speed: 0 }],
  );
  assert.equal(npc.speed, 0);
  assert.ok(npc.brake);
  endPanorama();
  assert.equal(usePanorama.getState().shot, null);
});

test("panorama stays in the left lane through each shot in either direction", async () => {
  const { panoramaSpot, followLane, shotDuration } =
    await import("../src/game/touring/panorama.ts");
  const { rideSteering, advanceRide, motorcycleTurn, bikeModel } =
    await import("../src/game/vehicles/model.ts");
  const { vehiclePerformance } = await import("../src/game/vehicles/performance.ts");
  for (const model of ["motorcycle", "sport-bike", "family-mpv", "luxury-van"]) {
    const bike = bikeModel(model),
      spec = vehiclePerformance(model);
    for (const s of segments.filter((s) => panoramaSpot(s))) {
      for (const direction of [1, -1]) {
        let steer = 0,
          lean = 0;
        const [x, y, z] = pointAt(s, 2.4 * direction);
        let p = { x, y, z, yaw: Math.atan2(direction * s.dx, direction * s.dz), speed: 50 / 3.6 };
        for (let t = 0; t < shotDuration; t += 50) {
          const { segment: r } = nearest(p.x, p.z);
          const lateral = (direction * ((p.x - r.a[0]) * r.dz - (p.z - r.a[2]) * r.dx)) / r.len;
          assert.ok(lateral > 1.25 && lateral < 3.65);
          const auto = followLane(p, direction, bike, spec.sportHandling);
          steer = rideSteering(steer, auto.steer, 0.05, bike, p.speed);
          const turn = bike ? motorcycleTurn(model, p.speed, steer, lean, 0.05) : undefined;
          lean = turn?.lean ?? 0;
          p = advanceRide(
            p,
            {
              steer,
              throttle: (auto.speed * 3.6) / spec.topKmh,
              brake: auto.brake,
              bikeSlip: turn?.slip,
            },
            0.05,
            false,
            bike,
            spec,
          );
        }
      }
    }
  }
});

test("gravel follows the tyres on either loose shoulder and stays off asphalt and parking", () => {
  function contact(d, model = "sport-bike", speed = 12, road = bend("coast", 508, 0.5)) {
    const [x, y, z] = offset(road, d);
    const yaw = Math.atan2(-road.nz, road.nx);
    return gravelContact({ x, y, z, yaw, speed }, model);
  }
  for (const side of [-1, 1]) {
    assert.equal(contact(side * 2.6, "family-mpv"), undefined);
    assert.equal(contact(side * 5.1), undefined);
    assert.ok(contact(side * 5.1, "family-mpv").strength > 0);
    const bike = contact(side * 5.85);
    assert.ok(bike.strength > 0 && bike.z < 0);
    assert.ok(contact(side * 5.85, "sport-bike", -4).z > 0);
    assert.equal(contact(side * 5.85, "sport-bike", 0), undefined);
    assert.equal(contact(side * 5.85, "sport-bike", 12, bend("main", 1496, 0)), undefined);
  }
  for (const { route, i } of segments.filter(looseShoulder)) {
    const road = bend(route, i, 0.5);
    for (const side of [-1, 1]) {
      const bike = contact(side * 5.8, "sport-bike", 12, road);
      assert.ok(bike, `${route} ${i} shoulder ${side}`);
      const ground = road.y + road.grade * bike.z - shoulderDrop(5.8);
      assert.ok(Math.abs(bike.y - ground) < 0.05, `${route} ${i} slope`);
      assert.equal(contact(side * 2.6, "family-mpv", 12, road), undefined);
    }
  }
});

test("regional cross-sections, islets and Blender scenery align with the touring routes", async () => {
  const { seaDistance, coverAt, islands, riseAt, REGIONAL_MODEL_URL } =
    await import("../src/game/touring/regions.ts");
  const coast = segments.filter((s) => s.route === "coast" && s.i >= 292 && s.i <= 1064);
  assert.ok(coast.every((s) => seaDistance(s.i) > 33 && seaDistance(s.i) < 135));
  const temple = islands.find((site) => site.id === 932744422);
  assert.ok(temple.s.i >= 791 && temple.s.i <= 905);
  for (const { x, z, shape } of islands) {
    assert.ok(shape.length >= 3);
    for (const [u, v] of shape) assert.equal(nearest(x + u, z + v), undefined);
  }
  const alpine = segments.filter((s) => s.route === "high");
  assert.ok(alpine.some((s) => coverAt(s, 80) === 3));
  assert.ok(alpine.some((s) => riseAt(s, -150) > 25));
  assert.ok(alpine.some((s) => riseAt(s, 150) < -25));
  const asset = new URL("../public" + REGIONAL_MODEL_URL, import.meta.url);
  const glb = readFileSync(asset);
  const json = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)));
  for (const name of [
    "Toko",
    "TokoMenara",
    "KapalMerah",
    "KapalBiru",
    "Batang",
    "Rumput",
    "Kerikil",
    "PulauSitu",
    ...islands.map(({ id }) => `Pulau${id}`),
    "Palem",
    "Pinus",
    "Dermaga",
    "DermagaSitu",
    "Jami",
    "Pura",
    "Buah",
    "Apel",
    "Sungkup",
  ])
    assert.ok(
      json.nodes.some((n) => n.name === "GEO-" + name),
      name,
    );
});

test("touring traffic follows the left lane in both directions on both branches", async () => {
  const { carAt, scheduled, touringFleet, followingSpeed } =
    await import("../src/game/touring/traffic.ts");
  for (const dir of [-1, 1]) {
    const cars = touringFleet.filter((c) => c.direction === dir);
    const start = cars.map((c) => scheduled(c, 1800000221)).sort((a, b) => a - b);
    assert.ok(start.slice(1).every((p, i) => p - start[i] > 500));
    for (const car of cars.slice(0, 2)) {
      const routes = new Set();
      for (let i = 120; i < 26500; i += 13) {
        const p = carAt(car, i);
        if (!p) continue;
        const n = nearest(p.x, p.z);
        assert.ok(n && n.distance < 4 && Math.abs(n.y - p.y) < 0.3);
        const s = n.segment;
        if (!nearJunction(p.x, p.z)) {
          routes.add(s.route);
          const axis = bend(s.route, s.i, n.t);
          const lateral = dir * ((p.x - axis.x) * axis.nx + (p.z - axis.z) * axis.nz);
          assert.ok(Math.abs(lateral - 2.55) < 0.25);
        }
      }
      assert.deepEqual(
        [...routes].sort(),
        [car.seaside ? "coast" : "high", "main", "pakis", "town"].sort(),
      );
    }
  }
  assert.equal(followingSpeed(5), 0);
  assert.ok(followingSpeed(12) < followingSpeed(25));
});

test("road ribbons share tangents, clear the inside rail and stay in the server corridor", () => {
  for (const s of segments) {
    let a = bend(s.route, s.i, 0);
    if (s.i > 0) {
      const b = bend(s.route, s.i - 1, 1);
      for (const key of ["x", "y", "z", "nx", "nz", "grade"])
        assert.ok(Math.abs(a[key] - b[key]) < 1e-8);
    }
    for (let k = 1; k <= 12; k++) {
      const b = bend(s.route, s.i, k / 12);
      assert.ok(Math.hypot(b.x - a.x, b.z - a.z) > 9.5 * Math.hypot(b.nx - a.nx, b.nz - a.nz));
      for (const d of [-5.2, 5.2]) {
        const [x, , z] = offset(b, d);
        assert.notEqual(roadLevel(x, z), undefined);
      }
      a = b;
    }
  }
});

test("highland light peaks at a low sun, fades in rain and resets on leaving the route", async () => {
  const { sceneLighting, updateSceneLighting } = await import("../src/game/time/lighting.ts");
  const { fogBank, touringLight, highland, lowSun } =
    await import("../src/game/touring/atmosphere.ts");
  // Drifting banks change gently from place to place. Compare the mood without them.
  const mood = (x, y, z) => touringLight(true, x, y, z, 0) - 0.3 * fogBank(x, z) * highland.value;
  function sample(hour, rain = 0, active = true, where = paths.main[435]) {
    updateSceneLighting(hour * 60, rain);
    const base = sceneLighting.intensity;
    const fog = touringLight(active, ...where, rain);
    return { fog, extra: sceneLighting.intensity - base, shafts: lowSun.value };
  }
  const morning = sample(7),
    noon = sample(12),
    evening = sample(17),
    night = sample(21);
  assert.ok(morning.fog > noon.fog && evening.fog > noon.fog);
  assert.ok(morning.extra > 0 && evening.extra > 0 && night.extra === 0);
  assert.ok(night.fog > noon.fog && night.shafts === 0);
  assert.equal(sample(7, 1).shafts, 0);
  assert.equal(sample(7, 0, false).fog, 0);
  assert.equal(sample(7, 0, true, paths.main[0]).fog, 0);
  assert.equal(highland.value, 0);
  // The lake keeps the mood of its bank even beyond the reach of the road.
  updateSceneLighting(7 * 60, 0);
  const bank = mood(...paths.main[1496]);
  for (const [x, z] of [
    [-1938, 8354],
    [-1900, 8400],
  ]) {
    assert.equal(nearest(x, z), undefined);
    updateSceneLighting(7 * 60, 0);
    assert.ok(Math.abs(mood(x, 272, z) - bank) < 1e-9);
    // Crossing a bank takes seconds, even at 200 km/h.
    assert.ok(Math.abs(fogBank(x, z) - fogBank(x + 5, z)) < 0.08);
  }
});

test("parking photos frame the group only on the five pull-offs and release on close", async () => {
  const { PerspectiveCamera, Vector3 } = await import("three");
  const { parkingAt, parkingCamera } = await import("../src/game/touring/parking.ts");
  const { useHud } = await import("../src/state/hud-store.ts");
  const { usePhoto, localSelfie } = await import("../src/game/photo/photo-store.ts");
  const camera = new PerspectiveCamera(58, 2, 0.1, 460);
  for (const stop of restAreas) {
    const [x, y, z] = stop.spawn;
    assert.equal(parkingAt(stop.center[0], stop.center[2]), undefined);
    if (stop.id === "malang" || stop.id === "gbk") {
      assert.equal(parkingAt(x, z), undefined);
      continue;
    }
    assert.equal(parkingAt(x, z), stop);
    for (const zoom of [0.5, 1, 2])
      for (const pitch of [-0.5, 0, 0.6]) {
        camera.zoom = zoom;
        camera.updateProjectionMatrix();
        assert.ok(parkingCamera(camera, x, z, 0.8, pitch, zoom));
        camera.updateMatrixWorld();
        const ndc = new Vector3(x, y, z).project(camera);
        assert.ok(Math.abs(ndc.x) < 0.01 && Math.abs(ndc.y) < 0.75 && ndc.z < 1);
      }
  }
  useHud.getState().setSheet("camera", "parking");
  usePhoto.getState().aim(2, 1);
  assert.equal(usePhoto.getState().pitch, 0.6);
  assert.equal(usePhoto.getState().yaw, 2);
  assert.equal(localSelfie(), null);
  useHud.getState().setSheet(null);
  assert.equal(useHud.getState().parkingPhoto, false);
  usePhoto.getState().reset();
});

test("clear morning lighting reaches each touring branch and releases in town or bad weather", async () => {
  const { sceneLighting, updateSceneLighting } = await import("../src/game/time/lighting.ts");
  const { touringLight, weatherVeil } = await import("../src/game/touring/atmosphere.ts");
  const { morning } = await import("../src/game/time/atmosphere.ts");
  function sample(p, minutes = 425, rain = 0) {
    updateSceneLighting(minutes, rain);
    touringLight(true, ...p, rain);
    return morning.value;
  }
  for (const p of [
    paths.main[369],
    paths.main[1283],
    paths.high[676],
    paths.coast[93],
    paths.coast[500],
    paths.pakis[98],
  ]) {
    assert.ok(sample(p) > 0.45);
    assert.equal(weatherVeil.value, 0);
    const elevation = (Math.asin(sceneLighting.direction.y) * 180) / Math.PI;
    assert.ok(elevation >= 12 && elevation <= 20);
    for (const time of [750, 1015, 1260]) assert.equal(sample(p, time), 0);
    assert.equal(sample(p, 425, 0.5), 0);
    assert.equal(weatherVeil.value, 1);
  }
  assert.equal(sample(paths.main[0]), 0);
  assert.equal(sample(paths.town[55]), 0);
});

test("the morning cloud map fixes each basin in the world and keeps travel lanes clear", async () => {
  const { valleyMap, touringLight } = await import("../src/game/touring/atmosphere.ts");
  const { updateSceneLighting } = await import("../src/game/time/lighting.ts");
  const map = valleyMap();
  const { width, data } = map.image;
  function cell(x, z) {
    return 2 * (Math.floor((x + 2520) / 12) + width * Math.floor((z - 800) / 12));
  }
  for (const {
    a: [x, , z],
  } of segments)
    assert.equal(data[cell(x, z) + 1], 0);
  for (const [r, i] of [
    ["main", 315],
    ["main", 1283],
    ["high", 661],
    ["coast", 93],
    ["pakis", 209],
  ]) {
    const segment = segments.find((s) => s.route === r && s.i === i);
    const h = segment.a[1];
    const sample = [-75, 75]
      .map((d) => {
        const [x, , z] = pointAt(segment, d);
        return cell(x, z);
      })
      .find((k) => data[k + 1] > 60);
    assert.ok(sample !== undefined, r + i);
    const level = data[sample] * 2.5;
    assert.ok(level < h);
    for (const j of [i + 5, i - 5, i]) {
      updateSceneLighting(425, 0);
      touringLight(true, ...paths[r][j], 0);
      assert.equal(data[sample] * 2.5, level);
    }
  }
  map.dispose();
});

test("Malang lies east of Situ with Batu northwest, Pakis east and the coast to the south", async () => {
  const { shoreLine, islands } = await import("../src/game/touring/regions.ts");
  const { stalls } = await import("../src/game/bromo/places.ts");
  const { panoramaZones, plaza } = await import("../src/game/touring/model.ts");
  const stop = (id) => restAreas.find((s) => s.id === id).center;
  const [x, y, z] = stop("malang");
  assert.ok(x > stop("lake")[0] && paths.pakis.at(-1)[0] > x);
  assert.ok(stop("pass")[0] < x && stop("pass")[2] < z);
  assert.ok(stop("bay")[2] > z);
  assert.equal(y, 370);
  assert.ok(paths.town.every((p) => p[1] === y));
  assert.ok(!plaza(paths.town[0][0], paths.town[0][2]));
  for (const [i, point] of shoreLine.entries()) assert.ok(point[2] > paths.coast[293 + i * 2][2]);
  for (const site of islands) {
    for (const [, dz] of site.shape) assert.ok(site.z + dz > site.s.a[2]);
  }
  for (const [route, from, to] of panoramaZones) {
    for (const [u, , v] of paths[route].slice(from, to + 1))
      assert.equal(nearest(u, v).segment.route, route);
    assert.ok(paths[route][to + 1]);
  }
  for (const id of ["malang-bakso", "malang-kopi"]) {
    const stall = stalls.find((s) => s.id === id);
    assert.ok(plaza(stall.x, stall.z));
    assert.equal(roadLevel(stall.x, stall.z), y);
  }
});

test("Puncak heads southeast and Ciwidey southwest to Situ, as on the real map", () => {
  const stop = (id) => restAreas.find((s) => s.id === id).center;
  const [mas, tea, lake] = ["mas", "tea", "lake"].map(stop);
  const pass = paths.main[545];
  assert.ok(mas[0] > paths.main[112][0] && mas[2] > paths.main[112][2]);
  assert.ok(pass[0] - mas[0] > 500 && pass[2] > mas[2]);
  assert.ok(lake[0] < tea[0] - 1500 && lake[2] > tea[2]);
});

test("the grades and minimum bend radii meet the touring limits", () => {
  for (const s of segments) {
    const limit = { main: 0.15, high: 0.09, coast: 0.11, town: 0, pakis: 0.12 }[s.route];
    assert.ok(Math.abs(s.a[1] - s.b[1]) <= limit * s.len);
    const c = paths[s.route][s.i + 2];
    if (!c) continue;
    const dx = c[0] - s.b[0],
      dz = c[2] - s.b[2];
    const twiceArea = Math.abs(s.dx * dz - s.dz * dx);
    const radius =
      (s.len * Math.hypot(dx, dz) * Math.hypot(s.dx + dx, s.dz + dz)) / (2 * twiceArea);
    assert.ok(radius >= ({ main: 26, coast: 60 }[s.route] ?? 34), s.route + " " + s.i);
  }
});

test("the new branches only intersect at named junctions", () => {
  const joints = [paths.town[0], paths.pakis[0], paths.main.at(-1)];
  const side = (s, p) => s.dx * (p[2] - s.a[2]) - s.dz * (p[0] - s.a[0]);
  const same = (a, b) => a[0] === b[0] && a[2] === b[2];
  const ordered = segments
    .slice()
    .sort((a, b) => Math.min(a.a[0], a.b[0]) - Math.min(b.a[0], b.b[0]));
  for (const [index, s] of ordered.entries()) {
    for (let i = index + 1; i < ordered.length; i++) {
      const r = ordered[i];
      if (Math.min(r.a[0], r.b[0]) > Math.max(s.a[0], s.b[0])) break;
      if (s.route === r.route && Math.abs(s.i - r.i) === 1) continue;
      if (
        Math.min(s.a[2], s.b[2]) > Math.max(r.a[2], r.b[2]) ||
        Math.min(r.a[2], r.b[2]) > Math.max(s.a[2], s.b[2])
      )
        continue;
      if (side(s, r.a) * side(s, r.b) > 0 || side(r, s.a) * side(r, s.b) > 0) continue;
      assert.ok(
        joints.some((p) => (same(s.a, p) || same(s.b, p)) && (same(r.a, p) || same(r.b, p))),
        [s.route, s.i, r.route, r.i].join(" "),
      );
    }
  }
});
