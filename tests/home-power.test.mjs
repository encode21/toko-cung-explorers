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
const { togglePower, useHome, enterHome } = await import("../src/game/home/store.ts");
const { STARTER_LAYOUT } = await import("../src/game/home/design.ts");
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
