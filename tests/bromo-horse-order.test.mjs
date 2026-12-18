import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";
import { create } from "zustand";
import * as model from "../src/game/bromo/model.ts";
import * as places from "../src/game/bromo/places.ts";
import * as horse from "../src/game/bromo/horse.ts";
import { useBromoTrip } from "../src/game/bromo/trip.ts";

model.setHeightData(
  readFileSync(new URL("../public/assets/bromo/height.bin", import.meta.url)).buffer,
);
const { horseKeeper, horseStall } = places;
const compiled = ts.transpileModule(
  readFileSync(new URL("../src/game/bromo/actions.ts", import.meta.url), "utf8"),
  { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } },
).outputText;

// Run the real interaction, trip store and ride startup with an isolated payment transport.
function setup(sync = async () => ({ channel: "CHANNEL-1" })) {
  useBromoTrip.setState(useBromoTrip.getInitialState(), true);
  const requests = [];
  const payment = Promise.withResolvers();
  const game = { setToast() {} };
  const wallet = create(() => ({ data: { warung: { cash: 70000 }, savings: 0 } }));
  const modules = {
    "./model": model,
    "./places": places,
    "./horse": horse,
    "./trip": { useBromoTrip },
    "@/game/warung/store": { useWarung: wallet },
    "@/game/audio/sfx": { playWarungSfx() {} },
    "@/game/mobility/store": { syncMobilityPosition: sync },
    "@/state/game-store": { useGame: { getState: () => game } },
    "@/net/channel-store": {
      connectionId: "rider",
      useChannels: { getState: () => ({ lease: { channel: "CHANNEL-1" } }) },
    },
    "@/services/world/client": {
      worldRequest(op, data) {
        requests.push({ op, ...data });
        return payment.promise;
      },
    },
  };
  const actions = {};
  vm.runInNewContext(compiled, { exports: actions, Error, require: (name) => modules[name] });
  const stand = ({ x, z }) => {
    game.playerPos = [x, model.elevation(x, z) + 0.83, z];
    return actions.bromoContextActions();
  };
  return { ...actions, stand, requests, payment, wallet, game };
}

test("the sign, guide and boarding spot offer the same ride, with no debit for declining", async () => {
  const s = setup();
  for (const point of [horseKeeper, { x: -4960, z: -6357 }, horseStall]) {
    const actions = s.stand(point);
    const hand = actions.find((a) => a.id === "bromo:kuda");
    const talk = actions.find((a) => a.id === "bromo:" + horseKeeper.id);
    assert.equal(hand.label, "Naik kuda");
    assert.equal(hand.anchor, undefined);
    assert.equal(talk.anchor()[0], horseKeeper.x);
    for (const action of [hand, talk]) {
      action.execute();
      assert.equal(useBromoTrip.getState().panel, "horse");
      s.declineHorse();
      assert.equal(useBromoTrip.getState().panel, null);
    }
  }
  await s.order(horseStall); // a stale click after declining
  assert.equal(s.requests.length, 0);
  assert.equal(useBromoTrip.getState().horse, false);
  assert.equal(s.stand({ x: horseStall.x - 8.1, z: horseStall.z }).length, 0);
});

test("double tapping charges once and starts the film only after the server confirms", async () => {
  const s = setup();
  s.stand(horseKeeper)
    .find((a) => a.anchor)
    .execute();
  horse.horseRide.t = 42;
  const pending = s.order(horseStall);
  await s.order(horseStall);
  s.declineHorse();
  assert.equal(useBromoTrip.getState().panel, "horse");
  assert.equal(useBromoTrip.getState().horse, false);
  assert.equal(s.wallet.getState().data.warung.cash, 70000);
  assert.deepEqual(s.requests, [
    {
      op: "bromo",
      action: "order",
      room: "CHANNEL-1",
      connectionId: "rider",
      stall: "kuda",
      amount: 50000,
    },
  ]);
  s.payment.resolve({ cash: 20000, savings: 0 });
  await pending;
  assert.equal(s.wallet.getState().data.warung.cash, 20000);
  assert.equal(useBromoTrip.getState().panel, null);
  assert.equal(useBromoTrip.getState().horse, true);
  assert.equal(horse.horseRide.t, 0);
  assert.deepEqual(horse.horseRide.pony, horse.rideAt(0));
  assert.equal(s.stand(horseKeeper).length, 0);
  await s.order(horseStall);
  assert.equal(s.requests.length, 1);
});

test("a stale position or rejected fare never starts the ride", async () => {
  const stale = setup(async () => null);
  stale.stand(horseKeeper)[0].execute();
  await stale.order(horseStall);
  assert.equal(stale.requests.length, 0);
  assert.equal(useBromoTrip.getState().horse, false);

  const s = setup();
  s.stand(horseKeeper)[0].execute();
  const pending = s.order(horseStall);
  s.payment.reject(new Error("Kas tidak cukup."));
  await pending;
  const state = useBromoTrip.getState();
  assert.equal(state.horse, false);
  assert.equal(state.ordering, false);
  assert.equal(state.panel, "horse");
  assert.equal(state.horseError, "Kas tidak cukup.");
  assert.equal(s.wallet.getState().data.warung.cash, 70000);
});
