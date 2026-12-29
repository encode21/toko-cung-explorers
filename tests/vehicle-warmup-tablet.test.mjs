import assert from "node:assert/strict";
import test from "node:test";

test("an iPad with a trackpad queues compact NPCs and keeps the player's car and AUTO target", async (t) => {
  globalThis.window = {
    innerWidth: 1194,
    innerHeight: 834,
    screen: { width: 1194, height: 834 },
    matchMedia: () => ({ matches: false }),
  };
  t.after(() => delete globalThis.window);
  t.mock.getter(globalThis, "navigator", () => ({
    hardwareConcurrency: 8,
    userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)",
    maxTouchPoints: 5,
  }));
  const { FAST_TABLET, AUTO_FPS } = await import("../src/game/engine/quality.ts");
  const { carPath, trafficCarPath, TRAFFIC_MODELS } =
    await import("../src/game/assets/cars/car.ts");
  const { useVehicleWarmup } = await import("../src/game/assets/cars/vehicle-warmup.ts");
  assert.equal(FAST_TABLET, true);
  assert.equal(AUTO_FPS, 60);
  const { pending, deferred } = useVehicleWarmup.getState();
  const { RIMS, BRAKE_KITS, rimPath, brakePath } = await import("../src/game/vehicles/tuning.ts");
  const urls = [...pending, ...deferred].map((a) => a.url);
  for (const [parts, path] of [
    [RIMS, rimPath],
    [BRAKE_KITS, brakePath],
  ]) {
    for (const { id } of parts.filter((p) => p.id !== "stock")) {
      assert(urls.includes(path(id)), id);
    }
  }
  // Players keep the workshop's body in the city. Only residents use the lighter one.
  assert.match(carPath("cung-raptor", true), /vehicles\/showroom\//);
  assert.match(carPath("cung-rx7", true, 1), /showroom\/mazda-rx7-fortune-lite/);
  assert.match(trafficCarPath("city-car"), /vehicles\/tablet\//);
  assert.match(carPath("cung-raptor", false), /vehicles\/showroom\//);
  for (const model of TRAFFIC_MODELS) {
    const url = trafficCarPath(model);
    assert.match(url, /fleet\/traffic-/);
    assert.notEqual(url, carPath(model, true));
    assert.equal([...pending, ...deferred].filter((a) => a.url === url).length, 1);
    assert.ok(deferred.some((a) => a.url === carPath(model, true)));
  }
});
