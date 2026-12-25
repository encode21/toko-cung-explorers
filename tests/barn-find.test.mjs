import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { BARN, lockedMessage, rumor, takenMessage } from "../src/game/barn/model.ts";
import { inBromo, setHeightData, terrain } from "../src/game/bromo/model.ts";
import {
  PARK_AREAS,
  PARK_BENCHES,
  POCKET_PARKS,
  freeGround,
} from "../src/game/world/pocket-parks.ts";

// Copy of config/world-barn.php in the backend: change both together.
const CITY = {
  kunci: ["blokm", [-332.5, -43.4], [-476.3, -5.4], [-432.2, -69.4]],
  setir: ["gbk", [-264.1, -312], [-462.9, -291.6], [-273.6, -450.2]],
  aki: ["hi", [-202.6, -994.3], [-119.4, -970.8], [-97.6, -1066.1]],
  emblem: ["monas", [-177.1, -1316.8], [-122, -1458.3], [-79.8, -1415.5]],
  velg: ["scbd", [11.9, -310.2], [136.5, -456.2], [137.2, -350.7]],
  turbo: ["kuningan", [437.4, -590.4], [326.6, -615], [359.4, -680.7]],
};
const BROMO = [
  [-5427, 778, -1362],
  [-3713, 599, -1866],
  [-3839, 616, -5195],
];

test("city parts lie just behind a bench of the district the hint names", () => {
  for (const [part, [area, ...spots]] of Object.entries(CITY))
    for (const [x, z] of spots) {
      const bench = PARK_BENCHES.find(
        ({ id, position: p }) =>
          id.startsWith(`bench-${area}-`) &&
          Math.abs(p[0] - x) < 0.2 &&
          Math.abs(p[2] - z - 1.3) < 0.2,
      );
      assert.ok(bench, `${part} ${x},${z}`);
      assert.ok(PARK_AREAS.find((a) => a.id === area).free(x, z, 0.6), `${part} ${x},${z} blocked`);
      const crowded = [...POCKET_PARKS.trees, ...POCKET_PARKS.beds].some(
        ({ p }) => Math.hypot(p[0] - x, p[2] - z) < 1.5,
      );
      assert.ok(!crowded, `${part} ${x},${z} inside planting`);
    }
});

test("Bromo parts rest near the height the server checks", () => {
  const file = readFileSync("public/assets/bromo/height.bin");
  setHeightData(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
  for (const [x, y, z] of BROMO) {
    assert.ok(inBromo(x, z));
    assert.ok(Math.abs(terrain(x, z) - y) < 4, `${x},${z}: ${terrain(x, z)}`);
  }
});

test("the warehouse and its driveway stand on free ground", () => {
  for (let x = -BARN.width / 2; x <= BARN.width / 2; x += 2)
    for (let z = -BARN.depth / 2; z <= BARN.depth / 2 + 8; z += 2)
      assert.ok(freeGround(BARN.x + x, BARN.z + z, 0.5), `${x},${z}`);
});

const data = (found, opened = false) => ({
  enabled: true,
  opened,
  barnHint: "KEMANG",
  parts: Object.keys(CITY)
    .concat("knalpot")
    .map((id, i) => ({
      id,
      name: id,
      found: i < found,
      hint: i < found ? undefined : `hint-${id}`,
    })),
});

test("residents only talk about what is still missing, then point to the warehouse", () => {
  assert.match(rumor(data(0), "npc-usep", 1), /gudang tua/);
  const told = new Set();
  for (let day = 0; day < 40; day++) told.add(rumor(data(5), "npc-usep", day));
  assert.deepEqual([...told].sort(), ["hint-knalpot", "hint-turbo"]);
  assert.equal(rumor(data(7), "npc-usep", 1), "KEMANG");
  assert.equal(rumor(data(7, true), "npc-usep", 1), null);
  assert.match(takenMessage(data(3), "aki"), /3 dari 7/);
  assert.match(takenMessage(data(7), "knalpot"), /lengkap! KEMANG/);
  assert.match(lockedMessage(data(6)), /kurang 1 bagian/);
});
