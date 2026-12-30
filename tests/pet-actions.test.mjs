import assert from "node:assert/strict";
import test from "node:test";
import { createServer } from "vite";

async function petModules(t) {
  const vite = await createServer({
    configFile: false,
    resolve: { alias: { "@": process.cwd() + "/src" } },
    server: { middlewareMode: true, watch: null, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true },
  });
  t.after(() => vite.close());
  return (path) => vite.ssrLoadModule("/src/" + path + ".ts");
}

test("a cat can perform a previewed trick, but eggs and other species cannot use Lihat sini", async (t) => {
  const load = await petModules(t);
  const { usePets, performTrick } = await load("game/pets/store");
  const data = { adopted: true, kind: "kucing", egg: false, coat: 6, bond: 0, levels: [] };
  for (const [pet, command] of [
    [data, "roll"],
    [data, "bark"],
    [data, "hover"],
    [data, "glide"],
    [{ ...data, kind: "nila", egg: true }, "hover"],
    [{ ...data, egg: true }, "look"],
    [{ ...data, kind: "shiba" }, "look"],
    [{ ...data, adopted: false }, "look"],
  ]) {
    usePets.setState({ panel: true, data: pet });
    performTrick(command);
    assert.ok(usePets.getState().panel);
    assert.equal(usePets.getState().trick, null);
  }
  for (const kind of ["kucing", "oyen", "persia", "nila"]) {
    usePets.setState({ panel: true, data: { ...data, kind } });
    performTrick("look");
    const { panel, trick } = usePets.getState();
    assert.equal(panel, false);
    assert.equal(trick.id, "look");
    assert.equal(trick.kind, kind);
  }
});

test("care actions track cat growth and leave dog and egg markers alone", async (t) => {
  const load = await petModules(t);
  const { petContextActions } = await load("game/pets/actions");
  const { petScene, usePets } = await load("game/pets/store");
  const { useGame } = await load("state/game-store");
  petScene.position = [81, 0, 64];
  useGame.setState({ playerPos: [80, 0.83, 64] });
  const marker = (kind, bond, egg = false, adopted = true) => {
    usePets.setState({ data: { kind, bond, egg, adopted }, panel: false });
    return petContextActions()[0].anchor()[1];
  };
  const heights = [0, 35, 105, 203].map((bond) => marker("persia", bond));
  assert.ok(heights[0] < 0.35 && heights[3] > 0.68 && heights[3] < 0.8);
  assert.ok(heights.every((h, i) => !i || heights[i - 1] < h));
  assert.equal(marker("kucing", 203), heights[3]);
  assert.deepEqual(
    [0, 35, 105, 203].map((bond) => marker("nila", bond)),
    heights,
  );
  assert.equal(marker("nila", 0, true), 0.85);
  for (const id of ["hover", "glide", "jump"]) {
    const trick = { kind: "nila", id, started: performance.now() - 750 };
    usePets.setState({ trick });
    assert.ok(marker("nila", 203) > heights[3] + 0.15);
    assert.equal(marker("nila", 0, true), 0.85);
    assert.equal(marker("persia", 203), heights[3]);
    usePets.setState({ trick: { ...trick, started: performance.now() - 4000 } });
    assert.equal(marker("nila", 203), heights[3]);
  }
  assert.equal(marker("oyen", 0, false, false), heights[3]);
  assert.equal(marker("persia", 0, true), 0.85);
  assert.equal(marker("husky", 203), 0.85);
  assert.equal(marker("feniks", 203, true), 0.85);
  assert.equal(marker("feniks", 202), 0.85);
  for (const kind of ["naga", "naga_mecha", "naga_merah", "celestial", "feniks"]) {
    const y = marker(kind, 203);
    assert.ok(y > 2.7 && y <= 2.8, kind + " stays inside the landscape touch area");
    assert.equal(marker(kind, 203, true), 0.85);
  }
  assert.equal(marker("kirana", 0, true), 0.85);
  const kirana = [0, 35, 105, 203].map((bond) => marker("kirana", bond));
  assert.ok(kirana.every((h, i) => !i || kirana[i - 1] < h));
  assert.ok(kirana[3] > 2.14 && kirana[3] < 2.3);
  assert.equal(marker("naga", 0, true), 0.85);
  const dragons = [0, 35, 105, 203].map((bond) => marker("naga", bond));
  assert.ok(dragons.every((h, i) => h > [0.31, 1.08, 1.37, 1.64][i]));
});

