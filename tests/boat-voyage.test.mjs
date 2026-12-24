import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { create } from "zustand";
import { boatClass, voyage } from "../src/game/fleet/voyage.ts";
import { playOutside } from "../src/game/world/expansion-plan.ts";
import { coastDistance } from "../src/game/swimming/model.ts";
import { FISHING_DECKS } from "../src/game/fishing/pier-layout.ts";

const end = new Date(180_000).toISOString();
const at = (seconds) => voyage(end, 180, seconds * 1000);

test("public and owned boats select the three actual GLBs by fleet model", () => {
  assert.equal(boatClass("umum").url, boatClass("perahu").url);
  const classes = ["perahu", "sedang", "besar"].map(boatClass);
  assert.deepEqual(
    classes.map((c) => c.level),
    [1, 2, 3],
  );
  assert.equal(new Set(classes.map((c) => c.url)).size, 3);
  for (const { url } of classes) {
    const file = readFileSync(new URL("../public" + url, import.meta.url));
    assert.equal(file.toString("ascii", 0, 4), "glTF");
    assert.equal(file.readUInt32LE(8), file.length);
  }
});

test("the bow leads out and back, clearing the pier and staying in the western sea", () => {
  const departure = at(0);
  assert.equal(departure.phase, "departing");
  assert.equal(departure.canCast, false);
  const offshore = at(12);
  assert.ok(offshore.x < departure.x - 70);
  assert.equal(offshore.phase, "fishing");
  assert.equal(offshore.canCast, true);
  for (let i = 0; i <= 1800; i++) {
    const { x, z, yaw } = at(i / 10);
    assert.ok(playOutside(x, z) < -6 && coastDistance(x, z) > 12);
    if (x !== departure.x)
      for (const deck of FISHING_DECKS) assert.ok(Math.abs(z - deck.z) > deck.depth / 2 + 6);
    const next = at((i + 1) / 10);
    assert.ok((next.x - x) * Math.sin(yaw) + (next.z - z) * Math.cos(yaw) >= -1e-6);
  }
  assert.equal(at(164).phase, "returning");
  assert.equal(at(180).phase, "docked");
  assert.equal(at(180).x, departure.x);
  assert.equal(at(180).z, departure.z);
});

test("the fishing grounds and cutoff do not reset after rejoining or tab suspension", () => {
  const mid = at(98);
  assert.equal(mid.x, at(14).x);
  assert.equal(mid.z, at(14).z);
  assert.equal(mid.canCast, true);
  assert.equal(mid.remaining, 82);
  assert.equal(at(155).canCast, false);
  assert.equal(at(200).remaining, 0);
  assert.equal(voyage(null, 180, 0).canCast, false);
});

test("a phone with a fast clock still places the boat at the server's position", async () => {
  // The store reads Vite's environment, so load it alone with empty neighbours.
  const { outputText } = ts.transpileModule(
    readFileSync(new URL("../src/game/mobility/store.ts", import.meta.url), "utf8"),
    { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } },
  );
  const store = {};
  const modules = { zustand: { create }, "../vehicles/definitions": { RIDE_MODELS: [] } };
  vm.runInNewContext(outputText, {
    exports: store,
    require: (id) => modules[id] ?? {},
    performance,
  });
  const { mobilityNow, useMobility } = store;
  const { boatPosition } = await import("../src/game/fleet/crew.ts");
  const deviceNow = Date.now;
  const server = deviceNow();
  const pose = {
    trip: 7,
    model: "perahu",
    duration: 180,
    end: new Date(server + 90_000).toISOString(),
  };
  const midSea = boatPosition(pose, server);
  const saved = useMobility.getState();
  try {
    useMobility.setState({ serverTime: server, confirmedAt: performance.now() });
    Date.now = () => server + 300_000;
    const seen = boatPosition(pose, mobilityNow());
    assert.ok(Math.hypot(seen.x - midSea.x, seen.z - midSea.z) < 1);
    const docked = boatPosition(pose, Date.now());
    assert.ok(Math.hypot(docked.x - midSea.x, docked.z - midSea.z) > 20);
  } finally {
    Date.now = deviceNow;
    useMobility.setState(saved);
  }
});
