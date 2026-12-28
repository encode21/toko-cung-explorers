import test from "node:test";
import assert from "node:assert/strict";
import { DECK_Y, SERIBU_SEA, seribuFloorY, shoreDistance, SX } from "../src/game/seribu/model.ts";
import { JET_SKIS, nearSeribuJetSki } from "../src/game/seribu/jet-ski-docks.ts";
import {
  JET_SKI_PIER_Z,
  useJetSki,
  nearbyJetSki,
  boardJetSki,
  requestSkiExit,
  dismountJetSki,
  advanceJetSki,
  resetJetSki,
  remoteJetSki,
} from "../src/game/seribu/jet-ski-ride.ts";

const state = useJetSki.getState;
const pier = (i) => [JET_SKIS[i].x, DECK_Y + 0.86, JET_SKI_PIER_Z];

for (const index of [0, 1]) {
  test("ski " + index + ": board from the correct pier and step back onto dry land", (t) => {
    t.after(resetJetSki);
    const here = pier(index);
    assert.equal(nearbyJetSki(here)?.index, index);
    boardJetSki(index, pier(1 - index));
    boardJetSki(index, [0, 0.83, 10]);
    assert.equal(state().ride, null);
    boardJetSki(index, here);
    const { ride } = state();
    assert.equal(ride.index, index);
    assert.equal(nearbyJetSki(here), undefined);
    requestSkiExit();
    assert.equal(ride.exiting, true);
    assert.deepEqual(dismountJetSki(ride), here);
    assert.equal(state().parked, null);
  });

  test("ski " + index + ": brake with throttle held, swim alongside and reboard at sea", (t) => {
    t.after(resetJetSki);
    boardJetSki(index, pier(index));
    const { ride } = state();
    for (let i = 0; i < 120; i++) advanceJetSki(ride, 1, 0, false, 1 / 60);
    assert.ok(ride.pose.speed > 10);
    for (let i = 0; i < 60; i++) advanceJetSki(ride, 1, 0, true, 1 / 60);
    assert.equal(ride.pose.speed, 0);
    const { x, z } = ride.pose;
    assert.ok(z < JET_SKIS[index].z - 10);
    const exit = dismountJetSki(ride);
    assert.ok(exit[1] < SERIBU_SEA);
    assert.equal(state().ride, null);
    assert.equal(nearbyJetSki(pier(index)), undefined);
    assert.equal(nearbyJetSki(exit)?.index, index);
    assert.ok(nearSeribuJetSki(x, z, state().parked));
    assert.ok(!nearSeribuJetSki(JET_SKIS[index].x, JET_SKIS[index].z, state().parked));
    boardJetSki(index, exit);
    assert.deepEqual(state().ride.pose, ride.pose);
    assert.equal(state().parked, null);
    resetJetSki();
    assert.equal(nearbyJetSki(pier(index))?.index, index);
  });
}
test("a sideways ski excludes casts along its hull, leaving the water beside it free", () => {
  const { x, z } = JET_SKIS[0];
  const parked = { index: 0, x, z: z - 10, yaw: Math.PI / 2 };
  assert.ok(nearSeribuJetSki(x + 1.5, parked.z, parked));
  assert.ok(!nearSeribuJetSki(x, parked.z + 1.5, parked));
});
test("remote ski pose is specific to island riders and their chosen hull", () => {
  const pos = JET_SKIS[0];
  assert.equal(remoteJetSki({ ...pos, anim: "JetSki:0" }), 0);
  assert.equal(remoteJetSki({ ...pos, anim: "JetSki:1" }), 1);
  assert.equal(remoteJetSki({ ...pos, anim: "RideBike" }), null);
  assert.equal(remoteJetSki({ x: 0, z: 0, anim: "JetSki:0" }), null);
  assert.equal(remoteJetSki(), null);
});

test("dismount onto a beach, reboard the parked ski and reverse back to sea", (t) => {
  t.after(resetJetSki);
  boardJetSki(0, pier(0));
  const { ride } = state();
  Object.assign(ride.pose, { x: SX - 25, z: 68, yaw: Math.PI });
  for (let i = 0; i < 5; i++) advanceJetSki(ride, 1, 0, false, 1);
  const exit = dismountJetSki(ride);
  assert.ok(exit[1] >= seribuFloorY(exit[0], exit[2]) + 0.83);
  const { x, z } = state().parked;
  assert.ok(shoreDistance(x, z) < 0);
  boardJetSki(0, exit);
  assert.deepEqual(state().ride.pose, ride.pose);
  advanceJetSki(state().ride, -1, 0, false, 1);
  assert.ok(shoreDistance(x, state().ride.pose.z) > 0);
});
