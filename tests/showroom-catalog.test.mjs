import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { garageTier, ownedVehicles } from "../src/game/garasi/collection.ts";
import { showroomVehicles } from "../src/game/showroom/catalog.ts";
import { SHOWROOM_EXHIBITS } from "../src/game/showroom/models.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";
import { vehicleThumbnail } from "../src/game/vehicles/thumbnails.ts";
import { MOTORCYCLES, isMotorcycle } from "../src/game/vehicles/motorcycles.ts";
import { isGlbCar } from "../src/game/assets/cars/car.ts";

const quote = {
  catalog: {
    car: [
      { id: "kancil", model: "city-car", price: 450000 },
      { id: "sahabat", model: "family-mpv", price: 900000 },
      { id: "ningrat", model: "luxury-van", price: 4000000 },
      { id: "baja-ev", model: "baja-ev", price: 4000000 },
    ],
    showroom: [{ id: "cung-eclipse", price: 1234 }],
  },
  garasi: { owned: [], motor: { id: "matic", name: "Pusing X" } },
};

test("garage tiers follow the showroom podium, including legacy IDs and utility vehicles", () => {
  const tier = (id, model) => garageTier({ id, model });
  assert.equal(tier("gtr", "sport"), "JDM klasik");
  assert.equal(tier("bima", "sedan"), "Sport modern");
  assert.equal(tier("cung-velocity", "cung-velocity"), "Hypercar");
  assert.equal(tier("old-id", "cung-supra"), "JDM klasik");
  assert.equal(tier("kancil", "city-car"), "Mobil biasa");
  assert.equal(tier("motor", "sport-bike"), "Motor");
  assert.equal(tier("cung-eclipse", "cung-eclipse"), "Motor");
  assert.equal(tier("niaga:engkel", "truck"), "Niaga");
  assert.equal(garageTier({ id: "future", model: "car", unavailable: "Muat ulang" }), "Lainnya");
});

test("the showroom only lists vehicles a player can own and drive, no display-only exhibits", () => {
  const offline = showroomVehicles(null, null, null);
  assert.ok(offline.every((v) => !v.item));
  const choices = showroomVehicles(quote, null, null);
  for (const list of [offline, choices]) {
    assert.ok(list.every((v) => v.kind !== "display"));
    for (const model of ["bus", "helicopter", "viar", "bajaj", "jeepney"])
      assert.ok(!list.some((v) => v.model === model), model);
  }
  assert.equal(new Set(choices.map((v) => v.id)).size, choices.length);
  for (const v of choices) {
    assert.ok(v.image && existsSync(new URL("../public" + v.image, import.meta.url)), v.id);
    if (v.kind === "display") assert.equal(v.item, undefined);
  }
  for (const { id } of Object.values(MOTORCYCLES))
    assert.equal(SHOWROOM_EXHIBITS.filter((v) => v.id === id).length, 1);
});

test("the same thumbnail follows each owned ID, model and fleet variant across screens", () => {
  const offers = showroomVehicles(null, null, null);
  for (const item of offers) {
    assert.equal(vehicleThumbnail(item.model), item.image, item.model);
    if (item.kind !== "display") assert.equal(vehicleThumbnail(item.id), item.image, item.id);
  }

  const car = offers.filter((item) => item.kind === "car");
  const showroom = offers.filter((item) => item.kind === "showroom");
  const niaga = [
    { id: "niaga:viar", model: "viar" },
    { id: "niaga:pickup", model: "pickup" },
    { id: "niaga:engkel_bak", model: "truck" },
    { id: "niaga:engkel_box", model: "truck" },
  ];
  const owned = [...car, ...showroom].map(({ id, kind }) => ({ itemId: id, kind }));
  const data = {
    catalog: { car, showroom, paint: [] },
    garasi: { ...quote.garasi, owned, niaga, paintByVehicle: { kancil: "rgb-00ab72" } },
  };
  const fleet = ownedVehicles(data);
  for (const entry of fleet) {
    assert.ok(entry.image, entry.id);
    assert.equal(entry.image, vehicleThumbnail(entry.model, entry.id), entry.id);
    assert.ok(existsSync(new URL("../public" + entry.image, import.meta.url)), entry.id);
  }
  assert.equal(fleet.find((v) => v.id === "kancil").color, "#00ab72");
  assert.equal(vehicleThumbnail("truck", "engkel_bak"), vehicleThumbnail("truck", niaga[2].id));
  assert.notEqual(vehicleThumbnail("truck", "engkel_bak"), vehicleThumbnail("truck", "engkel_box"));
  assert.equal(vehicleThumbnail("unknown"), undefined);
});

