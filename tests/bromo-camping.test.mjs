import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { campGroundError } from "../src/game/bromo/camping-ground.ts";
import {
  campSeat,
  campRestPose,
  avoidCamps,
  satayStage,
  grillStep,
  GRILL,
  ORANGE_TENT,
  tentOptions,
} from "../src/game/bromo/camping.ts";
import { routes, setHeightData } from "../src/game/bromo/model.ts";
import { AnimationMixer, Group, MeshStandardMaterial, Raycaster, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import {
  createExplorerRig,
  EXPLORER_SCALE,
  EXPLORER_URL,
} from "../src/game/avatar/explorer-rig.ts";
import { createEmoteClips } from "../src/game/avatar/emote-clips.ts";
import { DEFAULT_EXPLORER } from "../src/identity/explorer.ts";
import { PLAYER_VISUAL_DROP } from "../src/game/world/street-props.ts";
import { tents, rentals } from "../src/game/bromo/places.ts";

setHeightData(readFileSync(new URL("../public/assets/bromo/height.bin", import.meta.url)).buffer);

test("camping allows open savanna and sand but excludes roads, walkways, buildings, steep ground and other tents", () => {
  for (const [x, z] of [
    [-3600, -2400],
    [-3800, -5200],
    [-4180, -6900],
  ])
    assert.equal(campGroundError(x, z), "");
  for (const [x, z] of [
    [-8500, -1800],
    [-5281, -6465],
    [-5423, -5499],
    [-4930, -6410],
    [tents[0].x, tents[0].z],
  ])
    assert.ok(campGroundError(x, z));
  for (const route of Object.values(routes))
    for (const [x, z] of route) assert.ok(campGroundError(x, z), "blocked road " + x + "," + z);
});

test("free color tracks the jeep, visit rentals keep their price at zero", () => {
  const [black, red, blue] = rentals.map((v) => v.paint);
  const noJeep = tentOptions({ free: ORANGE_TENT, rented: [] });
  assert.deepEqual(
    noJeep.filter((c) => !c.price).map((c) => c.paint),
    [ORANGE_TENT],
  );
  const trip = tentOptions({ free: red, rented: [blue] });
  assert.equal(trip.length, 6);
  assert.equal(trip.find((c) => c.paint === black).price, 50000);
  assert.deepEqual(
    trip.filter((c) => !c.price).map((c) => c.paint),
    [red, blue],
  );
});

test("chairs rotate with the tent and all exit points remain within the camp", () => {
  const site = { id: "test", x: -3600, z: -2400, yaw: Math.PI / 2 };
  const seat = campSeat(site, "left");
  assert.equal(seat.position[0], site.x + 4.25);
  assert.equal(seat.position[2], site.z + 1.6);
  assert.equal(campSeat(site, "bed").standPosition[0], site.x + 2.82);
  for (const slot of ["bed", "left", "right"]) {
    const [x, y, z] = campSeat(site, slot).standPosition;
    assert.ok(Math.hypot(x - site.x, z - site.z) < 5.5 && Number.isFinite(y));
  }
});

test("strollers detour on the same side in both directions and stay outside neighbouring tents", () => {
  const first = { x: 0, z: 0 },
    adjacent = { x: 11, z: 0 };
  for (const camps of [[first], [first, adjacent], [adjacent, first]]) {
    for (const x of [-4, 0, 1.8, 5.6]) {
      for (let i = -130; i <= 130; i++) {
        const a = { x, z: i / 10, yaw: 0 },
          b = { ...a, yaw: Math.PI };
        for (const at of [a, b]) {
          avoidCamps(at, camps, true);
          for (const c of camps) assert.ok(Math.hypot(at.x - c.x, at.z - c.z) >= 5.499);
        }
        assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 0.001);
        if (Math.abs(i) === 130) assert.equal(a.x, x);
      }
    }
  }
  const visitor = { ...first, yaw: 0 };
  avoidCamps(visitor, [first], false);
  assert.equal(Math.hypot(visitor.x, visitor.z), 5.5);
});

test("satay needs two cooked sides and can burn before either action", () => {
  assert.equal(satayStage(null, 0), "idle");
  for (const flipped of [false, true]) {
    const skewer = { cook: "cook", started: 1000, flipped };
    assert.equal(grillStep(null, "guest", 0), "start");
    assert.equal(grillStep(skewer, "guest", 3300), null);
    assert.equal(grillStep(skewer, "cook", 3300), flipped ? "serve" : "flip");
    assert.equal(satayStage(skewer, 3299), "cooking");
    assert.equal(satayStage(skewer, 3300), flipped ? "serve" : "flip");
    assert.equal(satayStage(skewer, 10500), "burnt");
  }
});

async function model(path) {
  const bytes = readFileSync(new URL("../public" + path, import.meta.url));
  return new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .register(() => ({
      name: "geometryOnly",
      loadMaterial: async () => new MeshStandardMaterial(),
    }))
    .parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), "");
}

test("the imported bed and folding chair support each avatar's animated hips", async () => {
  const tent = (await model("/assets/bromo/player-camp.glb")).scene;
  tent.updateMatrixWorld(true);
  const ray = new Raycaster(new Vector3(GRILL.side, 1, GRILL.front), new Vector3(0, -1, 0));
  assert.ok(
    Math.abs(ray.intersectObject(tent.getObjectByName("Grill27"))[0].point.y - GRILL.height) < 0.01,
  );
  const camp = { id: "test", x: -3600, z: -2400, yaw: 0 };
  const explorer = await model(EXPLORER_URL);
  for (const age of ["adult", "child", "base"]) {
    const base = age === "base";
    const glb = base ? await model("/assets/characters/base-avatar-v2.glb") : explorer;
    const rig = base
      ? { scene: glb.scene, mixer: new AnimationMixer(glb.scene) }
      : createExplorerRig(glb.scene, glb.animations);
    rig.apply?.({ ...DEFAULT_EXPLORER, age });
    const root = new Group();
    root.scale.setScalar(base ? 1 : EXPLORER_SCALE);
    root.add(rig.scene);
    const pants = rig.scene.getObjectByName(
      base ? "BodyBottom" : "Wardrobe_bottom_jeans_Body_V3Trousers",
    );
    const point = new Vector3();
    for (const slot of ["left", "right", "bed"]) {
      const seat = campSeat(camp, slot);
      const rest = campRestPose(seat, slot, age);
      const name = slot === "bed" ? "LieDown" : "Sit";
      rig.mixer
        .stopAllAction()
        .clipAction([...glb.animations, ...createEmoteClips()].find((c) => c.name === name))
        .play();
      rig.mixer.update(0.73);
      rig.updateProportions?.(name);
      root.updateMatrixWorld(true);
      let low = Infinity;
      for (let i = 0; i < pants.geometry.attributes.position.count; i++) {
        pants.getVertexPosition(i, point).applyMatrix4(pants.matrixWorld);
        if (Math.abs(point.z) < 0.14) low = Math.min(low, point.y);
      }
      const bottom = rest.y - seat.position[1] - PLAYER_VISUAL_DROP + low;
      let surface = 0.48;
      if (slot === "bed") {
        ray.ray.origin.set(rest.x - camp.x, 1, rest.z - camp.z);
        surface = ray.intersectObject(tent, true)[0].point.y;
      }
      assert.ok(
        Math.abs(bottom - surface) < 0.025,
        age + " " + slot + " " + bottom + " vs " + surface,
      );
    }
  }
});
