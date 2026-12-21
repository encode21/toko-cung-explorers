import assert from "node:assert/strict";
import test from "node:test";
import { CAR_ASSETS, ENGKEL_BAK, carPath } from "../src/game/assets/cars/car.ts";
import { vehicleAssets } from "../src/game/assets/cars/vehicle-warmup.ts";
import { MOTORCYCLES, motorcycleAsset } from "../src/game/vehicles/motorcycles.ts";
import { BRAKE_KITS, RIMS, brakePath, rimPath } from "../src/game/vehicles/tuning.ts";

test("a changed GLB invalidates only its own cache entry, preserving the model version", (t) => {
  const urls = (lite) => vehicleAssets(lite).map(({ url }) => url);
  const desktop = urls(false);
  const mobile = urls(true);
  const gtr = carPath("sport", false);
  const revisions = { [gtr.split("?")[0]]: "97fbcae4fd82" };
  globalThis.__VEHICLE_GLB_REVISIONS__ = revisions;
  t.after(() => delete globalThis.__VEHICLE_GLB_REVISIONS__);
  assert.deepEqual(
    urls(false),
    desktop.map((url) => (url === gtr ? url + "&rev=97fbcae4fd82" : url)),
  );
  assert.deepEqual(urls(true), mobile);

  for (const path of [
    () => motorcycleAsset("scooter", true),
    () => rimPath("love"),
    () => brakePath("brembo"),
  ]) {
    const old = path();
    revisions[old.split("?")[0]] = "ac2af904ea35";
    assert.equal(path(), old + (old.includes("?") ? "&" : "?") + "rev=ac2af904ea35");
    assert.ok(urls(true).includes(path()));
  }
});

for (const lite of [false, true]) {
  test(`entry covers every spawnable GLB once at ${lite ? "lite" : "standard"} quality`, () => {
    const expected = new Set([
      ...Object.keys(CAR_ASSETS).map((model) => carPath(model, lite)),
      ...["city-car", "family-mpv", "baja-ev"].map((model) => carPath(model, true)),
      ENGKEL_BAK,
      ...[...Object.keys(MOTORCYCLES), "viar"].map((model) => motorcycleAsset(model, lite)),
      ...RIMS.filter(({ id }) => id !== "stock").map(({ id }) => rimPath(id)),
      ...BRAKE_KITS.filter(({ id }) => id !== "stock").map(({ id }) => brakePath(id)),
    ]);
    const assets = vehicleAssets(lite);
    assert.equal(assets.length, expected.size);
    assert.deepEqual(new Set(assets.map(({ url }) => url)), expected);
    for (const { url, model } of assets) {
      if (url.includes("/rims/")) assert.equal(model, "rim");
      else if (url.includes("/brakes/")) assert.equal(model, "brake");
      else if (url.includes("/motorcycles/")) assert.equal(model, "bike");
      else if (url === ENGKEL_BAK) assert.equal(model, "truck");
      else assert.ok([carPath(model, true), carPath(model, lite)].includes(url), url);
    }
  });
}
