import test, { afterEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { create } from "zustand";
import { Vector3 } from "three";
import { doorWalkActive, gameUiBlocked, useGameUi } from "../src/state/game-ui-store.ts";
import { WALK_SPEED } from "../src/game/player/movement.ts";
import { BUILTINS, STARTER_LAYOUT, homeAccess } from "../src/game/home/design.ts";
import {
  deviceOn,
  deviceDistance,
  homeDistance,
  homeInteractions,
  nearbyBed,
} from "../src/game/home/interaction-layout.ts";
import { nearbyHomeSeat } from "../src/game/home/seats.ts";
import { createHomeBedMotion } from "../src/game/home/bed-motion.ts";
import * as travel from "../src/ui/hud/travel-loader.ts";
const starter = { ...STARTER_LAYOUT, level: 1, editing: false };
const { x: bedX, z: bedZ } = BUILTINS.find((p) => p.itemId === "bed");
const bedSpot = [bedX, bedZ];
const [wardrobeSpot] = homeAccess(BUILTINS.find((p) => p.itemId === "wardrobe"));
afterEach(() => travel.stopTravelRuntime());
function compiled(file) {
  return ts.transpileModule(
    readFileSync(new URL(file, import.meta.url), "utf8").replace(/^import [\s\S]*?;$/gm, ""),
    { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } },
  ).outputText;
}
function load(file, context) {
  const exports = {};
  vm.runInNewContext(compiled(file), {
    exports,
    useHomeDesign: create(() => starter),
    homeDistance,
    deviceDistance,
    deviceOn,
    nearbyBed,
    homeInteractions,
    ...context,
  });
  return exports;
}
const model = load("../src/game/home/model.ts", {});
const gangModel = load("../src/game/gang/model.ts", {});
const { KIOSK } = load("../src/game/interactions/kiosk.ts", {});

