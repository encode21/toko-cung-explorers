import { lrtRiderPose, parseLrtRider } from "../src/game/world/lrt-riders.ts";
import { FLIGHT_ANIMATIONS, isFlightAnimation } from "../src/game/avatar/flight-clips.ts";
import { activePair, passengerPose } from "../src/game/mobility/model.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";
import * as THREE from "three";
import * as meals from "../src/game/avatar/meal.ts";
import { isBromoSeat } from "../src/game/bromo/places.ts";
import { AVATAR_ANIMATIONS } from "../src/game/avatar/avatar-source.ts";
import { SWIM_ANIMATIONS, isSwimAnimation } from "../src/game/avatar/swim-clips.ts";
import { JUMP_ANIMATIONS, isJumpAnimation } from "../src/game/avatar/jump-clips.ts";
import { isChatEmoteAnimation } from "../src/game/social/chat-emotes.ts";
import * as renderPose from "../src/game/mobility/render-pose.ts";
import { isRideAnimation } from "../src/game/avatar/ride-clips.ts";

// Execute the production frame callbacks. Only hooks, external state and transport are controlled.
const source = await readFile(
  new URL("../src/game/net/RemotePlayers.tsx", import.meta.url),
  "utf8",
);
const compiled = ts.transpileModule(source + "\nexport { MotionClip, riderRigReady };", {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
    jsx: ts.JsxEmit.ReactJSX,
  },
}).outputText;
function harness() {
  const frames = [],
    sent = [],
    remoteStates = new Map();
  let localAnim,
    socialAnim,
    parcel = false,
    rod = null,
    trophy = null;
  const mobility = { carries: [] };
  const net = { name: "Local", roster: [] };
  const jsx = (type, props) => ({ type, props });
  const modules = {
    react: { useRef: (current) => ({ current }), useCallback: (fn) => fn },
    three: THREE,
    "@react-three/fiber": { useFrame: (callback) => frames.push(callback) },
    "@/net/net-store": { useNet: (select) => select(net) },
    "@/net/local-pose": {
      getLocalNetAnim: () => localAnim,
      getLocalParcel: () => parcel,
      getLocalRod: () => rod,
      getLocalTrophy: () => trophy,
    },
    "@/game/photo/photo-store": { localSelfie: () => null },
    "@/game/mountain/store": { useMountain: { getState: () => ({ flight: null }) } },
    "@/game/mountain/network-gear": {
      localMountainGear: () => ({ mountainOutfit: null, summitBoard: false }),
    },
    "@/game/gang/store": { localGangId: () => null },
    "@/net/useWorldChannel": {
      playerId: "local",
      refreshWorldPresence: () => {},
      remoteStates,
      getActiveChannel: () => ({
        send: (event) => {
          sent.push(event);
          return Promise.resolve();
        },
      }),
    },
    "@/state/game-store": {
      useGame: { getState: () => ({ playerPos: [4, 0.83, 2], playerYaw: 0 }) },
    },
    "@/game/mobility/store": { useMobility: { getState: () => mobility } },
    "@/game/mobility/model": { activePair, passengerPose },
    "@/game/world/bus-service": { busNow: () => 0 },
    "@/game/world/lrt-ride": { localLrtRider: () => null },
    "@/game/world/lrt-riders": { lrtRiderPose, parseLrtRider },
    "@/game/mobility/render-pose": renderPose,
    "@/game/missions/truck-state": { useTruckRoom: { getState: () => ({ mission: null }) } },
    "@/game/vehicles/model": { vehicleFor: () => undefined },
    "@/game/avatar/ride-clips": { isRideAnimation },
    "@/game/club/store": {
      useClub: Object.assign((select) => select({ data: null }), {
        getState: () => ({ inside: false, outdoor: true }),
      }),
    },
    "@/game/avatar/meal": meals,
    "@/game/bromo/places": { isBromoSeat, BROMO_SEATS: [] },
    "@/game/world/street-props": { BENCH_SEATS: [] },
    "@/game/mountain/seats": { MOUNTAIN_SEATS: [] },
    "@/game/seribu/seats": { SERIBU_SEATS: [] },
    "@/game/home/interaction-layout": { homeInteractions: () => ({ seats: [] }) },
    "@/game/home/design-store": { useHomeDesign: { getState: () => ({}) } },
    "@/game/touring/launch": { isLaunchSeat: () => false },
    "@/game/club/venue-layout": { isClubSeat: () => false },
    "@/game/avatar/avatar-source": { AVATAR_ANIMATIONS },
    "@/game/avatar/flight-clips": { FLIGHT_ANIMATIONS, isFlightAnimation },
    "@/game/avatar/swim-clips": { SWIM_ANIMATIONS, isSwimAnimation },
    "@/game/avatar/jump-clips": { JUMP_ANIMATIONS, isJumpAnimation },
    "@/game/social/chat-emotes": { isChatEmoteAnimation },
    "@/game/social/fight": { kickedDown: () => undefined },
    "@/game/social/social-actions": { peekRemoteSocialAnim: () => socialAnim },
  };
  const exports = {};
  new Function("require", "exports", compiled)(
    (name) =>
      name.endsWith("jsx-runtime")
        ? { jsx, jsxs: jsx, Fragment: "fragment" }
        : (modules[name] ?? {}),
    exports,
  );
  return {
    exports,
    frames,
    sent,
    remoteStates,
    mobility,
    setAnim: (anim) => {
      localAnim = anim;
    },
    setParcel: (value) => {
      parcel = value;
    },
    setFishing: (nextRod, nextFish = null) => {
      rod = nextRod;
      trophy = nextFish;
    },
    setSocial: (anim) => {
      socialAnim = anim;
    },
  };
}

