import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";
import { create } from "zustand";
import { legacyParking, parkingIds, parkingSlots } from "../src/game/garasi/parking-layout.ts";

const source = readFileSync(new URL("../src/game/garasi/store.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source.replace(/^import [\s\S]*?;$/gm, ""), {
  compilerOptions: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.CommonJS,
  },
}).outputText;
class WorldApiError extends Error {
  constructor(status) {
    super("Revisi berubah");
    this.status = status;
  }
}
function snapshot(revision = 0, slots = []) {
  return {
    catalog: { paint: [], car: [{ id: "gtr", model: "sport" }], showroom: [{ id: "cung-raptor" }] },
    garasi: {
      layout: { revision, slots },
      motor: { id: "matic", name: "Pusing X" },
      owned: [
        { kind: "car", itemId: "gtr" },
        { kind: "showroom", itemId: "cung-raptor" },
      ],
    },
  };
}

function device(request, legacy) {
  const storage = new Map(legacy ? [["tc:garage:order:player", JSON.stringify(legacy)]] : []);
  const localStorage = {
    getItem: (key) => storage.get(key),
    setItem: (key, value) => storage.set(key, value),
  };
  const exports = {};
  const account = { profile: { id: "player" } };
  vm.runInNewContext(compiled, {
    exports,
    create,
    WorldApiError,
    localStorage,
    useProfile: { getState: () => account },
    legacyParking: (data, cap, id) => legacyParking(data, cap, id, localStorage),
    worldRequest: (operation, body) => {
      assert.equal(operation, "garasi");
      return request(body);
    },
  });
  return {
    ...exports,
    account,
    storage,
    current: () => exports.useGarasi.getState(),
  };
}

const first = ["gtr", null, "motor", "cung-raptor"];
const last = ["motor", "cung-raptor", "gtr", null];

test("an incomplete garage read can retry without overwriting the cached order", async () => {
  const good = snapshot(2, last);
  for (const invalid of [
    { garasi: good.garasi },
    { ...good, garasi: { owned: null } },
    { ...good, catalog: { ...good.catalog, car: {} } },
    { ...good, catalog: { ...good.catalog, showroom: [null] } },
  ]) {
    let reads = 0;
    const d = device(async () => (reads++ ? good : invalid), first);
    await d.loadGarageParking(4);
    assert.equal(d.current().data, null);
    assert.match(d.current().error, /koleksi/);
    assert.equal(d.current().busy, false);
    assert.deepEqual(JSON.parse(d.storage.get("tc:garage:order:player")), first);
    await d.loadGarageParking(4);
    assert.equal(d.current().error, null);
    assert.deepEqual(d.current().data.garasi.layout.slots, last);
  }
});

test("a newer showroom model keeps its bay, ownership ID and paint without breaking entry", async () => {
  const future = "cung-next";
  const order = ["gtr", future, "motor", "cung-raptor"];
  const data = snapshot(1, order);
  data.catalog.showroom.push({ id: future, name: "Mobil baru" }, { id: "not-mine" });
  data.garasi.owned.push({ kind: "showroom", itemId: future });
  data.garasi.paintByVehicle = { [future]: "rgb-eacdab" };
  const d = device(async () => data);
  await d.loadGarageParking(4);
  const slots = parkingSlots(d.current().data, 4, null, null);
  assert.deepEqual(parkingIds(slots), order);
  assert.equal(slots[1].name, "Mobil baru");
  assert.equal(slots[1].color, "#eacdab");
  assert.equal(slots[1].model, "car");
  assert.match(slots[1].unavailable, /Muat ulang/);
  assert.equal(slots[3].model, "cung-raptor");
  assert.equal(slots[3].unavailable, undefined);
});

test("a legacy order migrates once and a fresh login prefers the server over a different local order", async () => {
  let data = snapshot();
  const calls = [];
  const request = async ({ action, revision, slots }) => {
    calls.push(action);
    if (action === "save-layout") {
      assert.equal(revision, 0);
      data = snapshot(1, slots);
    }
    return data;
  };
  const old = device(request, first);
  await old.loadGarageParking(4);
  assert.deepEqual(JSON.parse(old.storage.get("tc:garage:order:player")), first);
  assert.deepEqual(data.garasi.layout.slots, first);
  for (const local of [undefined, last]) {
    const other = device(request, local);
    await other.loadGarageParking(4);
    assert.deepEqual(JSON.parse(other.storage.get("tc:garage:order:player")), first);
    assert.deepEqual(parkingIds(parkingSlots(other.current().data, 4, "motor", null)), first);
  }
  assert.deepEqual(calls, ["read", "save-layout", "read", "read"]);
});

