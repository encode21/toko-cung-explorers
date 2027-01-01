import test from "node:test";
import assert from "node:assert/strict";
import {
  puddlesAt,
  weatherAt,
  floodSpeedFactor,
  WEATHER_SLOT_MS,
  CLEAR_WEATHER,
} from "../src/game/weather/cycle.ts";
import { floodSurfaceAt, floodWaterY, mountFloodZone } from "../src/game/weather/flood-surface.ts";

test("it rains about six times a day and never in two slots in a row", () => {
  const days = 60;
  const first = Date.parse("2026-12-22T00:00:00+07:00") / WEATHER_SLOT_MS;
  let rainy = 0;
  let wet = false;
  for (let slot = first; slot < first + days * 96; slot++) {
    const mid = weatherAt(slot * WEATHER_SLOT_MS + WEATHER_SLOT_MS * 0.4);
    assert.ok(mid.rain >= 0 && mid.rain <= 1 && mid.flood >= 0 && mid.flood <= 1);
    assert.ok(!(wet && mid.rain > 0), "back-to-back rain");
    wet = mid.rain > 0;
    if (wet) rainy++;
  }
  assert.ok(rainy > 4 * days && rainy < 8 * days, `showers a day: ${rainy / days}`);
});
test("a rainy slot ramps up, floods after the rain starts, and fully drains before the next slot", () => {
  let slot = 0;
  while (weatherAt(slot * WEATHER_SLOT_MS + WEATHER_SLOT_MS * 0.4).rain === 0) slot++;
  const at = (p) => weatherAt(slot * WEATHER_SLOT_MS + WEATHER_SLOT_MS * p);
  assert.equal(at(0).rain, 0);
  assert.equal(at(0.5).rain, 1);
  assert.deepEqual(
    [0.1, 0.3, 0.5, 0.7, 0.87, 0.995].map((p) => at(p).phase),
    ["drizzle", "rain", "heavy", "clearing", "rainbow", "clear"],
  );
  assert.ok(at(0.1).rain < at(0.3).rain && at(0.3).rain < at(0.5).rain);
  assert.ok(at(0.7).rain > at(0.75).rain);
  assert.equal(at(0.79).rainbow, 0);
  assert.equal(at(0.87).rain, 0);
  assert.equal(at(0.87).rainbow, 1);
  assert.equal(at(0.1).flood, 0);
  assert.equal(at(0.6).flood, 1);
  assert.ok(at(0.7).flood > at(0.7).rain);
  assert.deepEqual(at(0.995), CLEAR_WEATHER);
  for (const boundary of [0.2, 0.4, 0.48, 0.6, 0.8, 0.84, 0.92, 0.95, 0.99]) {
    for (const key of ["rain", "flood", "rainbow"])
      assert.ok(Math.abs(at(boundary - 0.00001)[key] - at(boundary + 0.00001)[key]) < 0.001);
  }
});
test("the hills get every shower of the city and about as many again", () => {
  const first = Date.parse("2026-12-22T00:00:00+07:00") / WEATHER_SLOT_MS;
  let city = 0,
    hills = 0,
    wet = false;
  for (let slot = first; slot < first + 60 * 96; slot++) {
    const at = (slot + 0.4) * WEATHER_SLOT_MS;
    const rain = weatherAt(at, true).rain > 0;
    if (weatherAt(at).rain > 0) {
      city++;
      assert.ok(rain);
    }
    assert.ok(!(wet && rain), "back-to-back rain");
    wet = rain;
    if (rain) hills++;
  }
  assert.ok(hills > 1.8 * city && hills < 2.2 * city, `${hills / 60} against ${city / 60} a day`);
});
test("flood slows walking up to 45%", () => {
  assert.equal(floodSpeedFactor(0), 1);
  assert.equal(floodSpeedFactor(1), 0.55);
  assert.equal(floodSpeedFactor(5), 0.55);
});

test("Kampung flood contacts use the mounted surface and leave the bridge dry", () => {
  const unmount = mountFloodZone({ origin: [6000, 0.1, 3000], width: 100, from: -15, to: 130 });
  try {
    assert.equal(floodSurfaceAt(6000, 3016, 0), null);
    assert.equal(floodSurfaceAt(6000, 3016, 1), floodWaterY(1) + 0.1);
    assert(floodWaterY(0.5) < floodWaterY(1));
    assert.equal(floodSurfaceAt(6000, 2984, 1), null);
    assert.equal(floodSurfaceAt(6051, 3016, 1), null);
  } finally {
    unmount();
  }
  assert.equal(floodSurfaceAt(6000, 3016, 1), null);
});

test("puddles fill during a shower and dry up over the next slot", () => {
  let slot = 0;
  while (weatherAt(slot * WEATHER_SLOT_MS + WEATHER_SLOT_MS * 0.4).rain === 0) slot++;
  const at = (p) => puddlesAt((slot + p) * WEATHER_SLOT_MS);
  assert.equal(at(-0.5), 0);
  assert.equal(at(0), 0);
  assert.ok(at(0.2) > 0 && at(0.2) < 1);
  assert.equal(at(0.99), 1);
  assert.equal(at(1), 1, "no jump when the shower ends");
  assert.ok(Math.abs(at(1.5) - 0.5) < 0.001);
  assert.ok(at(1.99) < 0.02);
  assert.equal(at(2.5), 0);
});
