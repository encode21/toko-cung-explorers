import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { ambienceLevels, birdIntervalMs, PLACE_SOUND } from "../src/game/audio/ambience-levels.ts";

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
