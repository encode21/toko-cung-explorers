import assert from "node:assert/strict";
import test from "node:test";
import { rideEngineKind } from "../src/game/audio/ride-engine-params.ts";
import { starterProfile, startRideStarter } from "../src/game/audio/ride-starter.ts";
import { RIDE_MODELS } from "../src/game/vehicles/definitions.ts";
import { bikeModel } from "../src/game/vehicles/model.ts";
import { vehiclePerformance } from "../src/game/vehicles/performance.ts";

test("starter follows the installed engine, including the Mazda on the old EV id", () => {
  const profile = (model) => starterProfile(rideEngineKind(model), model);
  for (const model of RIDE_MODELS)
    assert.equal(!!profile(model), !bikeModel(model) && !vehiclePerformance(model).electric, model);
  assert.equal(profile("city-car"), undefined);
  assert.equal(profile("baja-ev"), profile("family-mpv"));
  assert.ok(profile("cung-velocity").rev > profile("sedan").rev);
  assert.ok(profile("sedan").rate > profile("family-mpv").rate);
  assert.ok(profile("luxury-van").rev < profile("family-mpv").rev);
  assert.ok(profile("pickup").rate < profile("family-mpv").rate);
  assert.ok(profile("truck").rate < profile("pickup").rate);
});

function audio() {
  const events = [];
  const source = {
    playbackRate: {},
    connect(node) {
      return node;
    },
    start(...args) {
      events.push(["start", ...args]);
    },
    stop(...args) {
      events.push(["stop", ...args]);
    },
    disconnect() {
      events.push(["release"]);
    },
  };
  const ctx = {
    currentTime: 2,
    sampleRate: 24000,
    createBuffer: (_, size) => {
      const samples = new Float32Array(size);
      return { getChannelData: () => samples };
    },
    createBufferSource: () => source,
    createGain: () => ({
      gain: { setValueAtTime() {}, linearRampToValueAtTime() {} },
      connect() {},
      disconnect() {},
    }),
  };
  return { ctx, source, events };
}

test("the key skips the quiet lead, hands off to throttle and can cut the sound early", () => {
  const { ctx, source, events } = audio();
  const clip = {};
  const start = startRideStarter(ctx, {}, "car", "family-mpv", clip);
  assert.equal(source.buffer, clip);
  assert.deepEqual(events, [
    ["start", 2, 0.71],
    ["stop", 2.84],
  ]);
  assert.equal(start.flare(2, false).volume, 0);
  assert.ok(start.flare(2.49, false).power > 0.8);
  assert.equal(start.flare(2.51, true), undefined);
  assert.equal(start.flare(2.53, false), undefined);
  start.stop();
  start.stop();
  assert.deepEqual(events.slice(2), [["stop"], ["release"]]);
});

test("electric drive creates no source and a missing recording still cranks on time", () => {
  const { ctx, source, events } = audio();
  assert.equal(startRideStarter(ctx, {}, "electric", "city-car"), undefined);
  assert.equal(events.length, 0);
  const start = startRideStarter(ctx, {}, "sport-car", "cung-velocity");
  assert.deepEqual(events[0], ["start", 2, 0]);
  const samples = source.buffer.getChannelData(0);
  assert.ok(samples.every((x) => Number.isFinite(x) && Math.abs(x) < 1));
  assert.ok(samples.slice(0, 480).some((x) => Math.abs(x) > 0.1));
  assert.equal(start.flare(start.endsAt + 0.1, false), undefined);
  source.onended();
  start.stop();
  assert.deepEqual(events.slice(2), [["release"]]);
});
