import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { busiestChannel } from "../src/net/busiest-channel.ts";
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
    },
  );
  return { ...exports, calls };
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
const board = (main) => ({
  daily: [{ key: "d1", kas: 3000 }],
  dailyBonus: { key: "bonus" },
  weekly: [],
  lines: [],
  regulars: [],
  journey: { main },
});
const claim = { kind: "claim", missionKey: "d1", label: "Sapa 3 warga" };

test("one tap pays the warung chapter and closes its Buku Mbah page", async () => {
  const s = setup(book({ done: true }));
  const reward = s.goalReward(board(claim), book({ done: false, claimInWarung: true }), chapter);
  assert.equal(reward.kas, 5000);
  await s.collect(reward);
  assert.deepEqual(s.calls, [["story_claim"], ["claim-page", "dagang", 0], ["load"]]);
});

test("a guest gets the chapter money and the book page stays for after signing up", async () => {
  const s = setup(book({ done: true }, { guest: true }));
  await s.collect(s.goalReward(null, null, chapter));
  assert.deepEqual(s.calls, [["story_claim"], ["load"]]);
  assert.equal(s.goalReward(null, book({ done: true }, { guest: true }), null), null);
});

test("without a finished chapter the book page or the mission is offered", async () => {
  const s = setup();
  assert.equal(s.goalReward(board(claim), book({ done: true }), null).xp, 50);
  const mission = s.goalReward(board(claim), book({ done: false }), { ...chapter, done: false });
  assert.equal(mission.kas, 3000);
  await s.collect(mission);
  assert.deepEqual(s.calls, [["mission", "d1"], ["load"]]);
  assert.equal(s.goalReward(board({ kind: "mission" }), null, { ...chapter, locked: true }), null);
});
