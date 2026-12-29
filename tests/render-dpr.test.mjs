import test from "node:test";
import assert from "node:assert/strict";
import { frameLimiter, renderDpr } from "../src/game/engine/quality.ts";

test("LOW is sharp by default and drops to 1 only when Auto marks it slow", () => {
  assert.deepEqual(renderDpr("LOW"), [0, 1.25]);
  assert.deepEqual(renderDpr("LOW", false), [0, 1]);
  assert.deepEqual(renderDpr("MEDIUM", false), [0, 1.25]);
  assert.deepEqual(renderDpr("HIGH", false), [0, 1.5]);
});

test("30, 45 and 60 FPS keep time across display refresh rates, mode changes and a stall", () => {
  for (const hz of [60, 90, 120, 144]) {
    const render = frameLimiter();
    let t = 0;
    for (const fps of [30, 45, 60]) {
      let frames = 0;
      for (let i = 0; i < hz * 10; i++, t += 1000 / hz) {
        if (render(t + (i % 2) * 0.4, fps)) frames++;
      }
      assert.equal(frames, fps * 10, `${hz} Hz at ${fps} FPS`);
    }
    assert.ok(render(t + 4000, 60));
    assert.ok(!render(t + 4004, 60));
  }
});

test("large Android tablets keep mobile assets and reduce pixels as automatic quality drops", async (t) => {
  globalThis.window = {
    innerWidth: 1600,
    innerHeight: 1068,
    screen: { width: 1600, height: 1068 },
    matchMedia: () => ({ matches: false }),
  };
  t.after(() => delete globalThis.window);
  const device = { hardwareConcurrency: 8, deviceMemory: 8, userAgent: "Android" };
  t.mock.getter(globalThis, "navigator", () => device);
  const tablet = await import("../src/game/engine/quality.ts?large-tablet");
  assert.equal(tablet.LOW_QUALITY, true);
  assert.equal(tablet.COMPACT_TRAFFIC, true);
  assert.equal(tablet.LOW_POWER, false);
  assert.equal(tablet.targetFps("AUTO"), 60);
  const pixels = (quality, sharp) => tablet.renderDpr(quality, sharp)[1] ** 2 * 1600 * 1068;
  assert.ok(pixels("MEDIUM", true) <= 1_200_001);
  assert.ok(pixels("MEDIUM", false) < pixels("MEDIUM", true));
  assert.ok(pixels("LOW", false) < pixels("MEDIUM", false));
  device.userAgent = "Windows";
  device.maxTouchPoints = 10;
  const laptop = await import("../src/game/engine/quality.ts?touch-laptop");
  assert.equal(laptop.LOW_QUALITY, false);
  assert.equal(laptop.COMPACT_TRAFFIC, false);
});

test("fast touch tablets can target 60 with compact assets while phones stay at 30", async (t) => {
  globalThis.window = {
    matchMedia: () => ({ matches: true }),
    innerWidth: 1280,
    innerHeight: 720,
    screen: { width: 1280, height: 800 },
  };
  t.after(() => delete globalThis.window);
  const device = { hardwareConcurrency: 8, deviceMemory: 8 };
  t.mock.getter(globalThis, "navigator", () => device);
  const tablet = await import("../src/game/engine/quality.ts?tablet");
  assert.equal(tablet.LOW_QUALITY, true);
  assert.equal(tablet.COMPACT_TRAFFIC, true);
  assert.equal(tablet.FAST_TABLET, true);
  assert.equal(tablet.targetFps("AUTO"), 60);
  assert.ok(tablet.renderDpr("HIGH")[1] ** 2 * 1280 * 800 <= 1_500_001);
  assert.ok(tablet.renderDpr("HIGH", false)[1] <= 1);
  navigator.deviceMemory = 4;
  const weak = await import("../src/game/engine/quality.ts?weak");
  assert.equal(weak.AUTO_FPS, 30);
  assert.equal(weak.CONSTRAINED, true);
  assert.equal(weak.FAST_TABLET, false);
  assert.deepEqual(weak.renderDpr("LOW"), [0, 1]);
  assert.deepEqual(weak.renderDpr("LOW", false), [0, 0.85]);
  navigator.deviceMemory = 8;
  window.screen = { width: 844, height: 390 };
  window.innerWidth = 844;
  window.innerHeight = 390;
  const phone = await import("../src/game/engine/quality.ts?phone");
  assert.equal(phone.AUTO_FPS, 30);
  assert.equal(phone.COMPACT_TRAFFIC, false);
  assert.equal(phone.CONSTRAINED, false);
  assert.equal(phone.FAST_TABLET, false);
  assert.equal(phone.targetFps(45), 45);
  assert.deepEqual(phone.renderDpr("LOW", false), [0, 1]);
  navigator.hardwareConcurrency = 4;
  const limited = await import("../src/game/engine/quality.ts?limited");
  assert.equal(limited.CONSTRAINED, true);
  assert.deepEqual(limited.renderDpr("LOW"), [0, 1]);
  assert.deepEqual(limited.renderDpr("LOW", false), [0, 0.85]);
  assert.deepEqual(limited.renderDpr("HIGH"), [0, 1.5]);
});
