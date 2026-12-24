import test from "node:test";
import assert from "node:assert/strict";
import { ownedMotor, ownedVehicles, garageOrder } from "../src/game/garasi/collection.ts";
import { showroomVehicles } from "../src/game/showroom/catalog.ts";
import { thumbnailKey } from "../src/game/vehicles/thumbnails.ts";
import { STOCK_SIZE, STOCK_TUNING } from "../src/game/vehicles/tuning.ts";
import { engkelStock } from "../src/game/vehicles/engkel.ts";

const stock = { model: "sport", color: "#1847b8" };
const brakes = { ...STOCK_TUNING, brakeKit: "brembo", caliperColor: "#ffcc17" };
const tuned = { ...brakes, rim: "work-meister", rimColor: "#efbd58", height: -2, bodyKit: 31 };

test("the saved appearance follows each ownership ID in phone, parking, dealer and racing cards", () => {
  const catalog = {
    paint: [{ id: "green", color: "#009451" }],
    car: [
      { ...stock, id: "gtr" },
      { id: "bima", model: "sedan", color: "#a10000" },
    ],
    showroom: [{ id: "cung-velocity" }],
  };
  const garasi = {
    owned: [
      { kind: "car", itemId: "gtr" },
      { kind: "paint", itemId: "green", equipped: true },
      { kind: "showroom", itemId: "cung-velocity" },
    ],
    motor: { id: "matic", name: "Pusing X" },
    paintByVehicle: { gtr: "rgb-ff5710", "cung-velocity": "green", bima: "green" },
    tuningByVehicle: { gtr: tuned, "cung-velocity": brakes, bima: tuned },
  };
  const data = { catalog, garasi };
  const phone = ownedVehicles(data);
  const parking = garageOrder(phone, 2, ["cung-velocity", "gtr"]);
  const offers = showroomVehicles(data, null, null);
  const keys = (list) => list.map(thumbnailKey).sort();
  assert.equal(new Set(keys(phone)).size, 3);
  assert.ok(keys(phone).every(Boolean));
  assert.deepEqual(keys(parking), keys(phone));
  assert.deepEqual(keys(offers.filter((v) => v.owned).map((v) => v.personal)), keys(phone));
  assert.equal(offers.find((v) => v.id === "bima").personal, undefined);
  assert.equal(ownedMotor(data).color, "#009451");
  assert.equal(thumbnailKey(ownedMotor(data)), thumbnailKey(phone[0]));
  assert.equal(
    thumbnailKey(parking[1]),
    thumbnailKey({ ...stock, color: "#FF5710", tuning: tuned }),
  );
  assert.equal(parking[1].tuning.bodyKit, 31);
  // Simulate a confirmed reset and a fresh server read, with an old preview still mounted.
  garasi.paintByVehicle.gtr = null;
  garasi.tuningByVehicle.gtr = STOCK_TUNING;
  assert.equal(thumbnailKey(ownedVehicles(data).find((v) => v.id === "gtr")), undefined);
  assert.equal(parking[1].color, "#ff5710");
});

test("normalizes factory defaults and keys every visible change, including axle and BBK alone", () => {
  const key = (tuning) => thumbnailKey({ ...stock, tuning });
  assert.equal(key(undefined), undefined);
  assert.equal(
    key({
      ...STOCK_TUNING,
      paintFinish: "glossy",
      brakeKit: "stock",
      bodyKit: 0,
      wheelSizes: { front: STOCK_SIZE, rear: STOCK_SIZE },
    }),
    undefined,
  );
  assert.equal(key(tuned), key({ ...tuned, wheelSizes: { front: STOCK_SIZE, rear: STOCK_SIZE } }));
  const changes = [
    { paintFinish: "doff" },
    { rim: "advan-gt" },
    { rimColor: "#efbd58" },
    { brakeKit: "brembo" },
    { caliperColor: "#ffcc17" },
    { height: -1 },
    { bodyKit: 1 },
    { bodyKit: 2 },
    ...["front", "rear"].flatMap((axle) =>
      ["wheelSize", "rimSize", "width"].map((field) => ({
        wheelSizes: { front: STOCK_SIZE, rear: STOCK_SIZE, [axle]: { ...STOCK_SIZE, [field]: 1 } },
      })),
    ),
  ];
  const keys = changes.map((change) => key({ ...STOCK_TUNING, ...change }));
  assert.ok(keys.every(Boolean));
  assert.equal(new Set(keys).size, keys.length);
  assert.notEqual(key(tuned), key({ ...tuned, paintFinish: "doff" }));
  assert.equal(key(tuned), key({ ...tuned, paintFinish: "glossy" }));
  assert.notEqual(
    thumbnailKey({ ...stock, color: "#ffffff" }),
    thumbnailKey({ ...stock, color: "#eeeeee" }),
  );
});

test("saved rim changes update thumbnails on motorcycles, Viar and Engkel without a repaint", () => {
  const rims = { ...STOCK_TUNING, rim: "love", rimColor: "#df1a97" };
  const data = {
    catalog: { paint: [] },
    garasi: {
      motor: { id: "bebek", name: "Waspada LX 125" },
      owned: [],
      tuningByVehicle: { motor: rims },
    },
  };
  const vespa = ownedMotor(data);
  assert.equal(vespa.tuning, rims);
  assert.equal(vespa.color, vespa.stockColor);
  for (const vehicle of [
    vespa,
    { model: "viar", color: "#e6a817", stockColor: "#e6a817", tuning: rims },
    {
      model: "truck",
      color: engkelStock("engkel_bak"),
      stockColor: engkelStock("engkel_bak"),
      tuning: rims,
    },
  ]) {
    const key = thumbnailKey(vehicle);
    assert.ok(key, vehicle.model);
    assert.notEqual(key, thumbnailKey({ ...vehicle, tuning: { ...rims, paintFinish: "doff" } }));
    assert.notEqual(key, thumbnailKey({ ...vehicle, tuning: { ...rims, rimColor: "stock" } }));
    assert.equal(thumbnailKey({ ...vehicle, tuning: STOCK_TUNING }), undefined);
  }
});

test("two repainted Engkel variants keep separate bodies even when the new colour matches", () => {
  const models = ["engkel_bak", "engkel_box"].map((id) => ({
    model: "truck",
    color: "#ffeedd",
    stockColor: engkelStock(id),
  }));
  assert.ok(models.every(thumbnailKey));
  assert.notEqual(thumbnailKey(models[0]), thumbnailKey(models[1]));
});
