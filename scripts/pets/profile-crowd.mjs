// Node-only isolation of the visual scheduler. Do not interpret these CPU timings as FPS.
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { Group } from "three";
import "../../tests/pet-assets.mjs";
import { worldPetRig as procedural } from "../../src/game/pets/companion.ts";
import { worldPetRig as hybrid, positionRider } from "../../src/game/pets/hybrid.ts";
import { PetAnimationClock } from "../../src/game/pets/pet-lod.ts";
import { mountType } from "../../src/game/pets/ride.ts";
import { petAssetStats, clearIdlePets } from "../../src/game/pets/pet-cache.ts";
import { lineup } from "./benchmark-lineup.mjs";

const frames = 120;
const dt = 1 / 60;
const samples = [];
const groups = [];
for (const [name, factory, schedule] of [
  ["procedural", procedural, false],
  ["hybridPerFrame", hybrid, false],
  ["hybridScheduled", hybrid, true],
]) {
  const actors = [];
  // Two of every converted model. Five are outside the frustum after warming up.
  for (let i = 0; i < 30; i++) {
    const kind = lineup[i % 15];
    const local = i === 0,
      mounted = i < 15 && !!mountType(kind),
      flying = mounted && mountType(kind) === "air";
    const rig = factory(kind, 3, 1, mounted);
    const seat = new Group();
    const distance = [3, 14, 30, 14, 30, 3][i % 6];
    const pose = { distance, speed: flying ? 12 : 2.1, happy: Infinity, roll: 0, sit: 0 };
    const clock = new PetAnimationClock(i);
    rig.animate(0, dt, pose, flying);
    await rig.ready;
    if (factory === hybrid)
      assert.equal(rig.root.userData.lod, distance === 3 ? 0 : distance === 14 ? 1 : 2);
    actors.push({ local, mounted, flying, clock, rig, seat, pose, visible: i < 25 });
  }
  let t = 0;
  function sample() {
    let poses = 0;
    const start = performance.now();
    for (let f = 0; f < frames; f++) {
      t += dt;
      for (const a of actors) {
        const step = schedule
          ? a.clock.step(dt, a.pose.distance, a.visible, a.local, a.mounted)
          : dt;
        if (step) {
          a.rig.animate(t, step, a.pose, a.flying);
          poses++;
        }
        if (a.mounted) positionRider(a.seat, a.rig);
        a.rig.root.updateMatrixWorld(true);
      }
    }
    return { ms: (performance.now() - start) / frames, poses };
  }
  groups.push({ name, actors, sample, times: [], counts: [] });
}
for (const g of groups) g.sample();
// Rotate order so one controller isn't always first after a pause.
for (let run = 0; run < 9; run++) {
  for (let k = 0; k < groups.length; k++) {
    const g = groups[(k + run) % groups.length];
    const r = g.sample();
    g.times.push(+r.ms.toFixed(4));
    g.counts.push(r.poses);
  }
}
for (const g of groups) {
  const median = (values) => [...values].sort((a, b) => a - b)[4];
  samples.push({
    name: g.name,
    frames,
    poses: median(g.counts),
    medianMs: median(g.times),
    times: g.times,
  });
  for (const a of g.actors) a.rig.dispose();
}
clearIdlePets();
assert.equal(petAssetStats().refs, 0);
assert.equal(petAssetStats().entries, 0);
console.table(samples.map(({ name, poses, medianMs }) => ({ name, poses, medianMs })));
await writeFile(
  process.env.PET_PROFILE ?? "docs/qa/pet-glb/crowd.json",
  JSON.stringify({ node: process.version, actors: 30, visible: 25, samples }, null, 2) + "\n",
);
