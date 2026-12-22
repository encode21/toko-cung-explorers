import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const source = ts.transpileModule(
  readFileSync(new URL("../src/game/player/resume.ts", import.meta.url), "utf8").replace(
    /^import [\s\S]*?;$/gm,
    "",
  ),
  { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } },
).outputText;

function setup({ prolog = null, dungeonSpawn = null, gangOk = true, walkingCheckpoint } = {}) {
  const calls = [];
  const SPAWN = [0, 1.2, 12];
  let game = {
    playerPos: SPAWN,
    pendingTeleport: null,
    requestTeleport: (p) => (game.pendingTeleport = p),
  };
  const exports = {};
  vm.runInNewContext(source, {
    exports,
    SPAWN,
    post: [-8500, 850.83, -1800],
    walkingCheckpoint,
    besideRoad: (p) => [...p],
    inBromo: (x, z) => x < -1000 && z < -400,
    resetVisit: () => {},
    siteAt: () => null,
    useGame: { getState: () => game, setState: (s) => (game = { ...game, ...s }) },
    enterHome: (pos) => calls.push(["home", pos]),
    enterGang: async () => (calls.push("gang"), gangOk),
    isGangPosition: (x) => x >= 5900 && x <= 6100,
    isMountainPosition: (x) => x > 400,
    useDungeon: { getState: () => ({ spawn: dungeonSpawn }) },
    useProlog: { getState: () => ({ data: prolog }) },
    IN_ROOM_STEPS: new Set(["wake", "window", "box", "phone", "sleep"]),
  });
  // JSON round-trip: arrays built inside the vm realm fail deepEqual on prototype.
  return {
    apply: exports.applyResume,
    calls,
    game: () => JSON.parse(JSON.stringify(game)),
    raw: () => game,
  };
}
const lease = (resume, playerId = "p1") => ({ playerId, resume });

test("re-entry teleports back to the last city spot, once per account", async () => {
  const s = setup();
  await s.apply(lease({ scene: "city", position: [12, 0.83, -40] }));
  assert.deepEqual(s.game().pendingTeleport, [12, 0.83, -40]);
  s.raw().pendingTeleport = null;
  await s.apply(lease({ scene: "city", position: [1, 0.83, 1] }));
  assert.equal(s.game().pendingTeleport, null, "a channel switch keeps the live position");
});

test("gang and home rebuild the scene first, then return to the exact spot", async () => {
  const g = setup();
  await g.apply(lease({ scene: "gang", position: [6010, 0.83, 2990] }));
  assert.deepEqual([g.calls, g.game().pendingTeleport], [["gang"], [6010, 0.83, 2990]]);
  const h = setup();
  await h.apply(lease({ scene: "home", position: null }));
  assert.deepEqual(h.calls, [["home", null]]);
  assert.equal(h.game().pendingTeleport, null, "enterHome chooses the default room spot");
  const returning = setup();
  const upstairs = [9004, 5.33, 2996];
  await returning.apply(lease({ scene: "home", position: upstairs }));
  assert.deepEqual(returning.calls, [["home", upstairs]]);
  assert.equal(
    returning.game().pendingTeleport,
    null,
    "enterHome validates against the loaded room first",
  );
});

test("unsafe or owned placements are left alone", async () => {
  const mountain = setup();
  await mountain.apply(lease({ scene: "city", position: [450, 0.83, 0] }));
  assert.equal(mountain.game().pendingTeleport, null);
  const dungeon = setup({ dungeonSpawn: [0, 0, 0] });
  await dungeon.apply(lease({ scene: "home", position: null }));
  assert.deepEqual(dungeon.calls, []);
  const prolog = setup({ prolog: { version: 2, completedAt: null, step: "wake" } });
  await prolog.apply(lease({ scene: "city", position: [12, 0.83, -40] }));
  assert.equal(prolog.game().pendingTeleport, null, "the prolog places its own room steps");
  const failedGang = setup({ gangOk: false });
  await failedGang.apply(lease({ scene: "gang", position: [6010, 0.83, 2990] }));
  assert.equal(failedGang.game().pendingTeleport, null, "no gang data: stay at the city spawn");
});

test("Bromo requires a matching visit when rejoining or switching channels", async () => {
  const s = setup();
  const position = [-8522, 851, -1814];
  await s.apply(lease({ scene: "bromo", position }));
  assert.deepEqual(s.game().pendingTeleport, position);
  await s.apply(lease(null));
  assert.deepEqual(s.game().pendingTeleport, [0, 1.2, 12]);
  const other = setup();
  await other.apply(lease({ scene: "city", position }));
  assert.equal(other.game().pendingTeleport, null);
});

test("authorized walking visits use current ground or Jemplang, including same-account re-entry", async () => {
  const safe = [-4196, 627.09, -6990];
  const s = setup({ walkingCheckpoint: (p) => (p?.[0] === safe[0] ? safe : null) });
  const resume = (position) => lease({ scene: "bromo", checkpoint: true, position });
  await s.apply(resume([-4196, 627.12, -6990]));
  assert.deepEqual(s.game().pendingTeleport, safe);
  for (const bad of [null, [0, 1, 12], [-5420, 640, -5460]]) {
    await s.apply(resume(bad));
    assert.deepEqual(s.game().pendingTeleport, [-8500, 850.83, -1800]);
  }
  assert.deepEqual(s.calls, []);
  const dungeon = setup({ dungeonSpawn: [4, 1, 3] });
  await dungeon.apply(resume(safe));
  assert.equal(dungeon.game().pendingTeleport, null);
});
