import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";
import { create } from "zustand";
import * as model from "../src/game/bromo/model.ts";
import * as places from "../src/game/bromo/places.ts";
import * as horse from "../src/game/bromo/horse.ts";
import * as camping from "../src/game/bromo/camping.ts";
import * as meals from "../src/game/avatar/meal.ts";
import { serveMeal, useBromoTrip } from "../src/game/bromo/trip.ts";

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
    "./trip": { useBromoTrip, serveMeal },
    "@/game/avatar/meal": meals,
    "@/game/avatar/social-clips": { DRINK_SECONDS: 3.2 },
    "@/game/social/social-actions": {
      peekLocalSocialAnim: () => game.pose,
      setLocalSocialAnim: (pose) => {
        game.pose = pose;
      },
    },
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
  assert.equal(state.orderError, "Kas tidak cukup.");
  assert.equal(s.wallet.getState().data.warung.cash, 70000);
});

test("the stairs guide and hand both offer the return journey without generic chat or food", async () => {
  const s = setup();
  const { keeper, stall } = places.horseRoutes.find((r) => r.downhill);
  const actions = s.stand(keeper);
  const talk = actions.find((a) => a.id === "bromo:" + keeper.id);
  const hand = actions.find((a) => a.id === "bromo:kuda-turun");
  assert.equal(hand.label, "Turun ke parkiran");
  assert.equal(talk.label, "Bicara");
  assert.equal(talk.anchor()[2], keeper.z);
  assert.equal(
    actions.some((a) => ["Ngobrol", "Lihat menu"].includes(a.label)),
    false,
  );
  hand.execute();
  assert.equal(useBromoTrip.getState().stall, stall);
  s.declineHorse();
  await s.order(stall);
  assert.equal(s.requests.length, 0);

  talk.execute();
  await s.order(horseStall); // a click left over from the other end must never buy an uphill ride
  assert.equal(s.requests.length, 0);
  const pending = s.order(stall);
  await s.order(stall);
  assert.deepEqual(s.requests, [
    {
      op: "bromo",
      action: "order",
      room: "CHANNEL-1",
      connectionId: "rider",
      stall: "kuda-turun",
      amount: 50000,
    },
  ]);
  assert.equal(useBromoTrip.getState().horse, false);
  s.payment.resolve({ cash: 20000, savings: 0 });
  await pending;
  assert.equal(useBromoTrip.getState().portions.length, 0);
  assert.equal(useBromoTrip.getState().horse, true);
  assert.equal(horse.horseRide.downhill, true);
  assert.deepEqual(horse.horseRide.pony, horse.film(0, true).pony);
  assert.equal(s.wallet.getState().data.warung.cash, 20000);
});

test("moving away from the stairs while syncing cancels the downhill fare", async () => {
  const sync = Promise.withResolvers();
  const s = setup(() => sync.promise);
  const { keeper, stall } = places.horseRoutes.find((r) => r.downhill);
  s.stand(keeper)
    .find((a) => a.anchor)
    .execute();
  const pending = s.order(stall);
  s.stand(horseKeeper);
  sync.resolve({ channel: "CHANNEL-1" });
  await pending;
  assert.equal(s.requests.length, 0);
  assert.equal(useBromoTrip.getState().horse, false);
  assert.match(useBromoTrip.getState().orderError, /tangga/);
});

test("the stairs guide and dismount are valid walking saves inside the vehicle exclusion zone", () => {
  const { keeper } = places.horseRoutes.find((r) => r.downhill);
  for (const { x, z } of [keeper, horse.film(horse.RIDE_SECONDS).pony]) {
    assert.equal(model.hazardousGround(x, z), true);
    const position = [x, model.elevation(x, z) + 0.83, z];
    assert.deepEqual(model.walkingCheckpoint(position), position);
  }
  assert.equal(model.walkingCheckpoint([-5420, model.elevation(-5420, -5460) + 0.83, -5460]), null);
});

