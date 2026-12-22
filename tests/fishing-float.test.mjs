import test from "node:test";
import assert from "node:assert/strict";
import {
  escapeProgress,
  escapeMs,
  approach,
  fishingSite,
  fightMs,
  glow,
  shadowLength,
} from "../src/game/fishing/float.ts";
import { fishingPhase, FISHING_SPOT, setFishingExtraSpot } from "../src/game/fishing/model.ts";

for (const taps of [1, 2, 3]) {
  test(`${taps} exploratory touches then a single manual bite window`, () => {
    const cast = {
      status: "waiting",
      biteAt: 11000,
      expiresAt: 13000,
      shadow: { tier: "Rare", sizeCm: 58.6, taps, startAt: 0 },
    };
    assert.equal(approach(cast, 0).visible, false);
    for (let n = taps; n > 0; n--) {
      const touch = cast.biteAt - 1800 * n;
      const pass = approach(cast, touch);
      assert.ok(pass.visible && pass.contact && pass.distance < 1e-6);
      assert.equal(fishingPhase(cast, touch), "waiting");
      assert.ok(approach(cast, touch + 900).distance > 0.9);
      assert.equal(approach(cast, touch + 900).contact, false);
    }
    assert.equal(approach(cast, 10999).contact, false);
    assert.equal(fishingPhase(cast, 10999), "waiting");
    assert.equal(fishingPhase(cast, 11000), "bite");
    assert.equal(fishingPhase(cast, 13000), "bite");
    assert.equal(fishingPhase(cast, 13001), "missed");
    assert.equal(fishingPhase({ ...cast, status: "caught" }, 13001), "caught");
  });
}
test("size, tier and rarity affect the silhouette and fight", () => {
  assert.ok(shadowLength("Rare", 48) > shadowLength("Rare", 29));
  const tiers = ["Basic", "Uncommon", "Rare", "Epic", "Legendary"];
  for (const [i, tier] of tiers.entries()) {
    assert.equal(!!glow[tier], i >= 2);
    if (!i) continue;
    assert.ok(shadowLength(tier, 30) > shadowLength(tiers[i - 1], 30));
    assert.ok(fightMs(tier) > fightMs(tiers[i - 1]));
  }
  assert.equal(new Set(Object.values(glow)).size, 3);
});
test("casts face the sea at the pier and land inside the gang pond", () => {
  setFishingExtraSpot([30, 0, 15]);
  try {
    const [x, , z] = FISHING_SPOT;
    assert.ok(Math.cos(fishingSite(x, z).yaw) < -0.98);
    for (const [px, pz] of [
      [30, 15],
      [28, 16],
      [32, 14],
    ]) {
      const { yaw, distance } = fishingSite(px, pz);
      assert.ok(Math.abs(px + Math.sin(yaw) * distance - 36.2) < 1e-6);
      assert.ok(Math.abs(pz + Math.cos(yaw) * distance - 15) < 1e-6);
    }
  } finally {
    setFishingExtraSpot(null);
  }
});

test("early miss and timeout block recasting until the fish swims off", () => {
  for (const status of ["missed", "waiting"]) {
    const cast = { status, expiresAt: 8000 };
    const start = status === "missed" ? 3000 : 8000;
    assert.equal(escapeProgress(cast, 3000, start), 0);
    assert.ok(escapeProgress(cast, 3000, start + escapeMs - 1) < 1);
    assert.equal(escapeProgress(cast, 3000, start + escapeMs), 1);
  }
});
