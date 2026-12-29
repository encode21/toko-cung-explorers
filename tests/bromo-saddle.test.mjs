import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { AnimationMixer, Group, MeshStandardMaterial, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import {
  createExplorerRig,
  EXPLORER_SCALE,
  EXPLORER_URL,
} from "../src/game/avatar/explorer-rig.ts";
import { createRideClips } from "../src/game/avatar/ride-clips.ts";
import { DEFAULT_EXPLORER } from "../src/identity/explorer.ts";
import { HORSE_URL, SADDLE, sitOnHorse } from "../src/game/bromo/saddle.ts";
import {
  alignRemoteHorse,
  film,
  touristAt,
  TOUR_RIDERS,
  TOUR_SECONDS,
} from "../src/game/bromo/horse.ts";
import { setHeightData, elevation } from "../src/game/bromo/model.ts";

const data = (path) => {
  const bytes = readFileSync(new URL("../public" + path, import.meta.url));
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
};
const load = (path) => {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  // Node has no browser image decoder. Keep the actual geometry, bind pose and skin weights.
  if (path === HORSE_URL)
    loader.register(() => ({
      name: "geometryOnly",
      loadMaterial: async () => new MeshStandardMaterial(),
    }));
  return loader.parseAsync(data(path), "");
};
const point = new Vector3();

function centreHeight(mesh, limit, reduce) {
  let height = limit;
  for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
    mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld);
    if (Math.abs(point.x) < 0.1 && Math.abs(point.z) < 0.08) height = reduce(height, point.y);
  }
  return height;
}

test("the rider's clothes touch the leather on the textured horse across rig sizes", async () => {
  const version = new URL(HORSE_URL, import.meta.url).searchParams.get("v");
  assert.equal(
    version,
    createHash("sha256")
      .update(new Uint8Array(data(HORSE_URL)))
      .digest("hex")
      .slice(0, 8),
  );
  const horse = (await load(HORSE_URL)).scene;
  horse.updateMatrixWorld(true);
  // The tack and the coat are separate parts of the same skin.
  let leather = -Infinity;
  horse.traverse((part) => {
    if (part.isSkinnedMesh) leather = Math.max(leather, centreHeight(part, -Infinity, Math.max));
  });
  assert.ok(Math.abs(leather - SADDLE) < 0.01, "leather at " + leather);
  const asset = await load(EXPLORER_URL);
  const explorer = createExplorerRig(asset.scene, asset.animations);
  const base = await load("/assets/characters/base-avatar-v2.glb");
  const legacy = { scene: base.scene, mixer: new AnimationMixer(base.scene) };
  const bike = (clips) => clips.find((c) => c.name === "RideBike");
  explorer.mixer.clipAction(bike(asset.animations)).play();
  legacy.mixer
    .clipAction(bike(createRideClips(base.animations.find((c) => c.name === "Sit"))))
    .play();
  const root = new Group();
  root.position.y = SADDLE;
  for (const age of ["adult", "child", "legacy"]) {
    const rig = age === "legacy" ? legacy : explorer;
    root.scale.setScalar(rig === explorer ? EXPLORER_SCALE : 1);
    root.add(rig.scene);
    rig.apply?.({ ...DEFAULT_EXPLORER, age });
    for (let i = 0; i < 8; i++) {
      rig.mixer.update(0.17);
      rig.updateProportions?.("RideBike");
      sitOnHorse(rig.scene);
      root.updateMatrixWorld(true);
      const pants = rig.scene.getObjectByName(
        rig === explorer ? "Wardrobe_bottom_jeans_Body_V3Trousers" : "BodyBottom",
      );
      const bottom = centreHeight(pants, Infinity, Math.min);
      assert.ok(bottom > leather - 0.04 && bottom < leather + 0.005, age + " " + bottom);
      for (const side of ["Left", "Right"]) {
        const foot = rig.scene.getObjectByName(side + "Foot").getWorldPosition(point);
        assert.ok(Math.abs(foot.x) > 0.31 && Math.abs(foot.z) < 0.2 && foot.y < leather - 0.1);
      }
    }
  }
  explorer.dispose();
});

test("the light NPC rig straddles the saddle at the same height as the close-up rig", async () => {
  const crowd = await load("/assets/characters/crowd.glb");
  const scene = new Group();
  scene.add(crowd.scene.getObjectByName("Body").clone());
  scene.scale.setScalar(EXPLORER_SCALE * 0.88);
  const mixer = new AnimationMixer(scene);
  mixer.clipAction(crowd.animations.find((c) => c.name === "RideBike")).play();
  mixer.update(1 / 15);
  sitOnHorse(scene);
  const knee = scene.getObjectByName("RightKnee").getWorldPosition(point);
  assert.ok(knee.x > 0.28 && Math.abs(knee.y) < 0.05);
  const hip = scene.getObjectByName("LeftLeg").getWorldPosition(point);
  assert.ok(hip.y > 0.08 && hip.y < 0.1 && Math.abs(hip.z) < 0.02);
});

test("observer horses follow the filmed grade without moving the dismount point", () => {
  setHeightData(data("/assets/bromo/height.bin"));
  const player = new Group(),
    mount = new Group();
  for (const downhill of [false, true]) {
    player.add(mount);
    for (const t of [0, 11, 18, 25, 30, 44]) {
      const p = film(t, downhill).pony;
      player.position.set(p.x, p.y, p.z);
      player.rotation.y = p.yaw;
      alignRemoteHorse(mount, player);
      assert.ok(Math.abs(mount.getWorldPosition(point).y - p.y) < 1e-6);
      assert.ok(Math.abs(mount.rotation.x + p.pitch) < 1e-6);
    }
    player.remove(mount);
    const end = film(44, downhill).pony;
    assert.deepEqual(player.position.toArray(), [end.x, end.y, end.z]);
    assert.equal(player.rotation.x, 0);
  }
});

test("tourists walk continuous, separated lanes and leave both boarding areas clear", () => {
  setHeightData(data("/assets/bromo/height.bin"));
  let previous = touristAt(0, 0);
  for (let t = 0.25; t < TOUR_SECONDS + 0.25; t += 0.25) {
    const p = touristAt(0, t);
    const speed = Math.hypot(p.x - previous.x, p.z - previous.z) * 4;
    assert.ok(speed > 1.2 && speed < 1.9);
    assert.ok(Math.cos(p.yaw - previous.yaw) > 0.96);
    assert.ok(Math.abs(p.y - elevation(p.x, p.z)) < 0.28);
    assert.ok(Math.hypot(p.x + 4953.5, p.z + 6353) > 8);
    assert.ok(Math.hypot(p.x + 5417.8, p.z + 5799) > 5);
    previous = p;
    for (let i = 1; i < TOUR_RIDERS; i++) {
      const other = touristAt(i, t);
      assert.ok(Math.hypot(p.x - other.x, p.z - other.z) > 3);
    }
  }
});
