import { test } from "node:test";
import assert from "node:assert/strict";
import { converted } from "../src/game/pets/pet-files.ts";
import { validatePet } from "../scripts/pets/validate-pets.mjs";

for (const kind of converted) {
  test(
    kind +
      " GLBs match the procedural rigs, joint mappings and attachment slots at every age and LOD",
    async () => {
      const { rows } = await validatePet(kind);
      assert.equal(rows.length, 12);
      assert.equal(new Set(rows.map((r) => r.path)).size, 12);
      for (const row of rows) {
        assert.ok(row.bytes > 0 && row.meshes > 0 && row.materials > 0 && row.bones > 0);
        assert.ok(row.vertices > 0 && row.triangles > 0);
      }
    },
  );
}
