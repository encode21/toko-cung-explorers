import assert from "node:assert/strict";
import test from "node:test";
import { createServer } from "vite";
import RAPIER from "@dimforge/rapier3d-compat";
import { Group, Quaternion, Vector3 } from "three";

test("Celestial scene follows travel, owner anchors and confirmed care without new network traffic", async (t) => {
  const vite = await createServer({
    configFile: false,
    plugins: [
      {
        name: "pet-care-fixture",
        load(id) {
          if (id.endsWith("/src/services/world/api.functions.ts"))
            return "export const results = [], calls = []; export async function worldApi({data}) { calls.push(data); return results.shift(); }";
        },
      },
    ],
    resolve: { alias: { "@": process.cwd() + "/src" } },
    server: { middlewareMode: true, watch: null, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true },
  });
  t.after(() => vite.close());
  const load = (file) => vite.ssrLoadModule("/src/" + file + ".ts");
  const { createCelestialWorld } = await load("game/pets/celestial-world");
  const { confirmedCelestialCare, usePets, resetPets, feedPet, strokePet } =
    await load("game/pets/store");
  const { results, calls } = await load("services/world/api.functions");
  const { useGame } = await load("state/game-store");
  const { useTravelScene } = await load("ui/hud/travel-loader");
  const { useSceneTime } = await load("game/time/scene-time");
  const { usePetRide } = await load("game/pets/ride");
  const { remoteStates } = await load("net/net-store");
  const { currentWeather } = await load("game/weather/store");
  const { BEACH } = await load("game/swimming/model");
  useGame.setState({ playerGrounded: true, playerPos: [2, 0.83, 0] });
  useSceneTime.setState({ minutes: 21 * 60 + 30 });
  const mount = (key, art, revision) =>
    useTravelScene.setState({ mounted: { key, art, revision }, ready: true, revision });
  mount("home", "rumah", 1);
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: -9.8, z: 0 });
  t.after(() => world.free());
  const context = createCelestialWorld({ rapier: RAPIER, world });
  const env = context.frame();
  assert.equal(env.hour, 12);
  assert.equal(env.rain, 0);
  assert.equal(env.blocked, false);
  assert.equal(env.outdoors, false);

  const box = (x, y, z, w, h, d, angle = 0) => {
    const shape = RAPIER.ColliderDesc.cuboid(w, h, d).setTranslation(x, y, z);
    if (angle) shape.setRotation(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), angle));
    const collider = world.createCollider(shape);
    world.step();
    return collider;
  };
  const platform = box(0, -0.1, 0, 5, 0.1, 5);
  const player = new Group(),
    pet = new Group(),
    avatar = new Group(),
    head = new Group(),
    hand = new Group();
  player.position.set(2, 0.83, 0);
  avatar.name = "CharacterVisual";
  avatar.position.y = -0.83;
  head.name = "Head";
  head.position.y = 1.31;
  hand.name = "RightHand";
  hand.position.set(-0.3, 1, 0);
  avatar.add(head, hand);
  player.add(avatar);
  const sample = (t) => context.sample(pet, player, true, t, 3);
  const s = sample(0);
  assert.equal(s.ready, true);
  assert.equal(s.clear, true);
  assert.equal(s.room, true);
  assert.equal(s.rune, true);
  assert.ok(s.ground.length() < 0.001);
  assert.ok(s.normal.y > 0.99);
  assert.ok(s.owner.distanceTo(new Vector3(2, 0, 0)) < 0.001);
  assert.ok(s.head.distanceTo(new Vector3(2, 1.31, 0)) < 0.001);
  assert.ok(s.crown.y > 1.7 && s.crown.y < 2);
  assert.ok(s.hand.distanceTo(new Vector3(1.7, 0.96, 0.007)) < 0.001);
  head.position.x = 0.1;
  player.position.x += 0.05;
  assert.equal(sample(0.1), s);
  assert.ok(Math.abs(s.speed - 0.5) < 0.001);
  assert.ok(Math.abs(s.head.x - 2.15) < 0.001);
  avatar.remove(head);
  assert.equal(sample(0.2).ready, false);
  assert.equal(s.hand, null);
  avatar.add(head);
  assert.equal(sample(1).ready, true);
  usePetRide.setState({ look: 1267 });
  assert.equal(sample(1.1).ready, false);
  usePetRide.setState({ look: null });

  const wall = box(1, 1.5, 0, 0.06, 1.5, 2);
  assert.equal(sample(2).clear, false);
  assert.equal(s.room, false);
  assert.equal(s.rune, false);
  world.removeCollider(wall, true);
  const roof = box(0, 3, 0, 2, 0.1, 2);
  assert.equal(sample(3).room, false);
  assert.equal(s.rune, true);
  assert.equal(s.clear, true);
  world.removeCollider(roof, true);
  world.step();
  pet.position.x = 2.6;
  sample(4);
  assert.ok(s.room && s.grounded && s.rune);
  pet.position.x = 4;
  sample(5);
  assert.equal(s.grounded, true);
  assert.equal(s.rune, false);
  pet.position.x = 6;
  sample(6);
  assert.equal(s.grounded, false);
  assert.equal(s.rune, false);
  pet.position.x = 0;
  assert.equal(sample(7).teleport, true);
  assert.equal(s.clear, false);
  world.removeCollider(platform, true);
  const slope = box(0, -0.1, 0, 6, 0.1, 6, 0.15);
  sample(8);
  assert.ok(s.normal.x < -0.1 && s.normal.y > 0.95 && s.rune);
  world.removeCollider(slope, true);
  const cliff = box(0, -0.1, 0, 6, 0.1, 6, 0.78);
  assert.equal(sample(9).grounded, false);
  world.removeCollider(cliff, true);
  box(0, -0.1, 0, 5, 0.1, 5);

  const before = { kind: "celestial", bond: 13, adopted: true, egg: false };
  const data = { ...before, bond: 14, enabled: true, levels: [], kas: { cash: null, savings: 0 } };
  for (const action of ["read", "select", "hatch", "buyFood", "name"])
    assert.equal(confirmedCelestialCare(before, data, action, 1), null);
  for (const from of [null, data, { ...before, kind: "naga" }, { ...before, egg: true }])
    assert.equal(confirmedCelestialCare(from, data, "feed", 1), null);
  assert.equal(confirmedCelestialCare(before, data, "stroke", 2).action, "pet");
  assert.equal(confirmedCelestialCare(before, data, "play", 3).levelUp, true);
  usePets.setState({ data: before });
  results.push(
    { ok: false, status: 409, message: "Ditolak" },
    { ok: true, value: data },
    { ok: true, value: data },
    { ok: true, value: { ...data, bond: 15 } },
  );
  assert.equal(await feedPet(), false);
  assert.equal(sample(9.5).event, null);
  const request = feedPet();
  assert.equal(sample(9.6).event, null);
  assert.equal(await request, true);
  const care = usePets.getState().celestialCare;
  assert.equal(care.action, "feed");
  assert.equal(care.levelUp, true);
  const remote = new Group();
  remote.userData.playerId = "test";
  remote.position.x = 2;
  remote.add(avatar.clone());
  remoteStates.set("test", { id: "test" });
  const other = new Group();
  const r = context.sample(other, remote, false, 10, 3);
  assert.equal(r.event, null);
  assert.equal(r.ready, true);
  remoteStates.get("test").anim = "CarryBox";
  assert.equal(context.sample(other, remote, false, 10.5, 3).ready, true);
  assert.equal(r.hand, null);
  remoteStates.get("test").anim = "RideBike";
  assert.equal(context.sample(other, remote, false, 11, 3).ready, false);
  assert.equal(sample(10).event, care);
  assert.equal(await feedPet(), true);
  assert.equal(sample(11).event, null);
  assert.equal(context.sample(new Group(), player, true, 11, 3).event, null);
  assert.equal(await strokePet(), true);
  assert.equal(sample(11.2).event.action, "pet");
  usePets.setState({ celestialCare: { ...care, id: 5, at: performance.now() - 5000 } });
  assert.equal(sample(12).event, null);
  useGame.setState({ pendingTeleport: [3, 0, 0] });
  usePets.setState({ celestialCare: { ...care, id: 6 } });
  assert.equal(context.frame().blocked, true);
  assert.equal(sample(13).ready, false);
  useGame.setState({ pendingTeleport: null });
  mount("city", "kota", 2);
  assert.equal(context.frame().blocked, false);
  assert.equal(env.key, "city#2");
  assert.equal(env.hour, 21.5);
  assert.equal(env.rain, currentWeather().rain);
  assert.equal(env.outdoors, true);
  assert.equal(sample(14).teleport, true);
  assert.equal(sample(15).event, null);
  pet.position.set(BEACH.x, BEACH.surface, BEACH.z);
  sample(16);
  sample(17);
  assert.equal(s.water, true);
  assert.equal(s.surface, BEACH.surface);
  assert.equal(s.rune, false);
  resetPets();
  assert.equal(usePets.getState().celestialCare, null);
  assert.deepEqual(
    calls.map(({ operation, data }) => [operation, data.action]),
    ["feed", "feed", "feed", "stroke"].map((action) => ["pets", action]),
  );
});
