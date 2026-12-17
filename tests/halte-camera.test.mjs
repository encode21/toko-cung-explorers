import test from "node:test";
import assert from "node:assert/strict";
import { halteCameraCeiling } from "../src/game/world/halte-camera.ts";
import { BRT_BRIDGE, BRT_PLATFORM, BRT_STOPS } from "../src/game/world/transjakarta.ts";
import { HALTE, JPO, MARKET_HALTE } from "../src/game/world/halte-jpo.ts";

test("halts switch to a low camera only at pedestrian floor level", () => {
  for (const [x, z, roof] of [
    [HALTE.x, HALTE.z, 3.05],
    [MARKET_HALTE.x, MARKET_HALTE.z, 2.6],
    [-36.5, -47, 2.6],
  ]) {
    assert.equal(halteCameraCeiling({ x, y: 1, z }), roof);
    assert.equal(halteCameraCeiling({ x, y: roof + 0.83, z }), null);
  }
  assert.equal(halteCameraCeiling({ x: 5994.5, y: 1, z: 2993 }, [6000, 0, 3000]), 2.6);
  assert.equal(halteCameraCeiling({ x: HALTE.x, y: 1, z: HALTE.z }, [6000, 0, 3000]), null);
});
test("JPO camera follows the elevated deck and both ramps, never the road below", () => {
  assert.equal(halteCameraCeiling({ x: JPO.x, y: JPO.height + 0.83, z: 20 }), 7.55);
  assert.equal(halteCameraCeiling({ x: JPO.x, y: 0.83, z: 20 }), null);
  for (const [side, z] of [
    [1, JPO.southZ],
    [-1, JPO.northZ],
  ]) {
    for (let along = 0; along <= JPO.run; along += 0.5) {
      const foot = JPO.height * (1 - along / JPO.run);
      const roof = halteCameraCeiling({
        x: JPO.x + side * (JPO.width / 2 + along),
        y: foot + 0.83,
        z,
      });
      assert(roof !== null && roof > foot + 2.2, `stairs ${side} at ${along}`);
    }
  }
  assert.equal(halteCameraCeiling({ x: 45, y: 0.83, z: 22 }), null);
});

test("stair entry has a stable high ceiling and a small exit margin", () => {
  for (const [x, z] of [
    [14.5, 12.4],
    [-9.5, 27.4],
  ]) {
    assert.equal(halteCameraCeiling({ x, y: 1.03, z }), 7.55);
    assert.equal(halteCameraCeiling({ x, y: 1.03, z: z + 1.5 }, undefined, 0.35), 7.55);
  }
});

test("median platform roofs lower the camera over the deck but not in the bus lane", () => {
  for (const {
    board: [x, y, z],
    pose,
  } of BRT_STOPS) {
    assert.equal(halteCameraCeiling({ x, y, z }), BRT_PLATFORM.roof);
    assert.equal(halteCameraCeiling({ ...pose, y }), null);
  }
});

test("JPO camera follows three flights in every orientation and leaves the carriageway open", () => {
  const { height, stairsX, stairStart, z, halfDepth } = BRT_BRIDGE;
  for (const stop of BRT_STOPS) {
    const c = Math.round(Math.cos(stop.yaw)),
      s = Math.round(Math.sin(stop.yaw));
    const point = (side, along, y) => ({
      x: stop.board[0] + c * side + s * along,
      z: stop.board[2] - s * side + c * along,
      y: y + 0.83,
    });
    for (const side of [-BRT_BRIDGE.busStairsX, 0, stairsX]) {
      const bottom = side ? BRT_BRIDGE.floor : BRT_PLATFORM.height;
      const start = side ? stairStart : BRT_PLATFORM.length / 2;
      for (let k = 0; k <= 20; k++) {
        const y = bottom + ((height - bottom) * k) / 20;
        const ceil = halteCameraCeiling(point(side, start + ((z - halfDepth - start) * k) / 20, y));
        assert(ceil > y + 2.2, stop.id);
      }
      assert.equal(halteCameraCeiling(point(side, z, height)), height + 2.6);
    }
    assert.equal(halteCameraCeiling(point(6, z, 0.042)), null);
  }
});
