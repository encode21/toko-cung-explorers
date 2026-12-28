import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { POSE_TICK_MS, poseDue } from "../src/game/core/pose-schedule.ts";

/** Report times over `ms` for a player whose x position is `at(t)`. */
function reports(ms, at, accepted = () => true) {
  const sent = [];
  let sentAt = -Infinity,
    saved = null;
  for (let t = 0; t <= ms; t += POSE_TICK_MS) {
    const pos = [at(t), 0.83, 0];
    if (!poseDue(t - sentAt, saved, pos)) continue;
    sent.push((sentAt = t));
    saved = accepted(sent.length) ? pos : null;
  }
  return sent;
}
const gaps = (sent) => sent.slice(1).map((t, i) => t - sent[i]);

test("walking reports every 2.5 s; standing still reports less often but within the server's 5 s", () => {
  assert.ok(gaps(reports(60_000, (t) => t / 200)).every((g) => g === 2500));
  assert.ok(gaps(reports(60_000, () => 7)).every((g) => g === 4500));
});
test("stopping, starting and a rejected report keep the faster pace", () => {
  assert.deepEqual(
    reports(12_000, (t) => Math.max(0, t - 3500) / 200),
    [0, 4000, 6500, 9000, 11500],
  );
  assert.equal(
    gaps(
      reports(
        20_000,
        () => 7,
        (n) => n !== 2,
      ),
    )[1],
    2500,
  );
});

function profiles() {
  const source = readFileSync(new URL("../src/net/profile-sync.ts", import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source.replace(/^import .*$/gm, ""), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  });
  const reads = [],
    exports = {};
  let now = 1_000_000_000,
    offline = false,
    state = { room: "CHANNEL-01", roster: [] };
  vm.runInNewContext(outputText, {
    exports,
    normalizeAvatar: (x) => x,
    Date: { now: () => now },
    worldRequest: async (_, { id }) => {
      reads.push(id);
      if (offline) throw new Error("offline");
      return { id: "user-" + id, displayName: id, role: "shopper", updatedAt: "r1" };
    },
    useNet: { getState: () => state, setState: (patch) => (state = { ...state, ...patch }) },
  });
  return {
    reads,
    advance: (ms) => (now += ms),
    offline: (value) => (offline = value),
    async sync(ids) {
      const roster = ids.map((id) => ({ ...state.roster.find((p) => p.id === id), id }));
      state = { ...state, roster };
      exports.refreshStaleProfiles(roster, "me");
      await new Promise((resolve) => setTimeout(resolve));
      return reads.splice(0);
    },
    edited: (id) => exports.refreshRemoteProfile(id),
  };
}
test("presence changes read only new players; edits, failures and old profiles are read again", async () => {
  const s = profiles();
  assert.deepEqual(await s.sync(["me", "a", "b"]), ["a", "b"]);
  assert.deepEqual(await s.sync(["me", "a", "b"]), []);
  s.offline(true);
  assert.deepEqual(await s.sync(["me", "a", "b", "c"]), ["c"]);
  s.offline(false);
  assert.deepEqual(await s.sync(["me", "a", "b", "c"]), ["c"]);
  await s.edited("a");
  assert.deepEqual(s.reads.splice(0), ["a"]);
  s.advance(5 * 60_000 + 1);
  assert.deepEqual(await s.sync(["me", "a", "b", "c"]), ["a", "b", "c"]);
});

test("an arrival is saved before the usual walking interval but respects the server cooldown", () => {
  const from = [-551.5, 1.03, -42],
    to = [-1534, 1.03, -48.5];
  assert.equal(poseDue(1000, from, to, true), false);
  assert.equal(poseDue(1500, from, to, true), true);
  assert.equal(poseDue(1500, from, to), false);
});
