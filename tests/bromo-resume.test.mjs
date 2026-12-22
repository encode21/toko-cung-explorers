import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";
import { create } from "zustand";
import * as model from "../src/game/bromo/model.ts";

function load(path, modules) {
  const source = readFileSync(new URL("../src/" + path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  });
  const exports = {};
  vm.runInNewContext(outputText, { exports, require: (id) => modules[id], Error, performance });
  return exports;
}

test("a walking save needs real terrain, valid coordinates and a safe landing", () => {
  assert.equal(model.walkingCheckpoint(model.post), null);
  model.setHeightData(
    readFileSync(new URL("../public/assets/bromo/height.bin", import.meta.url)).buffer,
  );
  const standing = (x, z) => [x, model.elevation(x, z) + 0.83, z];
  for (const pos of [model.post, standing(-4196, -6990), standing(-4953.5, -6353)]) {
    const [x, y, z] = pos;
    assert.deepEqual(model.walkingCheckpoint([x, y + 0.1, z]), pos);
    assert.equal(model.walkingCheckpoint([x, y + 3, z]), null);
  }
  for (const p of [
    standing(-5420, -5460),
    standing(-5586, -9643),
    [0, 1, 12],
    null,
    [NaN, 700, -6000],
  ]) {
    assert.equal(model.walkingCheckpoint(p), null);
  }
});

test("every checkpoint is safe ground where a Raptor can also be called", () => {
  for (const [id, [, ...p]] of Object.entries(model.checkpoints)) {
    assert(model.walkingCheckpoint(p), id);
    assert(model.drivable(p[0], p[2], { model: "cung-raptor", personal: true }), id);
  }
});

function channelFixture(terrain) {
  const calls = [];
  const placements = [];
  const lease = {
    channel: "CHANNEL-01",
    playerId: "rider",
    connectionId: "tab",
    expiresAt: "2099-01-01T00:00:00Z",
    realtimeToken: "test",
    resume: { scene: "bromo", checkpoint: true, position: model.post },
  };
  const store = load("net/channel-store.ts", {
    zustand: { create },
    "@/lib/id": { createId: () => "tab" },
    "@/services/world/client": {
      worldRequest: async (op, data) => {
        calls.push({ op, ...data });
        return lease;
      },
    },
    "./realtime": {
      realtime: { removeAllChannels: async () => {} },
      setRealtimeToken: async () => {},
    },
    "./net-store": { useNet: create(() => ({ setRoom() {} })) },
    "@/game/bromo/model": { loadBromo: terrain },
    "@/game/player/resume": { applyResume: (current) => placements.push(current) },
  });
  return { ...store, calls, placements, lease };
}

test("only an explicit join restores a Bromo visit, never a lease renewal", async () => {
  let loads = 0;
  const s = channelFixture(async () => {
    loads++;
  });
  await s.joinChannel("CHANNEL-01");
  assert.equal(s.calls[0].resumeBromo, true);
  assert.equal(s.placements[0], s.lease);
  assert.equal(await s.renewChannel(), true);
  assert.equal(s.calls[1].resumeBromo, undefined);
  assert.equal(loads, 1);
  assert.equal(s.placements.length, 1);
});

test("leaving during terrain load cannot restore the previous player's location", async () => {
  const ready = Promise.withResolvers(),
    loading = Promise.withResolvers();
  const s = channelFixture(() => {
    loading.resolve();
    return ready.promise;
  });
  const joined = s.joinChannel("CHANNEL-01");
  await loading.promise;
  assert.equal(s.useChannels.getState().lease, null);
  s.clearChannels();
  ready.resolve();
  await joined;
  assert.equal(s.useChannels.getState().lease, null);
  assert.equal(s.placements.length, 0);
});

test("returning from Jemplang needs a confirmed server exit in the current room", async () => {
  const room = "CHANNEL-01",
    connectionId = "tab";
  const useGame = create(() => ({ playerPos: model.post, pendingTeleport: null }));
  const useChannels = create(() => ({ lease: { channel: room } }));
  let left = false,
    requests = 0;
  const { leaveBromo } = load("game/bromo/actions.ts", {
    "./model": model,
    "@/game/world/layout": { SPAWN: [0, 1.2, 12] },
    "@/state/game-store": { useGame },
    "@/net/channel-store": { useChannels, connectionId },
    "@/game/mobility/store": {
      syncMobilityPosition: async () => ({ channel: room, connectionId }),
    },
    "@/services/world/client": {
      worldRequest: async (op, data) => {
        assert.equal(op, "bromo");
        assert.equal(data.action, "leave");
        requests++;
        return { left };
      },
    },
  });
  await assert.rejects(leaveBromo(room));
  assert.equal(useGame.getState().pendingTeleport, null);
  left = true;
  useGame.setState({ playerPos: [-4196, 627, -6990] });
  await assert.rejects(leaveBromo(room));
  assert.equal(requests, 1);
  useGame.setState({ playerPos: model.post });
  const pending = leaveBromo(room);
  useChannels.setState({ lease: null });
  await pending;
  assert.equal(useGame.getState().pendingTeleport, null);
  useChannels.setState({ lease: { channel: room } });
  await leaveBromo(room);
  assert.deepEqual([...useGame.getState().pendingTeleport], [0, 1.2, 12]);
});

