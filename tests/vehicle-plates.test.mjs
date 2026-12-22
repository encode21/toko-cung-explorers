import test from "node:test";
import assert from "node:assert/strict";
import {
  displayedPlate,
  PLATE_THEMES,
  plateInput,
  plateCommand,
  STOCK_PLATE,
} from "../src/game/vehicles/license-plate.ts";
import { sameTuning, STOCK_TUNING } from "../src/game/vehicles/tuning.ts";
import { thumbnailKey } from "../src/game/vehicles/thumbnails.ts";

const custom = { ...STOCK_TUNING, plateText: "CUNG 65", plateTheme: "cung" };

test("text editing retains spaces, supports X and zero, and limits the printed name", () => {
  assert.equal(plateInput("x-77 tcw 9"), "X-77 TCW 9");
  assert.equal(plateInput("0"), "0");
  assert.equal(plateInput("  a  b "), "  A  B ");
  assert.equal(plateInput("c!u<ng>🏁/\n12345678"), "CUNG123456");
});

test("a plate is saved only on change, and only an explicit reset removes it", () => {
  assert.deepEqual(plateCommand(custom, STOCK_TUNING), {
    plateText: "CUNG 65",
    plateTheme: "cung",
  });
  assert.deepEqual(plateCommand({ ...custom, height: 2 }, custom), {});
  assert.deepEqual(plateCommand({ ...custom, plateText: "  X  0 " }, custom), {
    plateText: "X  0",
    plateTheme: "cung",
  });
  const rear = { ...custom, plateRearOnly: true };
  const rearCommand = { plateText: "CUNG 65", plateTheme: "cung", plateRearOnly: true };
  assert.deepEqual(plateCommand(rear, custom), rearCommand);
  assert.deepEqual(plateCommand({ ...rear, plateRearOnly: false }, rear), {
    plateText: "CUNG 65",
    plateTheme: "cung",
  });
  assert(sameTuning(rear, { ...rear }) && !sameTuning(rear, custom));
  const restored = { ...custom, plateText: "" };
  assert.deepEqual(plateCommand(restored, custom), { plateText: "" });
  assert(sameTuning(STOCK_TUNING, restored));
  assert(!sameTuning(custom, restored));
  assert(sameTuning(custom, { ...custom, plateText: " CUNG 65 " }));
});

test("EV stripes follow the motor even after resetting or changing the plate", () => {
  for (const model of ["city-car", "cung-taycan"]) {
    assert.deepEqual(displayedPlate(model), {
      theme: "jakarta",
      text: STOCK_PLATE,
      electric: true,
      rearOnly: false,
    });
    for (const theme of Object.keys(PLATE_THEMES)) {
      const plate = displayedPlate(model, { ...custom, plateTheme: theme });
      assert.deepEqual(plate, { text: "CUNG 65", theme, electric: true, rearOnly: false });
    }
  }
  assert.equal(displayedPlate("baja-ev"), null);
  assert.equal(displayedPlate("baja-ev", { ...custom, plateRearOnly: true }).rearOnly, true);
  assert.equal(displayedPlate("baja-ev", custom).electric, false);
  assert.equal(displayedPlate("sedan", { ...custom, plateTheme: "invalid" }).theme, "jakarta");
});

test("plate changes refresh a saved thumbnail even when all other parts are stock", () => {
  const key = (tuning) => thumbnailKey({ model: "sport", color: "#1847b8", tuning });
  const changes = Object.keys(PLATE_THEMES).map((plateTheme) => ({ ...custom, plateTheme }));
  changes.push({ ...custom, plateText: "CUNG 66" }, { ...custom, plateRearOnly: true });
  assert.ok(changes.every(key));
  assert.equal(new Set(changes.map(key)).size, changes.length);
  assert.equal(key({ ...custom, plateText: "" }), key(STOCK_TUNING));
  assert(!sameTuning(custom, { ...custom, plateTheme: "klasik" }));
});
