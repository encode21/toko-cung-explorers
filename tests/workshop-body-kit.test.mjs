import assert from "node:assert/strict";
import test from "node:test";
import { bodyKitQuote } from "../src/game/garasi/body-kit.ts";

const garage = {
  catalog: {
    bodyKitPrices: {
      "cung-rx7:1": 500000,
      "cung-eclipse-gsx:1": 450000,
      "sport:1": 125000,
      "sport:2": 100000,
      "sport:16": 150000,
    },
  },
  garasi: { owned: [{ kind: "bodykit", itemId: "sport:1" }] },
};

test("bodykit quotes are per vehicle, preserve existing parts and only bill new ones", () => {
  assert.equal(bodyKitQuote("cung-rx7", 0, 1, garage).fee, 500000);
  assert.equal(bodyKitQuote("cung-rx7", 1, 1, garage).fee, 0);
  assert.equal(bodyKitQuote("cung-rx7", 1, 0, garage).fee, 0);
  assert.equal(bodyKitQuote("sport", 0, 19, garage).fee, 250000);
  assert.equal(bodyKitQuote("sport", 16, 19, garage).fee, 100000);
  assert.equal(bodyKitQuote("sport", 0, 1, garage).fee, 0);
});

test("Robocar is purchased once and separate from RX-7 and GT-R parts", () => {
  const model = "cung-eclipse-gsx";
  assert.equal(bodyKitQuote(model, 0, 1, garage).fee, 450000);
  const paid = { ...garage, garasi: { owned: [{ kind: "bodykit", itemId: model + ":1" }] } };
  assert.equal(bodyKitQuote(model, 1, 0, paid).fee, 0);
  assert.equal(bodyKitQuote(model, 0, 1, paid).fee, 0);
  assert.equal(bodyKitQuote("cung-rx7", 0, 1, paid).fee, 500000);
});
test("missing, zero or invalid prices cannot grant a free part or block unrelated tuning", () => {
  assert.equal(bodyKitQuote("sport", 0, 4, garage).fee, null);
  assert.equal(bodyKitQuote("cung-rx7", 0, 1, null).fee, null);
  assert.equal(bodyKitQuote("sedan", 0, 0, null).fee, 0);
  for (const price of [0, -1, 0.5, "1"]) {
    const catalog = { bodyKitPrices: { "cung-rx7:1": price } };
    assert.equal(bodyKitQuote("cung-rx7", 0, 1, { ...garage, catalog }).fee, null);
  }
});
