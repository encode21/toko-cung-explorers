import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  activeBranch,
  restAreas,
  segments,
  nearest,
  paths,
  pointAt,
  roadLevel,
  onTour,
} from "../src/game/touring/model.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";
import { overCityWater } from "../src/game/vehicles/plunge.ts";
import { inMandalika } from "../src/game/mandalika/model.ts";
import { inBromo, canTraverse, setHeightData, terrain } from "../src/game/bromo/model.ts";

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
  for (const model of ["motorcycle", "family-mpv"]) {
    const v = { model, personal: true };
    for (const [x, y, z] of paths.pakis.filter((p) => p[0] < -7400)) {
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
  assert.ok(main[600][1] < ridge[1] - 10);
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
