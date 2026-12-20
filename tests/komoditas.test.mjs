import test from "node:test";
import assert from "node:assert/strict";
import { chartPoints, maxQty, timeLeft } from "../src/game/komoditas/model.ts";

const item = { id: "beras", price: 12000, sell: 11040, qty: 7 };
const data = (cash, savings, used) => ({
  kas: { cash, savings },
  capital: { limit: 2000000, used },
});

test("buying is limited by money and today's capital, selling by stock", () => {
  assert.equal(maxQty(data(50000, 0, 0), item, false), 4);
  assert.equal(maxQty(data(null, 24000, 0), item, false), 2);
  assert.equal(maxQty(data(9000000, 0, 1990000), item, false), 0);
  assert.equal(maxQty(data(0, 0, 0), item, true), 7);
});

test("time left is readable and never zero", () => {
  assert.equal(timeLeft(-5000), "1 mnt");
  assert.equal(timeLeft(48 * 60_000), "48 mnt");
  assert.equal(timeLeft(8 * 3_600_000), "8 jam");
  assert.equal(timeLeft(125 * 60_000), "2 jam 5 mnt");
});

test("chart keeps every price inside the box, also when flat", () => {
  for (const history of [
    [5, 9, 1],
    [3, 3, 3],
  ])
    for (const [x, y] of chartPoints(history, 320, 96, 12))
      assert.ok(x >= 12 && x <= 308 && y >= 12 && y <= 84);
});
