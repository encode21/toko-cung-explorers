import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 } from "three";
import { createServer } from "vite";

test("a building entrance walks to the threshold once, with normal input locked", async (t) => {
  // The player and channel stores read Vite environment values at module load time.
  const vite = await createServer({
    configFile: false,
    resolve: { alias: { "@": process.cwd() + "/src" } },
    server: { middlewareMode: true, watch: null, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true },
  });
  t.after(() => vite.close());
  const load = (path) => vite.ssrLoadModule("/src/" + path + ".ts");
  const walk = await load("game/interactions/building-walk");
  const { useGame } = await load("state/game-store");
  const { gameUiBlocked, doorWalkActive, useGameUi } = await load("state/game-ui-store");
  const { useChannels } = await load("net/channel-store");
  const { useControls } = await load("game/player/control-state");
  const { usePetRide } = await load("game/pets/ride");
  const { useHud } = await load("state/hud-store");
  useGame.setState({ playerGrounded: true, overlay: "none", pendingTeleport: null });
  useChannels.setState({ playing: true });
  useControls.getState().setPlayerReady(true);
  const move = new Vector3();
  const target = [0, 0.83, 0];
  let visits = 0;
  const arrive = () => {
    assert.equal(gameUiBlocked(), false);
    visits++;
  };
  const tick = (z, delta = 1 / 60) => walk.buildingWalkSpeed({ x: 0, z }, delta, move, true);

  await t.test("a running side approach publishes the first contact only while mounted", () => {
    const marker = [0, 0, 1.25];
    const remove = walk.registerBuildingMarker(marker);
    const p = { x: 0.88, z: 1.25 };
    assert.equal(walk.touchedBuildingRing(p, [1.1, 0.83, 1.25]), true);
    assert.equal(walk.touchedBuildingRing(p, [0.89, 0.83, 1.25]), false);
    remove();
    assert.equal(walk.touchedBuildingRing(p, [1.1, 0.83, 1.25]), false);
  });

  await t.test("jump, mount, menu and teleport prevent entry", () => {
    for (const [store, patch] of [
      [useGame, { playerGrounded: false }],
      [usePetRide, { look: {} }],
      [useHud, { sheet: "camera" }],
      [useGame, { pendingTeleport: target }],
      [useGameUi, { traveling: true }],
    ]) {
      const before = store.getState();
      store.setState(patch);
      walk.startBuildingWalk(target, arrive);
      assert.equal(doorWalkActive(), false);
      store.setState(before);
    }
  });

  await t.test(
    "input release and a second activation cannot interrupt or duplicate arrival",
    () => {
      useControls.getState().queueJump();
      walk.startBuildingWalk(target, arrive);
      assert.equal(doorWalkActive(), true);
      assert.equal(gameUiBlocked(), true);
      assert.equal(useControls.getState().jumpQueued, false);
      walk.startBuildingWalk([1, 0, 2], () => assert.fail("duplicate"));
      assert.equal(tick(2), 2.65);
      assert.equal(move.z, -2);
      assert.equal(visits, 0);
      assert.equal(tick(0.1), 0);
      tick(0);
      assert.equal(visits, 1);
      assert.equal(doorWalkActive(), false);
    },
  );

  await t.test("loss of access, an obstruction or a pending teleport can cancel a walk", () => {
    let allowed = true;
    walk.startBuildingWalk(target, arrive, () => allowed);
    allowed = false;
    assert.equal(tick(0), 0);
    assert.equal(doorWalkActive(), false);
    walk.startBuildingWalk(target, arrive);
    assert.equal(tick(2, 3.1), 0);
    assert.equal(doorWalkActive(), false);
    walk.startBuildingWalk(target, arrive);
    useGame.setState({ pendingTeleport: target });
    assert.equal(tick(0), 0);
    assert.equal(visits, 1);
    assert.equal(doorWalkActive(), false);
    useGame.setState({ pendingTeleport: null });
  });

  await t.test("the Toko Cung approach works without a touchscreen or F", async () => {
    const { StoreEntryCamera } = await load("game/player/store-entry-camera");
    const { STORE_ENTRY_PULSE } = await load("game/world/layout");
    const [x, , z] = STORE_ENTRY_PULSE.position;
    const camera = new StoreEntryCamera();
    const options = {
      inside: false,
      canPlay: true,
      continuous: true,
      reducedMotion: false,
      delta: 1 / 60,
    };
    camera.observe({ x, y: 0.83, z: z + 2 }, options);
    camera.observe({ x, y: 0.83, z: z + 0.88 }, options);
    assert.ok(camera.walkSpeed({ x, z }, options.delta, move) > 0);
    assert.ok(move.z < 0);
    assert.equal(useGameUi.getState().storeWalk, true);
    camera.interrupt();
    assert.equal(doorWalkActive(), false);
  });
});