test("a coffee order stays visible while pending and can be retried after a rejection", async () => {
  const s = setup();
  const stall = places.stalls.find((item) => item.id === "kopi");
  s.stand(stall)
    .find((a) => a.id === "bromo:kopi")
    .execute();
  const pending = s.order(stall);
  await s.order(stall);
  assert.equal(useBromoTrip.getState().panel, "menu");
  assert.equal(useBromoTrip.getState().ordering, true);
  s.payment.reject(new Error("Tabungan tidak cukup."));
  await pending;
  assert.equal(s.requests.length, 1);
  assert.equal(s.requests[0].amount, stall.price);
  assert.equal(useBromoTrip.getState().orderError, "Tabungan tidak cukup.");
  assert.equal(useBromoTrip.getState().ordering, false);
  assert.equal(useBromoTrip.getState().portions.length, 0);
});

test("paid food uses the matching bite while coffee still uses the mug", async () => {
  for (const [id, pose] of [
    ["warung", "EatNoodles"],
    ["savana-bakso", "EatBakso"],
    ["berbisik", "EatCorn"],
    ["kopi", "Drink"],
  ]) {
    const s = setup();
    const stall = places.stalls.find((p) => p.id === id);
    s.stand(stall)
      .find((a) => a.id === "bromo:" + id)
      .execute();
    const pending = s.order(stall);
    assert.equal(useBromoTrip.getState().portions.length, 0);
    s.payment.resolve({ cash: 70000 - stall.price, savings: 0 });
    await pending;
    assert.equal(s.game.pose, pose);
    s.consumeMeal();
    assert.equal(useBromoTrip.getState().portions[0].left, 4, "no double bite");
  }
});

test("four skewers can be eaten at a camp chair and do not replace an earlier order", () => {
  const s = setup();
  serveMeal("Drink", 2);
  serveMeal("EatSatay", 4);
  s.game.sitting = true;
  s.game.sittingBenchId = "camp-1-bed";
  s.consumeMeal();
  assert.equal(s.game.pose, undefined);
  s.game.sittingBenchId = "camp-1-left";
  for (let i = 0; i < 4; i++) {
    s.consumeMeal();
    assert.equal(s.game.pose, "EatSatay");
    s.game.pose = null;
  }
  s.consumeMeal();
  assert.equal(s.game.pose, "Drink");
  assert.equal(useBromoTrip.getState().portions[0].left, 1);
});

test("the cook can eat from the grill prompt only after a successful serve", async () => {
  const s = setup();
  const camp = {
    id: "camp1",
    x: -3600,
    z: -2400,
    yaw: 0,
    occupied: [],
    grill: { cook: "rider", started: 1000, flipped: true },
  };
  const [x, y, z] = camping.campPoint(camp, camping.GRILL.side, camping.GRILL.front);
  s.game.playerPos = [x, y + 0.83, z];
  const state = { camping: { list: [camp] }, error: "" };
  let allowed = false;
  const deps = {
    "@/net/channel-store": { connectionId: "rider" },
    "@/state/game-store": { useGame: { getState: () => s.game } },
    "../avatar/meal": meals,
    "../social/social-actions": { peekLocalSocialAnim: () => s.game.pose },
    "./camping": camping,
    "./actions": s,
    "./trip": { serveMeal, useBromoTrip },
    "../mobility/store": {
      useMobility: { getState: () => state },
      mobilityNow: () => 4000,
      mobilityCommand: async (_, data) => {
        assert.equal(data.camp.step, "serve");
        state.error = allowed ? "" : "Gagal";
        if (allowed) camp.grill = null;
      },
    },
  };
  const actions = {};
  const code = ts.transpileModule(
    readFileSync(new URL("../src/game/bromo/camp-actions.ts", import.meta.url), "utf8"),
    { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } },
  ).outputText;
  vm.runInNewContext(code, { exports: actions, require: (name) => deps[name] });
  const prompt = () => actions.campActions().find((a) => a.id.startsWith("camp-grill:"));
  await prompt().execute();
  assert.equal(useBromoTrip.getState().portions.length, 0);
  allowed = true;
  await prompt().execute();
  assert.equal(prompt().label, "Makan sate");
  assert.equal(prompt().title, "4 tusuk");
  prompt().execute();
  assert.equal(s.game.pose, "EatSatay");
  assert.equal(prompt().title, "3 tusuk");
  assert(prompt().busy);
});
