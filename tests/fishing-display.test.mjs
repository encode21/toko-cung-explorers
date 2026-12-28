import test from "node:test";
import assert from "node:assert/strict";
import { fishCaption, fishSpecies, rodMode, visibleRod } from "../src/game/fishing/display.ts";
import { FISH_LOOKS } from "../src/game/fishing/fish-look.ts";
import { castMs, fightMs, flightMs } from "../src/game/fishing/float.ts";
import { isRodId } from "../src/game/fishing/model.ts";
import { getLocalRod, getLocalTrophy, setLocalNetAnim } from "../src/net/local-pose.ts";

test("spectators see the equipped rod through cast, waiting, bite and retrieval, without the shadow", () => {
  const cast = { status: "waiting", biteAt: 4200, expiresAt: 4700 };
  const s = { open: false, carryRod: false, data: { cast }, castStarted: 1000, clockOffset: 200 };
  assert.equal(rodMode(s, 1000), null);
  s.carryRod = true;
  assert.equal(rodMode(s, 1000), "carry");
  s.open = true;
  assert.equal(rodMode({ ...s, data: null }, 1000), "ready");
  assert.equal(
    rodMode({ ...s, data: { cast: { status: "missed" }, serverNow: 4000 } }, 5000),
    "ready",
  );
  assert.equal(rodMode(s, 1000), "cast");
  assert.equal(rodMode(s, 1000 + castMs), "wait");
  assert.equal(rodMode(s, 4000), "reel");
  cast.status = "caught";
  s.data.catch = { tier: "Rare" };
  s.revealStarted = 4150;
  assert.equal(rodMode(s, 4150), "reel");
  assert.equal(rodMode(s, 4150 + fightMs("Rare") + flightMs), null);
  s.open = false;
  s.trophy = {};
  assert.equal(rodMode(s, 7000), null);
});

test("changing activities clears what is shown in both hands", () => {
  setLocalNetAnim(undefined, null, "carry", "duck");
  assert.deepEqual(getLocalRod(), { rodId: "duck", mode: "carry" });
  const fish = { fishId: "nila", bestCm: 18.5, proof: "demo" };
  setLocalNetAnim("CarryBox", fish, "carry", "duck");
  assert.equal(getLocalRod(), null);
  assert.equal(getLocalTrophy(), fish);
  setLocalNetAnim("JetSki:0");
  assert.equal(getLocalTrophy(), null);
  setLocalNetAnim("CarryBox", null, "wait", "river");
  setLocalNetAnim("Swim");
  assert.equal(getLocalRod(), null);
  assert.equal(isRodId("toString"), false);
  const rod = { rodId: "lagoon", mode: "carry" };
  assert.equal(visibleRod(rod, "Walk"), rod);
  assert.equal(visibleRod(rod, "JetSki:0"), null);
  assert.equal(visibleRod({ ...rod, mode: "wait" }, "Walk"), null);
  assert.equal(visibleRod({ ...rod, mode: "wait" }, "CarryBox").rodId, "lagoon");
  assert.equal(visibleRod({ ...rod, mode: "invalid" }, "CarryBox"), null);
});

test("showing a catch uses a known name, tier and individual length", () => {
  for (const id of Object.keys(FISH_LOOKS)) assert.ok(fishSpecies(id), id);
  const fish = { fishId: "koi", bestCm: 42.1 };
  assert.match(fishCaption(fish).text, /Koi Senja\n42,1 cm · Rare/);
  assert.equal(fishCaption({ ...fish, fishId: "toString" }), null);
  assert.equal(fishCaption({ ...fish, bestCm: Infinity }), null);
});
