import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { AnimationMixer, Euler, MathUtils, Quaternion, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { dungeonStride, dungeonStroke, guardianRise } from "../src/game/arena/dungeon-motion.ts";
import { riseTicks } from "../relay/arena-world.mjs";

test("dormant guardians stay buried and interpolate only one relay packet when surfacing", () => {
  for (const boss of [false, true]) {
    const total = riseTicks(boss);
    const b = { boss, rise: total };
    assert.equal(guardianRise(b, 1), 0);
    b.rise--;
    assert.ok(guardianRise(b, 1 / 60) > guardianRise(b, 0));
    assert.equal(guardianRise(b, 2), 3 / total);
    b.rise = 0;
    assert.equal(guardianRise(b, 0), 1);
  }
});

test("a dungeon overhead stroke winds up and settles at the same angle across frame rates", () => {
  const peaks = [30, 60, 120].map((fps) => {
    let lean = 0,
      peak = 0;
    for (let i = 0; i <= fps; i++) {
      const { pitch } = dungeonStroke(Math.min(1, i / (fps * 0.86)));
      lean = MathUtils.damp(lean, pitch, 24, 1 / fps);
      peak = Math.max(peak, lean);
    }
    assert.ok(Math.abs(lean) < 0.002);
    return peak;
  });
  assert.ok(peaks[0] > 0.24 && Math.max(...peaks) < 0.29);
  assert.ok(Math.max(...peaks) - Math.min(...peaks) < 0.01);
});

test("the dungeon stride redirects both boots and preserves the mixed pose between frames", async () => {
  const glb = await readFile(new URL("../public/assets/characters/chibi-v4.glb", import.meta.url));
  const { scene, animations } = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength), "");
  const mixer = new AnimationMixer(scene);
  const run = animations.find((clip) => clip.name === "Run");
  mixer.clipAction(run).play();
  const rig = dungeonStride(scene);
  const turn = new Quaternion().setFromEuler(new Euler(0.1, -0.46, 0.12));
  const feet = ["LeftFoot", "RightFoot"].map((name) => scene.getObjectByName(name));
  const point = (foot) => foot.getWorldPosition(new Vector3());
  for (let i = 0; i < 24; i++) {
    mixer.setTime((i * run.duration) / 24);
    const rest = feet.map(point);
    for (const direction of [new Vector3(0, 0, -7), new Vector3(7, 0, 0), new Vector3(-7, 0, 0)]) {
      rig.apply(turn, direction, 0.12, 0);
      for (const [index, foot] of feet.entries()) {
        const moved = point(foot).applyQuaternion(turn);
        const start = rest[index];
        assert.ok(Math.abs(moved.y - start.y) < 0.04, "foot lift follows the run clip");
        if (direction.z) assert.ok(Math.abs(moved.z + start.z) < 0.12, "backstep");
        else assert.ok(Math.abs(moved.z) < 0.08, "sidestep");
      }
      rig.restore();
      feet.forEach((foot, index) => assert.ok(point(foot).distanceTo(rest[index]) < 1e-6));
    }
  }
});
