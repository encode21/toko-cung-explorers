import assert from "node:assert/strict";
import test from "node:test";
import { Group, PerspectiveCamera, Vector3 } from "three";
import "./pet-assets.mjs";
import { worldPetRig } from "../src/game/pets/companion.ts";
import { limits } from "../src/game/pets/celestial-config.ts";
import { createCelestialScene } from "../src/game/pets/celestial-scene.ts";

async function fixture(t, count, mounted = false) {
  const camera = new PerspectiveCamera(56, 16 / 9, 0.1, 80);
  camera.position.set(0, 1.5, 5);
  camera.updateMatrixWorld();
  const layer = new Group(),
    characters = new Group();
  const env = {
    key: "park",
    tier: 2,
    hour: 13,
    rain: 0,
    outdoors: true,
    reduced: false,
    blocked: false,
  };
  const normal = new Vector3(0, 1, 0);
  const sampled = [];
  const actors = Array.from({ length: count }, (_, i) => {
    const rig = worldPetRig("celestial", 3, 1, mounted);
    rig.root.position.set((i % 5) - 2, 0, -Math.floor(i / 5) * 0.5);
    const owner = new Group();
    owner.position.copy(rig.root.position).add(new Vector3(0.45, 0, 1.3));
    characters.add(rig.root, owner);
    return { rig, owner, local: i === 0 };
  });
  const scene = createCelestialScene(layer, {
    frame: () => env,
    sample(root, owner, local) {
      const actor = actors.find((a) => a.rig.root === root);
      assert.equal(actor.owner, owner);
      assert.equal(actor.local, local);
      sampled.push(actor);
      return {
        owner: owner.position,
        speed: 0,
        crown: owner.position.clone().setY(1.8),
        normal,
        ground: root.position,
        ready: true,
        grounded: true,
        clear: true,
        room: true,
        rune: true,
        water: false,
        surface: null,
        teleport: false,
        event: null,
      };
    },
  });
  t.after(() => {
    scene.dispose();
    for (const { rig } of actors) rig.dispose();
  });
  await Promise.all(actors.map(({ rig }) => rig.ready));
  function tick(n = count, speed = 0, others = true) {
    sampled.length = 0;
    scene.begin(camera, 0.05, others);
    // Submit the local follower last, behind closer remote characters.
    for (let i = n - 1; i >= 0; i--) {
      const { rig, local, owner } = actors[i];
      scene.add(rig, 3, local, owner, speed, 0, 0, Infinity, 0, undefined, mounted, mounted);
    }
    scene.finish();
    return scene.debug.stats;
  }
  return { scene, actors, layer, env, tick, sampled };
}

test("1, 5, 10 and 20 real dragons share one tier budget and reserve space for the owner", async (t) => {
  const { scene, actors, layer, env, tick, sampled } = await fixture(t, 20);
  tick(1);
  for (const n of [1, 5, 10, 20]) {
    for (const tier of [2, 1, 0]) {
      env.tier = tier;
      const cap = limits[tier];
      scene.debug.trigger("awakening");
      const stats = tick(n);
      assert.equal(stats.visible, n);
      assert.equal(stats.pets, Math.min(n, cap.pets));
      assert.equal(stats.action, "awakening");
      assert.equal(stats.specials, 1);
      assert.equal(sampled[0], actors[0]);
      assert.equal(new Set(sampled).size, stats.pets);
      assert.equal(layer.children.length, 1);
      for (let j = 0; j < 9; j++) {
        for (const { rig } of actors) rig.root.position.x += 0.01;
        const frame = tick(n, 8);
        assert.ok(frame.sprites > 0 && frame.calls > 0);
        for (const field of ["pets", "specials", "sprites", "segments", "calls"])
          assert.ok(frame[field] <= cap[field], tier + " exceeded " + field);
      }
      assert.equal(stats.segments > 0, tier > 0);
    }
  }
  env.tier = 2;
  assert.equal(tick(20, 0, false).pets, 1);
  assert.deepEqual(sampled, [actors[0]]);
  // Make all four remote idles due together, then shrink the budget mid-sequence.
  scene.debug.delayRate = 3000;
  for (let i = 0; i < 25; i++) assert.ok(tick().specials <= limits[2].specials);
  assert.equal(scene.debug.stats.specials, limits[2].specials);
  env.tier = 1;
  assert.ok(tick().specials <= limits[1].specials);
});

