import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { setImmediate as flush } from "node:timers/promises";
import { afterEach, test } from "node:test";
import { Group, Mesh } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { worldPetRig } from "../src/game/pets/hybrid.ts";
import {
  petCacheLimit,
  acquirePet,
  clearIdlePets,
  petAssetStats,
} from "../src/game/pets/pet-cache.ts";
import { petFile } from "../src/game/pets/pet-files.ts";

const idle = { speed: 0, happy: Infinity, roll: 0, sit: 0 };
const gorilla = () => worldPetRig("gorila", 3, 1);
const meshes = (rig) =>
  rig.root.getObjectsByProperty("isSkinnedMesh", true).filter((m) => m.userData.slot !== undefined);
async function local(url) {
  const data = await readFile(new URL("../public" + url, import.meta.url));
  return this.parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength), "");
}
afterEach(async () => {
  await flush();
  clearIdlePets();
  const { active, queued, entries, refs } = petAssetStats();
  assert.deepEqual(
    { active, queued, entries, refs },
    { active: 0, queued: 0, entries: 0, refs: 0 },
  );
});

test("twenty Gorillas share one download, geometry and materials, with independent bones", async (t) => {
  const before = petAssetStats();
  const load = t.mock.method(GLTFLoader.prototype, "loadAsync", local);
  const rigs = Array.from({ length: 20 }, gorilla);
  try {
    await Promise.all(rigs.map((r) => r.ready));
    const stats = petAssetStats();
    assert.equal(load.mock.callCount(), 1);
    assert.equal(stats.refs, 20);
    assert.equal(stats.hits - before.hits, 19);
    const first = meshes(rigs[0]);
    assert.ok(first.length > 0);
    for (const rig of rigs.slice(1)) {
      const other = meshes(rig);
      assert.equal(other.length, first.length);
      for (const [i, mesh] of first.entries()) {
        assert.equal(mesh.geometry, other[i].geometry);
        assert.equal(mesh.material, other[i].material);
        assert.notEqual(mesh.skeleton, other[i].skeleton);
        assert.notEqual(mesh.skeleton.bones[0].matrixWorld, other[i].skeleton.bones[0].matrixWorld);
      }
    }
    const skeleton = first[0].skeleton;
    skeleton.computeBoneTexture();
    const released = t.mock.method(first[0].geometry, "dispose");
    rigs.shift().dispose();
    assert.equal(skeleton.boneTexture, null);
    clearIdlePets();
    assert.equal(released.mock.callCount(), 0);
    assert.equal(petAssetStats().refs, 19);
    for (const rig of rigs.splice(0)) rig.dispose();
    assert.equal(petAssetStats().refs, 0);
    clearIdlePets();
    assert.equal(released.mock.callCount(), 1);
  } finally {
    for (const rig of rigs) rig.dispose();
  }
});

test("the four active downloads prioritize riders over queued previews and drop cancelled requests", async (t) => {
  const release = Promise.withResolvers();
  const started = [];
  t.mock.method(GLTFLoader.prototype, "loadAsync", async (url) => {
    started.push(url);
    await release.promise;
    return { scenes: [] };
  });
  const leases = ["a", "b", "c", "d", "preview", "obsolete", "rider"].map((url) =>
    acquirePet(url, url === "rider" ? 0 : 3),
  );
  const cancelled = assert.rejects(leases[5].load, /no longer visible/);
  try {
    await flush();
    assert.equal(petAssetStats().active, 4);
    assert.equal(petAssetStats().queued, 3);
    leases[5].release();
    release.resolve();
    await Promise.all([cancelled, ...leases.filter((_, i) => i !== 5).map((lease) => lease.load)]);
    assert.deepEqual(started, ["a", "b", "c", "d", "rider", "preview"]);
  } finally {
    release.resolve();
    for (const lease of leases) lease.release();
  }
});