test("a new catalog render invalidates cached art without losing the model version", (t) => {
  const revisions = {
    "/assets/vehicles/garage/kancil.webp": "2709588920c2",
    "/assets/vehicles/garage/gtr.webp": "39dabe201718",
  };
  globalThis.__VEHICLE_THUMBNAIL_REVISIONS__ = revisions;
  t.after(() => delete globalThis.__VEHICLE_THUMBNAIL_REVISIONS__);
  const offers = showroomVehicles(quote, null, null);
  const garage = ownedVehicles({
    catalog: { ...quote.catalog, paint: [] },
    garasi: { owned: [{ kind: "car", itemId: "kancil" }] },
  });
  const image = offers.find((v) => v.id === "kancil").image;
  assert.equal(image, garage[0].image);
  assert.equal(image, "/assets/vehicles/garage/kancil.webp?rev=2709588920c2");
  assert.equal(
    vehicleThumbnail("sport"),
    "/assets/vehicles/garage/gtr.webp?v=vspec-3&rev=39dabe201718",
  );
});

test("the ojek upgrade uses the server quote and stays separate from Ducati ownership", () => {
  const motors = ["bebek", "matic", "touring"].map((id, index) => ({
    id,
    price: (index + 1) * 100,
    fare_percent: 100,
  }));
  const choices = showroomVehicles(quote, { motors }, null);
  assert.equal(choices[0].id, "matic");
  assert.ok(choices[0].owned);
  assert.ok(choices.find((v) => v.id === "bebek").blocked);
  const trail = choices.find((v) => v.id === "touring");
  assert.equal(trail.model, "sport-bike");
  assert.equal(trail.name, "Trail MX");
  assert.equal(trail.category, "Motor trail");
  assert.equal(trail.image, "/assets/vehicles/dealer/trail-mx.png");
  assert.equal(trail.item.price, 300);
  assert.equal(trail.blocked, undefined);
  assert.equal(trail.replaces, "Pusing X");
  const ducati = choices.find((v) => v.id === "cung-eclipse");
  assert.equal(ducati.kind, "showroom");
  assert.equal(ducati.name, "Dukun Panigila V4");
  assert.equal(ducati.image, "/assets/vehicles/showroom/ducati-v4r.webp");
  assert.equal(ducati.item.price, 1234);
  assert.ok(!ducati.owned);
  const saved = {
    catalog: { ...quote.catalog, paint: [] },
    garasi: { ...quote.garasi, owned: [{ kind: "showroom", itemId: "cung-eclipse" }] },
  };
  assert(showroomVehicles(saved, { motors }, null).find((v) => v.id === ducati.id).owned);
  const bike = ownedVehicles(saved).find((v) => v.id === ducati.id);
  assert.equal(bike.name, ducati.name);
  assert.equal(bike.image, ducati.image);
  assert.equal(bike.color, "#cf1122");
});

test("niaga is sold at Cung Niaga, not listed at Cung Motor", () => {
  const dealerCatalog = [
    { id: "standar", category: "viar", slotType: "viar", price: 200, minLevel: 1 },
  ];
  const fleet = { warung: { level: 3 }, delivery: { vehicles: [], dealerCatalog } };
  const offers = showroomVehicles({ ...quote, garasi: { owned: [], niaga: [] } }, null, fleet);
  assert.ok(offers.every((v) => v.kind !== "niaga" && v.model !== "viar"));
  for (const v of offers) assert.ok(isMotorcycle(v.model) || isGlbCar(v.model), v.id);
});

test("Cung Motor sells one GT-R R34 using the Garasi car quote and recognises existing owners", () => {
  const car = { id: "gtr", model: "sport", price: 3750000, color: "#1847b8" };
  const available = (owned) =>
    showroomVehicles(
      {
        ...quote,
        catalog: { ...quote.catalog, car: [...quote.catalog.car, car] },
        garasi: { ...quote.garasi, owned },
      },
      null,
      null,
    ).filter((v) => v.model === "sport");
  const offers = available([]);
  assert.equal(offers.length, 1);
  const offer = offers[0];
  assert.equal(offer.kind, "car");
  assert.equal(offer.name, "Nisanak Geter");
  assert.equal(offer.color, car.color);
  assert.equal(offer.item, car);
  assert.equal(offer.owned, false);
  assert.equal(offer.blocked, undefined);
  assert.equal(available([{ kind: "car", itemId: "gtr", equipped: false }])[0].owned, true);
});

test("the Mak Lari Spider replaces the 600LT at its showroom ID, retaining existing ownership", () => {
  const id = "cung-velocity";
  const catalog = {
    ...quote.catalog,
    showroom: [{ id, name: "Velocity R", color: "#75d922", price: 2500000 }],
  };
  const choices = (owned) =>
    showroomVehicles({ ...quote, catalog, garasi: { ...quote.garasi, owned } }, null, null).filter(
      (v) => v.id === id || v.model === id,
    );
  const offers = choices([]);
  assert.equal(offers.length, 1);
  const [car] = offers;
  assert.equal(car.name, "Mak Lari Spider");
  assert.equal(car.image, "/assets/vehicles/showroom/mclaren-spider.webp");
  assert.equal(car.color, "#dc0000");
  assert.equal(car.kind, "showroom");
  assert.equal(car.model, id);
  assert.equal(car.item.price, 2500000);
  assert.equal(car.owned, false);
  assert.ok(existsSync(new URL("../public" + car.image, import.meta.url)));
  assert.equal(choices([{ kind: "showroom", itemId: id }])[0].owned, true);
});

