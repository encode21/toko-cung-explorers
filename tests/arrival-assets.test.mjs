import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { act, createRoot } from "@react-three/fiber";
import { ArrivalContext, createArrivalAssets } from "../src/game/engine/arrival-assets.ts";
import { OptionalAsset } from "../src/game/engine/OptionalAsset.tsx";
import { LOADER_TIMEOUT_MS } from "../src/ui/hud/travel-loader.ts";

test("the arrival cover waits for landing, suspended visuals, parts and two draws", async () => {
  const root = createRoot({ width: 844, height: 390 });
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  try {
    await root.configure({
      frameloop: "never",
      gl: { setSize() {}, setPixelRatio() {}, render() {} },
    });
    const arrival = createArrivalAssets();
    const model = Promise.withResolvers();
    let loading = true;
    function Glb() {
      if (loading) throw model.promise;
      return null;
    }
    await act(async () => {
      root.render(
        createElement(
          ArrivalContext.Provider,
          { value: arrival },
          createElement(OptionalAsset, null, createElement(Glb)),
        ),
      );
    });
    for (let i = 0; i < 10; i++) assert.equal(arrival.ready(true), false);
    const releaseParts = arrival.hold();
    await act(async () => {
      loading = false;
      model.resolve();
    });
    for (let i = 0; i < 5; i++) assert.equal(arrival.ready(true), false);
    releaseParts();
    assert.equal(arrival.ready(false), false);
    assert.equal(arrival.ready(true), false);
    assert.equal(arrival.ready(true), false);
    assert.equal(arrival.ready(true), true);
  } finally {
    await act(async () => root.unmount());
    delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  }
});

test("a stalled optional model cannot hold the next location or exhaust the scene deadline", () => {
  const stalled = createArrivalAssets();
  const next = createArrivalAssets();
  stalled.hold();
  assert.equal(stalled.ready(true, 0), false);
  for (let i = 0; i < 5; i++) next.ready(true, i);
  assert.equal(next.ready(true, 6), true);
  assert.equal(stalled.ready(true, 5000), false);
  for (let i = 5; i > 0; i--) stalled.ready(true, LOADER_TIMEOUT_MS - i);
  assert.equal(stalled.ready(true, LOADER_TIMEOUT_MS - 1), true);
  assert.equal(stalled.ready(true, LOADER_TIMEOUT_MS), true);
});
