import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { elevation, setHeightData } from "../src/game/bromo/model.ts";
import { people, personAt, sunriseCrowd } from "../src/game/bromo/places.ts";
import {
  fence,
  onTerrace,
  TERRACE_Y,
  tribune,
  tribuneProfile,
} from "../src/game/bromo/viewpoint.ts";
import { photoPlace } from "../src/game/photo/album.ts";

const file = readFileSync(new URL("../public/assets/bromo/height.bin", import.meta.url));
setHeightData(file.buffer.slice(file.byteOffset, file.byteOffset + file.length));

test("the tribune floor is never below the concrete and stays walkable", () => {
  const height = (forward) => {
    const i = tribuneProfile.findIndex(([z]) => z <= forward);
    const [a, y] = tribuneProfile[i - 1],
      [b, v] = tribuneProfile[i];
    return y + ((forward - a) / (b - a)) * (v - y);
  };
  for (let row = 0; row < tribune.rows; row++)
    for (const side of [-0.54, -0.3, 0, 0.3, 0.57]) {
      const above = height(side - row * tribune.tread) - (row + 1) * tribune.rise;
      assert.ok(above >= -1e-6 && above < tribune.rise + 1e-6, `row ${row}: ${above}`);
    }
  tribuneProfile.slice(1).forEach(([z, y], i) => {
    const [a, b] = tribuneProfile[i];
    assert.ok(Math.atan2(y - b, a - z) < 0.77, "gentle enough to walk up");
  });
});

test("the wall base reaches the ground and nothing pokes through the paving", () => {
  for (const [x, z] of fence)
    assert.ok(elevation(x, z) <= TERRACE_Y && elevation(x, z) > 1259.3, `${x},${z}`);
});

test("tribune visitors stand on the middle of a step", () => {
  const seated = people.filter((p) => p.lift && Math.abs(p.x - tribune.x) < 11 && p.z < -9639);
  assert.equal(seated.length, 8);
  for (const p of seated) {
    const row = Math.round((tribune.z - p.z) / tribune.tread);
    assert.ok(Math.abs(tribune.z - row * tribune.tread - p.z) < 1e-6);
    assert.ok(Math.abs(p.lift - (row + 1) * tribune.rise) < 1e-6);
  }
});

test("the terrace is lively without people inside each other or the wall", () => {
  const crowd = sunriseCrowd();
  const still = crowd.filter((p) => !p.to);
  assert.ok(crowd.filter((p) => p.photo).length >= 8 && crowd.filter((p) => p.to).length >= 5);
  still.forEach((p, i) => {
    assert.ok(onTerrace(p.x, p.z), `${p.x},${p.z}`);
    for (const q of still.slice(0, i)) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 0.7);
  });
  for (const walker of crowd.filter((p) => p.to))
    for (let t = 0; t < 120; t++) {
      const at = personAt(walker, t);
      for (const p of still)
        assert.ok(Math.hypot(p.x - at.x, p.z - at.z) > 0.6, `${p.x},${p.z} in the way`);
    }
});

test("photos are filed under the place they were taken", () => {
  assert.equal(photoPlace(-5599, -9626), "Penanjakan 1");
  assert.equal(photoPlace(-5446, -5713), "Kawah Bromo");
  assert.equal(photoPlace(0, 12), "Jakarta");
});
