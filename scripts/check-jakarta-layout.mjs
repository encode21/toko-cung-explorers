import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";
import { tsImport } from "tsx/esm/api";
import rapier from "@dimforge/rapier3d-compat";

async function moduleUrl(url) {
  let { outputText } = ts.transpileModule(await readFile(url, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  });
  for (const match of [...outputText.matchAll(/from ["'](\.[^"']+)["']/g)]) {
    const dep = await moduleUrl(
      new URL(match[1].endsWith(".ts") ? match[1] : `${match[1]}.ts`, url),
    );
    outputText = outputText.replace(match[0], `from "${dep}"`);
  }
  return `data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`;
}
const plan = async (path) => import(await moduleUrl(new URL(path, import.meta.url)));
const j = await plan("../src/game/world/jakarta.ts");
const { ROADS } = await plan("../src/game/world/outdoor-layout.ts");
const { playOutside } = await plan("../src/game/world/expansion-plan.ts");
const { coastDistance, waterAt } = await plan("../src/game/swimming/model.ts");
const { tollCrossing, inBromo } = await tsImport("../src/game/bromo/model.ts", import.meta.url);
const { airportCrossing, inAirport } = await tsImport(
  "../src/game/airport/model.ts",
  import.meta.url,
);

assert.deepEqual(j.validateJakarta(), []);
const byDistrict = Object.groupBy(j.JAKARTA_BLOCKS, (b) => b.id.split("-")[0]);
for (const d of j.JAKARTA_DISTRICTS)
  assert.ok(byDistrict[d.id]?.length >= 4, `${d.id} has buildings`);
// Both sides of the former bay and every approach to Mampang share the mainland.
for (const [x, z] of [
  [-30, -150],
  [-60, -100],
  [-100, 0],
  [-30, -230],
  [-58, -230],
  [-180, 20],
  [224, 20],
  [-30, 200],
  [72, 182],
  [-30, 100],
  [-12, 100],
  [104, -40],
  [104, -300],
  [-160, -480],
  [380, -740],
  [-160, -1300],
  [0, -400],
]) {
  assert.ok(playOutside(x, z) < 0, `play ${x},${z}`);
  assert.ok(coastDistance(x, z) < 0 && !waterAt(x, z), `dry ${x},${z}`);
}
assert.ok(waterAt(-564, -66), "pier extends over the sea");
assert.ok(playOutside(-670, -66) > 0, "swim area is bounded");
assert.ok(playOutside(700, -700) > 0 && playOutside(0, -1600) > 0, "Jakarta is walled");
console.log(
  `Jakarta: ${j.JAKARTA_BLOCKS.length} blocks`,
  Object.fromEntries(Object.entries(byDistrict).map(([k, v]) => [k, v.length])),
);
// Every gang and side street must actually connect to Mampang. The projected
// crossing of the two arterials is not a junction at street level.
const boxes = j.JAKARTA_ROAD_RECTS;
const reaches = (b, x, z) =>
  x >= b.minX - 0.01 && x <= b.maxX + 0.01 && z >= b.minZ - 0.01 && z <= b.maxZ + 0.01;
