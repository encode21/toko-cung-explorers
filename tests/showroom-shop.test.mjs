import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { create } from "zustand";
import {
  isShowroomRoom,
  onMotorStairs,
  motorFloorAt,
  MOTOR_FLOORS,
  SHOWROOM_ROOM,
  SHOWROOM_ROOM_SPAWN,
} from "../src/game/showroom/layout.ts";
import { MOTOR_GALLERIES, SHOWROOM_EXHIBITS } from "../src/game/showroom/models.ts";
import { SHOWROOM_GEAR_ANCHOR } from "../src/game/showroom/gear-display.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";
import { isMotorcycle } from "../src/game/vehicles/motorcycles.ts";

const source = readFileSync(new URL("../src/game/showroom/shop.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source.replace(/^import [\s\S]*?;$/gm, ""), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;

function setup(overrides = {}) {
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
    onMotorStairs,
    SHOWROOM_ROOM,
    motorFloorAt,
    MOTOR_FLOORS,
    MOTOR_GALLERIES,
    SHOWROOM_EXHIBITS,
    SHOWROOM_GEAR_ANCHOR,
    VEHICLE_DEFINITIONS,
    isMotorcycle,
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
    ...overrides,
  });
  return { ...exports, useGame, snapshot, sheet: () => sheet, requests: () => requests };
}

test("opening the showroom waits for an older poll and registers the new location", async () => {
  const s = setup();
  assert.equal(await s.loadShowroomCatalog(), s.snapshot);
  assert.equal(s.requests(), 1);
});

test("the register rings once after the server confirms the exact car in either catalog", async () => {
  for (const [kind, itemId] of [
    ["showroom", "cung-raptor"],
    ["showroom", "cung-nsx"],
    ["showroom", "cung-eclipse-gsx"],
    ["showroom", "cung-rx7"],
    ["showroom", "cung-taycan"],
    ["showroom", "cung-mini"],
    ["car", "kancil"],
  ]) {
    let rings = 0;
    const payment = Promise.withResolvers();
    const shop = setup({
      garasiCommand: () => payment.promise,
      warungCommand: async () => {},
      playCashRegister: () => rings++,
    });
    const purchase = shop.purchaseShowroomItem(kind, itemId, "request");
    assert.equal(rings, 0);
    payment.resolve({ garasi: { owned: [{ kind, itemId }] } });
    assert.equal(await purchase, true);
    assert.equal(rings, 1);
  }
});

test("failed orders, unrelated ownership, gear and motorcycles stay silent", async () => {
  const shop = setup({
    garasiCommand: async (_, { itemId }) =>
      itemId === "missing"
        ? undefined
        : {
            garasi: {
              owned: [
                { kind: "showroom", itemId: "cung-eclipse" },
                { kind: "helmet", itemId: "red" },
              ],
            },
          },
    warungCommand: async () => {},
    playCashRegister: () => assert.fail("unexpected register sound"),
  });
  assert.equal(await shop.purchaseShowroomItem("car", "missing", "a"), false);
  assert.equal(await shop.purchaseShowroomItem("showroom", "cung-raptor", "b"), false);
  assert.equal(await shop.purchaseShowroomItem("showroom", "cung-eclipse", "c"), true);
  assert.equal(await shop.purchaseShowroomItem("helmet", "red", "d"), true);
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
  const car = SHOWROOM_EXHIBITS.find((v) => v.id === "cung-taycan");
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
  for (const { id, x, z, model, floor } of SHOWROOM_EXHIBITS) {
    const y = MOTOR_FLOORS[floor].y;
    s.useGame.setState({ playerPos: [ox + x, y + 0.83, oz + z + 2] });
    const actions = s.showroomVehicleContextActions();
    assert.equal(actions.length, 1, id);
    const [cart] = actions;
    assert.equal(cart.id, `showroom:vehicle:${id}`);
    assert.notEqual(cart.shortcut, false);
    assert.deepEqual(
      [...cart.anchor()],
      [ox + x, y + VEHICLE_DEFINITIONS[model].size[1] + 0.85, oz + z],
    );
    cart.execute();
    assert.equal(s.sheet(), "showroom");
    assert.equal(s.useShowroomShop.getState().selected, id);
  }
});

test("no vehicle shortcut at reserved bays or from another floor", () => {
  const s = setup();
  for (const floor of [1, 2]) {
    const y = MOTOR_FLOORS[floor].y + 0.83;
    for (const { x, z } of MOTOR_GALLERIES[floor].reserves) {
      s.useGame.setState({ playerPos: [ox + x, y, oz + z] });
      assert.equal(s.showroomVehicleContextActions().length, 0);
    }
    s.openShowroomCatalog();
    const selected = s.useShowroomShop.getState().selected;
    assert.equal(SHOWROOM_EXHIBITS.find((v) => v.id === selected).floor, floor);
  }
  const [gx, , gz] = SHOWROOM_GEAR_ANCHOR;
  s.useGame.setState({ playerPos: [gx, MOTOR_FLOORS[2].y + 0.83, gz] });
  assert.equal(s.showroomVehicleContextActions().length, 0);
  s.useGame.setState({ playerPos: [ox - 5.15, 3.5, oz + 2.25] });
  assert.equal(s.showroomVehicleContextActions().length, 0);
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