test("pet flight uses Bromo's own limits at Jemplang and Jakarta's in town", async (t) => {
  const load = await petModules(t);
  const { petFlightBoundary } = await load("game/pets/on-foot");
  const { post } = await load("game/bromo/model");
  const [x, , z] = post;
  const bromo = petFlightBoundary(x, z);
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) assert.ok(bromo(x + dx, z + dz));
  assert.ok(!bromo(-9901, z));
  assert.ok(!bromo(0, 0));
  const city = petFlightBoundary(0, 0);
  assert.ok(city(1, 1));
  assert.ok(!city(x, z));
});

test("a nearby adult follower can be ridden without opening the pet panel", async (t) => {
  const load = await petModules(t);
  const { contextActions, currentContextAction, performContextAction } = await load(
    "game/interactions/context-action",
  );
  const { useChannels } = await load("net/channel-store");
  const { useControls } = await load("game/player/control-state");
  const { useMobility } = await load("game/mobility/store");
  const { useGame } = await load("state/game-store");
  const { petScene, usePets } = await load("game/pets/store");
  const { usePetRide, leaveSaddle } = await load("game/pets/ride");
  const { petLook } = await load("game/pets/model");
  const { useTravelScene } = await load("ui/hud/travel-loader");
  const { useBromoTrip } = await load("game/bromo/trip");
  const pet = {
    name: "Langit",
    kind: "pegasus",
    adopted: true,
    egg: false,
    bond: 203,
    levels: [{ reward: "scarf", reached: true }],
    fedToday: true,
    strokedToday: true,
    playedToday: true,
    restedToday: true,
    bathedToday: true,
  };
  useChannels.setState({ playing: true });
  useControls.getState().setPlayerReady(true);
  useGame.setState({
    overlay: "none",
    playerPos: [80, 0.83, 64],
    pendingTeleport: null,
    inside: false,
  });
  useTravelScene.setState({ mounted: { art: "kota" } });
  usePets.setState({ data: pet, out: true });
  const mount = () => contextActions().find((a) => a.id === "pet:mount");
  for (const position of [null, [83, 0, 64], [80, 2, 64]]) {
    petScene.position = position;
    assert.equal(mount(), undefined);
  }
  petScene.position = [81, 0, 64];
  for (const [store, patch] of [
    [usePets, { data: { ...pet, egg: true } }],
    [usePets, { data: { ...pet, bond: 202 } }],
    [usePets, { data: { ...pet, adopted: false } }],
    [usePets, { out: false }],
    [usePets, { panel: true }],
    [useGame, { sitting: true }],
    [useGame, { inside: true }],
    [useBromoTrip, { horse: true }],
    [useTravelScene, { mounted: { art: "rumah" } }],
  ]) {
    const before = store.getState();
    store.setState(patch);
    assert.equal(mount(), undefined);
    store.setState(before);
  }
  const { rideActivePet } = await load("game/pets/actions");
  for (const blocked of [
    { kind: "naga", egg: true },
    { kind: "naga", bond: 202 },
    { kind: "naga", adopted: false },
    { kind: "celestial", egg: true },
    { kind: "celestial", bond: 202 },
    { kind: "celestial", adopted: false },
    { kind: "gorila", egg: true },
    { kind: "gorila", bond: 202 },
    { kind: "gorila", adopted: false },
    { kind: "kirana", egg: true },
    { kind: "kirana", bond: 202 },
    { kind: "kirana", adopted: false },
    { kind: "panda" },
    { kind: "oyen" },
    { kind: "husky" },
  ]) {
    usePets.setState({ data: { ...pet, ...blocked, fedToday: false }, panel: false, out: true });
    assert.equal(mount(), undefined);
    if (blocked.adopted !== false) assert.ok(contextActions().some((a) => a.id === "pet:care"));
    usePets.setState({ panel: true, out: false });
    rideActivePet();
    assert.equal(usePetRide.getState().look, null);
    assert.equal(usePets.getState().panel, true);
    assert.equal(usePets.getState().out, false);
  }
  usePets.setState({ data: pet, panel: false, out: true });
  const parked = { model: "sedan", occupants: [], pose: { x: 82, y: 0.83, z: 64 } };
  useMobility.setState({ vehicles: [parked] });
  assert.ok(mount());
  assert.equal(currentContextAction().id, "vehicle:mount");
  useMobility.setState({ vehicles: [] });
  usePets.setState({ busy: true });
  assert.equal(mount().busy, true);
  usePets.setState({ busy: false });
  for (const art of ["kota", "gang", "bromo"]) {
    useTravelScene.setState({ mounted: { art } });
    for (const fedToday of [false, true]) {
      usePets.setState({ data: { ...pet, fedToday } });
      const action = mount();
      assert.equal(action.label, "Tunggangi");
      assert.equal(action.title, pet.name);
      assert.equal(action.anchor, undefined);
      assert.notEqual(action.shortcut, false);
      if (!fedToday) {
        const care = contextActions().find((a) => a.id === "pet:care");
        assert.equal(care.shortcut, false);
        assert.ok(care.anchor());
      }
      assert.equal(currentContextAction().id, "pet:mount");
      action.execute();
      assert.equal(currentContextAction().id, "pet:dismount");
      assert.equal(usePetRide.getState().look, petLook(pet));
      assert.equal(usePets.getState().panel, false);
      leaveSaddle();
    }
  }
  const { rideValid } = await load("game/pets/on-foot");
  for (const [kind, name, label] of [
    ["gorila", "Gorila", "Digendong"],
    ["kirana", "Kirana", "Tunggangi"],
  ]) {
    const companion = { ...pet, kind, name };
    useGame.setState({ toast: null });
    usePets.setState({ data: companion, out: true });
    assert.equal(mount().label, label);
    assert.equal(mount().title, name);
    await performContextAction("pet:mount");
    assert.equal(usePetRide.getState().look, petLook(companion));
    assert.equal(rideValid(), true);
    assert.equal(useGame.getState().toast, null, "ground travel should not prompt takeoff");
    assert.equal(currentContextAction().label, "Turun");
    await performContextAction("pet:dismount");
    assert.equal(usePetRide.getState().look, null);
    usePets.setState({ panel: true });
    rideActivePet();
    assert.equal(usePetRide.getState().look, petLook(companion));
    assert.equal(usePets.getState().panel, false);
    assert.equal(usePets.getState().out, true);
    usePets.setState({ out: false });
    assert.ok(!rideValid());
    usePets.setState({ out: true, data: { ...companion, bond: 202 } });
    assert.ok(!rideValid());
    usePets.setState({ data: pet });
    assert.ok(!rideValid());
    leaveSaddle();
  }
  // The red dragon stretches out as it walks. Its head can be close even with the
  // centre of its body outside the regular care radius.
  const dragon = { ...pet, kind: "naga_merah", name: "Naga Merah" };
  usePets.setState({ data: dragon });
  petScene.position = [83.4, 0, 64];
  petScene.mountPoint = { x: 81.35, z: 64 };
  assert.equal(currentContextAction().id, "pet:mount");
  assert.ok(!contextActions().some((a) => a.id === "pet:care"));
  petScene.mountPoint = null;
  await performContextAction("pet:mount");
  assert.equal(usePetRide.getState().look, null);
  petScene.mountPoint = { x: 81.35, z: 64 };
  currentContextAction().execute();
  assert.equal(usePetRide.getState().look, petLook(dragon));
  leaveSaddle();
});

test("following for 300 m claims the daily walk and starts the distance over", async (t) => {
  const load = await petModules(t);
  const { usePets, walkPet, walkedMetres, WALK_METRES, resetPets } = await load("game/pets/store");
  const pet = { kind: "shiba", adopted: true, egg: false, bond: 0, walkedToday: false, levels: [] };
  const busy = () => usePets.getState().busy;
  for (const patch of [
    { walkedToday: null },
    { walkedToday: true },
    { egg: true },
    { adopted: false },
  ]) {
    usePets.setState({ data: { ...pet, ...patch } });
    walkPet(WALK_METRES);
    assert.equal(busy(), false);
    assert.equal(walkedMetres("shiba"), 0);
  }
  usePets.setState({ data: pet });
  walkPet(WALK_METRES - 1);
  assert.equal(busy(), false);
  assert.equal(walkedMetres("shiba"), WALK_METRES - 1);
  usePets.setState({ data: { ...pet, kind: "husky" } });
  walkPet(1);
  assert.equal(walkedMetres("husky"), 1, "another pet starts its own walk");
  walkPet(WALK_METRES);
  assert.equal(busy(), true);
  assert.equal(walkedMetres("husky"), 0);
  resetPets();
});
