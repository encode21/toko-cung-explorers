import { test } from "node:test";
import assert from "node:assert/strict";
import { SLOT_LABELS } from "../src/identity/wardrobe.ts";
import { categories, categoryMatches } from "../src/ui/profile/wardrobe-category.ts";

test("each clothing slot appears in Semua and in exactly one specific category", () => {
  const slots = Object.keys(SLOT_LABELS);
  for (const slot of slots) {
    assert.ok(categoryMatches("all", slot));
    const filters = categories.filter(({ id }) => id !== "all" && categoryMatches(id, slot));
    assert.equal(filters.length, 1, slot);
  }
  const group = (category) => slots.filter((slot) => categoryMatches(category, slot)).sort();
  assert.deepEqual(group("headwear"), ["hairDecoration", "headwear"]);
  assert.deepEqual(group("accessories"), ["audio", "eyewear", "neck"]);
  assert.deepEqual(group("bag"), ["bag"]);
  assert.deepEqual(group("back"), ["back"]);
  assert.deepEqual(group("hair"), ["hair"]);
  assert.equal(new Set(categories.map(({ label }) => label)).size, categories.length);
});