test("Civic Type R keeps the Bima offer and existing garage purchases", () => {
  const item = { id: "bima", model: "sedan", price: 2500000 };
  const catalog = { ...quote.catalog, car: [...quote.catalog.car, item] };
  const choices = (owned) =>
    showroomVehicles({ ...quote, catalog, garasi: { ...quote.garasi, owned } }, null, null).filter(
      (v) => v.id === item.id || v.model === item.model,
    );
  const offers = choices([]);
  assert.equal(offers.length, 1);
  const [car] = offers;
  assert.equal(car.name, "Handuk Sipil R");
  assert.equal(car.kind, "car");
  assert.equal(car.model, item.model);
  assert.equal(car.color, "#a10000");
  assert.equal(car.item, item);
  assert.equal(car.owned, false);
  assert.ok(existsSync(new URL("../public" + car.image, import.meta.url)));
  assert.equal(choices([{ kind: "car", itemId: item.id }])[0].owned, true);
});

test("Waduh EV replaces the Kancil under the same garage ID", () => {
  const choices = (owned) =>
    showroomVehicles({ ...quote, garasi: { ...quote.garasi, owned } }, null, null).filter(
      (v) => v.id === "kancil" || v.model === "city-car",
    );
  const offers = choices([]);
  assert.equal(offers.length, 1);
  const [car] = offers;
  assert.equal(car.name, "Waduh EV");
  assert.equal(car.model, "city-car");
  assert.equal(car.color, "#ddab30");
  assert.equal(car.kind, "car");
  assert.equal(car.item.price, 450000);
  assert.equal(car.owned, false);
  assert.equal(choices([{ kind: "car", itemId: "kancil" }])[0].owned, true);
});

test("Mazda 3 replaces the Baja EV display without changing ownership or price", () => {
  const oldOwner = { ...quote.garasi, owned: [{ kind: "car", itemId: "baja-ev" }] };
  for (const garasi of [quote.garasi, oldOwner]) {
    const cars = showroomVehicles({ ...quote, garasi }, null, null).filter(
      (v) => v.model === "baja-ev",
    );
    assert.equal(cars.length, 1);
    const [car] = cars;
    assert.equal(car.id, "baja-ev");
    assert.equal(car.name, "Masdar Tiga 2020");
    assert.equal(car.category, "Hatchback");
    assert.equal(car.color, "#bf0c02");
    assert.equal(car.item.price, 4000000);
    assert.equal(car.image, "/assets/vehicles/garage/baja-ev.webp");
    assert.equal(car.owned, garasi === oldOwner);
  }
});

test("Innova Zenix keeps the Sahabat price and existing garage ownership", () => {
  const choices = (owned) =>
    showroomVehicles({ ...quote, garasi: { ...quote.garasi, owned } }, null, null).filter(
      (v) => v.id === "sahabat" || v.model === "family-mpv",
    );
  const offers = choices([]);
  assert.equal(offers.length, 1);
  const [car] = offers;
  assert.equal(car.name, "Toyib Inopah 2023");
  assert.equal(car.model, "family-mpv");
  assert.equal(car.color, "#191e26");
  assert.equal(car.image, "/assets/vehicles/garage/sahabat.webp");
  assert.equal(car.item.price, 900000);
  assert.equal(car.owned, false);
  assert.equal(choices([{ kind: "car", itemId: "sahabat" }])[0].owned, true);
});

test("Toyib Alpa 2025 keeps one offer and existing Ningrat ownership", () => {
  const owned = [{ kind: "car", itemId: "ningrat" }];
  const choices = showroomVehicles(
    { ...quote, garasi: { ...quote.garasi, owned } },
    null,
    null,
  ).filter((v) => v.id === "ningrat" || v.model === "luxury-van");
  assert.equal(choices.length, 1);
  const [car] = choices;
  assert.equal(car.name, "Toyib Alpa 2025");
  assert.equal(car.model, "luxury-van");
  assert.equal(car.color, "#f4f3ee");
  assert.equal(car.image, "/assets/vehicles/garage/ningrat.webp");
  assert.equal(car.item.price, 4000000);
  assert.equal(car.owned, true);
  assert.equal(VEHICLE_DEFINITIONS[car.model].seats.length, 4);
});

test("Vespa is offered to new buyers and keeps the old garage ID and custom paint", () => {
  const offer = { id: "bebek", name: "Waspada LX 125", price: 250000, fare_percent: 100 };
  const garasi = { ...quote.garasi, motor: null };
  const vespa = showroomVehicles({ ...quote, garasi }, { motors: [offer] }, null).find(
    (v) => v.id === offer.id,
  );
  assert.equal(vespa.model, "motorcycle");
  assert.equal(vespa.item.price, offer.price);
  assert.equal(vespa.owned, false);
  assert.equal(vespa.blocked, undefined);
  const [bike] = ownedVehicles({
    catalog: { ...quote.catalog, paint: [] },
    garasi: {
      ...garasi,
      motor: offer,
      owned: [{ kind: "paint", itemId: "rgb-01a20b", equipped: true }],
    },
  });
  assert.equal(bike.id, "motor");
  assert.equal(bike.color, "#01a20b");
  assert.equal(bike.image, vespa.image);
});
