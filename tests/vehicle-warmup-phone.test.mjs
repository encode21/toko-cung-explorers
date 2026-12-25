import assert from "node:assert/strict";
import test from "node:test";

// Quality is detected once at import, so pretend to be a phone first.
globalThis.window = { matchMedia: () => ({ matches: true }), innerWidth: 844, innerHeight: 390 };
const {
  CITY_VEHICLES,
  ENTRY_FILES,
  LOBBY_VEHICLES,
  canEnterVehicleScene,
  downloadOnDemand,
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

  for (const asset of LOBBY_VEHICLES) finishWarm(asset);
  assert.equal(canEnterVehicleScene(), false, "entry waits for the downloads");
  const fetched = [];
  t.mock.method(globalThis, "fetch", async (url) => {
    fetched.push(url);
    if (fetched.length === 1) throw new TypeError("offline");
    if (fetched.length === 2) return new Promise(() => {});
    return new Response("glb");
  });
  await downloadOnDemand(new AbortController().signal, 20);
  assert.equal(fetched.length, ENTRY_FILES - LOBBY_VEHICLES.length);
  assert.equal(canEnterVehicleScene(), true);
  assert.equal(useVehicleWarmup.getState().cached, true);
  useVehicleWarmup.setState({ pending: [deferred[0]] });
  finishWarm(deferred[0]);
  assert.equal(useVehicleWarmup.getState().done, CITY_VEHICLES.length);
  assert.deepEqual(useVehicleWarmup.getState().pending, []);
});
