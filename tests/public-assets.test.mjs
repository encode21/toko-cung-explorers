import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { publicAssets, publicRevisions, versionReferences } from "../scripts/public-assets.ts";
import { assetUrl } from "../src/lib/asset-url.ts";

test("content changes invalidate only the affected paths, including original vehicle exports", (t) => {
  const root = mkdtempSync(join(tmpdir(), "tc-assets-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, "assets/touring"), { recursive: true });
  const paths = ["pier.glb", "sand.webp", "waves.mp3", "walk.bin", "intro.mp4", "text.woff"];
  for (const file of paths) writeFileSync(join(root, "assets/touring", file), "initial");
  const before = publicRevisions(root);
  assert.equal(Object.keys(before).length, paths.length);
  assert.deepEqual(publicRevisions(root), before);
  const model = "/assets/touring/pier.glb";
  const baseline = { [model]: before[model] };
  assert.equal(assetUrl(model, publicRevisions(root, baseline)), model);
  writeFileSync(join(root, model), "updated");
  const after = publicRevisions(root, baseline);
  assert.notEqual(after[model], before[model]);
  assert.deepEqual(after, { ...before, [model]: after[model] });
  const url = model + "?v=2#deck";
  const next = assetUrl(url, after);
  assert.equal(next, model + "?v=2&rev=" + after[model] + "#deck");
  assert.equal(assetUrl(next, after), next);
  assert.equal(assetUrl(assetUrl(url, before), after), next);
  for (const path of ["https://example.org" + url, "/api/game", "blob:test"])
    assert.equal(assetUrl(path, after), path);
});

test("Vite resolves the actual touring and Bromo exports, images, CSS and public icons", () => {
  const plugin = publicAssets("public", {});
  const versions = JSON.parse(plugin.config().define.__PUBLIC_ASSET_REVISIONS__);
  const transform = (file) => plugin.transform(readFileSync(file, "utf8"), resolve(file));
  for (const [file, url] of [
    ["src/game/touring/regions.ts", "/assets/touring/daerah.glb"],
    ["src/game/bromo/saddle.ts", "/assets/bromo/horse-rider.glb"],
    ["src/game/touring/RestStop.tsx", "/assets/touring/saung.glb"],
    ["src/game/touring/roadside/Cow.tsx", "/assets/touring/sapi.glb"],
    ["src/lib/site-meta.ts", "/favicon.png?v=2"],
  ]) {
    const source = readFileSync("public" + url.split("?")[0]);
    const rev = createHash("sha256").update(source).digest("hex").slice(0, 12);
    assert.ok(
      transform(file).code.includes(url + (url.includes("?") ? "&" : "?") + "rev=" + rev),
      file,
    );
  }
  const css = transform("src/ui/hud/adventure/adventure.css");
  assert.ok(css.includes(assetUrl("/assets/travel/mandalika.webp", versions)));
  assert.ok(
    transform("src/game/world/GbkPark.tsx").code.includes(
      assetUrl("/assets/world/gbk.glb", versions),
    ),
  );
});

test("computed URLs are resolved after interpolation and concatenation, once per lookup", () => {
  const code = [
    'const dir = "/models/city";',
    "const fish = (id) => `/assets/fish/${id}.glb`;",
    'const pet = (kind) => "/assets/pets/" + kind + "/LOD1.glb";',
    "const house = `${dir}/building-a.glb`;",
    "const sound = (name) => `/assets/audio/${name}.mp3`;",
  ].join("\n");
  const result = versionReferences(code, "models.ts", {}).code;
  assert.equal(result.match(/__gameAssetUrl\(/g).length, 4);
  assert.ok(
    result.includes('pet = (kind) => __gameAssetUrl("/assets/pets/" + kind + "/LOD1.glb")'),
  );
  assert.ok(result.includes("fish = (id) => __gameAssetUrl(`/assets/fish/${id}.glb`)"));
  assert.ok(result.includes("house = __gameAssetUrl(`${dir}/building-a.glb`)"));
  assert.ok(result.includes("sound = (name) => __gameAssetUrl(`/assets/audio/${name}.mp3`)"));
});
