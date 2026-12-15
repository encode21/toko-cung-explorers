import assert from "node:assert/strict";
import * as T from "three";
import { mergeParts } from "../src/game/assets/merge-parts.ts";

// Indexed + non-indexed shapes merge; each part keeps its colour and transform.
const box = new T.BoxGeometry(1, 1, 1),
  tri = new T.BufferGeometry().setAttribute(
    "position",
    new T.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3),
  );
const parts = [
  { p: [10, 0, 0], s: [2, 2, 2], color: "#ff0000", shape: "box" },
  { p: [0, 5, 0], s: [1, 1, 1], color: "#0000ff", shape: "tri" },
];
const g = mergeParts(parts, (p) => (p.shape === "box" ? box : tri));
const pos = g.getAttribute("position"),
  col = g.getAttribute("color");
assert.equal(pos.count, 36 + 3);
assert.equal(g.index, null);
assert.ok(g.getAttribute("normal"));
assert.equal(pos.getX(0) >= 9 && pos.getX(0) <= 11, true, "box moved and scaled");
assert.deepEqual([col.getX(0), col.getY(0), col.getZ(0)], [1, 0, 0]);
assert.equal(pos.getY(36), 5, "triangle moved");
assert.deepEqual([col.getX(36), col.getY(36), col.getZ(36)], [0, 0, 1]);
console.log("PASS merge-parts");
