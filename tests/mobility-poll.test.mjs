import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const source = ts.transpileModule(
  readFileSync(new URL("../src/game/mobility/poll.ts", import.meta.url), "utf8"),
  { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } },
).outputText;
const m = {};
vm.runInNewContext(source, { exports: m });

const base = { flying: false, vehicleLeaving: false, carries: [], vehicles: [] };
const bike = (x, z, occupants = []) => ({
  pose: { x, z },
  occupants: occupants.map((connectionId) => ({ connectionId })),
});

test("walking far from any vehicle is idle", () => {
  assert.equal(
    m.mobilityPollActive({ ...base, vehicles: [bike(100, 100)] }, "me", [0, 0.83, 0]),
    false,
  );
});

test("riding, an invite seat, a nearby vehicle, a carry or flight polls every second", () => {
  assert.equal(
    m.mobilityPollActive({ ...base, vehicles: [bike(500, 500, ["me"])] }, "me", [0, 0, 0]),
    true,
  );
  assert.equal(m.mobilityPollActive({ ...base, vehicles: [bike(10, 10)] }, "me", [0, 0, 0]), true);
  assert.equal(
    m.mobilityPollActive(
      { ...base, carries: [{ carrier: "x", passenger: "me" }] },
      "me",
      [0, 0, 0],
    ),
    true,
  );
  assert.equal(m.mobilityPollActive({ ...base, flying: true }, "me", [0, 0, 0]), true);
});

test("idle polling and stale guard stay inside the server's 8 s connection TTL", () => {
  assert.ok(m.IDLE_POLL_MS * 2 < 8000, "one failed idle poll must not expire the connection");
  assert.ok(m.IDLE_STALE_MS > 8000 && m.ACTIVE_STALE_MS < m.IDLE_STALE_MS);
});

test("a short break never throws riders out of a seat the server still holds", () => {
  assert.equal(m.mobilityStale(12000, true, true, true), false, "loading a region");
  assert.equal(m.mobilityStale(12000, false, true, true), false, "the channel reconnects");
  assert.equal(m.mobilityStale(20001, true, true, true), true, "the server has released the seat");
  assert.equal(m.mobilityStale(6000, true, true, false), true);
  assert.equal(m.mobilityStale(6000, true, false, false), false);
  assert.equal(m.mobilityStale(0, false, false, false), true);
});
