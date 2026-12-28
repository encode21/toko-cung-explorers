import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { create } from "zustand";
import R from "@dimforge/rapier3d-compat";
import { speedboatGeometry } from "../src/game/seribu/speedboat-geometry.ts";
import { WALK_SPEED, WORLD_GRAVITY, JUMP_SPEED } from "../src/game/player/movement.ts";
import * as mountain from "../src/game/mountain/model.ts";
import * as ports from "../src/game/seribu/speedboat-docks.ts";
import { SERIBU_BOATS, SERIBU_DECKS, SERIBU_SEA, seribuFloorY } from "../src/game/seribu/model.ts";
import { BOAT_STOPS, FISHING_DECKS } from "../src/game/fishing/pier-layout.ts";
import { TACKLE_COUNTER } from "../src/game/fishing/model.ts";
import { waterAt } from "../src/game/swimming/model.ts";

const { city, seribu } = ports.SPEEDBOAT_DOCKS;
const source = readFileSync(new URL("../src/game/mountain/store.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
});

// Only substitute dependencies of the travel store. Board, skip and arrival are the game functions.
function fixture(reduced = false) {
  const idle = create(() => ({}));
  const game = create((set) => ({
    overlay: "none",
    waypoint: "dermaga",
    setToast: (toast) => set({ toast }),
    setWaypoint: (waypoint) => set({ waypoint }),
    requestTeleport: (pendingTeleport) => set({ pendingTeleport }),
  }));
  const channels = create(() => ({ playing: true, lease: { channel: "one" } }));
  const modules = {
    zustand: { create },
    "./model": mountain,
    "../seribu/speedboat-docks": ports,
    "./progress": { emptyMountainProgress: () => ({}) },
    "./leaderboard": { resetSummitTracking: () => {} },
    "@/game/showroom/layout": { SHOWROOM_WAYPOINT: "showroom" },
    "@/state/game-store": { useGame: game },
    "@/state/hud-store": { useHud: idle },
    "@/state/game-ui-store": { gameUiBlocked: () => false },
    "@/net/channel-store": { useChannels: channels },
    "@/game/player/control-state": { useControls: create(() => ({ playerReady: true })) },
    "@/game/player/touch-drive": { useTouchDrive: create(() => ({ reset: () => {} })) },
    "@/game/editor/store": { useWorldEditor: create(() => ({ mode: "PLAYER" })) },
    "@/game/dungeon/store": { useDungeon: idle },
    "@/game/club/store": { useClub: idle },
    "@/game/fishing/store": { useFishing: idle },
    "@/game/missions/store": { useMissions: create(() => ({ session: {} })) },
    "@/game/mobility/store": { useMobility: create(() => ({ carries: [] })) },
    "@/game/player/recovery": { useRecovery: idle },
    "@/game/minigames/store": { miniParticipant: () => false },
    "@/game/vehicles/model": { vehicleFor: () => null },
    "@/game/vehicles/visual": { reducedMotion: () => reduced },
  };
  const travel = {};
  vm.runInNewContext(outputText, { exports: travel, require: (id) => modules[id] });
  const walk = ([x, y, z]) => game.setState({ playerPos: [x, y + 0.83, z], pendingTeleport: null });
  return { ...travel, game, channels, walk };
}

test("the speedboat takes passengers to the island and back to its own berth", () => {
  const { walk, boardSpeedboat, useMountain, finishCrossing, game } = fixture();
  for (const [from, to] of [
    ["city", "seribu"],
    ["seribu", "city"],
  ]) {
    walk(ports.SPEEDBOAT_DOCKS[from].boarding);
    boardSpeedboat(from);
    const { flight, yachtPicker } = useMountain.getState();
    assert.equal(yachtPicker, false);
    assert.equal(flight.mode, "speedboat");
    assert.equal(flight.to, to);
    finishCrossing(flight);
    assert.deepEqual([...game.getState().pendingTeleport], ports.SPEEDBOAT_DOCKS[to].spawn);
    assert.equal(game.getState().waypoint, null);
    assert.equal(useMountain.getState().flight, null);
  }
});

test("a channel change cancels the crossing and reduced motion skips the film", () => {
  const t = fixture();
  t.walk(city.boarding);
  t.boardSpeedboat("city");
  t.channels.setState({ lease: { channel: "two" } });
  t.finishCrossing(t.useMountain.getState().flight);
  assert.equal(t.game.getState().pendingTeleport, null);
  const r = fixture(true);
  r.walk(city.boarding);
  r.boardSpeedboat("city");
  assert.equal(r.useMountain.getState().flight, null);
  assert.deepEqual([...r.game.getState().pendingTeleport], seribu.spawn);
});

