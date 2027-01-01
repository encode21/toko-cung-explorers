import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import {
  ambienceLevels,
  birdIntervalMs,
  lakeLevels,
  PLACE_SOUND,
} from "../src/game/audio/ambience-levels.ts";

const base = { rain: 0, indoor: false, hour: 12, place: "city" };

test("rain scales gain, drizzle is brighter-thinner than heavy", () => {
  const dry = ambienceLevels(base);
  const drizzle = ambienceLevels({ ...base, rain: 0.2 });
  const heavy = ambienceLevels({ ...base, rain: 1 });
  assert.equal(dry.rainGain, 0);
  assert(drizzle.rainGain > 0 && heavy.rainGain > drizzle.rainGain);
  assert(heavy.rainLowpass > drizzle.rainLowpass && heavy.rainHighpass < drizzle.rainHighpass);
  assert(heavy.bgmDuck < dry.bgmDuck && dry.bgmDuck === 1);
  assert(heavy.thunder && !drizzle.thunder);
});

test("indoors rain is muffled and everything else is silent", () => {
  const out = ambienceLevels({ ...base, rain: 0.8, hour: 22 });
  const inn = ambienceLevels({ ...base, rain: 0.8, hour: 22, indoor: true });
  assert(inn.rainGain < out.rainGain && inn.rainLowpass < out.rainLowpass);
  assert.equal(inn.cricketGain, 0);
  assert.equal(inn.trafficGain, 0);
  assert.equal(birdIntervalMs({ ...base, indoor: true }), Infinity);
});

test("birds and crickets belong to the kampung, never the city", () => {
  assert.equal(birdIntervalMs(base), Infinity);
  assert.equal(ambienceLevels({ ...base, hour: 23 }).cricketGain, 0);
  const gang = { ...base, place: "gang" };
  assert(birdIntervalMs(gang) <= 3500);
  assert(birdIntervalMs({ ...gang, hour: 7 }) < birdIntervalMs(gang));
  assert.equal(birdIntervalMs({ ...gang, hour: 23 }), Infinity);
  assert.equal(birdIntervalMs({ ...gang, rain: 0.9 }), Infinity);
  assert.equal(birdIntervalMs({ ...gang, indoor: true }), Infinity);
  assert.equal(ambienceLevels({ ...gang, hour: 23 }).cricketGain, 1);
  assert.equal(ambienceLevels(gang).cricketGain, 0);
});

test("city has traffic and wind; kampung has conversations", () => {
  const city = ambienceLevels(base);
  const gang = ambienceLevels({ ...base, place: "gang" });
  assert(city.trafficGain > 0 && city.windGain > 0);
  assert.equal(city.chatterIntervalMs, Infinity);
  assert.equal(PLACE_SOUND.gang.city, 0);
  assert.equal(PLACE_SOUND.city.city, 1);
  assert.equal(gang.trafficGain, 0);
  assert.equal(gang.windGain, 0);
  assert(gang.chatterIntervalMs < 6000);
});

test("indoor areas stop street voices, nights reduce traffic and quiet the kampung", () => {
  for (const place of ["city", "gang"]) {
    const inside = ambienceLevels({ ...base, place, indoor: true });
    assert.equal(inside.windGain, 0);
    assert.equal(inside.chatterIntervalMs, Infinity);
  }
  const day = ambienceLevels(base),
    night = ambienceLevels({ ...base, hour: 23 });
  assert(night.trafficGain < day.trafficGain);
  assert.equal(ambienceLevels({ ...base, hour: 23, place: "gang" }).chatterIntervalMs, Infinity);
});

test("Bromo uses only its recorded wind in dry and rainy weather", () => {
  assert.equal(PLACE_SOUND.bromo.bed, "ambience/bromo-wind");
  for (const rain of [0, 1]) {
    const bromo = ambienceLevels({ ...base, place: "bromo", rain });
    const city = ambienceLevels({ ...base, rain });
    assert.equal(bromo.windGain, 0);
    assert(city.windGain > 0);
    assert.equal(bromo.rainGain, city.rainGain);
  }
});

test("each place has its own recording, and only city places hear the city", () => {
  for (const place of ["padel", "arena", "zoo", "airport", "bromo", "cabin"]) {
    const { bed, level, city } = PLACE_SOUND[place];
    assert(existsSync(new URL(`../public/assets/audio/${bed}.mp3`, import.meta.url)), bed);
    assert(level > 0.2 && city === 0);
    assert.equal(ambienceLevels({ ...base, place }).trafficGain, 0);
  }
  const station = ambienceLevels({ ...base, place: "station" }).trafficGain;
  assert(station > 0 && station < ambienceLevels(base).trafficGain);
  assert(birdIntervalMs({ ...base, place: "bromo" }) < Infinity);
  assert.equal(ambienceLevels({ ...base, hour: 23, place: "bromo" }).cricketGain, 1);
});

test("Situ ripples follow the shore while the motor follows the passing launch", () => {
  for (const name of ["situ-ripples", "situ-outboard"])
    assert.ok(existsSync(new URL(`../public/assets/audio/ambience/${name}.mp3`, import.meta.url)));
  const listen = (x, t = 24, y = 277) => lakeLevels(x, y, 8354, t);
  const rail = listen(-1993);
  const away = listen(-1993, 112);
  const idle = listen(-1993, 8);
  assert.ok(listen(-2020).ripples < listen(-2008).ripples);
  assert.ok(listen(-2008).ripples < rail.ripples && rail.ripples < listen(-1944).ripples);
  assert.equal(rail.ripples, away.ripples);
  assert.ok(rail.outboard > 2 * away.outboard && away.outboard > 0);
  assert.ok(idle.outboard > 0 && idle.outboard < rail.outboard / 2, "quiet at the pier");
  assert.ok(Math.abs(rail.outboard - listen(-1993, 24 + 128).outboard) < 1e-8);
  assert.equal(listen(-1640, 40).outboard, 0);
  assert.deepEqual(listen(-2100), { ripples: 0, outboard: 0 });
  assert.deepEqual(listen(-1993, 24, 405), { ripples: 0, outboard: 0 });
});

test("touring meadows have no city horns, birds at dawn and crickets after dark", async () => {
  const { paths, touringAmbience } = await import("../src/game/touring/model.ts");
  for (const [route, i] of [
    ["main", 369],
    ["main", 1322],
    ["main", 1496],
    ["high", 706],
    ["pakis", 63],
    ["coast", 490],
  ]) {
    const [x, , z] = paths[route][i];
    const place = touringAmbience(x, z);
    assert.equal(place, route === "coast" ? "coast" : "highlands");
    assert.equal(PLACE_SOUND[place].city, 0);
    assert.equal(ambienceLevels({ ...base, place }).trafficGain, 0);
  }
  for (const [x, z] of [
    [-158, 840],
    [-6680, 2180],
    [-8500, 2300],
  ])
    assert.equal(touringAmbience(x, z), undefined);
  const hills = { ...base, place: "highlands" };
  assert(ambienceLevels(hills).windGain > 0);
  assert(ambienceLevels({ ...hills, hour: 7 }).birdsGain > ambienceLevels(hills).birdsGain);
  assert(birdIntervalMs(hills) < Infinity);
  for (const conditions of [{ rain: 0.88 }, { hour: 21 }, { indoor: true }]) {
    const quiet = { ...hills, ...conditions };
    assert.equal(ambienceLevels(quiet).birdsGain, 0);
    assert.equal(birdIntervalMs(quiet), Infinity);
  }
  assert.equal(ambienceLevels({ ...hills, hour: 21 }).cricketGain, 1);
});
