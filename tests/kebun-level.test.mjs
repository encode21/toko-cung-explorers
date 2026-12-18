import test from "node:test";
import assert from "node:assert/strict";
import {
  PLOTS,
  houseLevel,
  nearestPlot,
  plotNumber,
  unlockedPlots,
  yardPosition,
} from "../src/game/kebun/model.ts";
import { gardenParts, sameGrowth } from "../src/game/kebun/garden-parts.ts";

const gang = (level, number = 1) => ({
  gang: 2,
  home: { gang: 2, number },
  houses: [{ number, mine: true, warung: { level, lot: 4 } }],
  layout: { origin: [6000, 0, 3000], house_spacing: 24, house_offset: 18 },
});
const state = (level) => ({
  level,
  now: 10000,
  plots: Array(PLOTS.length).fill(null),
  catalog: [{ id: "tomat", growSeconds: 180 }],
});
const beds = (parts) => parts.boxes.filter(({ s }) => s[0] === 2.62 && s[2] === 2.62);

test("Kebun unlocks in pairs then a third row without moving any existing plot", () => {
  assert.equal(houseLevel(), 1);
  assert.equal(houseLevel({ warung: null }), 1);
  const order = [1, 2, 0, 3, 5, 6, 4, 7, 8, 9, 10, 11];
  const counts = [2, 4, 6, 8, 12];
  for (const [offset, count] of counts.entries()) {
    const level = offset + 1;
    assert.deepEqual(unlockedPlots(level), order.slice(0, count));
    for (const number of [1, 2]) {
      const data = gang(level, number);
      assert.equal(houseLevel(data.houses[0]), level, "city shop still sets its home's level");
      for (const [index, { x, z }] of PLOTS.entries()) {
        const position = yardPosition(data, x, z);
        assert.equal(plotNumber(index), order.indexOf(index) + 1);
        const target = nearestPlot(data, position);
        if (order.indexOf(index) < count) assert.equal(target?.index, index);
        else assert.equal(target, null);
      }
    }
  }
});

test("The raised beds, path and split fences grow with the level and stay inside Kampung", () => {
  for (let level = 1; level <= 5; level++) {
    const parts = gardenParts(state(level));
    const slots = unlockedPlots(level);
    assert.equal(beds(parts).length, slots.length);
    for (const index of slots) {
      const { x, z } = PLOTS[index];
      assert.ok(beds(parts).some(({ p }) => p[0] === x && p[2] === z));
    }
    const lastRow = Math.min(...slots.map((i) => PLOTS[i].z));
    const pavers = parts.boxes.filter(({ s }) => s[0] === 0.94);
    const end = Math.min(...pavers.map(({ p }) => p[2]));
    assert.ok(end < lastRow - 2 && end > lastRow - 4);
    for (const { p, s } of Object.values(parts).flat()) {
      assert.ok(Math.abs(p[0]) + s[0] / 2 < 12);
      assert.ok(18 + Math.abs(p[2]) + s[2] / 2 < 50);
      assert.ok(p[2] > lastRow - 4);
    }
    assert.equal(sameGrowth(state(level), state(level + 1)), false);
  }
});

test("Older crops remain reachable at their old positions until harvested, then the bed recedes", () => {
  const data = gang(1);
  const saved = state(1);
  saved.plots[7] = { crop: "tomat", readyAt: saved.now };
  const pos = yardPosition(data, 5.4, -21);
  assert.equal(nearestPlot(data, pos, saved)?.index, 7);
  assert.equal(nearestPlot({ ...data, gang: 3 }, pos, saved), null);
  assert.equal(beds(gardenParts(saved)).length, 3);
  assert.ok(gardenParts(saved).stars.length > 0);
  assert.equal(sameGrowth(saved, state(1)), false);
  assert.equal(nearestPlot(data, pos, state(1)), null);
  assert.equal(beds(gardenParts(state(1))).length, 2);
  assert.equal(nearestPlot(data, pos, state(4))?.index, 7);
});
