import test from "node:test";
import assert from "node:assert/strict";
import RAPIER from "@dimforge/rapier3d-compat";
import { createFollower, follow, followStop, kinds } from "../src/game/pets/model.ts";
import { isCat } from "../src/game/pets/catCoats.ts";
import { besideOwner, escort } from "../src/game/pets/escort.ts";
import { escortGround } from "../src/game/pets/escort-ground.ts";

const gap = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const land = () => 0;

test("cats of all ages and eggs keep their original exact path and idle timings", () => {
  for (const [kind, stage] of [
    ...["kucing", "oyen", "persia", "nila"].flatMap((k) => [0, 1, 2, 3].map((n) => [k, n])),
    ["naga", 4],
  ]) {
    const pet = createFollower([0, 0, 0], 1, 4),
      expected = structuredClone(pet);
    for (let i = 0; i < 360; i++) {
      const owner = [Math.min(i, 90) * 0.06, 0, Math.max(0, Math.min(i - 90, 100) * 0.08)];
      if (i >= 300) owner[0] += 100;
      follow(expected, owner, 0.5, 1 / 60, followStop(kind, stage));
      escort(pet, owner, 0.5, 1 / 60, kind, stage, () =>
        assert.fail("no shoulder checks for cats"),
      );
      assert.deepEqual(pet, expected, kind);
    }
  }
});

test("companions vary their lead, leave the camera clear and settle within care range at every age", () => {
  for (const kind of kinds.filter((k) => !isCat(k)))
    for (const stage of [0, 1, 2, 3])
      for (const fps of [30, 60]) {
        const owner = [0, 0, 0],
          stop = followStop(kind, stage);
        const pet = besideOwner(owner, 0, stop, land);
        let maxLead = -Infinity,
          minLead = Infinity;
        for (const pace of [1.2, 3.6, 7.4, 9, 0]) {
          for (let i = 0; i < fps * 3; i++) {
            const prev = [...pet.position],
              yaw = pet.yaw;
            owner[2] += pace / fps;
            escort(pet, owner, 0, 1 / fps, kind, stage, land);
            assert(Math.abs(pet.speed - gap(prev, pet.position) * fps) < 1e-7, kind);
            assert(pet.speed <= 9.001 && Math.abs(pet.yaw - yaw) < 9.01 / fps, kind);
            if (pace && i > fps) {
              assert(pet.position[0] < -stop * 0.93, kind);
              const lead = pet.position[2] - owner[2];
              maxLead = Math.max(maxLead, lead);
              minLead = Math.min(minLead, lead);
              if (stage === 3 && pace === 7.4 && ["naga_mecha", "feniks", "pegasus"].includes(kind))
                assert(Math.abs(pet.position[0]) > (kind === "pegasus" ? 2.5 : 3.75), kind);
            }
          }
        }
        assert(maxLead > 0.4 && minLead < 0.15, kind);
        assert.equal(pet.speed, 0, kind);
        assert(gap(pet.position, owner) < 2.6, kind);
        const at = [...pet.position];
        for (let i = 0; i < fps * 2; i++)
          escort(pet, [0.015 * Math.sin(i), 0, owner[2]], i / fps, 1 / fps, kind, stage, land);
        assert.deepEqual(pet.position, at, kind);
      }
});

test("a pet waits when approached, faces the owner and rejoins on departure", () => {
  for (const fps of [30, 60]) {
    const owner = [0, 0, 0],
      pet = besideOwner(owner, 0, followStop("gorila", 3), land);
    const at = [...pet.position];
    for (let i = 0; i < fps * 2; i++) {
      owner[0] = -Math.min(1.5, (i * 3) / fps);
      escort(pet, owner, -Math.PI / 2, 1 / fps, "gorila", 3, land);
      assert.deepEqual(pet.position, at);
    }
    assert(Math.sin(pet.yaw) > 0.99);
    for (let i = 0; i < fps * 3; i++) {
      owner[2] += 3.6 / fps;
      escort(pet, owner, 0, 1 / fps, "gorila", 3, land);
    }
    assert(pet.position[2] > 10 && pet.speed > 1);
    const other = [100, 0, 250];
    escort(pet, other, 0.7, 1 / fps, "gorila", 3, land);
    assert.deepEqual(pet, besideOwner(other, 0.7, followStop("gorila", 3), land));
  }
});

