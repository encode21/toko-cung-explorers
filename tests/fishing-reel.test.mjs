import test from "node:test";
import assert from "node:assert/strict";
import { reelTap, reelTarget } from "../src/game/fishing/reel.ts";

const cast = {
  status: "waiting",
  biteAt: 1000,
  expiresAt: 3000,
  shadow: { tier: "Basic", taps: 3 },
};

test("a bite needs a full sequence of deliberate taps, independent of bait nibbles", () => {
  for (const [tier, count] of Object.entries({
    Basic: 4,
    Uncommon: 5,
    Rare: 6,
    Epic: 7,
    Legendary: 8,
  })) {
    const fish = { ...cast, shadow: { tier, taps: 1 } };
    assert.equal(reelTarget(fish), count);
    let times = [];
    for (let index = 0; index < count; ++index) {
      const at = index === count - 1 ? fish.expiresAt : fish.biteAt + index * 70;
      const tap = reelTap(fish, times, at);
      assert.deepEqual(tap.tapTimes, [...times, at]);
      assert.equal(tap.complete, index === count - 1);
      times = tap.tapTimes;
    }
    assert.equal(reelTap(fish, times, fish.expiresAt), null);
  }
});

test("the server target controls completion and duplicate events cannot fill the meter", () => {
  const fish = { ...cast, reelTarget: 5 };
  const times = [1000, 1110, 1250];
  for (const at of [999, 1240, 1250, 1319, 3001]) assert.equal(reelTap(fish, times, at), null);
  const fourth = reelTap(fish, times, 1320);
  assert.equal(fourth.complete, false);
  assert.equal(reelTap(fish, fourth.tapTimes, 1630).complete, true);
  assert.deepEqual(times, [1000, 1110, 1250]);
  for (const status of ["missed", "caught", "cancelled"]) {
    assert.equal(reelTap({ ...fish, status }, times, 1700), null);
  }
  assert.equal(reelTap({ ...fish, shadow: undefined }, times, 1700), null);
});
