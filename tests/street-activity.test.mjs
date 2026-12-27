import { test } from "node:test";
import assert from "node:assert/strict";
import { residentPose } from "../src/game/gang/ambient.ts";
import { streetActivity } from "../src/game/npc/street-activity.ts";
import { mascotClip } from "../src/game/avatar/mascot-details.ts";
import { createSocialClips } from "../src/game/avatar/social-clips.ts";

test("morning and evening joggers slow down at the end of their route", () => {
  for (const minute of [300, 599, 960, 1139]) {
    assert.equal(streetActivity("exercise", false, -1, minute, 0), "Run");
    assert.equal(streetActivity("exercise", false, 0, minute, 0), "Drink");
  }
  for (const minute of [299, 600, 959, 1140]) {
    assert.equal(streetActivity("exercise", false, -1, minute, 0), "Walk");
  }
  assert.equal(streetActivity("commute", false, 1, 720, 0), "Drink");
  assert.equal(streetActivity("commute", false, 1, 1080, 0), "UsePhone");
});

test("delivery workers take a parcel out, return empty and lift the next load", () => {
  const route = { from: [0, 0], to: [10, 0], speed: 2, pause: 4, offset: 0 };
  const sample = (t, job = "delivery") => {
    const p = residentPose(route, t);
    return streetActivity(job, p.reverse, p.stoppedFor, 720, p.lap);
  };
  assert.equal(sample(1), "CarryBox");
  assert.equal(sample(5), "CarryBox");
  assert.equal(sample(6), "UsePhone");
  assert.equal(sample(9), "Walk");
  assert.equal(sample(15), "PickItem");
  assert.equal(sample(15, "pit"), "Checkout");
  assert.equal(sample(17.5), "CarryBox");
  assert.equal(sample(18), "CarryBox");
  assert.equal(sample(5, "shop"), "Wave");
  assert.equal(sample(23, "shop"), "UsePhone");
  assert.equal(sample(7, "shop"), "PickItem");
  assert.equal(sample(25, "shop"), "Idle");
  assert.equal(sample(24), "PickItem");
  assert.equal(sample(26), "UsePhone");
  assert.equal(streetActivity("exercise", false, 3, 315, 1), "Idle");
  assert.equal(streetActivity("shop", true, 1, 1260, 0), "Idle");
});

test("Ko Asu bows without replacing the shared wave or Koko's greeting", () => {
  const wave = createSocialClips(true).find((clip) => clip.name === "Wave");
  const original = wave.clone();
  const bow = mascotClip(wave, "ko-asu");
  assert.equal(bow.duration, wave.duration);
  const nod = bow.tracks.find((track) => track.name === "Head.quaternion");
  assert(nod.values[4] > 0);
  assert.deepEqual(nod.values.slice(0, 4), nod.values.slice(-4));
  assert.equal(mascotClip(wave, "koko-cung"), wave);
  assert.equal(mascotClip(wave, undefined), wave);
  assert.deepEqual(wave.tracks, original.tracks);
});