test("boarding stays on dry decks away from the tackle stall, yacht and fishing fleet", () => {
  const t = fixture();
  for (const point of [TACKLE_COUNTER, mountain.YACHT_DOCKS.city.boarding, ...BOAT_STOPS]) {
    t.walk(point);
    t.boardSpeedboat("city");
    assert.equal(t.useMountain.getState().flight, null);
  }
  for (const dock of [city, seribu]) {
    const decks = dock === city ? FISHING_DECKS : SERIBU_DECKS;
    for (const [x, , z] of [dock.boarding, dock.spawn]) {
      assert(
        decks.some(
          (d) => Math.abs(x - d.x) <= d.width / 2 - 1 && Math.abs(z - d.z) <= d.depth / 2 - 1,
        ),
      );
    }
    for (const end of [-4.6, 4.6]) {
      const x = dock.x + Math.sin(dock.yaw) * end,
        z = dock.z + Math.cos(dock.yaw) * end;
      assert(ports.nearMooredSpeedboat(x, z));
      const depth = dock === city ? waterAt(x, z).depth : SERIBU_SEA - seribuFloorY(x, z);
      assert(depth > 1);
    }
  }
});

test("all three boats on the outer jetty return in their own colours and leave room for fishing", () => {
  const t = fixture();
  for (const boat of SERIBU_BOATS) {
    t.walk([boat.x, 0.2, -61]);
    assert.equal(t.nearSpeedboat("seribu"), false);
    t.walk([boat.x, 0.2, -59]);
    assert.equal(t.nearSpeedboat("seribu"), true);
    t.boardSpeedboat("seribu");
    const trip = t.useMountain.getState().flight;
    assert.equal(trip.mode, "speedboat");
    assert.equal(trip.berth.accent, boat.accent);
    assert.equal(trip.to, "city");
    t.finishCrossing(trip);
    assert.deepEqual([...t.game.getState().pendingTeleport], city.spawn);
  }
});

test("moving to a different speedboat invalidates a previous departure", () => {
  const t = fixture();
  t.walk([SERIBU_BOATS[0].x, 0.2, -59]);
  t.boardSpeedboat("seribu");
  const trip = t.useMountain.getState().flight;
  t.walk([SERIBU_BOATS[1].x, 0.2, -59]);
  t.finishCrossing(trip);
  assert.equal(t.game.getState().pendingTeleport, null);
  assert.equal(t.useMountain.getState().flight, null);
});

await R.init();
for (const hz of [30, 40, 60]) {
  test(
    "board, walk around the helm, stand on the outboard and jump back to the jetty at " +
      hz +
      " Hz",
    (t) => {
      const { shell, blocks } = speedboatGeometry();
      const world = new R.World({ x: 0, y: WORLD_GRAVITY, z: 0 });
      t.after(() => world.free());
      world.timestep = 1 / hz;
      world.createCollider(R.ColliderDesc.trimesh(shell.vertices, shell.indices));
      for (const { p, args } of blocks)
        world.createCollider(R.ColliderDesc.cuboid(...args).setTranslation(...p));
      // Local coordinates of the adjacent island jetty, relative to sea level.
      const pier = SERIBU_DECKS[0];
      const pierY = seribu.boarding[1] - SERIBU_SEA;
      world.createCollider(
        R.ColliderDesc.cuboid(pier.width / 2, 0.13, pier.depth / 2).setTranslation(
          pier.x - seribu.x,
          pierY - 0.13,
          pier.z - seribu.z,
        ),
      );
      const player = world.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(2.7, pierY + 0.83, -2)
          .lockRotations()
          .setCanSleep(false)
          .setCcdEnabled(true),
      );
      world.createCollider(R.ColliderDesc.capsule(0.45, 0.38), player);
      function go(x, z, y, jump = false) {
        for (let j = 0; j < 2 * hz; j++) {
          const p = player.translation();
          const d = Math.hypot(p.x - x, p.z - z);
          if (d < 0.06 && Math.abs(p.y - y - 0.83) < 0.04 && Math.abs(player.linvel().y) < 0.1)
            return;
          const v = Math.min(WALK_SPEED / Math.max(d, 0.001), hz);
          player.setLinvel(
            {
              x: (x - p.x) * v,
              y: j === 0 && jump ? JUMP_SPEED : player.linvel().y,
              z: (z - p.z) * v,
            },
            true,
          );
          world.step();
        }
        assert.fail("blocked before " + [x, y, z] + " at " + JSON.stringify(player.translation()));
      }
      go(1.08, -2, 0.48);
      go(1.08, 1.63, 0.48);
      go(-1.08, 1.63, 0.48);
      go(-1.08, -2, 0.48);
      go(0, -2, 0.48);
      go(0, -4.1, 1.055, true);
      go(0, -2, 0.48);
      go(0.6, -2, 0.48);
      go(2.8, -2, pierY, true);
    },
  );
}
