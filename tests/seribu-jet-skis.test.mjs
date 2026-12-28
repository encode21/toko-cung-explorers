import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { AnimationMixer, Group, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import {
  createExplorerRig,
  EXPLORER_URL,
  EXPLORER_SCALE,
} from "../src/game/avatar/explorer-rig.ts";
import { createRideClips } from "../src/game/avatar/ride-clips.ts";
import { sitOnJetSki } from "../src/game/avatar/saddle-pose.ts";
import { DEFAULT_EXPLORER } from "../src/identity/explorer.ts";
import { JET_SKIS, nearSeribuJetSki } from "../src/game/seribu/jet-ski-docks.ts";
import { jetSkiGeometry } from "../src/game/seribu/jet-ski-model.ts";
import { SERIBU_DECK_PANELS, SERIBU_SEA, seribuFloorY } from "../src/game/seribu/model.ts";
import { nearSeribuYacht } from "../src/game/seribu/yacht-dock.ts";
import { nearMooredSpeedboat } from "../src/game/seribu/speedboat-docks.ts";

test("moored jet skis clear the pier and other vessels and stay within the fishing exclusion", () => {
  for (const { x, z, accent } of JET_SKIS) {
    const g = jetSkiGeometry(accent);
    assert.ok(g.attributes.normal.array.every(Number.isFinite));
    g.computeBoundingBox();
    for (const a of [g.boundingBox.min.x, g.boundingBox.max.x])
      for (const b of [g.boundingBox.min.z, g.boundingBox.max.z]) {
        const u = x + a,
          v = z + b;
        assert.ok(nearSeribuJetSki(u, v));
        assert.ok(!nearSeribuYacht(u, v) && !nearMooredSpeedboat(u, v));
        assert.ok(seribuFloorY(u, v) < SERIBU_SEA + g.boundingBox.min.y);
        assert.ok(
          !SERIBU_DECK_PANELS.some(
            (d) => Math.abs(u - d.x) <= d.width / 2 && Math.abs(v - d.z) <= d.depth / 2,
          ),
        );
      }
    g.dispose();
  }
});

test("both hands reach the jet ski grips and boots stay on either side of the saddle", async () => {
  const load = (path) => {
    const b = readFileSync(new URL("../public" + path, import.meta.url));
    return new GLTFLoader()
      .setMeshoptDecoder(MeshoptDecoder)
      .parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), "");
  };
  const asset = await load(EXPLORER_URL);
  const explorer = createExplorerRig(asset.scene, asset.animations);
  const base = await load("/assets/characters/base-avatar-v2.glb");
  const legacy = { scene: base.scene, mixer: new AnimationMixer(base.scene) };
  const rideClip = (clips) => clips.find((c) => c.name === "RideBike");
  explorer.mixer.clipAction(rideClip(asset.animations)).play();
  legacy.mixer
    .clipAction(rideClip(createRideClips(base.animations.find((c) => c.name === "Sit"))))
    .play();
  const root = new Group();
  root.position.set(0, 0.65, -0.22);
  for (const age of ["adult", "child", "legacy"]) {
    const rig = age === "legacy" ? legacy : explorer;
    root.scale.setScalar(rig === explorer ? EXPLORER_SCALE : 1);
    root.add(rig.scene);
    rig.apply?.({ ...DEFAULT_EXPLORER, age });
    for (let i = 0; i < 6; i++) {
      rig.mixer.update(0.17);
      rig.updateProportions?.("RideBike");
      sitOnJetSki(rig.scene);
      root.updateMatrixWorld(true);
      for (const side of ["Left", "Right"]) {
        const bone = (name) =>
          rig.scene.getObjectByName(side + name).getWorldPosition(new Vector3());
        const hand = bone(rig === legacy ? "Hand" : "Wrist");
        const foot = bone("Foot");
        assert.ok(
          Math.abs(hand.x) > 0.2 &&
            Math.abs(hand.x) < 0.43 &&
            Math.hypot(hand.y - 1.055, hand.z - 0.15) < 0.1,
          age + " " + side + " grip",
        );
        assert.ok(
          foot.x * hand.x > 0 && Math.abs(foot.x) > 0.31 && foot.y > 0.39 && foot.y < 0.59,
          age + " " + side + " foot",
        );
      }
    }
  }
  explorer.dispose();
});
