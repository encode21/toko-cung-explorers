import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { create } from "zustand";
import { isBoatLimit } from "../src/services/world/gateway-http.ts";

const source = readFileSync(new URL("../src/game/fleet/store.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source.replace(/^import .*;$/gm, ""), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;

class WorldApiError extends Error {
  constructor(status, message, retryAfter) {
    super(message);
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

const snapshot = (casts, netOut = false, id = 1) => ({
  kas: { cash: 0, savings: 0 },
  boat: { haulsPerTrip: 4, trip: { id, casts, netOut, status: "sailing" } },
});

function setup() {
  const storage = new Map();
  const calls = [];
  let now = 1_000_000;
  let reply;
  function load() {
    const exports = {};
    const window = new EventTarget();
    vm.runInNewContext(compiled, {
      exports,
      create,
      Error,
      isBoatLimit,
      window,
      useWarung: create(() => ({ data: null })),
      createId: () => "request",
      Date: { now: () => now },
      sessionStorage: {
        setItem: (key, value) => storage.set(key, value),
        getItem: (key) => storage.get(key),
        removeItem: (key) => storage.delete(key),
      },
      WorldApiError,
      worldRequest: async (op, { action }) => {
        assert.equal(op, "boat");
        calls.push(action);
        if (reply instanceof Error) throw reply;
        return reply;
      },
    });
    return {
      calls,
      reload: load,
      logout: () => window.dispatchEvent(new Event("world-account-cleared")),
      advance(ms) {
        now += ms;
      },
      state: exports.useFleet.getState,
      send(action, response) {
        reply = response;
        return exports.boatCommand(action);
      },
    };
  }
  return load();
}

test("cast cooldown starts on haul, survives polling and reload, and is scoped to this trip", async () => {
  const s = setup();
  await s.send("cast", snapshot(0, true));
  s.advance(5_000);
  await s.send("haul", snapshot(1));
  assert.equal(s.state().castReadyAt, 1_017_000);
  s.advance(10_000);
  await s.send("read", snapshot(1));
  assert.equal(s.state().castReadyAt, 1_017_000);
  const resumed = s.reload();
  await resumed.send("read", snapshot(1));
  assert.equal(resumed.state().castReadyAt, 1_017_000);
  resumed.advance(1_999);
  assert.equal(await resumed.send("cast", snapshot(1, true)), null);
  assert.deepEqual(s.calls, ["cast", "haul", "read", "read"]);
  resumed.advance(1);
  await resumed.send("cast", snapshot(1, true));
  assert.equal(resumed.state().castReadyAt, 0);
  await resumed.send("haul", snapshot(2));
  await resumed.send("read", snapshot(2, false, 2));
  assert.equal(resumed.state().castReadyAt, 0);
  await resumed.send("haul", snapshot(4, false, 2));
  assert.equal(resumed.state().castReadyAt, 0);
});

test("a slow heartbeat cannot overwrite the haul, retrigger a bite, or duplicate reads", async () => {
  const s = setup();
  await s.send("cast", snapshot(0, true));
  const slow = Promise.withResolvers();
  const pending = s.send("read", slow.promise);
  assert.equal(await s.send("read"), null);
  const haul = s.send("haul", snapshot(1));
  assert.equal(await s.send("read"), null);
  await haul;
  slow.resolve(snapshot(0, true));
  assert.equal(await pending, null);
  assert.deepEqual(s.calls, ["cast", "read", "haul"]);
  assert.equal(s.state().boat.boat.trip.netOut, false);
  assert.equal(s.state().castReadyAt, 1_012_000);
});

test("a cast rejected after reconnect starts a local timer, allowing normal heartbeat and no automatic recast", async () => {
  const s = setup();
  await s.send("read", snapshot(2));
  await s.send("cast", new WorldApiError(429, "Rapikan jaring dulu sebentar."));
  assert.equal(s.state().error, null);
  assert.equal(s.state().castReadyAt, 1_012_000);
  await s.send("cast");
  await s.send("read", snapshot(2));
  s.advance(12_000);
  assert.deepEqual(s.calls, ["read", "cast", "read"]);
  await s.send("cast", snapshot(2, true));
  assert.equal(s.state().boat.boat.trip.netOut, true);
});

test("quota errors stay visible and a genuine Retry-After delays both polling and actions", async () => {
  const s = setup();
  const message = "Jatah melaut hari ini habis. Kembali besok (hari game).";
  await s.send("board", new WorldApiError(429, message));
  assert.equal(s.state().error, message);
  await s.send("read", new WorldApiError(429, "Tunggu", 15));
  assert.equal(s.state().boatRetryAt, 1_015_000);
  assert.equal(s.state().castReadyAt, 0);
  s.advance(14_999);
  await s.send("read");
  await s.send("board");
  assert.deepEqual(s.calls, ["board", "read"]);
  s.advance(1);
  await s.send("read", snapshot(0));
  assert.equal(s.calls.length, 3);
  assert.equal(s.state().boatRetryAt, 0);
  assert.equal(s.state().error, null);
});

test("initial load can be retried and stale gameplay errors clear on settlement", async () => {
  const s = setup();
  await s.send("read", new WorldApiError(503, "Dermaga tutup."));
  assert.equal(s.state().error, "Dermaga tutup.");
  await s.send("read", snapshot(0));
  assert.equal(s.state().error, null);
  await s.send("cast", new WorldApiError(409, "Kapal sedang kembali ke dermaga."));
  assert.equal(s.state().error, "Kapal sedang kembali ke dermaga.");
  await s.send("read", { kas: { cash: 0, savings: 3000 }, boat: { trip: null } });
  assert.equal(s.state().error, null);
});

test("real throttling while casting uses a separate backoff without repeated errors", async () => {
  const s = setup();
  await s.send("read", snapshot(1));
  await s.send("cast", new WorldApiError(429, "Lagi ramai nih.", 8));
  assert.equal(s.state().error, null);
  assert.equal(s.state().castReadyAt, 0);
  assert.equal(s.state().boatRetryAt, 1_008_000);
  await s.send("cast");
  assert.deepEqual(s.calls, ["read", "cast"]);
  s.advance(8_000);
  await s.send("cast", snapshot(1, true));
  assert.equal(s.state().boatRetryAt, 0);
});

test("a late response cannot restore the previous account's trip", async () => {
  const s = setup();
  const slow = Promise.withResolvers();
  const pending = s.send("haul", slow.promise);
  s.logout();
  slow.resolve(snapshot(1));
  assert.equal(await pending, null);
  assert.equal(s.state().boat, null);
  assert.equal(s.state().busy, false);
  assert.equal(s.state().castReadyAt, 0);
});
