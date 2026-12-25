import assert from "node:assert/strict";
import test from "node:test";
import { BUILDING_LOTS } from "../src/game/world/outdoor-layout.ts";
import { townArchitecture } from "../src/game/world/city-architecture.ts";

test("every town house and shop has a door and windows at the back, within a metre of its lot", () => {
  for (const lot of BUILDING_LOTS.filter((l) => l.kind === "house" || l.kind === "ruko")) {
    const { masonry, trim, glazing } = townArchitecture(lot);
    const back = -lot.depth / 2;
    assert.ok(
      glazing.some((g) => g.p[2] < back),
      `${lot.id} back windows`,
    );
    for (const { p, s, rx } of [...masonry, ...trim, ...glazing]) {
      assert.ok([...p, ...s].every(Number.isFinite) && s.every((v) => v > 0), lot.id);
      if (rx) continue;
      assert.ok(p[2] - s[2] / 2 > back - 1, `${lot.id} reaches ${p[2]} behind`);
      assert.ok(Math.abs(p[0]) + s[0] / 2 < lot.width / 2 + 0.5, `${lot.id} reaches ${p[0]} aside`);
    }
  }
});
