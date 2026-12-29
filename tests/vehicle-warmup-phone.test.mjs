import assert from "node:assert/strict";
import test from "node:test";

// Quality is detected once at import, so pretend to be a phone first.
globalThis.window = { matchMedia: () => ({ matches: true }), innerWidth: 844, innerHeight: 390 };
Object.defineProperty(navigator, "deviceMemory", { value: 4 });
const { carPath, trafficCarPath } = await import("../src/game/assets/cars/car.ts");
const {
  CITY_VEHICLES,
  ENTRY_FILES,
  LOBBY_VEHICLES,
  canEnterVehicleScene,
  vehicleCacheComplete,
  finishWarm,
  queueVehicleAssets,
  deferAgain,
  useVehicleWarmup,
  vehicleAssets,
} = await import("../src/game/assets/cars/vehicle-warmup.ts");

test("traffic shares one upload per body and gives summoned cars priority", (t) => {
  t.after(() => useVehicleWarmup.setState(useVehicleWarmup.getInitialState()));
  for (const asset of LOBBY_VEHICLES) finishWarm(asset);
  const sedan = trafficCarPath("sedan");
  const sport = trafficCarPath("sport");
  const player = carPath("sport", true);
  const queue = () => useVehicleWarmup.getState().pending.map((asset) => asset.url);
  queueVehicleAssets([sedan], true);
  queueVehicleAssets([sport], true);
  queueVehicleAssets([sedan], true);
  assert.deepEqual(queue(), [sedan, sport]);
  queueVehicleAssets([player], false);
  assert.deepEqual(queue(), [sedan, player, sport]);
  finishWarm(useVehicleWarmup.getState().pending[0]);
  assert.deepEqual(queue(), [player, sport]);
  assert.equal(useVehicleWarmup.getState().done, ENTRY_FILES);
  deferAgain(sedan);
  queueVehicleAssets([sedan], true);
  assert.deepEqual(queue(), [player, sport, sedan]);
});

test("4 GB phones warm traffic without also downloading the player's car", () => {
  const { pending, deferred } = useVehicleWarmup.getState();
  assert.equal(pending.length, 6);
  for (const model of ["baja-ev", "family-mpv"]) {
    const traffic = trafficCarPath(model);
    const player = carPath(model, true);
    assert.notEqual(traffic, player);
    assert.ok(pending.some((asset) => asset.url === traffic));
    assert.ok(!pending.some((asset) => asset.url === player));
    assert.ok(deferred.some((asset) => asset.url === player));
  }
  for (const model of ["city-car", "angkot", "truck"])
    assert.equal(trafficCarPath(model), carPath(model, true));
});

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
