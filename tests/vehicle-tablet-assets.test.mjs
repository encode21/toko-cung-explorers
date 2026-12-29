import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { CAR_ASSETS, carPath, ENGKEL_BAK } from "../src/game/assets/cars/car.ts";
import { tabletGlbUrl } from "../src/game/vehicles/glb-url.ts";
import { BRAKE_KITS, FULL_KITS, RIMS, brakePath, rimPath } from "../src/game/vehicles/tuning.ts";

function model(url) {
  const bytes = readFileSync(new URL("../public" + url.split("?")[0], import.meta.url));
  const glb = JSON.parse(bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)));
  const triangles = glb.meshes
    .flatMap((m) => m.primitives)
    .reduce((sum, p) => sum + glb.accessors[p.indices ?? p.attributes.POSITION].count / 3, 0);
  return {
    triangles,
    nodes: glb.nodes.map(({ name, children, translation, rotation, scale, extras }) => ({
      name,
      children,
      translation,
      rotation,
      scale,
      extras,
    })),
    materials: glb.meshes.map((m) => m.primitives.map((p) => glb.materials[p.material]?.name)),
  };
}

test("tablet bodies, kits and wheel upgrades keep their pivots and paint slots with less geometry", () => {
  const originals = [
    ...Object.keys(CAR_ASSETS)
      .filter((k) => k !== "angkot")
      .map((k) => carPath(k, true)),
    ENGKEL_BAK,
    ...Object.entries(FULL_KITS).map(([k, kit]) => carPath(k, true, kit.bit)),
    ...RIMS.slice(1).map((r) => rimPath(r.id)),
    ...BRAKE_KITS.slice(1).map((b) => brakePath(b.id)),
    "/assets/bromo/rubicon.glb",
    "/assets/bromo/rubicon-wheel.glb",
  ];
  assert.equal(new Set(originals.map(tabletGlbUrl)).size, originals.length);
  for (const url of originals) {
    const original = model(url);
    const light = model(tabletGlbUrl(url));
    assert.deepEqual(light.nodes, original.nodes, url);
    assert.deepEqual(light.materials, original.materials, url);
    assert(light.triangles > 0 && light.triangles < original.triangles, url);
  }
});
