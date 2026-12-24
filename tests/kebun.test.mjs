import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { create } from "zustand";
import {
  homeBay,
  inBay,
  shouldOpen,
  occupiesBay,
  BAY_FRONT,
  BAY_WIDTH,
  SHUTTER_HEIGHT,
} from "../src/game/garasi/home-bay.ts";
import { bayParts } from "../src/game/garasi/bay-parts.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";
import { exhibition } from "../src/game/garasi/collection.ts";
import * as model from "../src/game/kebun/model.ts";
import { gardenParts, sameGrowth } from "../src/game/kebun/garden-parts.ts";
import { addHomestead } from "../src/game/kebun/homestead.ts";

const layout = { origin: [6000, 0, 3000], house_spacing: 24, house_offset: 18 };
const gang = (number = 1, level = 5) => ({
  layout,
  gang: 1,
  home: { gang: 1, number },
  houses: [{ number, mine: true, warung: { lot: null, level } }],
});

test("Kampung stall is independent of home ownership, plots mirror across the street", () => {
  assert.deepEqual(model.shopPosition(layout), [6008, 0.83, 2993]);
  assert.equal(model.PLOTS.length, 12);
  for (const number of [1, 2, 7, 8, 9, 10]) {
    const g = gang(number);
    for (const [index, { x, z }] of model.PLOTS.entries()) {
      const pos = model.yardPosition(g, x, z);
      assert.equal(pos[0], 6000 + (number % 2 ? -1 : 1) * (35 + 4 * Math.floor(index / 4)));
      assert.ok(
        Math.abs(pos[2] - (3010 + Math.floor((number - 1) / 2) * 24 + (number % 2 ? -1 : 1) * x)) <
          0.001,
      );
      assert.equal(model.nearestPlot(g, pos).index, index);
      assert.equal(model.nearestPlot({ ...g, gang: 2 }, pos), null);
      assert.equal(model.nearestPlot({ ...g, houses: [{ number, mine: false }] }, pos), null);
      assert.equal(model.nearestPlot(g, [pos[0], 4, pos[2]]), null);
    }
    assert.equal(model.nearestPlot(g, model.yardPosition(g, model.GARAGE_X, BAY_FRONT)), null);
    assert.equal(model.nearestPlot(g, model.yardPosition(g, 0, model.BACK_DOOR_Z)), null);
  }
});
test("Garage unlocks at level 3 on both sides of the street", () => {
  for (const number of [1, 2])
    for (let level = 1; level <= 5; level++) {
      const g = gang(number, level);
      const bay = homeBay(g);
      assert.equal(!!bay, level >= 3);
      assert.equal(homeBay({ ...g, gang: 2 }), null);
      if (bay) {
        assert.equal(bay.z, 3019.65);
        assert.equal(bay.x, number === 1 ? 5982 : 6018);
        assert.equal(bay.spaces.length, level === 3 ? 1 : 2);
        const door = bay.x + bay.sign * BAY_FRONT;
        assert.ok(shouldOpen(bay, door + bay.sign * 4, 0.83, bay.z, false));
        assert.ok(shouldOpen(bay, bay.x, 0.83, bay.z, true));
        assert.ok(!shouldOpen(bay, bay.x, 0.83, bay.z + 3, true));
        assert.ok(!shouldOpen(bay, door + bay.sign * 7, 0.83, bay.z, true));
        assert.ok(!shouldOpen(bay, door, bay.roof + 1, bay.z, true));
        assert.ok(inBay(bay, door, bay.z));
        assert.ok(occupiesBay(bay, door + bay.sign * 2.8, bay.z, Math.PI / 2, 2.35, 6.36));
        assert.ok(!occupiesBay(bay, door + bay.sign * 5, bay.z, Math.PI / 2, 2.35, 6.36));
        for (const space of bay.spaces) {
          for (const {
            size: [w, h, d],
          } of Object.values(VEHICLE_DEFINITIONS)) {
            assert.ok(h + 0.1 < SHUTTER_HEIGHT && w + 2 * 0.76 < BAY_WIDTH - 0.46);
            assert.ok(space - d / 2 > bay.back + 0.7 && space + d / 2 < BAY_FRONT);
          }
        }
        const shell = bayParts(level, "#fff", "#abc").items;
        for (const { p, s } of shell) {
          assert.ok(Math.abs(p[0]) + s[0] / 2 + model.GARAGE_X <= 12);
          if (p[2] + s[2] / 2 > BAY_FRONT && p[1] - s[1] / 2 < 3.4 && p[1] + s[1] / 2 > 0.1)
            assert.ok(Math.abs(p[0]) - s[0] / 2 > 1.6, "clear shutter and approach");
        }
      }
      const parts = { masonry: [], trim: [], glazing: [] };
      addHomestead(parts, {
        number,
        mine: true,
        style: { roof: { color: "#855" }, paint: { color: "#fea" } },
        warung: { lot: null, level },
      });
      assert.ok(parts.masonry.some(({ p, s }) => p[2] - s[2] / 2 === -12));
      for (const { p, s } of parts.trim) {
        assert.ok(Math.abs(p[0]) + s[0] / 2 <= 12, "stay in the lot");
        if (p[1] - s[1] / 2 < 2.5 && p[1] + s[1] / 2 > 0.1 && p[2] + s[2] / 2 > -0.1) {
          const side = number === 1 ? -1 : 1;
          assert.ok(Math.abs(p[0] + side * 8.1) - s[0] / 2 > 0.6, "clear garden path");
          assert.ok(
            Math.abs(p[0] - model.GARAGE_X * side) - s[0] / 2 > 1.5,
            "no rear wing across the garage",
          );
        }
      }
    }
});
test("Growth starts at planting and the server deadline controls harvest and visual cues", () => {
  const now = 12345678;
  assert.equal(model.plotAction(null, now), "plant");
  assert.equal(model.formatGrowTime(0.05), "1 detik");
  assert.equal(model.formatGrowTime(60), "1 menit");
  assert.equal(model.formatGrowTime(95), "1 menit 35 detik");
  assert.equal(model.formatGrowTime(25140), "6 jam 59 menit");
  assert.equal(model.formatGrowTime(-1), "Siap panen");
  for (const crop of ["wortel", "tomat", "jagung", "semangka"]) {
    const growing = { crop, readyAt: now + 5000 };
    const state = (t) => ({
      level: 5,
      catalog: [{ id: crop, growSeconds: 60 }],
      plots: [growing],
      now: t,
    });
    assert.equal(model.plotAction(growing, now + 4999), "grow");
    assert.equal(gardenParts(state(now + 4999)).stars.length, 0);
    assert.equal(model.plotAction(growing, now + 5000), "harvest");
    assert.ok(gardenParts(state(now + 5000)).stars.length > 0);
    assert.equal(sameGrowth(state(now + 4999), state(now + 5000)), false);
  }
});
function setup(worldRequest) {
  const source = readFileSync(new URL("../src/game/kebun/store.ts", import.meta.url), "utf8");
  const compiled = ts.transpileModule(source.replace(/^import [\s\S]*?;$/gm, ""), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText;
  const useGame = create(() => ({ playerPos: model.shopPosition(layout), setToast: () => {} }));
  const useWarung = create(() => ({ data: { warung: { cash: 2500 } } }));
  const useGang = create(() => ({ inside: 1, data: gang() }));
  const api = {};
  let id = 0;
  vm.runInNewContext(compiled, {
    ...model,
    exports: api,
    useGame,
    useWarung,
    useGang,
    worldRequest,
    create,
    Error,
    WorldApiError: class extends Error {},
    useAccount: create(() => ({ user: { id: 1 } })),
    syncGame: async () => {},
    createId: () => String(++id),
    loadJobs: () => {},
  });
  return { ...api, useGame, useWarung, useGang };
}
const buy = { action: "buy", crop: "wortel", qty: 1 };
const snapshot = {
  catalog: [{ id: "wortel", name: "Wortel" }],
  serverTime: 10,
  seeds: { wortel: 2 },
  kas: { cash: 2000, savings: 0 },
  level: 5,
  plots: Array(12).fill(null),
};
test("Lost buy reply retries with the same ID. A subsequent new purchase uses a fresh ID", async () => {
  const calls = [];
  const api = setup(async (op, payload) => {
    assert.equal(op, "kebun");
    calls.push(payload.requestId);
    if (calls.length === 1) throw new Error("connection lost");
    return snapshot;
  });
  assert.equal(await api.transactKebun(buy), false);
  assert.equal(api.useWarung.getState().data.warung.cash, 2500);
  assert.equal(await api.transactKebun(buy), true);
  assert.equal(api.useWarung.getState().data.warung.cash, 2000);
  await api.transactKebun(buy);
  assert.deepEqual(calls, ["1", "1", "2"]);
});
test("No farm write from the shop, stale requests cannot update another player's data", async () => {
  let release;
  let count = 0;
  const api = setup(async () => {
    count++;
    return new Promise((resolve) => {
      release = resolve;
    });
  });
  assert.equal(await api.transactKebun({ action: "harvest", plot: 0 }), false);
  assert.equal(count, 0);
  const pending = api.transactKebun(buy);
  assert.equal(await api.transactKebun(buy), false);
  api.resetKebun();
  release(snapshot);
  assert.equal(await pending, false);
  assert.equal(api.useKebun.getState().data, null);
  assert.equal(api.useWarung.getState().data.warung.cash, 2500);
  assert.equal(count, 1);
});
test("Equipping or cancelling never consumes seed. Sowing uses one per empty plot and clears at zero", async () => {
  let calls = 0;
  const plots = snapshot.plots.slice();
  const api = setup(async (_, action) => {
    calls++;
    plots[action.plot] = { crop: action.crop, readyAt: 60010 };
    return { ...snapshot, plots: plots.slice(), seeds: { wortel: 2 - calls } };
  });
  api.useGame.setState({ playerPos: model.yardPosition(gang(), -5.4, -17) });
  api.useKebun.setState({ data: snapshot, panel: 0 });
  const plant = { action: "plant", plot: 0, crop: "wortel" };
  api.equipSeed("tomat");
  assert.equal(api.useKebun.getState().equipped, null);
  api.equipSeed("wortel");
  assert.equal(api.useKebun.getState().panel, null);
  api.putAwaySeed();
  assert.equal(await api.transactKebun(plant), false);
  assert.equal(calls, 0);
  api.useKebun.setState({ panel: 0 });
  api.equipSeed("wortel");
  assert.equal(api.useKebun.getState().equipped, "wortel");
  assert.equal(await api.transactKebun(plant), true);
  assert.equal(await api.transactKebun(plant), false);
  assert.equal(calls, 1);
  assert.equal(api.useKebun.getState().equipped, "wortel");
  assert.equal(api.useKebun.getState().data.seeds.wortel, 1);
  api.useGame.setState({ playerPos: model.yardPosition(gang(), -2, -17) });
  assert.equal(await api.transactKebun({ ...plant, plot: 1 }), true);
  assert.equal(calls, 2);
  assert.equal(api.useKebun.getState().equipped, null);
});

test("Walk-in display uses owned vehicles, respects saved paint and rotates the collection", () => {
  const data = {
    garasi: {
      motor: { id: "bebek", name: "Waspada LX 125" },
      owned: [
        { kind: "car", itemId: "gtr" },
        { kind: "showroom", itemId: "cung-velocity" },
      ],
      paintByVehicle: { gtr: "rgb-123456" },
    },
    catalog: {
      paint: [],
      car: [
        { id: "bima", model: "sedan" },
        { id: "gtr", model: "sport", color: "#0000ff" },
      ],
      showroom: [{ id: "cung-velocity" }, { id: "cung-raptor" }],
    },
  };
  const cars = exhibition(data, null, 2);
  assert.deepEqual(
    cars.map((v) => v.id),
    ["gtr", "cung-velocity"],
  );
  assert.equal(cars[0].color, "#123456");
  assert.equal(cars[0].stockColor, "#0000ff");
  assert.deepEqual(
    exhibition(data, "cung-velocity", 2).map((v) => v.id),
    ["cung-velocity", "motor"],
  );
  assert.deepEqual(
    exhibition(data, "bima", 1).map((v) => v.id),
    ["gtr"],
  );
  assert.deepEqual(exhibition({ ...data, garasi: { owned: [], motor: null } }, null, 2), []);
});
