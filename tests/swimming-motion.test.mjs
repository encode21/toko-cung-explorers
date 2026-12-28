import assert from "node:assert/strict";
import test from "node:test";
import { WORLD_GRAVITY } from "../src/game/player/movement.ts";
import { DECK_Y, SUITE_BASIN, SX } from "../src/game/seribu/model.ts";
import {
  diveMode,
  diveDepth,
  SWIM_JUMP_SPEED,
  SWIM_SPEED,
  swimPhase,
  swimVelocity,
  swimVerticalVelocity,
  waterAt,
} from "../src/game/swimming/model.ts";
import { PLAYER_VISUAL_DROP as feet } from "../src/game/world/street-props.ts";

const sea = waterAt(-565, -42);
const { minX, maxX, minZ, maxZ } = SUITE_BASIN;
const pool = waterAt((minX + maxX) / 2, (minZ + maxZ) / 2);

test("leaving the shallows or landing on a pier or dry bank restores walking", () => {
  const shallows = { surface: 0, depth: 0.4, floor: -0.4 };
  assert.equal(swimPhase("swim", shallows, shallows.floor, 0, true, false), "dry");
  assert.equal(swimPhase("jump", sea, DECK_Y, 0, true, false), "dry");
  assert.equal(swimPhase("jump", null, 0, 0, true, false), "dry");
});

for (const hz of [30, 40, 60]) {
  const dt = 1 / hz;
  test(`swimming eases into motion, turns and brakes at ${hz} Hz`, () => {
    let v = { x: 0, z: 0 };
    function steer(x, z) {
      const target = { x, z };
      for (let i = 0; i < hz; i++) {
        const next = swimVelocity(v, target, dt, false);
        assert.ok(Math.hypot(next.x, next.z) <= SWIM_SPEED + 1e-6);
        if (i === 0) {
          assert.ok(Math.hypot(next.x - v.x, next.z - v.z) > 0);
          assert.ok(Math.hypot(next.x - x, next.z - z) > 0.1, "no instant snap");
        }
        v = next;
      }
      assert.ok(Math.hypot(v.x - x, v.z - z) < 0.05);
    }
    steer(SWIM_SPEED, 0);
    steer(0, SWIM_SPEED);
    const idle = { x: 0, z: 0 };
    const glide = swimVelocity(v, idle, dt, true);
    assert.ok(glide.z > swimVelocity(v, idle, dt, false).z && glide.z < v.z);
    steer(0, 0);
  });

  for (const [name, water] of [
    ["sea", sea],
    ["pool", pool],
  ]) {
    test(`one ${name} jump clears the deck and settles back into swimming at ${hz} Hz`, () => {
      const rest = water.surface - 0.1;
      let y = rest,
        peak = y,
        vy = SWIM_JUMP_SPEED;
      let phase = swimPhase("swim", water, y - feet, 0, false, true);
      assert.equal(phase, "jump");
      assert.equal(swimPhase(phase, water, y - feet, vy, false, false), "jump");
      // A repeated press in the air must not re-launch or interrupt the ascent.
      for (let i = 0; i < 2 * hz && phase === "jump"; i++) {
        vy += WORLD_GRAVITY * dt;
        y += vy * dt;
        peak = Math.max(peak, y);
        phase = swimPhase(phase, water, y - feet, vy, false, true);
      }
      assert.ok(peak - feet > DECK_Y);
      assert.ok(vy < 0 && y - feet < water.surface);
      assert.equal(phase, "swim");
      for (let i = 0; i < 2 * hz; i++) {
        vy = swimVerticalVelocity(y, water.surface, vy, dt);
        y += vy * dt;
        assert.equal(swimPhase("swim", water, y - feet, vy, false, false), "swim");
      }
      assert.ok(Math.abs(y - rest) < 0.01);
    });
  }
}

test("a dive needs deep water and releases automatically in the shallows", () => {
  assert.equal(diveMode(null, pool, true, false), null);
  assert.equal(diveMode(null, sea, false, false), null);
  assert.equal(diveMode(null, sea, true, false), "ready");
  assert.equal(diveMode("diving", sea, true, true), "ready");
  assert.equal(diveMode("diving", { ...sea, depth: 2.14 }, true, false), "diving");
  assert.equal(diveMode("diving", { ...sea, depth: 2 }, true, false), null);
  assert.equal(diveMode("diving", null, false, false), null);
  assert.equal(diveMode("diving", sea, false, false), null);
});

for (const hz of [30, 60, 120]) {
  test(`diving in Seribu clears the seabed and returns smoothly at ${hz} Hz`, () => {
    const water = waterAt(SX - 18, -46);
    let y = water.surface - 0.1,
      vy = 0;
    for (const down of [true, false]) {
      for (let i = 0; i < hz * 2; i++) {
        vy = swimVerticalVelocity(y, water.surface, vy, 1 / hz, down ? diveDepth(water) : 0.1);
        assert.ok(vy >= -2 && vy <= 3.2);
        y += vy / hz;
        assert.ok(y - feet > water.floor);
        assert.equal(swimPhase("swim", water, y - feet, vy, false, false), "swim");
      }
      assert.ok(Math.abs(y - water.surface + (down ? 2.55 : 0.1)) < 0.015);
    }
  });
}