test("a previous backend still keeps local edits until the layout migration is available", async () => {
  const data = snapshot();
  delete data.garasi.layout;
  const d = device(async ({ action }) => {
    assert.equal(action, "read");
    return data;
  }, first);
  await d.loadGarageParking(4);
  assert.deepEqual(d.current().localParking, first);
  await d.saveGarageParking(last);
  assert.match(d.current().error, /perangkat ini/);
  assert.deepEqual(JSON.parse(d.storage.get("tc:garage:order:player")), last);
});

test("reserve order survives another phone selection and a capacity increase", () => {
  const ids = ["cung-raptor", "motor", "gtr"];
  const data = snapshot(4, ids);
  assert.deepEqual(parkingIds(parkingSlots(data, 2, "gtr", null)), ids);
  assert.deepEqual(parkingIds(parkingSlots(data, 4, "motor", null)), [...ids, null]);
  assert.deepEqual(parkingIds(parkingSlots(data, 4, "gtr", last)), last);
});

test("rapid changes send the newest pending slots after the previous revision is confirmed", async () => {
  const calls = [];
  let finish;
  const d = device(async ({ action, revision, slots }) => {
    if (action === "read") return snapshot();
    calls.push([revision, slots]);
    if (!revision)
      await new Promise((resolve) => {
        finish = resolve;
      });
    return snapshot(revision + 1, slots);
  });
  await d.loadGarageParking(4);
  const save = d.saveGarageParking(first);
  void d.saveGarageParking([null, "gtr", "motor", "cung-raptor"]);
  void d.saveGarageParking(last);
  assert.equal(calls.length, 1);
  assert.deepEqual(d.current().parkingDraft, last);
  finish();
  await save;
  assert.deepEqual(calls, [
    [0, first],
    [1, last],
  ]);
  assert.deepEqual(d.current().data.garasi.layout, {
    revision: 2,
    slots: last,
  });
  assert.equal(d.current().busy, false);
  assert.equal(d.current().parkingDraft, null);
});

test("a stale device reloads the winning layout instead of overwriting it", async () => {
  let reads = 0;
  const d = device(async ({ action }) => {
    if (action === "read") return reads++ ? snapshot(2, last) : snapshot(1, first);
    throw new WorldApiError(409);
  });
  await d.loadGarageParking(4);
  await d.saveGarageParking([null, "motor", "gtr", "cung-raptor"]);
  assert.deepEqual(d.current().data.garasi.layout.slots, last);
  assert.match(d.current().error, /terbaru/);
  assert.equal(d.current().parkingDraft, null);
});

test("a lost reply checks the database and an unsuccessful import keeps the browser copy", async () => {
  for (const committed of [true, false]) {
    let reads = 0;
    const d = device(async ({ action }) => {
      if (action === "read") return reads++ && committed ? snapshot(1, first) : snapshot();
      throw new Error("offline");
    }, first);
    await d.loadGarageParking(4);
    assert.equal(reads, 2);
    assert.equal(d.current().data.garasi.layout.revision, Number(committed));
    assert.equal(Boolean(d.current().error), !committed);
    if (!committed) assert.equal(d.storage.size, 1);
  }
});

test("a sign-out during a pending save cannot carry a queued edit into the next account", async () => {
  let finish,
    writes = 0;
  const d = device(async ({ action }) => {
    if (action === "read") return snapshot();
    writes++;
    await new Promise((resolve) => {
      finish = resolve;
    });
    return snapshot(1, first);
  });
  await d.loadGarageParking(4);
  const save = d.saveGarageParking(first);
  void d.saveGarageParking(last);
  d.account.profile.id = "second";
  finish();
  await save;
  assert.equal(writes, 1);
  assert.equal(d.current().data, null);
  assert.equal(d.current().parkingDraft, null);
});