test("an awakening stays local and map changes restore poses and shared materials", async (t) => {
  const { scene, actors, layer, env, tick } = await fixture(t, 2);
  const [local, remote] = actors;
  const regalia = actors.map(({ rig }) =>
    rig.root
      .getObjectsByProperty("isSkinnedMesh", true)
      .find((mesh) => mesh.material.name === "03 Regalia"),
  );
  const base = regalia[0].material;
  assert.equal(regalia[1].material, base);
  const positions = actors.map(({ owner }) => owner.position.clone());
  tick();
  scene.debug.trigger("awakening");
  for (let i = 0; i < 95; i++) tick();
  const root = local.rig.root;
  assert.ok(Math.abs(root.children[0].position.y * root.scale.y - 0.3) < 1e-5);
  assert.equal(remote.rig.root.children[0].position.y, 0);
  assert.notEqual(regalia[0].material, regalia[1].material);
  assert.ok(regalia[0].material.emissiveIntensity > regalia[1].material.emissiveIntensity);
  assert.equal(regalia[0].material.emissiveMap, base.emissiveMap);
  env.key = "home";
  assert.equal(tick(1).action, "idle");
  assert.equal(regalia[1].material, base);
  assert.equal(local.rig.root.children[0].position.y, 0);
  // A scheduled blink may coincide with the change of map.
  const eye = local.rig.root.getObjectByName("EyeL");
  for (let i = 0; i < 5 && eye.scale.z <= 0.9; i++) tick(1);
  assert.ok(eye.scale.z > 0.9);
  scene.debug.enabled = false;
  assert.equal(tick(1).calls, 0);
  assert.equal(layer.children[0].visible, false);
  assert.equal(regalia[0].material, base);
  assert.deepEqual(
    actors.map(({ owner }) => owner.position),
    positions,
  );
  tick(0);
  assert.equal(layer.children.length, 0);
});

test("reduced motion removes lift and flight trails without moving the rider", async (t) => {
  const { actors, env, tick } = await fixture(t, 1);
  env.reduced = true;
  assert.equal(tick().action, "summon");
  assert.equal(actors[0].rig.root.children[0].position.y, 0);

  const mount = await fixture(t, 1, true);
  const { rig } = mount.actors[0];
  const saddle = rig.root.getObjectByName("CelestialSaddle");
  const seat = saddle.position.clone();
  for (let i = 0; i < 8; i++) {
    rig.root.position.x += 0.15;
    mount.tick(1, 12);
  }
  assert.ok(mount.scene.debug.stats.segments > 0);
  mount.env.reduced = true;
  assert.equal(mount.tick(1, 12).segments, 0);
  mount.env.reduced = false;
  rig.root.position.x += 4.5;
  assert.equal(mount.tick(1, 12).calls, 0);
  assert.equal(mount.tick(1, 12).segments, 0);
  assert.deepEqual(saddle.position, seat);
  assert.equal(rig.root.children[0].position.y, 0);
});

test("50 summon and disconnect cycles release every scene batch and shader copy", async (t) => {
  const { actors, tick, layer } = await fixture(t, 1);
  const skin = actors[0].rig.root.getObjectsByProperty("isSkinnedMesh", true)[0];
  const base = skin.material;
  let batches = 0,
    copies = 0;
  for (let i = 0; i < 50; i++) {
    assert.equal(tick().action, "summon");
    assert.notEqual(skin.material, base);
    skin.material.addEventListener("dispose", () => copies++);
    layer.children[0].geometry.addEventListener("dispose", () => batches++);
    assert.ok(actors[0].rig.root.children[0].position.y > 0);
    assert.equal(tick(0).calls, 0);
    assert.equal(actors[0].rig.root.children[0].position.y, 0);
    assert.equal(skin.material, base);
    assert.equal(layer.children.length, 0);
  }
  assert.equal(batches, 50);
  assert.equal(copies, 50);
});
