import { test } from "node:test";
import assert from "node:assert/strict";
import { eggShell } from "../src/game/pets/egg.ts";
import { Pieces } from "../src/game/pets/pieces.ts";
import { kinds } from "../src/game/pets/model.ts";
import {
  eggX,
  aisleDepth,
  sectorAngle,
  frontWidth,
  isPetHouse,
  PET_RADIUS,
  railStart,
  railLength,
  PET_CENTER,
  PET_DOOR,
  PET_PASSAGE,
  PET_SPAWN,
  petDisplayAt,
  petLanding,
  retailDisplays,
  shopAngle,
  station,
  zoneDepth,
  zones,
} from "../src/game/pets/layout.ts";
import { habitatBase, puppyPark, skyPlinth, skyRadius } from "../src/game/pets/pet-habitats.ts";
import { safariGarden } from "../src/game/pets/pet-plants.ts";
import { boutique, sampleModels, foodPacks } from "../src/game/pets/shop-display.ts";

test("all pet eggs can be selected from the open aisle, including paired eggs", () => {
  const seen = [];
  for (const { angle, pets } of zones) {
    for (const [index, kind] of pets.entries()) {
      const x = eggX(pets.length, index);
      const player = station(angle, aisleDepth - 0.72, x, 0.83);
      const target = petDisplayAt(player);
      assert.equal(target?.view, "shop", kind);
      assert.equal(target.kind, kind);
      assert.deepEqual(target.point, station(angle, zoneDepth - 2.2, x, 1.66));
      seen.push(kind);
    }
  }
  assert.deepEqual(seen.sort(), [...kinds].sort());
});

test("Celestial and Mecha share the centre of Langit Ajaib with separate plinths and eggs", () => {
  const sky = zones.find(({ id }) => id === "sky");
  const { pets } = sky;
  assert.deepEqual(pets.slice(2, 4), ["celestial", "naga_mecha"]);
  for (const [i, kind] of pets.entries()) {
    const x = eggX(pets.length, i);
    assert.ok(Math.abs(x) + 1 < frontWidth / 2, kind);
    const base = skyPlinth(pets.length, i);
    const clearance =
      (zoneDepth - base.z) * Math.sin(sectorAngle / 2) -
      Math.abs(base.x) * Math.cos(sectorAngle / 2);
    assert.ok(clearance > skyRadius, kind);
    if (i) {
      assert.ok(x - eggX(pets.length, i - 1) > 1.3, kind);
      assert.ok(base.x - skyPlinth(pets.length, i - 1).x > skyRadius * 2, kind);
    }
    const b = new Pieces();
    eggShell(b, kind);
    const { geometry } = b.mesh();
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox;
    assert.ok(min.x > -0.6 && max.x < 0.6 && max.z < zoneDepth - 2.2 - aisleDepth, kind);
    assert.ok(Math.abs(min.y + 0.46) < 0.001, kind);
    geometry.dispose();
  }
});

test("each shop display opens its own tab without triggering a different pet", () => {
  for (const { view, x, z, height } of retailDisplays) {
    const player = station(shopAngle, zoneDepth - 1.67, x, 0.83);
    const target = petDisplayAt(player);
    assert.equal(target?.view, view);
    assert.deepEqual(petLanding(player), player);
    assert.deepEqual(target.point, station(shopAngle, zoneDepth - z, x, height));
    assert.ok(target.distance < 1.2);
  }
});

test("the entry and exit stay clear, including when restoring a position inside a display", () => {
  assert.equal(petDisplayAt(PET_DOOR), null);
  assert.equal(petDisplayAt(PET_PASSAGE.exit.marker), null);
  assert.equal(petDisplayAt(PET_SPAWN)?.view, "shop");
  assert.equal(petDisplayAt(PET_SPAWN)?.kind, undefined);
  assert.equal(petDisplayAt(station(shopAngle, 8, 0, 6)), null);
  assert.deepEqual(petLanding(station(shopAngle, zoneDepth, 0, 0.83)), PET_SPAWN);
  assert.deepEqual(
    petLanding(
      station(shopAngle, zoneDepth - 1.75, (zoneDepth - 1.75) * Math.tan(sectorAngle / 2), 0.83),
    ),
    PET_SPAWN,
  );
  const aisle = station(shopAngle, 6.3, 0, 0.83);
  assert.deepEqual(petLanding(aisle), aisle);
});

test("the themed sets and the shop models have finite bounds and stay off the aisle", () => {
  for (const mesh of [
    ...zones.map(habitatBase),
    puppyPark(),
    safariGarden(),
    boutique(),
    sampleModels(),
  ]) {
    const geo = mesh.geometry;
    geo.computeBoundingBox();
    const { min, max } = geo.boundingBox;
    assert.ok([...min.toArray(), ...max.toArray()].every(Number.isFinite));
    assert.ok(max.z < zoneDepth - aisleDepth + 0.1, "display extends onto the walking path");
    assert.ok(max.y < 6.49 && max.y > min.y);
    geo.dispose();
  }
});

test("five habitats and a shop share the larger floor with an unobstructed exit", () => {
  assert.deepEqual(
    zones.map((z) => z.id),
    ["sky", "cat", "puppy", "dog", "safari", "shop"],
  );
  assert.equal(Math.hypot(aisleDepth, frontWidth / 2), railStart);
  assert.ok(Math.abs(railStart + railLength - PET_RADIUS) < 1e-6);
  const last = station(0, 10.76, 0, 0.83);
  assert.deepEqual(petLanding(last), last);
  for (const [x, , z] of [
    PET_SPAWN,
    PET_PASSAGE.exit.marker,
    PET_PASSAGE.exit.walkTo,
    station(0, PET_RADIUS),
  ])
    assert.equal(isPetHouse(x, z), true);
  assert.equal(isPetHouse(PET_CENTER, PET_CENTER + 19.01), false);
  assert.ok(PET_SPAWN[2] + 2.7 < PET_PASSAGE.exit.marker[2]);
});

test("food pouches are textured, sealed and fit on the shelf and sample counter", () => {
  const geo = foodPacks();
  geo.computeBoundingBox();
  const { min, max } = geo.boundingBox;
  assert.ok(min.x > retailDisplays[0].x - 1.65 && max.x < retailDisplays[0].x + 1.65);
  assert.ok(min.y >= 0.84 && max.y < 2.66);
  assert.ok(min.z >= -1.45 && max.z < 0.91);
  const uv = geo.getAttribute("uv");
  assert.equal(uv.count, geo.getAttribute("position").count);
  assert.ok(uv.array.every((n) => n >= 0 && n <= 1));
  geo.dispose();
});
