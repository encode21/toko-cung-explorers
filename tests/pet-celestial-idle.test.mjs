import test from "node:test";
import assert from "node:assert/strict";
import { CelestialIdle } from "../src/game/pets/celestial-idle.ts";
import { detailAt } from "../src/game/pets/celestial-scene.ts";
import { schedule } from "../src/game/pets/celestial-config.ts";

const stationary = {
  speed: 0,
  ownerSpeed: 0,
  blocked: false,
  mounted: false,
  nearby: true,
  clear: true,
  special: true,
  young: false,
  delayRate: 1,
  event: null,
};
function advance(idle, seconds, patch = {}) {
  const input = { ...stationary, ...patch };
  for (let i = 0; i < Math.round(seconds * 60); i++) idle.update(1 / 60, input);
  return idle.frame;
}

test("three minutes of idle per seed preserve gesture deadlines, rest, blink and rare cooldowns", () => {
  for (const seed of [23, 437, 37, 827, 364, 902]) {
    const idle = new CelestialIdle(seed);
    const counts = {},
      starts = {};
    let previous = null,
      lastBlink = 0,
      shut = false;
    for (let frame = 0; frame < 180 * 60; frame++) {
      const f = idle.update(1 / 60, stationary);
      if (f.action !== previous) {
        if (f.action) {
          assert.equal(previous, null);
          counts[f.action] = (counts[f.action] ?? 0) + 1;
          starts[f.action] ??= f.time;
        }
        previous = f.action;
      }
      if (f.blink > 0 && !shut) {
        assert.ok(f.time - lastBlink >= 2.98 && f.time - lastBlink < 7.25);
        lastBlink = f.time;
      }
      shut = f.blink > 0;
    }
    for (const action of Object.keys(schedule)) assert.ok(counts[action], action);
    assert.equal(counts.blessing, 1);
    assert.ok(starts.blessing >= 60 && starts.blessing < 94);
    assert.ok(starts.awakening >= 90 && starts.awakening < 131);
    assert.ok(starts.awakening - starts.blessing >= 20);
    assert.ok(starts.sleep > 150);
  }
});
test("moving at four points in Awakening restores pose and lift within 0.2 s", () => {
  for (const seconds of [0.5, 3.5, 5.5, 7.5]) {
    const idle = new CelestialIdle(2);
    idle.start("awakening");
    const frame = advance(idle, seconds);
    if (seconds === 5.5) assert.equal(frame.lift, 0.3);
    advance(idle, 0.05, { speed: 1.2 });
    assert.ok(frame.weight > 0 && frame.weight < 1);
    advance(idle, 0.15, { speed: 1.2 });
    assert.equal(frame.action, null);
    assert.equal(frame.lift, 0);
    assert.equal(advance(idle, 1).action, null);
  }
});
test("a blocked social gesture is cancelled, other actions do not starve, and a long frame is bounded", () => {
  const idle = new CelestialIdle(710);
  idle.start("blessing");
  advance(idle, 3.15);
  assert.equal(advance(idle, 0.22, { clear: false }).action, null);
  const before = idle.frame.time;
  idle.update(300, stationary);
  assert.ok(idle.frame.time - before <= 0.081);
  const noSpace = new CelestialIdle(20);
  noSpace.frame.compact = true;
  noSpace.start("awakening");
  assert.equal(advance(noSpace, 5.5).lift, 0);
  for (const patch of [{ mounted: true }, { blocked: true }, { speed: 0.4 }, { ownerSpeed: 1.2 }]) {
    const other = new CelestialIdle(87);
    assert.equal(advance(other, 126, patch).action, null);
  }
  const youth = new CelestialIdle(12);
  assert.equal(advance(youth, 96, { young: true }).action, null);
});
test("distance, speed hysteresis and special slots reject jitter and replay", () => {
  assert.equal(detailAt(8.3, 2), 2);
  assert.equal(detailAt(8.3, 1), 1);
  assert.equal(detailAt(19, 0), 0);
  assert.equal(detailAt(19, 1), 1);
  const idle = new CelestialIdle(101);
  advance(idle, 1.3);
  idle.start("levitate");
  assert.equal(advance(idle, 1.6, { ownerSpeed: 0.095 }).action, "levitate");
  assert.equal(advance(idle, 0.22, { ownerSpeed: 0.25 }).action, null);
  idle.start("awakening");
  assert.equal(advance(idle, 0.22, { special: false }).action, null);
  assert.equal(advance(idle, 1).lift, 0);
});
