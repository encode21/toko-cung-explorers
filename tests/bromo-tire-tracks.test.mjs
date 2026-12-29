import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  elevation,
  onSand,
  pavedFrom,
  routes,
  setHeightData,
  terrain,
} from "../src/game/bromo/model.ts";
import { bump, obstacles } from "../src/game/bromo/track.ts";
import { sandWetness } from "../src/game/bromo/sand-weather.ts";
import { createTireTracks, TRACK_LIFETIME } from "../src/game/bromo/tire-tracks.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";

setHeightData(readFileSync(new URL("../public/assets/bromo/height.bin", import.meta.url)).buffer);

const jeep = { model: "bromo-jeep", id: "jeep" };
const raptor = {
  model: "cung-raptor",
  id: "ford",
  personal: true,
  tuning: { wheelSizes: { rear: { width: 15 }, front: { width: -10 } } },
};
const pose = (z, yaw = 0, speed = 10, x = -4000) => ({ x, z, y: elevation(x, z), yaw, speed });
const close = (a, b) => assert.ok(Math.abs(a - b) < 0.001, `${a} ≈ ${b}`);

test("Bromo sand darkens in rain and stays damp during runoff", () => {
  const wet = (rain, flood = 0) => sandWetness({ rain, flood });
  assert.equal(wet(0), 0);
  assert.ok(wet(0.14) > 0 && wet(0.14) < wet(0.5));
  assert.ok(wet(0.5) < wet(1));
  assert.equal(wet(1, 1), 1);
  assert.ok(wet(0, 0.6) > wet(0, 0.2) && wet(0, 0.2) > 0);
});

test("Bromo tracks cover the open plain and unpaved approaches, stopping at asphalt", () => {
  assert.ok(onSand(-4000, -5200)); // well outside the marked lanes
  assert.ok(onSand(...routes.sand[456])); // unpaved road through savanna
  for (const p of [
    [-5500, -1425],
    [-8500, -1800],
    [-6047, -6309],
    [0, 0],
  ]) {
    assert.equal(onSand(...p), false, String(p));
  }
  for (const name of ["summit", "cemoro", "malang"]) {
    const first = pavedFrom[name] ?? 0;
    if (first) assert.ok(onSand(...routes[name][first - 3]));
    for (const p of routes[name].slice(first)) assert.equal(onSand(...p), false, name + " " + p);
  }
});

test("tracks follow each hub and tyre width in turns and reverse, including the Trail MX", () => {
  for (const car of [jeep, raptor, { model: "sport-bike", id: "trail", personal: true }]) {
    const wheels = VEHICLE_DEFINITIONS[car.model].wheels;
    const tracks = createTireTracks();
    const { position, imprint } = tracks.geometry.attributes;
    for (const [frame, p] of [pose(-5200), pose(-5199.5, 0.1), pose(-5200, 0, -3)].entries()) {
      tracks.follow(car, p, frame);
      tracks.finish(frame);
      assert.equal(tracks.geometry.drawRange.count, frame * wheels.length * 6);
      if (!frame) continue;
      for (const [i, [side, , axle]] of wheels.entries()) {
        const n = ((frame - 1) * wheels.length + i) * 4 + 2;
        const x = position.getX(n),
          z = position.getZ(n);
        const dx = position.getX(n + 1) - x,
          dz = position.getZ(n + 1) - z;
        close(x + dx / 2, p.x + side * Math.cos(p.yaw) + axle * Math.sin(p.yaw));
        close(z + dz / 2, p.z - side * Math.sin(p.yaw) + axle * Math.cos(p.yaw));
        // Only the middle of each ribbon (imprint.x from −1 to 1) is compressed.
        const width =
          car === jeep
            ? 0.327
            : car === raptor
              ? 0.463 * (axle > 0 ? 0.9 : 1.15)
              : axle > 0
                ? 0.09
                : 0.13;
        close(Math.hypot(dx, dz) / imprint.getX(n + 1), width);
        close(imprint.getY(n) - imprint.getY(n - 2), 0.5 * Math.sign(p.speed));
      }
      const first = (frame - 1) * wheels.length * 4;
      assert.equal(imprint.getW(first) > imprint.getW(first + 4), p.speed > 0);
    }
  }
});

test("ruts follow humps, soft sand and wet strips even beyond the Raptor speed limit", () => {
  for (const kind of ["hump", "soft", "wet"]) {
    const o = obstacles.find((o) => o.kind === kind);
    const tracks = createTireTracks();
    for (const d of [o.length / 2 - 2.5, o.length / 2]) {
      const p = pose(o.z + d * Math.cos(o.yaw), o.yaw, 51, o.x + d * Math.sin(o.yaw));
      tracks.follow(raptor, p, d);
      tracks.finish(d);
    }
    const { position } = tracks.geometry.attributes;
    const { count } = tracks.geometry.drawRange;
    assert.ok(count > 4 * 6, "long movements are subdivided");
    for (let i = 0; i < (count / 6) * 4; i++) {
      const x = position.getX(i),
        z = position.getZ(i);
      const gap = position.getY(i) - terrain(x, z) - bump(x, z);
      assert.ok(gap > 0 && gap < 0.15, kind);
    }
  }
});

test("no strokes bridge a disconnect, jump, teleport, stop, or vehicle change", () => {
  const tracks = createTireTracks();
  const start = pose(-5200);
  tracks.follow(jeep, start, 0);
  tracks.finish(0);
  tracks.finish(1); // absent from this frame
  for (const [i, p] of [
    pose(-5199.5),
    { ...start, y: start.y + 1 },
    pose(-5199),
    pose(-5150),
    pose(-5149.5, 0, 0),
    pose(-5149),
  ].entries()) {
    tracks.follow(jeep, p, i + 2);
    tracks.finish(i + 2);
  }
  tracks.follow(raptor, pose(-5148.5), 8);
  tracks.finish(8);
  assert.equal(tracks.geometry.drawRange.count, 0);
  tracks.follow(raptor, pose(-5148), 9);
  tracks.finish(9);
  assert.equal(tracks.geometry.drawRange.count, 24);
});

test("tracks reuse the buffer, stop uploading at rest and expire without a new vehicle", () => {
  const tracks = createTireTracks(10);
  const { position, imprint } = tracks.geometry.attributes;
  for (let t = 0; t <= 20; t++) {
    tracks.follow(jeep, pose(-5200 + t / 2), t);
    tracks.finish(t);
  }
  assert.equal(position.count, 40);
  assert.equal(tracks.geometry.drawRange.count, 60);
  for (let i = 0; i < imprint.count; i++) assert.ok(imprint.getZ(i) >= 18);
  const version = position.version;
  tracks.follow(jeep, pose(-5190, 0, 0), 21);
  tracks.finish(21);
  tracks.finish(20 + TRACK_LIFETIME - 0.1);
  assert.equal(tracks.geometry.drawRange.count, 60);
  tracks.finish(20 + TRACK_LIFETIME);
  assert.equal(tracks.geometry.drawRange.count, 0);
  assert.equal(position.version, version);
});
