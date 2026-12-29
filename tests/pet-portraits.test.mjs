import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { kinds } from "../src/game/pets/model.ts";
import { dogCoats } from "../src/game/pets/dogCoats.ts";
import { catCoats } from "../src/game/pets/catCoats.ts";
import { PetBadge } from "../src/ui/hud/PetBadge.tsx";

function badge(kind, coat = 0, egg = false) {
  return renderToStaticMarkup(createElement(PetBadge, { kind, info: { coat, egg } }));
}

// Compare just the artwork, ignoring the name and background on the wrapper.
function portrait(kind, coat) {
  const markup = badge(kind, coat);
  const art = markup.match(/<svg.*<\/svg>/s)?.[0];
  assert.ok(art, kind);
  return art;
}

test("each pet has its own portrait, including when marked as an egg", () => {
  const faces = new Set();
  for (const kind of kinds) {
    const face = portrait(kind);
    assert.ok(!faces.has(face), kind);
    faces.add(face);
    const egg = badge(kind, 0, true);
    assert.ok(egg.includes(face), kind);
    assert.notEqual(egg, badge(kind), kind);
  }
});

test("cat and dog portraits reflect the chosen coat", () => {
  for (const [kind, coats] of Object.entries({ kucing: catCoats, ...dogCoats })) {
    const faces = coats.map((_, index) => portrait(kind, index));
    assert.equal(new Set(faces).size, coats.length, kind);
  }
});
