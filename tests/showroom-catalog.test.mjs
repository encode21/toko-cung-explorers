import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { showroomVehicles } from "../src/game/showroom/catalog.ts";
import { SHOWROOM_EXHIBITS } from "../src/game/showroom/models.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";
import { MOTORCYCLES } from "../src/game/vehicles/motorcycles.ts";

const quote = {
  catalog: {
    car: [
      { id: "kancil", model: "city-car" },
      { id: "sahabat", model: "family-mpv" },
      { id: "ningrat", model: "luxury-van" },
      { id: "baja-ev", model: "baja-ev" },
    ],
    showroom: [{ id: "cung-eclipse", price: 1234 }],
  },
  garasi: { owned: [], motor: { id: "matic", name: "PCX" } },
};

test("every road model and public transport has a preview, even without a delivery fleet", () => {
  const offline = showroomVehicles(null, null, null);
  assert.ok(offline.every((v) => !v.item));
  assert.deepEqual(
    new Set(offline.map((v) => v.model)),
    new Set([...Object.keys(VEHICLE_DEFINITIONS), "bus", "helicopter"]),
  );
  const choices = showroomVehicles(quote, null, null);
  assert.deepEqual(
    new Set(choices.map((v) => v.model)),
    new Set([...Object.keys(VEHICLE_DEFINITIONS), "bus", "helicopter"]),
  );
  assert.equal(new Set(choices.map((v) => v.id)).size, choices.length);
  for (const v of choices) {
    assert.ok(v.image && existsSync(new URL("../public" + v.image, import.meta.url)), v.id);
    if (v.kind === "display") assert.equal(v.item, undefined);
  }
  for (const { id } of Object.values(MOTORCYCLES))
    assert.equal(SHOWROOM_EXHIBITS.filter((v) => v.id === id).length, 1);
});

test("the ojek upgrade uses the server quote and stays separate from Eclipse ownership", () => {
  const motors = ["bebek", "matic", "touring"].map((id, index) => ({
    id,
    price: (index + 1) * 100,
    fare_percent: 100,
  }));
  const choices = showroomVehicles(quote, { motors }, null);
  assert.equal(choices[0].id, "matic");
  assert.ok(choices[0].owned);
  assert.ok(choices.find((v) => v.id === "bebek").blocked);
  const sport = choices.find((v) => v.id === "touring");
  assert.equal(sport.item.price, 300);
  assert.equal(sport.blocked, undefined);
  assert.equal(sport.replaces, "PCX");
  const eclipse = choices.find((v) => v.id === "cung-eclipse");
  assert.equal(eclipse.kind, "showroom");
  assert.equal(eclipse.item.price, 1234);
  assert.ok(!eclipse.owned);
});

test("niaga variants replace the generic preview and respect level, slot status and ownership", () => {
  const slot = { id: 15, status: "BUSY", type: "viar", ownership: "rented", label: "Sewa" };
  const dealerCatalog = ["standar", "long"].map((id) => ({
    id,
    category: "viar",
    slotType: "viar",
    price: 200,
    minLevel: 3,
  }));
  const fleet = { warung: { level: 2 }, delivery: { vehicles: [slot], dealerCatalog } };
  const choices = () =>
    showroomVehicles(
      { ...quote, garasi: { owned: [], niaga: [{ id: "niaga:standar" }] } },
      null,
      fleet,
    ).filter((v) => v.model === "viar");
  assert.equal(choices().length, 2);
  assert.ok(choices()[0].owned);
  assert.match(choices()[1].blocked, /level 3/);
  fleet.warung.level = 3;
  assert.equal(choices()[1].slot, undefined);
  assert.ok(choices()[1].blocked);
  slot.status = "IDLE";
  assert.equal(choices()[1].slot, 15);
  assert.equal(choices()[1].blocked, undefined);
});