test("a reversal keeps the same world side and a blocked lane falls back to the trail", () => {
  const owner = [0, 0, 0],
    pet = besideOwner(owner, 0, 2.15, land);
  for (const sign of [1, -1])
    for (let i = 0; i < 180; i++) {
      owner[2] += (sign * 3.6) / 60;
      escort(pet, owner, 0, 1 / 60, "naga", 3, land);
      assert(pet.position[0] < -1.8);
    }
  for (let i = 0; i < 240; i++) {
    owner[2] -= 3.6 / 60;
    escort(pet, owner, 0, 1 / 60, "naga", 3, () => null);
  }
  assert(Math.abs(pet.position[0]) < 0.01);
  assert(pet.position[2] > owner[2]);
  for (let i = 0; i < 180; i++) {
    owner[2] -= 3.6 / 60;
    escort(pet, owner, 0, 1 / 60, "naga", 3, (_, goal) => (goal[0] < 0 ? null : 0));
  }
  assert(pet.position[0] > 2);
});

test("side probes reject walls and missing floors, skip sensors, and respect an elevated floor", async () => {
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  try {
    const box = (x, y, z, w, h, d, sensor = false) =>
      world.createCollider(
        RAPIER.ColliderDesc.cuboid(w, h, d).setTranslation(x, y, z).setSensor(sensor),
      );
    box(0, -0.1, 0, 5, 0.1, 5);
    box(-0.8, 0.8, 0, 0.1, 0.8, 2);
    box(0.8, 0.8, 0, 0.1, 0.8, 2, true);
    box(2, 0.05, 0, 0.5, 0.05, 0.5);
    world.step();
    const ground = escortGround({ world, rapier: RAPIER });
    const owner = [0, 0, 0];
    assert.equal(ground(owner, [-2, 0, 0], owner), null);
    assert.equal(ground(owner, [7, 0, 0], owner), null);
    const pet = besideOwner(owner, 0, 2, ground);
    assert.equal(pet.position[0], 2);
    assert(Math.abs(pet.position[1] - 0.1) < 0.001);
  } finally {
    world.free();
  }
});

test("approaching a newly summoned companion stops it instead of pushing it away", () => {
  const owner = [0, 0, 0],
    pet = besideOwner(owner, 0, 2.15, land, 4);
  assert.equal(pet.position[0], -4);
  for (let i = 0; i < 10; i++) escort(pet, owner, 0, 1 / 60, "naga", 3, land);
  assert(pet.speed > 0);
  const initial = [...pet.position];
  for (let i = 0; i < 36; i++) {
    owner[0] -= 0.06;
    escort(pet, owner, 0, 1 / 60, "naga", 3, land);
  }
  assert.deepEqual(pet.position, initial);
});

test("a dismount lands on the ground and an owner's jump does not lift the pet", () => {
  const owner = [0, 1.04, 0],
    pet = besideOwner(owner, 0, 2.19);
  for (const y of [1.04, 0.87, 0.25, 0, 0.5, 1.05, 0.1, 0]) {
    owner[1] = y;
    escort(pet, owner, Math.PI, 1 / 30, "gorila", 3, land);
    if (y < 1.04) assert.equal(pet.position[1], 0);
    assert.equal(pet.speed, 0);
  }
});

test("a wall on the preferred side sends the pet around it and into the free lane", async () => {
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  try {
    world.createCollider(RAPIER.ColliderDesc.cuboid(30, 0.1, 30).setTranslation(0, -0.1, 14));
    world.createCollider(RAPIER.ColliderDesc.cuboid(2.2, 1, 5).setTranslation(-3, 1, 15));
    world.step();
    const ground = escortGround({ world, rapier: RAPIER });
    for (const fps of [30, 60])
      for (const speed of [1.2, 3.6, 7.4, 9]) {
        const owner = [0, 0, 0],
          pet = besideOwner(owner, 0, 2.15, ground);
        assert(pet.position[0] < -2);
        while (owner[2] < 33) {
          owner[2] += speed / fps;
          escort(pet, owner, 0, 1 / fps, "naga", 3, ground);
          const [x, , z] = pet.position;
          assert(x >= -0.8 || z < 10 || z > 20, [fps, speed, x, z].join(" "));
        }
        assert(pet.position[0] > 1.5);
      }
  } finally {
    world.free();
  }
});
