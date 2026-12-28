import assert from "node:assert/strict";
import test from "node:test";

// Quality is detected once at import, so pretend to be a phone first.
globalThis.window = { matchMedia: () => ({ matches: true }), innerWidth: 844, innerHeight: 390 };
const {
  CITY_VEHICLES,
  ENTRY_FILES,
  LOBBY_VEHICLES,
  canEnterVehicleScene,
  vehicleCacheComplete,
  finishWarm,
  useVehicleWarmup,
  vehicleAssets,
} = await import("../src/game/assets/cars/vehicle-warmup.ts");

test("phones warm only the common cars and keep every other vehicle for when it is summoned", async (t) => {
  const { pending, deferred } = useVehicleWarmup.getState();
  assert.deepEqual(pending, LOBBY_VEHICLES);
  const urls = [...pending, ...deferred.filter((a) => !a.bodyKit)].map((a) => a.url);
  assert.equal(new Set(urls).size, urls.length);
  assert.deepEqual(new Set(urls), new Set(vehicleAssets(true).map((a) => a.url)));

  assert.equal(ENTRY_FILES, LOBBY_VEHICLES.length);
  const fetched = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(options.cache, "only-if-cached");
    fetched.push(url);
    return new Response("glb");
  });
  assert.equal(await vehicleCacheComplete(new AbortController().signal), true);
  assert.deepEqual(
    fetched,
    LOBBY_VEHICLES.map((a) => a.url),
  );

  for (const asset of LOBBY_VEHICLES) {
    assert.equal(canEnterVehicleScene(), false);
    finishWarm(asset);
  }
  assert.equal(canEnterVehicleScene(), true);
  assert.equal(useVehicleWarmup.getState().cached, true);
  useVehicleWarmup.setState({ pending: [deferred[0]] });
  finishWarm(deferred[0]);
  assert.equal(useVehicleWarmup.getState().done, CITY_VEHICLES.length);
  assert.deepEqual(useVehicleWarmup.getState().pending, []);
});
