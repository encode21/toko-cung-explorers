import test from "node:test";
import assert from "node:assert/strict";
import { ALL_SITES, atGate, siteAt, siteByKey } from "../src/game/venues/layout.ts";
import { GBK, GBK_ARENAS, GBK_FIELDS, GBK_PARK } from "../src/game/world/gbk-layout.ts";
import { parkingFor } from "../src/game/navigation/roads.ts";
import { contains, rect, intersects } from "../src/game/world/outdoor-layout.ts";
import {
  JAKARTA_GROUND_ROADS,
  JAKARTA_BLOCKS,
  VISITOR_PARKING,
  nearSemanggiRamp,
} from "../src/game/world/jakarta.ts";

const sites = ALL_SITES.filter(
  (s) => ["gbk", "basketball", "tennis"].includes(s.key) || s.sport === "explore",
);
const facilities = [
  ...sites.map(({ key, marker: [x, z], size: [w, d] }) => [key, x, z, w, d]),
  ...GBK_FIELDS,
];
test("Senayan arenas share a walkable park clear of city buildings, streets and Semanggi", () => {
  const reserved = [
    ...JAKARTA_GROUND_ROADS.map((r) => r.bounds),
    ...JAKARTA_BLOCKS.map((b) => rect(b.x, b.z, b.w, b.d)),
    ...VISITOR_PARKING.map((p) => p.bounds),
  ];
  for (const [name, x, z, w, d] of facilities) {
    const b = rect(x, z, w, d);
    assert(
      contains(GBK_PARK, { x: b.minX, z: b.minZ }) && contains(GBK_PARK, { x: b.maxX, z: b.maxZ }),
      name,
    );
    assert(!reserved.some((r) => intersects(b, r)), name);
    for (let u = b.minX; u <= b.maxX; u += 2)
      for (let v = b.minZ; v <= b.maxZ; v += 2) {
        assert(!nearSemanggiRamp(u, v, 6), name);
        if (name !== "gbk")
          assert(Math.hypot((u - GBK.x) / GBK.rx, (v - GBK.z) / GBK.rz) > 1, name);
      }
    reserved.push(b);
  }
  assert.equal(sites.length, 6);
  for (const site of sites) {
    assert(parkingFor(site.id, GBK), site.key);
    const [x, , z] = site.returnPoint;
    assert(!reserved.some((b) => contains(b, { x, z }, -0.5)), site.key);
    assert(atGate(site, site.returnPoint));
  }
});
test("exploration rooms have distinct spawns, exterior returns and no ticket keys", () => {
  assert.equal(GBK_ARENAS.length, 3);
  for (const v of GBK_ARENAS) {
    assert.equal(siteByKey(v.key), undefined);
    assert.equal(siteAt(v.spawn[0], v.spawn[2]), v);
    assert.equal(siteAt(v.x, v.z + v.depth / 2 - 2), v);
    assert.equal(siteAt(v.returnPoint[0], v.returnPoint[2]), undefined);
    assert.equal(v.indoor, v.key !== "madya");
  }
});
