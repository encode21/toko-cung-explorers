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
    [{ ...data, egg: true }, "look"],
    [{ ...data, kind: "shiba" }, "look"],
    [{ ...data, adopted: false }, "look"],
  ]) {
    usePets.setState({ panel: true, data: pet });
    performTrick(command);
    assert.ok(usePets.getState().panel);
    assert.equal(usePets.getState().trick, null);
  }
  for (const kind of ["kucing", "oyen", "persia"]) {
    usePets.setState({ panel: true, data: { ...data, kind } });
    performTrick("look");
    const { panel, trick } = usePets.getState();
    assert.equal(panel, false);
    assert.equal(trick.id, "look");
    assert.equal(trick.kind, kind);
  }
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
    bond: 435,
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
    [usePets, { data: { ...pet, bond: 434 } }],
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