const roads = j.JAKARTA_ROADS;
const seen = new Set([roads.findIndex((r) => r.id === "mampang")]);
for (const i of seen) {
  const a = boxes[i];
  for (const [k, b] of boxes.entries()) {
    if ([roads[i].id, roads[k].id].sort().join() === "gatsu,sudirman") continue;
    if (
      a.maxX >= b.minX - 0.01 &&
      a.minX <= b.maxX + 0.01 &&
      a.maxZ >= b.minZ - 0.01 &&
      a.minZ <= b.maxZ + 0.01
    )
      seen.add(k);
  }
}
assert.equal(seen.size, roads.length, "disconnected streets");
assert.ok(
  roads.filter((r) => r.kind === "gang").length >= 15 &&
    roads.filter((r) => r.kind === "local").length >= 30,
);
for (const [i, r] of roads.entries()) {
  const along = (d, offset) => (r.axis === "x" ? [r.x + d, r.z + offset] : [r.x + offset, r.z + d]);
  for (const side of [-1, 1]) {
    const [x, z] = along((side * r.length) / 2, 0);
    if (r.id === "haryono" && side === 1) {
      // The last eastbound lane exits through GT Cawang instead of another Jakarta rectangle.
      const lane = { x: x - 0.1, y: 0, z: z - r.width / 4, yaw: Math.PI / 2, speed: 2, gang: null };
      const malang = tollCrossing(lane, true, "cawang");
      const airport = airportCrossing(lane, true, true, "cawang");
      assert.ok(malang && inBromo(malang.x, malang.z), "Cawang to Malang");
      assert.ok(airport && inAirport(airport.x, airport.z), "Cawang to Bandara");
      continue;
    }
    assert.ok(
      boxes.some((b, k) => i !== k && reaches(b, x, z)) || ROADS.some((b) => reaches(b, x, z)),
      r.id + " ends off network",
    );
  }
  for (let d = -r.length / 2; d <= r.length / 2; d += 2)
    for (const offset of [-r.width / 2, 0, r.width / 2]) {
      const [x, z] = along(d, offset);
      assert.ok(
        !waterAt(x, z) && playOutside(x, z) < -2,
        r.id + " crosses water/wall at " + x + "," + z,
      );
    }
}
const { x: cx, z: cz } = j.SEMANGGI;
assert.equal(j.SEMANGGI_RAMPS.filter((r) => r.kind === "loop").length, 4);
assert.equal(j.SEMANGGI_RAMPS.filter((r) => r.kind === "ring").length, 2);
for (const r of j.SEMANGGI_ROUTES) {
  for (const i of [0, r.points.length - 1]) {
    const [x, z] = r.points[i];
    const connected = j.SEMANGGI_ROUTES.some(
      (other) =>
        r !== other &&
        other.points.some(
          ([u, v], k) =>
            Math.hypot(x - u, z - v) < other.width / 2 + 0.01 &&
            Math.abs(other.heights[k] - r.heights[i]) < 0.01,
        ),
    );
    assert.ok(
      connected ||
        (r.heights[i] < 0.01 && j.JAKARTA_GROUND_ROADS.some(({ bounds }) => reaches(bounds, x, z))),
      "unconnected " + r.kind,
    );
  }
  for (let i = 1; i < r.points.length; i++) {
    const [x, z] = r.points[i],
      [x0, z0] = r.points[i - 1];
    const len = Math.hypot(x - x0, z - z0);
    const g = Math.abs(r.heights[i] - r.heights[i - 1]) / len;
    assert.ok(g < 0.14 && len > 0, r.kind + " grade " + g);
    assert.ok(
      Math.abs((j.rampHeightAt(x, z, r.heights[i - 1]) ?? -1) - r.heights[i]) < 0.02,
      "unreachable surface " + r.kind,
    );
    if (i > 1) {
      const [a, b] = r.points[i - 2];
      assert.ok((x - x0) * (x0 - a) + (z - z0) * (z0 - b) > 0, "sharp reversal in " + r.kind);
    }
    for (const b of j.JAKARTA_BLOCKS)
      assert.ok(
        Math.abs(x - b.x) > b.w / 2 + r.width / 2 || Math.abs(z - b.z) > b.d / 2 + r.width / 2,
        "ramp crosses " + b.id,
      );
  }
}
console.log(
  roads.length + " dry connected roads, every Semanggi ramp connected and clear of buildings",
);

// Cast against the same triangle strips used by feet in the actual scene.
const { buildSemanggi, ASPHALT_Y } = await plan("../src/game/world/semanggi-mesh.ts");
await rapier.init();
const world = new rapier.World({ x: 0, y: -9.81, z: 0 });
const { deck } = buildSemanggi();
world.createCollider(rapier.ColliderDesc.trimesh(deck.vertices, deck.indices));
for (const { bounds: b } of j.JAKARTA_GROUND_ROADS)
  world.createCollider(
    rapier.ColliderDesc.cuboid((b.maxX - b.minX) / 2, 0.05, (b.maxZ - b.minZ) / 2).setTranslation(
      (b.minX + b.maxX) / 2,
      ASPHALT_Y - 0.05,
      (b.minZ + b.maxZ) / 2,
    ),
  );
world.step();
const level = (x, z, y, sign = -1) => {
  const hit = world.castRay(new rapier.Ray({ x, y, z }, { x: 0, y: sign, z: 0 }), 15, true);
  return hit ? y + sign * hit.timeOfImpact - ASPHALT_Y : null;
};
assert.equal(j.rampHeightAt(cx, cz, 0), null);
assert.equal(j.rampHeightAt(cx, cz, 7), 7);
assert.equal(level(cx + 56, cz, 0.6), null, "no phantom road at grade under viaduct");
for (const lane of [-8, -4.8, -1.6, 1.6, 4.8, 8]) {
  for (let d = -150; d <= 150; d += 0.5) {
    const x = cx + lane,
      z = cz + d;
    assert.ok(Math.abs(level(x, z, 0.65) ?? 99) < 0.03, "Sudirman at grade " + d);
    const roof = level(x, z, 0.65, 1);
    assert.ok(roof === null || roof > 4.6, "low clearance over Sudirman " + d);
    const h = j.bridgeY(d);
    const top = level(cx + d, cz + lane, h + 0.65);
    assert.ok(Math.abs((top ?? -99) - h) < 0.08, "Gatsu grade " + d + " at " + lane);
    const ceiling = level(cx + d, cz + lane, h + 0.65, 1);
    assert.ok(ceiling === null || ceiling - h > 4.4, "low clearance over Gatsu " + d);
  }
}
for (const r of j.SEMANGGI_RAMPS) {
  for (let i = 1; i < r.points.length; i++) {
    const [x, z] = r.points[i],
      [px, pz] = r.points[i - 1];
    const h = (r.heights[i] + r.heights[i - 1]) / 2;
    const height = level((px + x) / 2, (pz + z) / 2, h + 0.5);
    assert.ok(Math.abs((height ?? -99) - h) < 0.06, "deck mismatch " + r.kind + " at " + i);
  }
}
world.free();
console.log("Rapier bridge, all 12 main lanes, underpass, ramp mesh and clearances passed");