test("late LOD arrivals cannot replace a closer model or attach after disposal", async (t) => {
  const slow = Promise.withResolvers(),
    stale = Promise.withResolvers();
  t.mock.method(GLTFLoader.prototype, "loadAsync", async function (url) {
    if (url === petFile("gorila", 3, 2)) await slow.promise;
    if (url === petFile("gorila", 3, 1)) await stale.promise;
    return local.call(this, url);
  });
  const rig = gorilla();
  try {
    rig.animate(0, 0, { ...idle, distance: 35 });
    const far = rig.ready;
    await flush();
    rig.animate(0, 0, { ...idle, distance: 2 });
    await rig.ready;
    const active = meshes(rig)[0].geometry;
    slow.resolve();
    await far;
    assert.equal(rig.root.userData.lod, 0);
    assert.equal(meshes(rig)[0].geometry, active);
    assert.equal(petAssetStats().refs, 1);
    rig.animate(0, 0, { ...idle, distance: 14 });
    const halfway = rig.ready;
    await flush();
    rig.dispose();
    stale.resolve();
    await halfway;
    assert.equal(rig.root.children.length, 0);
    assert.equal(rig.root.userData.lod, undefined);
  } finally {
    slow.resolve();
    stale.resolve();
    rig.dispose();
  }
});

test("a slow GLB keeps the fallback visible only until the model is ready", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const slow = Promise.withResolvers();
  t.mock.method(GLTFLoader.prototype, "loadAsync", async function (url) {
    await slow.promise;
    return local.call(this, url);
  });
  const rig = gorilla();
  try {
    const ready = rig.ready;
    for (let i = 0; i < 20 && rig.root.userData.fallback === undefined; i++) await flush();
    assert.equal(rig.root.userData.fallback, false);
    t.mock.timers.tick(2501);
    assert.equal(rig.root.userData.fallback, true);
    slow.resolve();
    await ready;
    assert.equal(rig.root.userData.fallback, false);
    assert.equal(rig.root.userData.lod, 0);
    assert.ok(meshes(rig).length > 0);
  } finally {
    slow.resolve();
    rig.dispose();
  }
});

test("a temporary transport failure retries once, then binds the requested GLB", async (t) => {
  let attempt = 0;
  const load = t.mock.method(GLTFLoader.prototype, "loadAsync", async function (url) {
    if (++attempt === 1) throw new Error("temporary");
    return local.call(this, url);
  });
  const rig = gorilla();
  try {
    await rig.ready;
    assert.equal(load.mock.callCount(), 2);
    assert.equal(rig.root.userData.fallback, false);
    assert.equal(rig.root.userData.lod, 0);
  } finally {
    rig.dispose();
  }
});

test("repeated failure renders a procedural fallback and suppresses repeated downloads", async (t) => {
  t.mock.method(Date, "now", () => 1000);
  const load = t.mock.method(GLTFLoader.prototype, "loadAsync", async function (url) {
    if (url === petFile("gorila", 3, 0)) throw new Error("asset unavailable");
    return local.call(this, url);
  });
  const rig = gorilla(),
    second = gorilla();
  try {
    await rig.ready;
    await second.ready;
    assert.equal(load.mock.callCount(), 2);
    for (const r of [rig, second]) {
      assert.equal(r.root.userData.fallback, true);
      assert.ok(
        r.root
          .getObjectsByProperty("isMesh", true)
          .some((o) => o.geometry.attributes.position.count > 1000),
      );
    }
    rig.animate(0, 0, { ...idle, distance: 24 });
    await rig.ready;
    assert.equal(rig.root.userData.lod, 2);
    assert.equal(rig.root.userData.fallback, false);
  } finally {
    rig.dispose();
    second.dispose();
  }
});

test("eviction releases inactive geometry and materials once while retaining a pinned model", async (t) => {
  const disposed = [];
  t.mock.method(GLTFLoader.prototype, "loadAsync", async (url) => {
    const mesh = new Mesh();
    mesh.geometry.addEventListener("dispose", () => disposed.push(url + "-geometry"));
    mesh.material.addEventListener("dispose", () => disposed.push(url + "-material"));
    return { scenes: [new Group().add(mesh), new Group().add(mesh.clone())] };
  });
  const pinned = acquirePet("held", 0);
  try {
    await pinned.load;
    for (let i = 0; i < petCacheLimit; i++) {
      const lease = acquirePet("entry" + i, 1);
      await lease.load;
      lease.release();
    }
    assert.equal(petAssetStats().entries, petCacheLimit);
    assert.deepEqual(disposed, ["entry0-geometry", "entry0-material"]);
    clearIdlePets();
    assert.equal(petAssetStats().entries, 1);
    assert.equal(disposed.length, petCacheLimit * 2);
  } finally {
    pinned.release();
  }
  clearIdlePets();
  assert.equal(disposed.length, (petCacheLimit + 1) * 2);
  assert.equal(new Set(disposed).size, (petCacheLimit + 1) * 2);
});

