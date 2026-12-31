import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const { position, indices, panels, groups } = JSON.parse(readFileSync(process.argv[2]));
assert.equal(panels.length, 21);
assert.equal(groups.length, panels.length);
const edges = new Map(),
  seam = new Map(),
  rootIds = new Set();
const key = (a, b) => (a < b ? a + ":" + b : b + ":" + a);
const add = (map, id) => map.set(id, (map.get(id) ?? 0) + 1);
for (let n = 0; n < indices.length; n += 3) {
  for (let i = 0; i < 3; i++) add(edges, key(indices[n + i], indices[n + ((i + 1) % 3)]));
}
const paths = panels.map(({ base, outer, hem, tips, branch, crownFaces }, k) => {
  const g = new Set(groups[k]);
  function trace(path, atRoot = false) {
    path.forEach((v, i) => {
      assert(v >= 0 && v < position.length / 3 && g.has(v));
      if (atRoot) rootIds.add(v);
      if (i === 0) return;
      const edge = key(v, path[i - 1]);
      assert(edges.has(edge), "Missing edge " + edge + " in " + (k + 1));
      if (atRoot) add(seam, edge);
    });
  }
  trace(base, true);
  assert.deepEqual(outer[1], panels[(k + 1) % panels.length].outer[0]);
  for (const side of [0, 1]) {
    const i = -side;
    assert.equal(base.at(i), outer[side][0]);
    assert.equal(hem.at(i), outer[side].at(-1));
    trace([...outer[side], ...tips.map((row) => row.at(i))]);
  }
  assert.equal(new Set(tips.at(-1)).size, 1);
  if (branch) {
    assert.equal(k, branch.parent);
    for (const row of branch.roots) trace(row);
  }
  return {
    lock: k + 1,
    root: base,
    tip: tips.at(-1)[0],
    vertices: g.size,
    crownFaces,
    branchFaces: branch?.faces ?? 0,
  };
});
for (const [edge, count] of seam) {
  assert.equal(count, 2);
  assert.equal(edges.get(edge), 2);
}
assert.equal(rootIds.size, seam.size + 1);
assert.equal(new Set(paths.map((p) => p.tip)).size, paths.length);
console.log(
  JSON.stringify(
    {
      locks: paths.length,
      branches: paths.filter((p) => p.branchFaces).length,
      sharedPartVertices: rootIds.size,
      sharedPartEdges: seam.size,
      paths,
    },
    null,
    2,
  ),
);
