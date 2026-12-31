import { restAreas } from "../src/game/touring/model.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { inSeribu, SERIBU_DOCK, SERIBU_SEA, SX } from "../src/game/seribu/model.ts";
import { petLanding, PET_SPAWN } from "../src/game/pets/layout.ts";
import { seribuResume } from "../src/game/seribu/resume.ts";
import { SERIBU_SEATS } from "../src/game/seribu/seats.ts";
import { RESORT_BEDS } from "../src/game/seribu/beds.ts";
import { JET_SKIS } from "../src/game/seribu/jet-ski-docks.ts";
import { JET_SKI_PIER_Z } from "../src/game/seribu/jet-ski-ride.ts";
import { benchSitPose } from "../src/game/world/street-props.ts";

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
  const window = new EventTarget();
  vm.runInNewContext(source, {
    exports,
    restAreas,
    window,
    inSeribu,
    seribuResume,
    petLanding,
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
    IN_ROOM_STEPS: new Set(["wake", "window", "box", "path", "phone", "sleep"]),
  });
  // JSON round-trip: arrays built inside the vm realm fail deepEqual on prototype.
  return {
    apply: exports.applyResume,
    logout: () => window.dispatchEvent(new Event("world-account-cleared")),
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

test("Cung Pet House keeps a safe landing and avoids the nursery, exhibits and invalid points", async () => {
  const safe = [4603, 0.83, 4597];
  for (const p of [
    safe,
    [4600, 0.83, 4600],
    [4611, 0.83, 4600],
    [0, 0.83, 0],
    [4605, 7, 4600],
    null,
  ]) {
    const s = setup();
    await s.apply(lease({ scene: "pets", position: p }));
    assert.deepEqual(s.game().pendingTeleport, p === safe ? safe : PET_SPAWN);
  }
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

test("Seribu restores after login, keeps the live position on channel changes and resets at logout", async () => {
  const s = setup();
  const suite = [-1608.5, 5.23, 32];
  const beach = [SX - 56, 1.03, 15];
  await s.apply(lease({ scene: "seribu", position: suite }));
  assert.deepEqual(s.game().pendingTeleport, suite);
  s.raw().pendingTeleport = null;
  await s.apply(lease({ scene: "seribu", position: beach }));
  assert.equal(s.game().pendingTeleport, null);
  s.raw().playerPos = suite;
  s.logout();
  assert.deepEqual(s.game().playerPos, [0, 1.2, 12]);
  await s.apply(lease({ scene: "seribu", position: beach }));
  assert.deepEqual(s.game().pendingTeleport, beach);
  s.logout();
  await s.apply(lease(null, "new-player"));
  assert.equal(s.game().pendingTeleport, null);
  await s.apply(lease({ scene: "city", position: [11, 0.83, 5] }, "p2"));
  assert.deepEqual(s.game().pendingTeleport, [11, 0.83, 5]);
  const wrong = setup();
  await wrong.apply(lease({ scene: "city", position: suite }));
  assert.equal(wrong.game().pendingTeleport, null);
});

test("rejoining Seribu restores swimmers at the surface and never inside a pier or rental", () => {
  for (const p of [null, [0, 1, 0], [SX, NaN, 0], [SX + 154, 0, 0], [SX, 55, 20]]) {
    assert.deepEqual(seribuResume(p), SERIBU_DOCK.spawn);
  }
  const sea = [SX - 75, SERIBU_SEA - 0.1, -86];
  assert.deepEqual(seribuResume([sea[0], -3.6, sea[2]]), sea);
  assert.deepEqual(seribuResume([SX - 34, -3.1, -48]), [SX - 34, 1.03, -48]);
  for (const ski of JET_SKIS)
    assert.deepEqual(seribuResume([ski.x, -0.37, ski.z]), [ski.x, 1.03, JET_SKI_PIER_Z]);
});

test("Seribu places resting players at the proper exit on the same floor", () => {
  for (const seat of SERIBU_SEATS) {
    const { x, y, z } = benchSitPose(seat, "explorer");
    const [u, v, w] = seat.standPosition;
    assert.deepEqual(seribuResume([x, y, z]), [u, v + 0.83, w]);
  }
  for (const bed of RESORT_BEDS.flatMap((b) => b.pillows)) {
    const [x, y, z] = bed.position,
      [u, v, w] = bed.access[0];
    assert.deepEqual(seribuResume([x, y + 0.83 + bed.dimensions.top, z]), [u, v + 0.83, w]);
  }
});

test("touring only resumes at known lay-bys and falls back to GBK for a bad pose",async()=>{
 const s=setup();
 for(const stop of restAreas){
  await s.apply(lease({scene:"touring",position:stop.spawn.map(x=>Number(x.toFixed(2)))},stop.id));
  assert.deepEqual(s.game().pendingTeleport,stop.spawn);
 }
 await s.apply(lease({scene:"touring",position:[-6680,370,2180]},"other"));
 assert.deepEqual(s.game().pendingTeleport,restAreas[0].spawn);
});
