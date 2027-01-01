import assert from "node:assert/strict";
import test from "node:test";
import { CAR_ASSETS, ENGKEL_BAK, carPath } from "../src/game/assets/cars/car.ts";
import {
  CITY_VEHICLES,
  LOBBY_VEHICLES,
  canEnterVehicleScene,
  cityVehiclesWarm,
  finishWarm,
  useVehicleWarmup,
  vehicleAssets,
  vehicleCacheComplete,
} from "../src/game/assets/cars/vehicle-warmup.ts";
import { MOTORCYCLES, motorcycleAsset } from "../src/game/vehicles/motorcycles.ts";
import { patrolAsset } from "../src/game/traffic/patrol-car.ts";
import { LOW_QUALITY } from "../src/game/engine/quality.ts";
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
});

test("a first visit enters after the lobby cars and warms the rest behind play", (t) => {
  t.after(() => useVehicleWarmup.setState(useVehicleWarmup.getInitialState()));
  useVehicleWarmup.setState({ scene: true, cached: false });
  assert.deepEqual(CITY_VEHICLES.slice(0, LOBBY_VEHICLES.length), LOBBY_VEHICLES);
  for (const asset of CITY_VEHICLES.slice(0, LOBBY_VEHICLES.length)) {
    assert.equal(canEnterVehicleScene(), false);
    finishWarm(asset);
    finishWarm(asset);
  }
  const { cached, done, pending } = useVehicleWarmup.getState();
  assert.equal(canEnterVehicleScene(), true);
  assert.equal(cityVehiclesWarm(), false);
  assert.equal(cached, true);
  assert.equal(done, LOBBY_VEHICLES.length);
  assert.equal(pending.length, CITY_VEHICLES.length - LOBBY_VEHICLES.length);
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
  globalThis.__PUBLIC_ASSET_REVISIONS__ = revisions;
  t.after(() => delete globalThis.__PUBLIC_ASSET_REVISIONS__);
  assert.deepEqual(
    urls(false),
    desktop.map((url) => (url === gtr ? url + "&rev=97fbcae4fd82" : url)),
  );
  assert.deepEqual(urls(true), mobile);

  for (const path of [
    () => patrolAsset(true),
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

test("Fortune and Robocar use the fitted body URL without blocking city entry", () => {
  const { deferred } = useVehicleWarmup.getInitialState();
  for (const model of ["cung-rx7", "cung-eclipse-gsx"]) {
    const url = carPath(model, LOW_QUALITY, 1);
    assert.notEqual(url, carPath(model, LOW_QUALITY));
    assert.deepEqual(
      deferred.find((a) => a.model === model),
      { model, bodyKit: 1, url },
    );
    assert.ok(!CITY_VEHICLES.some((a) => a.url === url));
  }
});

for (const lite of [false, true]) {
  test(`entry covers every base GLB once at ${lite ? "lite" : "standard"} quality`, () => {
    const expected = new Set([
      patrolAsset(lite),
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
    assert.deepEqual(
      assets.filter((asset) => asset.patrol),
      [{ model: "sedan", url: patrolAsset(lite), patrol: true }],
    );
    for (const { url, model, patrol } of assets) {
      if (patrol) continue;
      if (url.includes("/rims/")) assert.equal(model, "rim");
      else if (url.includes("/brakes/")) assert.equal(model, "brake");
      else if (url.includes("/motorcycles/")) assert.equal(model, "bike");
      else if (url === ENGKEL_BAK) assert.equal(model, "truck");
      else assert.ok([carPath(model, true), carPath(model, lite)].includes(url), url);
    }
  });
}
