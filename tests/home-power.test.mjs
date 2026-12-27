import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

// Vite fills import.meta.env in the app. The network modules only need it to exist here.
const env = registerHooks({
  load(url, context, next) {
    const result = next(url, context);
    if (!url.includes("/src/") || !result.source) return result;
    return { ...result, source: String(result.source).replaceAll("import.meta.env", "({})") };
  },
});
const saved = new Map();
globalThis.localStorage = {
  getItem: (key) => saved.get(key) ?? null,
  setItem: (key, value) => void saved.set(key, value),
};
const { setPower, togglePower, useHome, enterHome } = await import("../src/game/home/store.ts");
const { STARTER_LAYOUT } = await import("../src/game/home/design.ts");
const { lightRooms } = await import("../src/game/home/interaction-layout.ts");
env.deregister();

const friend = { player: "2", layout: { ...STARTER_LAYOUT, level: 5 } };
const lit = () => [...useHome.getState().powered];

test("own lamps stay as they were left, a visit never reads or changes them", () => {
  enterHome();
  assert.equal(togglePower("a"), true);
  assert.equal(togglePower("b"), true);
  assert.equal(togglePower("b"), false);

  enterHome(null, friend);
  assert.deepEqual(lit(), []);
  togglePower("friend-lamp");

  enterHome();
  assert.deepEqual(lit(), ["a"]);

  saved.set("tokocung-home-power", "{broken");
  enterHome();
  assert.deepEqual(lit(), []);
});

test("each room switch covers only the lamps in that room and is remembered", () => {
  const lamp = (id, floor, x, z, itemId = "lamp") => ({ id, itemId, floor, x, z, rotation: 0 });
  const placements = [
    lamp("down", 0, -9, -8),
    lamp("fan", 0, 1, 1, "fan"),
    lamp("middle", 1, 0, -8),
    lamp("left", 1, -9, -8),
    lamp("right", 1, 9, -8),
    lamp("bedside", 1, 10, -8, "nightstand"),
  ];
  const rooms = lightRooms({ placements, level: 5 });
  assert.deepEqual(
    rooms.map((r) => [r.id, r.lamps]),
    [
      ["main", ["down"]],
      ["loft", ["middle"]],
      ["west", ["left"]],
      ["east", ["right", "bedside"]],
    ],
  );
  assert.deepEqual(lightRooms({ placements: [], level: 5 }), []);

  saved.clear();
  enterHome();
  togglePower("fan");
  setPower(rooms[3].lamps, true);
  enterHome();
  assert.deepEqual(lit(), ["fan", "right", "bedside"]);
  setPower(rooms[3].lamps, false);
  assert.deepEqual(lit(), ["fan"]);
});

test("a lit stand and an ordinary lamp follow one room switch despite opposite defaults", async () => {
  const { useHomeDesign } = await import("../src/game/home/design-store.ts");
  const { deviceOn, homeInteractions } = await import("../src/game/home/interaction-layout.ts");
  saved.clear();
  enterHome(null, friend);
  const placements = ["etalasemotor01", "lamp"].map((itemId, x) => ({
    id: itemId,
    itemId,
    x: x * 3,
    z: 0,
    rotation: 0,
    floor: 0,
  }));
  useHomeDesign.setState({ placements });
  const devices = homeInteractions(useHomeDesign.getState()).devices;
  const status = () => devices.map((d) => deviceOn(useHome.getState().powered, d.id, d.defaultOn));
  const ids = devices.map((d) => d.id);
  assert.deepEqual(status(), [true, false]);
  setPower(ids, true);
  assert.deepEqual(status(), [true, true]);
  setPower(ids, false);
  assert.deepEqual(status(), [false, false]);
  assert.equal(togglePower("etalasemotor01"), true);
  assert.deepEqual(status(), [true, false]);
  assert.equal(saved.has("tokocung-home-power"), false);
});
