import assert from "node:assert/strict";
import test from "node:test";
import { CAR_ASSETS, ENGKEL_BAK, carPath } from "../src/game/assets/cars/car.ts";
import {
  CITY_VEHICLES,
  canEnterVehicleScene,
  cityVehiclesWarm,
  useVehicleWarmup,
  vehicleAssets,
  vehicleCacheComplete,
} from "../src/game/assets/cars/vehicle-warmup.ts";
import { MOTORCYCLES, motorcycleAsset } from "../src/game/vehicles/motorcycles.ts";
import { BRAKE_KITS, RIMS, brakePath, rimPath } from "../src/game/vehicles/tuning.ts";

test("only a complete cache of the current GLB versions permits early entry", async (t) => {
  const { signal } = new AbortController();
  const urls = CITY_VEHICLES.map(({ url }) => url);
  const checked = [];
  let missing;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    checked.push([url, options]);
    return new Response(null, { status: url === missing ? 504 : 200 });
  });
  t.after(() => useVehicleWarmup.setState(useVehicleWarmup.getInitialState()));
  useVehicleWarmup.setState({ scene: true });
  assert.equal(canEnterVehicleScene(), false);
  useVehicleWarmup.setState({ cached: await vehicleCacheComplete(signal) });
  assert.deepEqual(
    checked,
    urls.map((url) => [url, { cache: "only-if-cached", mode: "same-origin", signal }]),
  );
  assert.equal(canEnterVehicleScene(), true);
  assert.equal(cityVehiclesWarm(), false);

  missing = urls.at(-1);
  useVehicleWarmup.setState({ cached: await vehicleCacheComplete(signal) });
  assert.equal(canEnterVehicleScene(), false);
  useVehicleWarmup.setState({ done: urls.length });
  assert.equal(canEnterVehicleScene(), true);
});

test("browsers rejecting cache-only reads fall back to normal loading", async (t) => {
  t.mock.method(globalThis, "fetch", async () => {
    throw new TypeError("cache miss");
  });
  assert.equal(await vehicleCacheComplete(new AbortController().signal), false);
});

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