test("mobility only marks a safe, available, grounded walking sample", async () => {
  model.setHeightData(
    readFileSync(new URL("../public/assets/bromo/height.bin", import.meta.url)).buffer,
  );
  const useGame = create(() => ({ playerPos: model.post, playerGrounded: true }));
  const useBromoTrip = create(() => ({ horse: false }));
  const idle = create(() => ({ session: {} }));
  const requests = [];
  const { mobilityCommand, useMobility } = load("game/mobility/store.ts", {
    zustand: { create },
    "../bromo/model": model,
    "../bromo/trip": { useBromoTrip },
    "../social/community": { useCommunity: idle },
    "../vehicles/workshop": { useWorkshop: idle },
    "../mandalika/racing": { watching: () => false },
    "../social/community": { useCommunity: idle },
    "./model": { activePair: (pairs) => pairs[0] },
    "@/game/vehicles/model": { vehicleFor: (vehicles) => vehicles[0] },
    "@/game/vehicles/runtime": { vehicleHeartbeat: () => undefined },
    "../vehicles/damage": { pendingImpact: () => undefined, syncDamage() {} },
    "../vehicles/definitions": { RIDE_MODELS: [] },
    "@/state/game-store": { useGame },
    "@/game/mountain/store": { useMountain: idle },
    "@/game/minigames/store": { miniParticipant: () => false },
    "@/game/venues/layout": { siteAt: () => null },
    "@/game/club/store": { useClub: idle },
    "@/game/gang/store": { localGangId: () => null },
    "@/game/warung/store": { useWarung: idle },
    "@/game/missions/store": { useMissions: idle },
    "@/game/fishing/store": { useFishing: idle },
    "@/game/dungeon/store": { useDungeon: idle },
    "@/game/editor/store": { useWorldEditor: idle },
    "@/net/channel-store": {
      connectionId: "tab",
      useChannels: create(() => ({ playing: true, lease: { channel: "CHANNEL-01" } })),
    },
    "@/net/net-store": { useNet: create(() => ({ connected: true })) },
    "@/services/world/client": {
      worldRequest: async (op, data) => {
        requests.push(data);
        return { vehicles: [] };
      },
    },
  });
  async function poll(expected, extra) {
    await mobilityCommand("read", extra);
    assert.equal(useMobility.getState().error, "");
    const body = requests.shift();
    assert.equal(body.bromoGrounded, expected);
    assert.equal(body.workshopVehicleId, undefined);
    assert.equal(body.position, useGame.getState().playerPos);
  }
  await poll(true);
  await poll(undefined, { available: false });
  useGame.setState({ playerGrounded: false });
  await poll();
  useGame.setState({ playerGrounded: true, pendingTeleport: model.post });
  await poll();
  useGame.setState({ pendingTeleport: null });
  useBromoTrip.setState({ horse: true });
  await poll();
  useBromoTrip.setState({ horse: false });
  useMobility.setState({ flying: true });
  await poll();
  useMobility.setState({ flying: false, vehicles: [{}] });
  await poll();
  useMobility.setState({ carries: [{}] });
  await poll();
  useMobility.setState({ carries: [] });
  await poll(true);
});

test("landing at a checkpoint keeps clear of tour jeeps and motorway traffic", async () => {
  const { besideRoad, recoverOnRoad } = await import("../src/game/bromo/offroad.ts");
  const { convoyAt, LOOP } = await import("../src/game/bromo/convoy.ts");
  const { tollCarAt, TOLL_LOOP } = await import("../src/game/bromo/toll-cars.ts");
  const traffic = [];
  for (let u = 0; u < LOOP; u++) traffic.push(convoyAt(u));
  for (let t = 0; t < TOLL_LOOP; t += 0.05) traffic.push(tollCarAt(t, false), tollCarAt(t, true));
  const gap = (x, z) =>
    traffic.reduce((d, p) => Math.min(d, Math.hypot(p.x - x, p.z - z)), Infinity);
  for (const [id, [, ...p]] of Object.entries(model.checkpoints)) {
    const safe = besideRoad(p);
    assert(model.walkingCheckpoint(safe), id);
    // More than half a jeep and a person; the mountain road to Jemplang has room for more.
    const room = p[2] < 2300 && p[2] > -1740 && p[0] < -8000 ? 3 : 1.6;
    assert(gap(safe[0], safe[2]) > room, `${id} ${gap(safe[0], safe[2])}`);
    assert(Math.hypot(safe[0] - p[0], safe[2] - p[2]) < 16, id);
  }
  const raptor = { model: "cung-raptor", personal: true };
  for (const path of [model.routes.sand, model.routes.summit])
    for (let i = 90; i < path.length - 90; i += 120) {
      const [x, z] = path[i];
      const car = recoverOnRoad({ x, z, y: 0, yaw: 0, speed: 0 }, raptor, () => true);
      assert(model.drivable(car.x, car.z, raptor));
      assert(gap(car.x, car.z) > 2.6, `car ${i} ${gap(car.x, car.z)}`);
    }
});
