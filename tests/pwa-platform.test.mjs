import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const source = ts.transpileModule(
  readFileSync(new URL("../src/lib/pwa-platform.ts", import.meta.url), "utf8"),
  { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } },
).outputText;
const m = {};
vm.runInNewContext(source, { exports: m });

const safari =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
test("iPhone Safari, iPadOS (Mac UA + touch), in-app browsers and the rest", () => {
  assert.equal(m.installPlatform(safari, 5), "ios");
  assert.equal(
    m.installPlatform(
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.5 Safari/605.1.15",
      5,
    ),
    "ios",
  );
  assert.equal(
    m.installPlatform(
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/131.0 Safari/537.36",
      0,
    ),
    "other",
  );
  assert.equal(
    m.installPlatform(safari.replace("Safari/604.1", "Barcelona 364.0.0"), 5),
    "ios-inapp",
  );
  assert.equal(m.installPlatform(safari + " Instagram 350.0", 5), "ios-inapp");
  assert.equal(
    m.installPlatform("Mozilla/5.0 (Linux; Android 14) Chrome/131.0 Mobile Safari/537.36", 5),
    "other",
  );
});

test("installed hides forever, Nanti hides until the stored time", () => {
  const now = 1_000_000;
  assert.equal(m.installCardHidden("installed", now), true);
  assert.equal(m.installCardHidden(String(now + 1), now), true);
  assert.equal(m.installCardHidden(String(now - 1), now), false);
  assert.equal(m.installCardHidden(null, now), false);
});
