import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { act, createRoot, extend } from "@react-three/fiber";
import * as T from "three";
import { CastNet } from "../src/game/fleet/CastNet.tsx";
import { bitePhase } from "../src/game/fleet/voyage.ts";
import { takeSplashes } from "../src/game/swimming/splash-pool.ts";

test("the net and HUD stop signalling once the server's haul window closes", () => {
  assert.equal(bitePhase(null, 10000), "waiting");
  assert.equal(bitePhase(5000, 4699), "waiting");
  assert.equal(bitePhase(5000, 4700), "biting");
  assert.equal(bitePhase(5000, 8000), "biting");
  assert.equal(bitePhase(5000, 8001), "missed");
});

test("the cast opens offshore, cues one bite, then folds back toward the hand", async () => {
  extend(T);
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const root = createRoot({ width: 844, height: 390 });
  try {
    await root.configure({
      frameloop: "never",
      gl: { render() {}, setSize() {}, setPixelRatio() {} },
    });
    const hand = new T.Vector3(0, 1.4, 0.1);
    const props = { origin: [0, 1.5, 0], hand, netOut: false, biteAt: null, reducedMotion: false };
    let state;
    async function show(time, changes) {
      Object.assign(props, changes);
      await act(async () => {
        state = root.render(createElement(CastNet, { now: Date.now, ...props })).getState();
      });
      state.advance(time);
    }
    await show(0, {});
    const net = state.scene.getObjectByName("CastNet");
    const weave = net.getObjectByProperty("isLineSegments", true);
    const rope = net.getObjectByProperty("isMesh", true);
    assert.equal(net.visible, false);
    await show(1, { netOut: true });
    state.advance(1.6);
    assert.ok(net.visible && weave.getWorldPosition(new T.Vector3()).y > hand.y);
    const airborne = weave.scale.x;
    hand.x -= 0.15;
    state.advance(2.3);
    const landed = weave.scale.x;
    assert.ok(landed > airborne && airborne > 0);
    assert.ok(rope.localToWorld(new T.Vector3(0, -0.5, 0)).distanceTo(hand) < 1e-5);
    assert.equal(takeSplashes().length, 1);
    await show(3, { biteAt: Date.now() });
    state.advance(3.2);
    assert.equal(takeSplashes().length, 1, "the bite effect only fires once");
    assert.equal(weave.material.color.getHexString(), "ffdf87");
    await show(3.5, { biteAt: Date.now() - 3001 });
    assert.equal(weave.material.color.getHexString(), "d0f6ec");
    await show(4, { netOut: false, biteAt: null });
    state.advance(4.6);
    assert.ok(net.visible && weave.scale.x < landed);
    state.advance(5.2);
    assert.equal(net.visible, false);

    await show(6, { netOut: true, reducedMotion: true });
    assert.ok(net.visible && weave.scale.x === landed);
    await show(7, { netOut: false });
    assert.equal(net.visible, false);
    assert.equal(takeSplashes().length, 0);
  } finally {
    await act(async () => root.unmount());
    delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  }
});
