import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { busiestChannel } from "../src/net/busiest-channel.ts";
import { markPhase, phaseRose } from "../src/game/journey/phase.ts";
import { storyPageState } from "../src/game/story/page-state.ts";

test("everyone enters the busiest channel that still has room", () => {
  const list = (...n) => n.map((occupied, i) => ({ id: `C${i + 1}`, occupied, capacity: 25 }));
  assert.equal(busiestChannel(list(0, 0, 0)).id, "C1");
  assert.equal(busiestChannel(list(2, 7, 7)).id, "C2");
  assert.equal(busiestChannel(list(25, 3, 9)).id, "C3");
  assert.equal(busiestChannel(list(25, 25)), null);
  assert.equal(busiestChannel([]), null);
});

function setup(after) {
  const calls = [];
  const exports = {};
  let story = null;
  let missions = null;
  const source = readFileSync(new URL("../src/game/journey/reward.ts", import.meta.url), "utf8");
  vm.runInNewContext(
    ts.transpileModule(source.replace(/^import [\s\S]*?from "[^"]+";$/gm, ""), {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
    }).outputText,
    {
      exports,
      setTimeout,
      storyPageState,
      useStory: { getState: () => ({ data: story, busy: false, error: "" }) },
      storyCommand: async (action, extra) => void calls.push([action, extra.section, extra.page]),
      warungCommand: async (action) => {
        calls.push([action]);
        story = after;
        return {};
      },
      claimMission: async (key) => void calls.push(["mission", key]),
      loadMissions: async () => void calls.push(["load"]),
      useWorldMissions: { getState: () => ({ board: missions }) },
      useWarung: { getState: () => ({ data: null }) },
    },
  );
  return { ...exports, calls, after: (next) => (missions = next) };
}
const book = (progress, extra = {}) => ({
  enabled: true,
  locked: false,
  guest: false,
  pageXp: 50,
  activeSection: "dagang",
  sections: [{ id: "dagang", page: 0, current: { goal: "Layani 5 pembeli", progress } }],
  ...extra,
});
const chapter = {
  finished: false,
  step: 0,
  done: true,
  locked: false,
  label: "Layani 5",
  reward: 5000,
};
const board = (...daily) => ({
  daily,
  dailyBonus: { key: "bonus", title: "Bonus", points: 5, ready: false },
  weekly: [{ key: "w1", title: "Panen 5 kali", points: 5, ready: false }],
  lines: [],
  regulars: [],
});
const greet = { key: "d1", title: "Sapa 3 warga", kas: 3000, ready: true };
const shown = (rewards) => [...rewards].map((r) => [r.key, r.amount]);

test("one tap pays the warung chapter and closes its Buku Mbah page", async () => {
  const s = setup(book({ done: true }));
  const [reward] = s.readyRewards(board(greet), book({ done: false }), chapter);
  assert.equal(reward.amount, "+Rp5.000");
  await s.collect(reward);
  assert.deepEqual(s.calls, [["story_claim"], ["claim-page", "dagang", 0], ["load"]]);
});

test("a guest gets the chapter money and the book page stays for after signing up", async () => {
  const s = setup(book({ done: true }, { guest: true }));
  await s.collect(s.readyRewards(null, null, chapter)[0]);
  assert.deepEqual(s.calls, [["story_claim"], ["load"]]);
  assert.equal(s.readyRewards(null, book({ done: true }, { guest: true }), null).length, 0);
});

test("every ready goal is listed, book first, and a claim reports what is left", async () => {
  const s = setup();
  const all = board(greet, { key: "d2", title: "Mancing", points: 5, ready: true });
  const rewards = s.readyRewards(all, book({ done: true }), null);
  assert.deepEqual(shown(rewards), [
    ["page:dagang:0", "+50 XP"],
    ["mission:d1", "+Rp3.000"],
    ["mission:d2", "+5 poin"],
  ]);
  s.after(board({ ...greet, ready: false, claimed: true }));
  assert.deepEqual(shown(await s.collect(rewards[1])), []);
  assert.deepEqual(s.calls, [["mission", "d1"], ["load"]]);
  assert.equal(s.readyRewards(board(), null, { ...chapter, locked: true }).length, 0);
});

test("a new phase is celebrated once per account, never on the first visit", () => {
  const saved = new Map();
  globalThis.localStorage = {
    getItem: (k) => saved.get(k) ?? null,
    setItem: (k, v) => void saved.set(k, v),
  };
  assert.equal(phaseRose("a", 3), false);
  assert.equal(phaseRose("a", 3), false);
  assert.equal(phaseRose("a", 4), true);
  assert.equal(phaseRose("a", 4), true, "Still pending until its card was seen");
  markPhase("a", 4);
  assert.equal(phaseRose("a", 4), false);
  assert.equal(phaseRose("b", 1), false);
  delete globalThis.localStorage;
});