test("mobile riders load one rig per frame before draw range without churn at its edge", () => {
  const { riderRigReady } = harness().exports;
  const lastLoad = { current: -1 };
  const at = (distance) => ({ x: 4, z: 2 + distance });
  assert.equal(riderRigReady(undefined, false, 1, lastLoad), false);
  assert.equal(riderRigReady(at(200), false, 1, lastLoad), false);
  assert.equal(riderRigReady(at(75), false, 1, lastLoad), true);
  assert.equal(riderRigReady(at(10), false, 1, lastLoad), false);
  assert.equal(riderRigReady(at(10), false, 2, lastLoad), true);
  assert.equal(riderRigReady(at(81), true, 2, lastLoad), true);
  assert.equal(riderRigReady(at(110), true, 3, lastLoad), false);
  assert.equal(riderRigReady(at(81), false, 4, lastLoad), false);
});

test("production remote broadcast sends all four jump phase edges before its normal 8Hz tick", () => {
  const h = harness();
  h.exports.RemotePlayers();
  const frame = h.frames[0];
  let elapsedTime = 0;
  const tick = () => {
    elapsedTime += 1 / 60;
    frame({ scene: new THREE.Scene(), clock: { elapsedTime } }, 1 / 60);
  };
  for (const phase of JUMP_ANIMATIONS) {
    const before = h.sent.length;
    h.setAnim(phase);
    tick();
    assert.equal(h.sent.length, before + 1, `${phase} is sent on its first render frame`);
    assert.equal(h.sent.at(-1).payload.anim, phase);
    assert.equal(h.sent.at(-1).event, "state", "existing state transport is reused");
    tick();
    assert.equal(h.sent.length, before + 1, "unchanged phase remains throttled");
  }
  assert.deepEqual(
    h.sent.map((event) => event.payload.anim),
    [...JUMP_ANIMATIONS],
  );
  h.setAnim(undefined);
  tick();
  assert.equal(h.sent.at(-1).payload.anim, undefined, "locomotion return is immediate too");
});

test("production remote consumer recognizes jump phases, overrides stale wave and preserves only horizontal gait", () => {
  const h = harness();
  const speedRef = { current: 0 },
    animRef = { current: undefined };
  const remote = new THREE.Group();
  h.exports.MotionClip({
    id: "remote",
    target: { current: remote },
    speedRef,
    animRef,
    thrownAt: {},
    seat: {},
  });
  const frame = h.frames[0];
  const tick = (phase, dx, dy) => {
    h.remoteStates.set("remote", { anim: phase });
    remote.position.x += dx;
    remote.position.y += dy;
    frame({}, 1 / 60);
  };
  tick(undefined, 0, 0);
  h.setSocial("Wave");
  for (const phase of JUMP_ANIMATIONS) {
    tick(phase, 4.2 / 60, 0.07);
    assert.equal(animRef.current, phase, `${phase} accepted over old social pose`);
    assert(speedRef.current > 0, "moving jump keeps locomotion cadence ready for landing");
  }
  speedRef.current = 0;
  for (let i = 0; i < 10; i++) tick("Jump", 0, 0.07);
  assert.equal(speedRef.current, 0, "vertical-only hop does not invent running speed");
  h.setSocial(undefined);
  tick("JumpLand", 0, 0);
  assert.equal(animRef.current, "JumpLand");
  tick("unknown-pose", 0, 0);
  assert.equal(animRef.current, undefined, "network animation validation remains enforced");
});

test("swim states reuse immediate broadcast and override stale remote social poses", () => {
  const h = harness();
  h.exports.RemotePlayers();
  for (const [i, phase] of SWIM_ANIMATIONS.entries()) {
    h.setAnim(phase);
    h.frames[0]({ scene: new THREE.Scene(), clock: { elapsedTime: (i + 1) / 60 } }, 1 / 60);
    assert.equal(h.sent.at(-1).payload.anim, phase);
  }
  const speedRef = { current: 0 },
    animRef = { current: undefined };
  const remote = new THREE.Group();
  h.exports.MotionClip({
    id: "swimmer",
    target: { current: remote },
    speedRef,
    animRef,
    thrownAt: {},
    seat: {},
  });
  h.setSocial("Wave");
  for (const phase of SWIM_ANIMATIONS) {
    h.remoteStates.set("swimmer", { anim: phase });
    h.frames[1]({}, 1 / 60);
    assert.equal(animRef.current, phase);
  }
});

