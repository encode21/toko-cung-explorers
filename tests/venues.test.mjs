import { test } from "node:test";
import assert from "node:assert/strict";
import { SITES, siteAt, atGate, HABITATS } from "../src/game/venues/layout.ts";
import { animalRig } from "../src/game/venues/animals.ts";

test("eight gates, separate interiors, walkable returns and room for every court", () => {
  assert.equal(new Set(SITES.map((v) => v.key)).size, 8);
  assert.deepEqual(
    SITES.map((v) => v.courts),
    [0, 9, 6, 3, 2, 2, 1, 1],
  );
  for (const site of SITES) {
    assert.equal(
      site.price,
      site.sport === "zoo" ? 5000 : site.sport === "football" ? 150000 : 100000,
    );
    assert.equal(siteAt(site.spawn[0], site.spawn[2]), site);
    assert.equal(siteAt(site.returnPoint[0], site.returnPoint[2]), undefined);
    assert.ok(atGate(site, site.returnPoint));
    assert.ok(!atGate(site, site.spawn));
    const w = site.sport === "football" ? 16 : 5.49;
    const d = site.sport === "football" ? 25 : site.sport === "tennis" ? 11.9 : 10;
    for (const f of site.fields) {
      assert.ok(Math.abs(f.x) + w < site.width / 2 && Math.abs(f.z) + d < site.depth / 2);
      for (const g of site.fields)
        if (g !== f) assert.ok(Math.abs(f.x - g.x) > 2 * w || Math.abs(f.z - g.z) > 2 * d);
    }
  }
});
test("six animated Ragunan habitats work in both detail settings and pause without sliding", () => {
  assert.equal(HABITATS.length, 6);
  for (const low of [true, false])
    for (const [i, h] of HABITATS.entries()) {
      const rig = animalRig(i, low);
      try {
        const pose = (t) => {
          rig.animate(t);
          rig.root.updateMatrixWorld(true);
          rig.root.traverse((o) =>
            assert.ok(o.matrixWorld.elements.every(Number.isFinite), h.name),
          );
          return rig.root.position.toArray();
        };
        assert.notDeepEqual(pose(0), pose(4), h.name);
        if (i !== 0 && i !== 3) assert.deepEqual(pose(13), pose(15), h.name);
      } finally {
        rig.dispose();
      }
    }
});
