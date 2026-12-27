import test from "node:test";
import assert from "node:assert/strict";
import { editView, focusItem, useEditView } from "../src/game/home/edit-view.ts";
import { HOME_ITEMS, STARTER_LAYOUT, homeCart, suggestPlacement } from "../src/game/home/design.ts";
import { HOME_SPOTS, homeWorld } from "../src/game/home/model.ts";
import { turntableStep } from "../src/game/vehicles/visual.ts";
import { standModels } from "../src/game/home/stand-models.ts";
import { fitsStand, exhibitFit } from "../src/game/home/stand-vehicles.ts";
import {
  homeInteractions,
  deviceDistance,
  deviceOn,
  lightRooms,
} from "../src/game/home/interaction-layout.ts";

const stands = HOME_ITEMS.filter((i) => i.category === "showcase" && i.section === "vehicles");
const lights = [
  "etalasemobil01",
  "etalasemobil02",
  "etalasemobil03",
  "etalasemobil05",
  "etalasemotor01",
  "etalasemotor03",
];
const spawn = homeWorld(HOME_SPOTS.spawn);

test("Etalase offers five car cases and three motorcycle stands with six illuminated variants", () => {
  assert.deepEqual(
    stands.map((i) => i.stand),
    ["car", "car", "motor", "car", "car", "motor", "motor", "car"],
  );
  for (const item of stands) {
    assert.equal(item.section, "vehicles");
    assert.equal(item.mount, "floor");
    const model = standModels[item.id];
    assert.ok(model.solid.length);
    const lit = lights.includes(item.id);
    assert.equal(!!model.light, lit);
    assert.equal(item.device === "lamp", lit);
    if (lit) {
      assert.ok(model.light.glass.length > 0);
      assert.equal(model.light.glass.length + model.light.body.length, model.solid.length);
      if (!model.windows.length) assert.equal(model.light.glass.length, 4);
    }
  }
});

test("only round displays rotate at Cung Motor's rate, independent of frame rate", () => {
  const rotating = stands.filter(
    (item) => exhibitFit(item, { model: item.stand === "motor" ? "motorcycle" : "sport" }).round,
  );
  assert.deepEqual(rotating.map((item) => item.id).sort(), ["etalasemobil01", "etalasemotor01"]);
  for (const fps of [24, 30, 60, 120]) {
    assert.ok(Math.abs(turntableStep(1 / fps) * fps * 36 - 2 * Math.PI) < 1e-10);
  }
});

test("vehicle keys retain garage ownership and the displayed body fits on the correct deck", () => {
  for (const [id, model, kind] of [
    ["gtr", "sport", "car"],
    ["cung-eclipse-gsx", "cung-eclipse-gsx", "car"],
    ["cung-raptor", "cung-raptor", "car"],
    ["cung-rx7", "cung-rx7", "car"],
    ["motor", "sport-bike", "motor"],
    ["cung-eclipse", "cung-eclipse", "motor"],
  ]) {
    const vehicle = { id, model, tuning: { bodyKit: 1 } };
    for (const stand of stands) {
      assert.equal(fitsStand(stand.stand, vehicle), stand.stand === kind);
      if (stand.stand !== kind) continue;
      const [w, d] = stand.size;
      const { scale, width, length, deck } = exhibitFit(stand, vehicle);
      assert.ok(scale > 0 && scale <= 1);
      assert.ok(width * scale < w && length * scale < d);
      if (w === d) {
        const radius = (Math.hypot(width, length) * scale) / 2;
        for (const {
          p: [x, , z],
        } of standModels[stand.id].light.glass) {
          assert.ok(radius + 0.04 < Math.hypot(x, z), model);
        }
      }
      assert.ok(deck > 0);
    }
  }
  assert.equal(fitsStand("car", { id: "niaga:pickup", model: "pickup" }), false);
  assert.equal(fitsStand("car", { id: "unknown", model: "car", unavailable: "new model" }), false);
});

test("a showcase costs the same empty or filled and finds space beside the starting furniture", () => {
  for (const item of stands) {
    const draft = suggestPlacement(item.id, 0, 1, STARTER_LAYOUT.placements, spawn);
    assert.ok(draft, item.id);
    const prices = { [item.id]: item.price };
    const cart = (vehicleId) =>
      homeCart({
        ...STARTER_LAYOUT,
        owned: { oak: 1, plaster: 1 },
        prices,
        placements: [{ ...draft, pending: true, vehicleId }],
      });
    assert.equal(cart().total, item.price);
    assert.deepEqual(cart(item.stand === "motor" ? "motor" : "gtr"), cart());
  }
});

test("the switch works at any stand edge, never across floors, and unlit stands have no switch", () => {
  for (const item of stands)
    for (const rotation of [0, 1, 2, 3]) {
      const p = { id: "unit", itemId: item.id, x: 0, z: 0, rotation, floor: 0 };
      const layout = { level: 5, placements: [p] };
      const [device] = homeInteractions(layout).devices;
      if (!lights.includes(item.id)) {
        assert.equal(device, undefined);
        assert.deepEqual(lightRooms(layout), []);
        continue;
      }
      assert.equal(deviceOn(new Set(), p.id, device.defaultOn), true);
      assert.equal(deviceOn(new Set([p.id]), p.id, device.defaultOn), false);
      assert.deepEqual(lightRooms(layout), [{ id: "main", lamps: [p.id] }]);
      const [x, y, z] = device.position;
      const [w, d] = device.extent;
      for (const [dx, dz] of [
        [w / 2 + 0.5, 0],
        [-w / 2 - 0.5, 0],
        [0, d / 2 + 0.5],
        [0, -d / 2 - 0.5],
      ]) {
        assert.equal(deviceDistance([x + dx, y + 0.83, z + dz], device, 5), 0.5);
        assert.equal(deviceDistance([x + dx, y + 5.33, z + dz], device, 5), Infinity);
      }
    }
});

test("a glass case beside the wall stays in the uncovered part of the landscape editor", (t) => {
  const old = useEditView.getState();
  t.after(() => useEditView.setState(old));
  for (const [level, canvasWidth, height] of [
    [4, 1024, 768],
    [5, 844, 390],
  ]) {
    const width = canvasWidth * 0.56;
    useEditView.setState({ canvasWidth, width, height });
    const stand = { itemId: "etalasemotor03", x: 4.2, z: 4.6, floor: 0, rotation: 1 };
    focusItem(stand);
    const view = editView(level, 0);
    for (const dx of [-1.6, 1.6])
      for (const dz of [-1, 1])
        for (const y of [0, 2.4]) {
          const [x, screenY] = view.point(stand.x + dx, stand.z + dz, y);
          assert.ok(x > 0 && x < width, String(x));
          assert.ok(screenY > 0 && screenY < height - 46, String(screenY));
        }
  }
});