test("confirmed passengers keep the piggyback pose over stale movement and social animation", () => {
  const h = harness();
  h.mobility.carries.push({ id: "pair", carrier: "local", passenger: "remote", status: "active" });
  const speedRef = { current: 0 },
    animRef = { current: undefined };
  const remote = new THREE.Group();
  h.exports.MotionClip({
    id: "remote",
    target: { current: remote },
    speedRef,
    animRef,
    thrownAt: {},
    seat: {},
  });
  h.remoteStates.set("remote", { anim: "Jump" });
  h.setSocial("Wave");
  h.frames[0]({}, 1 / 60);
  remote.position.x += 1;
  h.frames[0]({}, 1 / 60);
  assert.equal(animRef.current, "Piggyback");
  assert.equal(speedRef.current, 0);
  h.mobility.carries = [];
  h.frames[0]({}, 1 / 60);
  assert.equal(animRef.current, "Jump");
});

test("flight poses reach peers immediately and override stale social emotes", () => {
  const h = harness();
  h.exports.RemotePlayers();
  const speedRef = { current: 0 },
    animRef = { current: undefined };
  const remote = new THREE.Group();
  h.exports.MotionClip({
    id: "gm",
    target: { current: remote },
    speedRef,
    animRef,
    thrownAt: {},
    seat: {},
  });
  h.setSocial("Wave");
  for (const [i, phase] of FLIGHT_ANIMATIONS.entries()) {
    h.setAnim(phase);
    h.frames[0]({ scene: new THREE.Scene(), clock: { elapsedTime: (i + 1) / 60 } }, 1 / 60);
    assert.equal(h.sent.at(-1).payload.anim, phase);
    h.remoteStates.set("gm", { anim: phase });
    h.frames[1]({}, 1 / 60);
    assert.equal(animRef.current, phase);
  }
});

test("remote campers see cooking and the correct dish, including seated bites", () => {
  const h = harness();
  const animRef = { current: undefined };
  const remote = new THREE.Group();
  h.exports.MotionClip({
    id: "cook",
    target: { current: remote },
    speedRef: { current: 0 },
    thrownAt: {},
    seat: {},
    animRef,
  });
  for (const anim of ["PickItem", ...meals.FOOD_POSES, "Drink"]) {
    h.remoteStates.set("cook", { anim });
    h.frames[0]({}, 1 / 60);
    assert.equal(animRef.current, anim);
    if (anim === "PickItem") continue;
    h.remoteStates.set("cook", { anim, seatId: "camp-pier-right" });
    h.frames[0]({}, 1 / 60);
    assert.equal(animRef.current, "Sit" + anim);
  }
});

test("rod, fishing phases and repeated fish displays reach spectators even without movement", () => {
  const h = harness();
  h.exports.RemotePlayers();
  const scene = new THREE.Scene();
  let elapsedTime = 0;
  const tick = () => {
    elapsedTime += 1 / 60;
    h.frames[0]({ scene, clock: { elapsedTime } }, 1 / 60);
  };
  for (const mode of ["carry", "cast", "wait", "reel"]) {
    const rod = { rodId: "river", mode };
    h.setAnim(mode === "carry" ? undefined : "CarryBox");
    h.setFishing(rod);
    const count = h.sent.length;
    tick();
    assert.deepEqual(h.sent.at(-1).payload.rod, rod);
    tick();
    assert.equal(h.sent.length, count + 1);
  }
  for (const show of [1, 2, undefined]) {
    const fish = { fishId: "koi", bestCm: 38.7, proof: "test", show };
    h.setFishing(null, fish);
    tick();
    assert.equal(h.sent.at(-1).payload.rod, null);
    assert.deepEqual(h.sent.at(-1).payload.trophy, fish);
  }
  for (const phase of ["JumpAnticipation", "Jump", "JumpFall", "JumpLand", "CarryBox"]) {
    h.setAnim(phase);
    tick();
    assert.equal(h.sent.at(-1).payload.anim, phase);
    assert.equal(h.sent.at(-1).payload.trophy.fishId, "koi");
  }
  h.setFishing(null);
  tick();
  assert.equal(h.sent.at(-1).payload.trophy, null);
});

test("parcel reaches spectators on pickup, jump and release", () => {
  const h = harness();
  h.exports.RemotePlayers();
  const scene = new THREE.Scene();
  let elapsedTime = 0;
  const tick = () => {
    elapsedTime += 1 / 60;
    h.frames[0]({ scene, clock: { elapsedTime } }, 1 / 60);
  };
  h.setParcel(true);
  for (const phase of [
    "CarryBox",
    "JumpAnticipation",
    "Jump",
    "JumpFall",
    "JumpLand",
    "CarryBox",
  ]) {
    h.setAnim(phase);
    tick();
    assert.equal(h.sent.at(-1).payload.parcel, true);
    assert.equal(h.sent.at(-1).payload.anim, phase);
  }
  h.setParcel(false);
  tick();
  assert.equal(h.sent.at(-1).payload.parcel, false);
});