test("home camera still publishes playerPos before it returns", () => {
  const src = readFileSync(new URL("../src/game/player/Player.tsx", import.meta.url), "utf8");
  const sync = src.search(/setPlayerPos\(\s*\[p\.x, p\.y, p\.z\]/);
  const home = src.indexOf("if (isHomeRoom(p.x, p.z))");
  assert.ok(
    sync > 0 && home > sync,
    "sleep and leave read playerPos, which the home view used to skip",
  );
});

test("Rumah is an off-grid private room, apart from city, warung and gang", () => {
  assert.equal(model.isHomeRoom(9000, 3000), true);
  for (const [x, z] of [
    [0, 12],
    [3000, 3000],
    [6000, 3000],
  ])
    assert.equal(model.isHomeRoom(x, z), false);
  const bed = model.homeWorld(bedSpot);
  assert.equal(model.nearHomeSpot(bed, bedSpot), true);
  assert.equal(model.nearHomeSpot(bed, model.HOME_SPOTS.door), false);
});

test("the computer chair and both TV seats resolve to separate poses with clear exits", () => {
  const { seats } = homeInteractions(starter);
  const chair = seats.find((seat) => seat.id === "home-computer-chair");
  const sofa = seats.filter((seat) => seat !== chair);
  for (const seat of seats) {
    const [x, y, z] = seat.position;
    assert.equal(nearbyHomeSeat({ x, y: y + 0.83, z }, seats)?.id, seat.id);
    assert.equal(nearbyHomeSeat({ x, y: y + 4, z }, seats), undefined);
  }
  assert.equal(chair.yaw, -Math.PI / 2);
  assert.ok(
    chair.standPosition[0] > chair.position[0] + 0.8,
    "stand on the aisle side of the desk",
  );
  assert.ok(sofa.every((seat) => seat.id !== chair.id && seat.id.startsWith("home-sofa-")));
  assert.equal(nearbyHomeSeat({ x: 0, y: 0.83, z: 12 }, seats), undefined);
});

function homeStore(enterGang, timers = { setTimeout, clearTimeout }) {
  const useGame = create((set) => ({
    waypoint: "x",
    pendingTeleport: null,
    setToast: (toast) => set({ toast }),
  }));
  const useProlog = create(() => ({ data: null }));
  const useGang = create(() => ({ inside: 3, customize: true, board: true }));
  const useHud = create(() => ({
    sheet: "notes",
    setSheet: (sheet) => useHud.setState({ sheet }),
  }));
  const s = load("../src/game/home/store.ts", {
    create,
    useGame,
    useHud,
    useWarung: { getState: () => ({}) },
    stopDesign: () => {},
    loadHomeDesign: async () => {},
    useGang,
    enterGang: (_warungId, _target, request) => enterGang(useGang, request),
    ...model,
    useProlog,
    ...travel,
    CITY_GANG_GATE: gangModel.CITY_GANG_GATE,
    cityHalteArrival: gangModel.cityHalteArrival,
    ...timers,
  });
  return { ...s, useGame, useGang, useHud, useProlog };
}
test("entering the Rumah leaves the gang scene and teleports to the room", () => {
  const s = homeStore(async () => {});
  s.enterHome();
  assert.equal(s.useHome.getState().inside, true);
  assert.equal(s.useGang.getState().inside, null);
  assert.equal(s.useHud.getState().sheet, null);
  assert.deepEqual(s.useGame.getState().pendingTeleport, model.homeWorld(model.HOME_SPOTS.spawn));
});
test("home entry holds the cover for furniture and ignores superseded layouts", async () => {
  const first = Promise.withResolvers();
  const second = Promise.withResolvers();
  const loads = [first, second];
  const s = homeStore(async () => {}, { loadHomeDesign: () => loads.shift().promise });
  s.enterHome();
  const previous = travel.useLoader.getState().loader.id;
  assert.equal(travel.travelRequestCurrent(previous), true);
  s.enterHome();
  const current = travel.useLoader.getState().loader.id;
  first.resolve();
  await first.promise;
  assert.equal(travel.travelRequestCurrent(current), true);
  second.resolve();
  await second.promise;
  assert.equal(travel.travelRequestPending(), false);
  assert.equal(travel.useLoader.getState().commit, current);
});
test("the window and door prompts follow the expanded walls and yield to Atur", () => {
  const s = homeStore(async () => {});
  const useHomeDesign = create(() => ({ ...starter, level: 5 }));
  const steps = load("../src/game/prolog/pulang/steps.ts", {
    create,
    ...model,
    ...s,
    useHomeDesign,
  });
  s.enterHome();
  s.useProlog.setState({ data: { version: 2, completedAt: null, step: "gang", text: {} } });
  const room = model.homeRoom(5);
  for (const [spot, destination] of [
    ["window", "window"],
    ["door", "exit"],
  ]) {
    const id = "pulang:" + spot;
    const hasPrompt = () => steps.prologHomeActions().some((a) => a.id === id);
    s.useGame.setState({ playerPos: model.homeWorld(model.HOME_SPOTS[spot]) });
    assert.ok(!hasPrompt());
    const [x, y, z] = model.homeWorld(room[spot]);
    s.useGame.setState({ playerPos: [x, y, z] });
    assert.ok(hasPrompt());
    const marker = steps.prologHomeDestination("prolog-home-" + destination);
    assert.deepEqual([...marker.position], [x, 0, z]);
    useHomeDesign.setState({ editing: true });
    assert.ok(!hasPrompt());
    useHomeDesign.setState({ editing: false });
  }
});
test("the home ring takes over from the stick and clears both door jambs on every level", (t) => {
  const s = homeStore(async () => {});
  const useHomeDesign = create(() => starter);
  const useControls = create(() => ({ playerReady: true, consumeJump() {} }));
  let resets = 0;
  const walk = load("../src/game/home/exit-walk.ts", {
    ...model,
    ...s,
    useHomeDesign,
    useGameUi,
    gameUiBlocked,
    useChannels: create(() => ({ playing: true })),
    useControls,
    resetTouchDrive: () => resets++,
  });
  t.after(walk.cancelHomeExitWalk);
  s.useHome.setState({ inside: true });
  s.useHud.getState().setSheet(null);
  s.useGame.setState({ overlay: "none", playerGrounded: true });
  const move = new Vector3();
  for (const level of [1, 2, 3, 4, 5]) {
    useHomeDesign.setState({ level });
    const room = model.homeRoom(level);
    const [x, y, z] = model.homeWorld(room.door);
    const wall = model.HOME_ORIGIN[2] + room.d / 2;
    for (const [dx, dz] of [
      [-0.87, 0],
      [0, -0.87],
      [0.83, 0.17],
    ]) {
      const p = new Vector3(x + dx, y, z + dz);
      s.useGame.setState({ playerPos: p.toArray() });
      const before = resets;
      walk.startHomeExitWalk();
      walk.startHomeExitWalk();
      assert.equal(resets, before + 1, "only one walk per crossing");
      assert.ok(doorWalkActive() && gameUiBlocked());
      for (let frame = 0; frame < 60 && p.z <= wall + 0.35; frame++) {
        move.set(0, 0, 0);
        const speed = walk.homeExitWalkSpeed(p, 1 / 30, move, true);
        assert.ok(speed > 0 && speed <= WALK_SPEED);
        p.addScaledVector(move.normalize(), speed / 30);
        if (p.z >= wall - 0.38) assert.ok(Math.abs(p.x - x) + 0.38 < 1.3 / 2);
      }
      assert.ok(p.z > wall + 0.35, "the avatar crosses the existing exit threshold");
      walk.cancelHomeExitWalk();
      assert.equal(gameUiBlocked(), false);
    }
  }

  for (const [store, blocked, ready] of [
    [s.useProlog, { data: { version: 2, step: "wake" } }, { data: null }],
    [
      s.useGame,
      { pendingTeleport: model.homeWorld(model.HOME_SPOTS.spawn) },
      { pendingTeleport: null },
    ],
    [s.useGame, { playerGrounded: false }, { playerGrounded: true }],
    [s.useHome, { leaving: true }, { leaving: false }],
    [useHomeDesign, { editing: true }, { editing: false }],
    [s.useHud, { sheet: "notes" }, { sheet: null }],
  ]) {
    store.setState(blocked);
    walk.startHomeExitWalk();
    assert.equal(doorWalkActive(), false);
    store.setState(ready);
  }
  walk.startHomeExitWalk();
  assert.equal(walk.homeExitWalkSpeed(move, 3, move, true), 0, "a blocked walk times out");
  assert.equal(gameUiBlocked(), false);
});

test("prolog keeps the door closed until the Keluar rumah step", async () => {
  let trips = 0;
  const s = homeStore(async (gang) => {
    trips++;
    gang.setState({ inside: 1 });
    return true;
  });
  s.enterHome();
  s.useGame.setState({ playerPos: model.homeWorld(model.HOME_SPOTS.door), pendingTeleport: null });
  const steps = load("../src/game/prolog/pulang/steps.ts", { create, ...model, ...s });
  const prolog = { version: 2, completedAt: null, text: { leave_home: "Keluar rumah" } };

  for (const step of ["wake", "window", "box", "phone"]) {
    s.useProlog.setState({ data: { ...prolog, step } });
    assert.equal(model.canLeaveHome(s.useProlog.getState().data), false, step);
    assert.equal(
      steps.prologHomeActions().some(({ id }) => id === "pulang:door"),
      false,
      step,
    );
    await s.leaveHome();
    assert.equal(s.useHome.getState().inside, true, step);
    assert.equal(s.useGame.getState().pendingTeleport, null, step);
  }
  assert.equal(trips, 0);

  for (const step of ["path", "gang"]) {
    s.useProlog.setState({ data: { ...prolog, step } });
    assert.equal(model.canLeaveHome(s.useProlog.getState().data), true, step);
  }
  const door = steps.prologHomeActions().find(({ id }) => id === "pulang:door");
  assert.equal(door.homeDoor, "exit");
  await door.execute();
  assert.equal(s.useHome.getState().inside, false);
  assert.equal(trips, 1);
  assert.equal(model.canLeaveHome({ ...prolog, step: "wake", completedAt: "done" }), true);
  assert.equal(model.canLeaveHome({ ...prolog, step: "meet", version: 1 }), true);
});
test("the door always leaves: the city gate when the gang cannot be entered", async () => {
  const fail = homeStore(async () => {});
  fail.enterHome();
  await fail.leaveHome();
  assert.equal(fail.useHome.getState().inside, false);
  assert.deepEqual([...fail.useGame.getState().pendingTeleport], [-25.5, 0.83, 87]);
  const ok = homeStore(async (gang) => {
    gang.setState({ inside: 1 });
    return true;
  });
  ok.enterHome();
  await Promise.all([ok.leaveHome(), ok.leaveHome()]);
  assert.equal(ok.useHome.getState().inside, false);
  assert.equal(ok.useHome.getState().leaving, false);
  assert.equal(ok.useGang.getState().inside, 1);
});
test("city fallback invalidates the shared gang ticket before a late response", async () => {
  let ticket, expire, respond;
  const hung = homeStore(
    (_gang, request) => {
      ticket = request;
      return new Promise((resolve) => {
        respond = resolve;
      });
    },
    {
      setTimeout: (fn) => {
        expire = fn;
        return 0;
      },
      clearTimeout: () => {},
    },
  );
  hung.enterHome();
  const leaving = hung.leaveHome();
  assert.equal(travel.travelRequestCurrent(ticket), true);
  expire();
  await leaving;
  assert.equal(hung.useHome.getState().inside, false);
  assert.equal(hung.useHome.getState().leaving, false);
  assert.equal(travel.travelRequestCurrent(ticket), false);
  respond(true);
  await new Promise(setImmediate);
  assert.equal(hung.useGang.getState().inside, null);
  assert.deepEqual([...hung.useGame.getState().pendingTeleport], [-25.5, 0.83, 87]);
});

// Every prolog v2 step (config/world-prolog.php v2.steps) must have a reachable trigger in the client.
const V2_STEPS = [
  "wake",
  "window",
  "box",
  "phone",
  "path",
  "gang",
  "reveal",
  "map",
  "koko",
  "goal",
  "usaha",
  "juragan",
];
test("every prolog v2 step has a client trigger", () => {
  const src = [
    "../src/game/prolog/pulang/steps.ts",
    "../src/game/prolog/pulang/PrologHomeUI.tsx",
    "../src/game/prolog/pulang/PrologHomeRuntime.tsx",
    "../src/game/prolog/PrologUI.tsx",
  ]
    .map((f) => readFileSync(new URL(f, import.meta.url), "utf8"))
    .join("\n");
  for (const step of V2_STEPS) {
    const direct = src.includes(`advance("${step}")`) || src.includes(`{ step: "${step}" }`);
    const viaPath = step === "path" && src.includes('"choose-path"');
    assert.ok(direct || viaPath, `step ${step} has no trigger`);
  }
});
test("room tasks outside the Rumah lead home instead of asking for a missing jendela", () => {
  const useHome = create(() => ({ inside: false }));
  const s = load("../src/game/prolog/pulang/steps.ts", { create, useHome, Set, Math });
  for (const step of ["window", "box"]) assert.equal(s.needsHome(step), true, step);
  for (const step of ["wake", "phone", "gang", "koko", "usaha", "juragan"])
    assert.equal(s.needsHome(step), false, step);
  useHome.setState({ inside: true });
  assert.equal(s.needsHome("window"), false);
});

test("the sleep action starts climbing and waits for a held pose", () => {
  const [x, y, z] = model.homeWorld(bedSpot);
  const start = { x, y, z: z + model.HOME_BED.halfDepth + 0.65 };
  const useHome = create(() => ({ inside: true, leaving: false }));
  const useGame = create(() => ({ playerPos: [start.x, start.y, start.z] }));
  const useProlog = create(() => ({
    data: { version: 2, step: "juragan", completedAt: null, text: {} },
  }));
  const useEnergy = create(() => ({ enabled: true, nap: null, sleepChoice: false }));
  const useWarung = create(() => ({ data: null }));
  const s = load("../src/game/prolog/pulang/steps.ts", {
    create,
    useGame,
    useHome,
    useProlog,
    useEnergy,
    useWarung,
    ...model,
  });
  const actions = s.prologHomeActions();
  const sleep = actions.find((action) => action.id === "pulang:bed");
  assert.ok(sleep);
  sleep.execute();
  assert.equal(s.usePulang.getState().sleepMotion, "climbing");
  assert.equal(s.usePulang.getState().sleeping, false);
  assert.equal(s.prologHomeActions().length, 0, "prevent interactions during the sequence");

  const motion = createHomeBedMotion(start, homeInteractions(starter).bed);
  const step = motion.update(0.35);
  assert.ok(step.position.y > start.y, "raise the character before lying down");
  assert.equal(step.lying, false);
  const lying = motion.update(0.8);
  assert.equal(lying.lying, true);
  assert.equal(lying.ready, false);
  assert.equal(lying.yaw, 0, "head points toward the pillow on the negative z side");
  assert.ok(lying.position.y >= y + model.HOME_BED.top);
  assert.equal(motion.update(0).ready, false, "no frame time elapses while the page is hidden");
  assert.equal(motion.update(0.95).ready, true);

  s.endHomeSleep();
  assert.equal(s.usePulang.getState().sleepMotion, null);
  assert.equal(s.usePulang.getState().sleeping, false);
});

test("ordinary sleep targets the nearby shop bed and clears the selection on wake", () => {
  const bed = { id: "bunk", itemId: "ranjangsusun", x: -2, z: 2.8, floor: 0, rotation: 0 };
  const design = { ...starter, placements: [...BUILTINS, bed] };
  const [[x, z]] = homeAccess(bed);
  const s = load("../src/game/prolog/pulang/steps.ts", {
    create,
    useHome: create(() => ({ inside: true, leaving: false })),
    useGame: create(() => ({ playerPos: model.homeWorld([x, z]) })),
    useHomeDesign: create(() => design),
    useProlog: create(() => ({ data: null })),
    useEnergy: create(() => ({ enabled: true, nap: null, sleepChoice: false })),
    useWarung: create(() => ({ data: null })),
    ...model,
  });
  const action = s.prologHomeActions().find((a) => a.id === "pulang:bed");
  assert.equal(action.title, "Ranjang Susun Asrama");
  action.execute();
  assert.equal(s.usePulang.getState().sleepBed, homeInteractions(design).beds[1]);
  s.endHomeSleep();
  assert.equal(s.usePulang.getState().sleepBed, null);
});

test("ordinary sleep uses one action, waits for the pose, and cancels safely", () => {
  const useHome = create(() => ({ inside: true, leaving: false }));
  const useGame = create(() => ({ playerPos: model.homeWorld(bedSpot) }));
  const useProlog = create(() => ({ data: null }));
  const useEnergy = create(() => ({ enabled: true, nap: null, sleepChoice: false }));
  const useWarung = create(() => ({ data: { warung: { isOpen: false } } }));
  const s = load("../src/game/prolog/pulang/steps.ts", {
    create,
    useGame,
    useHome,
    useProlog,
    useEnergy,
    useWarung,
    ...model,
  });
  const actions = s.prologHomeActions();
  assert.deepEqual(
    Array.from(actions, (action) => action.label),
    ["Tidur"],
  );
  actions[0].execute();
  assert.equal(s.usePulang.getState().sleepMotion, "climbing");
  assert.equal(useEnergy.getState().sleepChoice, false);
  s.usePulang.setState({ sleepMotion: "lying" });
  s.completeHomeSleepMotion();
  assert.equal(useEnergy.getState().sleepChoice, true);
  s.endHomeSleep();
  assert.equal(useEnergy.getState().sleepChoice, false);
  assert.equal(s.usePulang.getState().sleepMotion, null);
});

test("a warung that is open still allows short sleep and waits for a successful wake", async () => {
  const useHome = create(() => ({ inside: true, leaving: false }));
  const useGame = create(() => ({ playerPos: model.homeWorld(bedSpot) }));
  const useProlog = create(() => ({ data: null }));
  const useEnergy = create(() => ({ enabled: true, nap: null, sleepChoice: false }));
  const useWarung = create(() => ({ data: { warung: { isOpen: true } } }));
  const commands = [];
  let accept = false;
  const s = load("../src/game/prolog/pulang/steps.ts", {
    create,
    useGame,
    useHome,
    useProlog,
    useEnergy,
    useWarung,
    ...model,
    energyCommand: async (action) => {
      commands.push(action);
      if (accept) useEnergy.setState({ nap: action === "nap_start" ? {} : null });
      return accept;
    },
  });
  async function settle() {
    s.prologHomeActions()[0].execute();
    s.usePulang.setState({ sleepMotion: "lying" });
    s.completeHomeSleepMotion();
    await new Promise(setImmediate);
  }
  await settle();
  assert.equal(s.usePulang.getState().sleepMotion, null, "server rejection lets the player get up");
  accept = true;
  await settle();
  s.completeHomeSleepMotion();
  assert.deepEqual(commands, ["nap_start", "nap_start"]);
  assert.equal(useEnergy.getState().sleepChoice, false);
  accept = false;
  await s.wakeBedNap();
  assert.equal(s.usePulang.getState().sleepMotion, "lying");
  accept = true;
  await s.wakeBedNap();
  assert.equal(s.usePulang.getState().sleepMotion, null);
});

test("prolog routes start on new legs, stay stopped after a poll and preserve other waypoints", async () => {
  const useProlog = create(() => ({
    data: {
      version: 2,
      step: "window",
      completedAt: null,
      goal: { kind: "serve", done: false },
      text: {},
    },
  }));
  const useHome = create(() => ({ inside: true }));
  const useGang = create(() => ({
    inside: null,
    data: {
      gang: 1,
      home: { gang: 1, number: 1 },
      layout: { origin: [6000, 0, 3000], house_offset: 12, house_spacing: 18 },
      houses: [{ number: 1, mine: true, warung: { lot: null, name: "Warungku" } }],
    },
  }));
  const useGame = create((set) => ({
    waypoint: null,
    guidanceMuted: false,
    setWaypoint: (waypoint) => set({ waypoint, ...(waypoint ? { guidanceMuted: false } : {}) }),
  }));
  const home = load("../src/game/prolog/pulang/steps.ts", {
    create,
    useGame,
    useWarung: create(() => ({ inside: null })),
    useUsaha: create(() => ({ inside: null })),
    useHome,
    useGang,
    useProlog,
    ...model,
    ...gangModel,
  });
  const guide = load("../src/game/prolog/guidance.ts", {
    useProlog,
    useHome,
    useGang,
    useGame,
    ...home,
    queueMicrotask,
    useChannels: create(() => ({ playing: true })),
    useOjek: create(() => ({})),
    useWarung: create(() => ({ inside: null, data: null, lots: [] })),
  });
  const setStep = (step) => useProlog.setState((s) => ({ data: { ...s.data, step } }));
  const waypoint = () => useGame.getState().waypoint;
  const stop = guide.startPrologGuidance();
  await Promise.resolve();
  assert.equal(waypoint(), "prolog-home-window");
  const [x, , z] = model.homeWorld(model.HOME_SPOTS.window);
  assert.deepEqual([...guide.prologDestination(waypoint()).position], [x, 0, z]);

  useGame.setState({ waypoint: null, guidanceMuted: true });
  setStep("window");
  await Promise.resolve();
  assert.equal(waypoint(), null);
  assert.equal(useGame.getState().guidanceMuted, true);
  setStep("box");
  await Promise.resolve();
  assert.equal(waypoint(), "prolog-home-box");
  assert.equal(useGame.getState().guidanceMuted, false);

  // Benni asks for the starting path in front of the teras, not in the room.
  useProlog.setState((s) => ({ data: { ...s.data, text: { talk: "Ngobrol", path_by: "Benni" } } }));
  setStep("path");
  await Promise.resolve();
  assert.equal(home.benniSpot(), null);
  assert.equal(waypoint(), "prolog-home-exit");
  useHome.setState({ inside: false });
  useGang.setState({ inside: 1 });
  await Promise.resolve();
  assert.equal(waypoint(), "prolog-home-benni");
  const benni = home.benniSpot();
  assert.deepEqual(guide.prologDestination(waypoint()).position, benni);
  useGame.setState({ playerPos: benni });
  home
    .prologHomeActions()
    .find((a) => a.id === "pulang:benni")
    .execute();
  assert.equal(home.usePulang.getState().benni, true);
  // Out in the city there is no teras to wait at: he asks on the spot.
  useGang.setState({ inside: null });
  assert.equal(home.benniSpot(), null);
  await Promise.resolve();
  assert.equal(waypoint(), null);
  useHome.setState({ inside: true });

  useGame.getState().setWaypoint("venue-park");
  setStep("gang");
  await Promise.resolve();
  assert.equal(waypoint(), "venue-park");
  useHome.setState({ inside: false });
  useGame.getState().setWaypoint(null);
  useGang.setState({ inside: 1 });
  await Promise.resolve();
  assert.equal(waypoint(), "prolog-home-romlah");
  home.usePulang.setState({ talked: ["romlah", "kosim"] });
  await Promise.resolve();
  assert.equal(waypoint(), "prolog-home-mouth");

  setStep("goal");
  await Promise.resolve();
  assert.equal(waypoint(), "prolog-home-shop");
  const shop = guide.prologDestination(waypoint()).position;
  const door = guide.prologDestination("prolog-home-door").position;
  assert.deepEqual(shop, door, "warung and home share the same entrance");

  useGang.setState({ inside: 2 });
  setStep("goal");
  await Promise.resolve();
  assert.equal(waypoint(), "prolog-gate");
  assert.equal(guide.prologDestination("prolog-home-door"), undefined);
  useProlog.setState((s) => ({ data: { ...s.data, completedAt: "done" } }));
  await Promise.resolve();
  assert.equal(waypoint(), null);

  useGame.getState().setWaypoint("venue-park");
  stop();
  assert.equal(waypoint(), "venue-park");
});

test("restock guidance switches between the Grosir entrance and the actual kiosk", async () => {
  const useGame = create((set) => ({
    inside: false,
    waypoint: null,
    guidanceMuted: false,
    setWaypoint: (waypoint) => set({ waypoint, guidanceMuted: false }),
  }));
  const useProlog = create(() => ({
    data: { version: 2, step: "goal", completedAt: null, goal: { kind: "restock", done: false } },
  }));
  let opened = 0;
  const guide = load("../src/game/prolog/guidance.ts", {
    KIOSK,
    openKiosk: () => opened++,
    useHud: create(() => ({ setPrologOpen: () => {} })),
    needsHome: () => false,
    queueMicrotask,
    useGame,
    useProlog,
    useChannels: create(() => ({ playing: true })),
    useHome: create(() => ({ inside: false })),
    useGang: create(() => ({ inside: null })),
    usePulang: create(() => ({})),
    useOjek: create(() => ({})),
    useWarung: create(() => ({})),
  });
  const stop = guide.startPrologGuidance();
  await Promise.resolve();
  assert.equal(useGame.getState().waypoint, "prolog-restock");

  useGame.setState({ inside: true });
  await Promise.resolve();
  const kiosk = guide.prologDestination(useGame.getState().waypoint);
  assert.equal(kiosk?.id, "prolog-restock-kiosk");
  assert.equal(kiosk.position, KIOSK.position);
  assert.equal(kiosk.interior, true);

  assert.equal(opened, 0);
  useGame.setState({ playerPos: [0, 0, 9] });
  guide.goToPrologRestock();
  assert.equal(opened, 0, "far from the kiosk the button only shows the way");
  useGame.setState({ playerPos: [2, 0, 1] });
  guide.goToPrologRestock();
  assert.equal(opened, 1);

  useGame.setState({ guidanceMuted: true, playerPos: [2, 0, 1] });
  useProlog.setState((state) => ({ data: { ...state.data } }));
  await Promise.resolve();
  assert.equal(useGame.getState().guidanceMuted, true);

  useGame.setState({ inside: false });
  await Promise.resolve();
  assert.equal(useGame.getState().waypoint, "prolog-restock");
  stop();
});

test("serve travel goes to the own warung porch and preserves city shop guidance", async () => {
  const useGame = create((set) => ({
    waypoint: null,
    setWaypoint: (waypoint) => set({ waypoint }),
  }));
  const useGameUi = create(() => ({ traveling: false }));
  const useWarung = create(() => ({ inside: null, data: null, lots: [] }));
  const useHome = create(() => ({ inside: false }));
  const homeShop = { id: 7, lot: null };
  const useGang = create(() => ({
    inside: null,
    data: { gang: 1, home: { gang: 1 }, houses: [{ mine: true, warung: homeShop }] },
  }));
  const trips = [];
  const guide = load("../src/game/prolog/guidance.ts", {
    useGame,
    useGameUi,
    useWarung,
    useHome,
    useGang,
    useProlog: create(() => ({
      data: { version: 2, step: "goal", completedAt: null, goal: { kind: "serve", done: false } },
    })),
    needsHome: () => false,
    enterGang: (...args) => {
      trips.push(args);
      useGameUi.setState({ traveling: true });
    },
    enterWarung: (id) => trips.push(`shop:${id}`),
    leaveHome: () => trips.push("home"),
  });
  await guide.goToPrologWarung();
  await guide.goToPrologWarung();
  assert.deepEqual(trips, [[]], "use the default own-porch arrival and ignore a double tap");

  useGameUi.setState({ traveling: false });
  useGang.setState({ inside: 1 });
  await guide.goToPrologWarung();
  assert.equal(trips.pop(), "shop:7", "inside the own gang the button enters the shop, no respawn");
  homeShop.lot = 0;
  await guide.goToPrologWarung();
  assert.equal(useGame.getState().waypoint, "prolog-serve");
  assert.deepEqual(trips, [[]], "a relocated shop does not send the player to an empty porch");

  useHome.setState({ inside: true });
  await guide.goToPrologWarung();
  assert.deepEqual(trips, [[], "home"]);
});

test("standing near the wardrobe offers Pakaian context action and opens appearance sheet", () => {
  const useHome = create(() => ({ inside: true, leaving: false }));
  const usePulang = create(() => ({ sleepMotion: null }));
  const useProlog = create(() => ({ data: null }));
  const useGame = create(() => ({ playerPos: model.homeWorld(wardrobeSpot) }));
  const useHud = create(() => ({
    sheet: null,
    setSheet: (sheet) => useHud.setState({ sheet }),
  }));
  const homeActions = load("../src/game/home/context-action.ts", {
    Set,
    Math,
    useGame,
    useHud,
    useProlog,
    usePulang,
    useHome,
    ...model,
  });

  const actions = homeActions.homeContextActions();
  assert.equal(actions.length, 1);
  assert.equal(actions[0].id, "home:wardrobe");
  assert.equal(actions[0].label, "Pakaian");
  assert.equal(actions[0].title, "Lemari");
  assert.equal(actions[0].priority, 0);
  actions[0].execute();
  assert.equal(useHud.getState().sheet, "appearance");

  // Away from the wardrobe (at bed or spawn) there is no wardrobe action.
  useGame.setState({ playerPos: model.homeWorld(model.HOME_SPOTS.spawn) });
  assert.equal(homeActions.homeContextActions().length, 0);

  // Standing in front of the wardrobe's left door beats bed by distance.
  const [wx, wy, wz] = model.homeWorld(wardrobeSpot);
  useGame.setState({ playerPos: [wx - 0.75, wy, wz] });
  const useEnergy = create(() => ({ enabled: true, nap: null }));
  const useWarung = create(() => ({ data: null }));
  const pulang = load("../src/game/prolog/pulang/steps.ts", {
    create,
    useGame,
    useHome,
    useProlog,
    useEnergy,
    useWarung,
    ...model,
  });
  const combined = [...pulang.prologHomeActions(), ...homeActions.homeContextActions()].sort(
    (a, b) => a.priority - b.priority || a.distance - b.distance || a.id.localeCompare(b.id),
  );
  assert.equal(combined[0].id, "home:wardrobe");

  // Leaving or sleeping suppresses the wardrobe action.
  useGame.setState({ playerPos: [wx, wy, wz] });
  useHome.setState({ leaving: true });
  assert.equal(homeActions.homeContextActions().length, 0);
  useHome.setState({ leaving: false });
  usePulang.setState({ sleepMotion: "climbing" });
  assert.equal(homeActions.homeContextActions().length, 0);
});

test("moved furniture offers live actions only at its new floor", () => {
  const useHome = create(() => ({ inside: true, leaving: false, tvOn: false }));
  const useGame = create(() => ({ playerPos: model.homeWorld(bedSpot) }));
  const useProlog = create(() => ({
    data: { version: 2, step: "juragan", completedAt: null, text: {} },
  }));
  const useEnergy = create(() => ({ enabled: true, nap: null, sleepChoice: false }));
  const useWarung = create(() => ({ data: null }));
  const useHud = create((set) => ({ sheet: null, setSheet: (sheet) => set({ sheet }) }));
  const useHomeDesign = create(() => ({
    ...starter,
    level: 4,
    placements: starter.placements.map((p) =>
      ["bed", "wardrobe", "tv"].includes(p.itemId)
        ? { ...p, x: { bed: -5, wardrobe: 0, tv: 5 }[p.itemId], z: -6, floor: 1, rotation: 1 }
        : p,
    ),
  }));
  const shared = { useEnergy, useWarung };
  const ctx = { create, useGame, useHome, useHud, useProlog, useHomeDesign, ...shared, ...model };
  const steps = load("../src/game/prolog/pulang/steps.ts", ctx);
  const actions = load("../src/game/home/context-action.ts", {
    ...ctx,
    usePulang: steps.usePulang,
  });
  const [ox, , oz] = model.HOME_ORIGIN;
  const y = model.homeRoom(4).loft.y;
  const stand = (x, floor = y) => useGame.setState({ playerPos: [ox + x, floor + 0.83, oz - 6] });
  const bed = () => steps.prologHomeActions().find((action) => action.id === "pulang:bed");
  assert.equal(bed(), undefined, "the old bed must have no action");
  stand(-3.45, 0);
  assert.equal(bed(), undefined);
  stand(-3.45);
  bed().execute();
  assert.equal(steps.usePulang.getState().sleepMotion, "climbing");
  steps.endHomeSleep();

  stand(0.8, 0);
  assert.equal(actions.homeContextActions().length, 0);
  stand(0.8);
  actions.homeContextActions()[0].execute();
  assert.equal(useHud.getState().sheet, "appearance");

  stand(5.85, 0);
  assert.equal(actions.homeContextActions().length, 0);
  stand(5.85);
  const [tv] = actions.homeContextActions();
  assert.equal(tv.id, "home:tv");
  tv.execute();
  assert.ok(useHome.getState().tvOn);
  const [off] = actions.homeContextActions();
  assert.equal(off.label, "Matikan TV");
  off.execute();
  assert.equal(useHome.getState().tvOn, false);
  useHomeDesign.setState({ editing: true });
  assert.equal(actions.homeContextActions().length, 0);
});
