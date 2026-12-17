import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { create } from "zustand";
import { isShowroomRoom, SHOWROOM_ROOM, SHOWROOM_ROOM_SPAWN } from "../src/game/showroom/layout.ts";
import { SHOWROOM_EXHIBITS } from "../src/game/showroom/models.ts";
import { SHOWROOM_GEAR_ANCHOR } from "../src/game/showroom/gear-display.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";

const source = readFileSync(new URL("../src/game/showroom/shop.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source.replace(/^import [\s\S]*?;$/gm, ""), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;

function setup() {
  const useGame = create(() => ({ playerPos: [350, 0.83, 355], pendingTeleport: null }));
  let sheet = null;
  let registered = [0, 0.83, 0],
    polls = 0,
    requests = 0;
  const snapshot = { catalog: { showroom: [{ id: "cung-eclipse", price: 1200000 }] } };
  const exports = {};
  vm.runInNewContext(compiled, {
    exports,
    create,
    isShowroomRoom,
    SHOWROOM_ROOM,
    SHOWROOM_EXHIBITS,
    SHOWROOM_GEAR_ANCHOR,
    VEHICLE_DEFINITIONS,
    useHud: { getState: () => ({ setSheet: (next) => (sheet = next) }) },
    useGame,
    connectionId: "me",
    useChannels: { getState: () => ({ playing: true, lease: { channel: "CHANNEL-01" } }) },
    useTravelScene: { getState: () => ({ mounted: { art: "showroom" } }) },
    mobilityCommand: async () => {
      // First await finishes a poll that was sent before entering the showroom.
      if (++polls > 1) registered = useGame.getState().playerPos;
    },
    garasiCommand: async (action, location) => {
      requests++;
      assert.equal(action, "showroom-read");
      assert.equal(location.room, "CHANNEL-01");
      assert.equal(location.connectionId, "me");
      assert(
        isShowroomRoom(registered[0], registered[2]),
        "server must receive the landed position first",
      );
      return snapshot;
    },
  });
  return { ...exports, useGame, snapshot, sheet: () => sheet, requests: () => requests };
}

test("opening the showroom waits for an older poll and registers the new location", async () => {
  const s = setup();
  assert.equal(await s.loadShowroomCatalog(), s.snapshot);
  assert.equal(s.requests(), 1);
});

test("leaving or teleporting out of the showroom does not ask for its catalog", async () => {
  const s = setup();
  s.useGame.setState({ playerPos: [0, 0.83, 0] });
  assert.equal(await s.loadShowroomCatalog(), undefined);
  s.useGame.setState({ playerPos: [350, 0.83, 355], pendingTeleport: [0, 0.83, 0] });
  assert.equal(await s.loadShowroomCatalog(), undefined);
  assert.equal(s.requests(), 0);
});

const [ox, oy, oz] = SHOWROOM_ROOM.origin;

test("vehicle carts appear only in reach and disappear on departure or teleport", () => {
  const s = setup();
  const car = SHOWROOM_EXHIBITS.find((v) => v.id === "cung-velocity");
  const near = [ox + car.x, oy + 0.83, oz + car.z + 4.2];
  const far = [ox + car.x, oy + 0.83, oz + car.z + 4.4];
  for (const playerPos of [SHOWROOM_ROOM_SPAWN, [ox, oy + 0.83, oz], far]) {
    s.useGame.setState({ playerPos });
    assert.equal(s.showroomVehicleContextActions().length, 0);
  }
  s.useGame.setState({ playerPos: near });
  assert.equal(s.showroomVehicleContextActions().length, 1);
  s.useGame.setState({ playerPos: far });
  assert.equal(s.showroomVehicleContextActions().length, 0);
  s.useGame.setState({ playerPos: near, pendingTeleport: [0, 0.83, 0] });
  assert.equal(s.showroomVehicleContextActions().length, 0);
});

test("only the nearest vehicle gets a cart and shortcut, even on shared bike stands", () => {
  const s = setup();
  for (const { id, x, z, model } of SHOWROOM_EXHIBITS) {
    s.useGame.setState({ playerPos: [ox + x, oy + 0.83, oz + z + 2] });
    const actions = s.showroomVehicleContextActions();
    assert.equal(actions.length, 1, id);
    const [cart] = actions;
    assert.equal(cart.id, `showroom:vehicle:${id}`);
    assert.notEqual(cart.shortcut, false);
    assert.deepEqual(
      [...cart.anchor()],
      [ox + x, oy + VEHICLE_DEFINITIONS[model].size[1] + 0.85, oz + z],
    );
    cart.execute();
    assert.equal(s.sheet(), "showroom");
    assert.equal(s.useShowroomShop.getState().selected, id);
  }
});

test("the gear cabinet keeps its own nearby action", () => {
  const s = setup();
  const [x, , z] = SHOWROOM_GEAR_ANCHOR;
  s.useGame.setState({ playerPos: [x, oy + 0.83, z] });
  const actions = s.showroomVehicleContextActions();
  assert.equal(actions.length, 1);
  assert.equal(actions[0].id, "showroom:gear");
  actions[0].execute();
  assert.equal(s.sheet(), "showroom-gear");
});