test("coat variants reuse palette and mesh data while each moving limb owns its deformation", async (t) => {
  const downloads = t.mock.method(GLTFLoader.prototype, "loadAsync", local);
  const palettes = t.mock.method(globalThis, "fetch", async (url) => {
    const data = await readFile(new URL("../public" + url, import.meta.url));
    return new Response(data);
  });
  const rigs = [0, 1, 1, 2].map((coat) => worldPetRig("doberman", 3, 1, false, coat));
  try {
    await Promise.all(rigs.map((r) => r.ready));
    assert.equal(downloads.mock.callCount(), 1);
    assert.equal(palettes.mock.callCount(), 2);
    const [base, first, second, other] = rigs.map(
      (r) => meshes(r).find((m) => !m.userData.flex && m.geometry.attributes._paint).geometry,
    );
    assert.equal(first, second);
    assert.equal(base.index, other.index);
    assert.equal(base.attributes.position, first.attributes.position);
    assert.notEqual(base.attributes.color, first.attributes.color);
    assert.notEqual(first.attributes.color, other.attributes.color);
    const disposed = t.mock.method(first, "dispose");
    function limb(rig) {
      const nodes = [];
      rig.root.traverse((o) => nodes.push(o));
      const slot = meshes(rig).find((m) => m.userData.flex).userData.slot;
      return nodes[slot].geometry;
    }
    const own = limb(rigs[1]),
      peer = limb(rigs[2]);
    assert.notEqual(own.attributes.position.array, peer.attributes.position.array);
    const saved = peer.attributes.position.array.slice();
    for (let i = 0; i < 10; i++) rigs[1].animate(i / 30, 1 / 30, { ...idle, speed: 5 });
    assert.deepEqual(peer.attributes.position.array, saved);
    const freed = t.mock.method(own, "dispose");
    for (const rig of rigs) rig.animate(1, 1 / 30, { ...idle, distance: 28 });
    await Promise.all(rigs.map((r) => r.ready));
    assert.equal(palettes.mock.callCount(), 2);
    assert.equal(downloads.mock.callCount(), 2);
    assert.equal(freed.mock.callCount(), 1);
    assert.ok(limb(rigs[1]).attributes.position.count < own.attributes.position.count);
    clearIdlePets();
    assert.equal(disposed.mock.callCount(), 1);
  } finally {
    for (const rig of rigs) rig.dispose();
  }
});

test("a truncated palette cannot display both the procedural surface and GLB", async (t) => {
  t.mock.method(GLTFLoader.prototype, "loadAsync", local);
  t.mock.method(globalThis, "fetch", async () => new Response(new Uint8Array(6)));
  const rig = worldPetRig("poodle", 1, 1, false, 17);
  try {
    await rig.ready;
    assert.match(rig.root.userData.loadError, /Missing coat swatch/);
    assert.equal(rig.root.userData.fallback, true);
    assert.equal(meshes(rig).length, 0);
    assert.equal(petAssetStats().refs, 0);
  } finally {
    rig.dispose();
  }
});

test("a trick can start while the first LOD is still in transit", async (t) => {
  const slow = Promise.withResolvers();
  t.mock.method(GLTFLoader.prototype, "loadAsync", async function (url) {
    await slow.promise;
    return local.call(this, url);
  });
  const rig = worldPetRig("kucing", 3, 1);
  try {
    const pending = rig.ready;
    for (let i = 0; i < 30 && rig.root.userData.fallback === undefined; i++) await flush();
    rig.animate(0.3, 0.016, { ...idle, roll: 0.4 });
    rig.root.updateMatrixWorld(true);
    rig.root.traverse((o) => assert.ok(o.matrixWorld.elements.every(Number.isFinite)));
    slow.resolve();
    await pending;
    assert.equal(rig.root.userData.lod, 0);
  } finally {
    slow.resolve();
    rig.dispose();
  }
});
