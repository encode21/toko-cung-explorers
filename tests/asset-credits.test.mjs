import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { ASSET_CREDITS } from "../src/assets/credits.ts";

const listed = ASSET_CREDITS.flatMap((g) => g.items);

test("every asset source recorded in public/ is credited with its license on /kredit", () => {
  // Livery reference only; its model is not in the game.
  const skip = new Set(["ac1b8f82ccd74ee5976a930e586501b3"]);
  const files = readdirSync("public", { recursive: true }).filter((f) => /\.(txt|md)$/.test(f));
  let checked = 0;
  for (const file of files) {
    const text = readFileSync(`public/${file}`, "utf8");
    for (const [, id] of text.matchAll(/sketchfab\.com\/3d-models\/[\w-]*?([0-9a-f]{32})/g)) {
      if (skip.has(id)) continue;
      checked++;
      assert.ok(
        listed.some(([, , , url]) => url.endsWith(id)),
        `${file}: ${id} has no credit`,
      );
    }
  }
  assert.ok(checked > 60);
});

test("non-commercial models are never shown under a freer license", () => {
  const nc = listed.filter(([, , license]) => license.includes("NC")).map(([, , , url]) => url);
  for (const [file, id] of [
    ["vehicles/showroom/honda-nsx-r", "dca96b4f"],
    ["vehicles/garage/wuling-air-ev", "f23fc256"],
    ["vehicles/garage/mazda-3-hatchback-2020", "a72de3f3"],
  ]) {
    assert.match(readFileSync(`public/assets/${file}.txt`, "utf8"), /by-nc/);
    assert.ok(
      nc.some((url) => url.includes(id)),
      file,
    );
  }
});

test("each source is listed once", () => {
  assert.equal(new Set(listed.map(([, , , url]) => url)).size, listed.length);
});
