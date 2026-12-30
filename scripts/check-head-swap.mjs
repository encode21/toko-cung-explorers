// node scripts/check-head-swap.mjs ../qa/Ganti.json
// Bundle the real renderer in memory. Only this fixture delays or rejects
// the optional starter LOD chunk. Gameplay and the public GLBs stay untouched.
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { chromium } from "playwright";
import { build } from "vite";

const output = resolve(process.argv[2] || ".cache/head-report/Ganti.json");
const fixture = resolve("tests/fixtures/social-avatar");
const probe = await readFile(resolve(fixture, "swap.ts.txt"), "utf8");
const bundle = await build({
  configFile: false,
  root: fixture,
  publicDir: false,
  logLevel: "error",
  build: {
    write: false,
    target: "esnext",
    rollupOptions: { input: resolve(fixture, "hair.html") },
  },
  plugins: [
    {
      name: "head-swap",
      transform(source, id) {
        if (id === resolve(fixture, "hair.ts")) return source + "\n" + probe;
      },
    },
  ],
});
const files = new Map(
  bundle.output.map((f) => ["/" + f.fileName, f.type === "asset" ? f.source : f.code]),
);
for (const id of ["chibi-v4", "base-avatar-v2"]) {
  const file = "/assets/characters/" + id + ".glb";
  files.set(file, await readFile("public" + file));
}
const viewport = { width: 844, height: 390 };
const browser = await chromium.launch({
  headless: true,
  channel: "chrome",
  args: ["--enable-precise-memory-info"],
});
const failures = [];
const result = {
  chrome: browser.version(),
  viewport,
  glbBytes: files.get("/assets/characters/chibi-v4.glb").length,
  notes:
    "Chrome desktop. CPU times cover apply and motion, excluding draw submission. Heap after forced GC between rounds. Renderer memory counts are resources, not bytes.",
};

async function launch(fail) {
  const page = await browser.newPage({ viewport });
  page.on("pageerror", (error) => {
    failures.push(error.message);
    console.error(error.message);
  });
  const gate = Promise.withResolvers();
  const chunk = "meshopt_simplifier";
  let requests = 0;
  await page.route("**/*", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.includes(chunk)) {
      requests++;
      await gate.promise;
      if (fail) return route.fulfill({ status: 503, body: "unavailable" });
    }
    if (!files.has(path)) return route.fulfill({ status: 404, body: "" });
    const contentType = path.endsWith(".glb")
      ? "model/gltf-binary"
      : path.endsWith(".html")
        ? "text/html"
        : "text/javascript";
    return route.fulfill({ contentType, body: files.get(path) });
  });
  console.log("Starting", fail ? "missing LOD" : "delayed LOD");
  await page.goto("http://127.0.0.1/hair.html", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.swap);
  console.log("Rig ready");
  const pending = page.waitForResponse((r) => r.url().includes(chunk));
  const first = await page.evaluate(() => window.swap.pending());
  const start = Date.now();
  gate.resolve();
  const response = await pending;
  console.log("LOD response", response.status());
  assert.equal(response.status(), fail ? 503 : 200);
  const check = await page.evaluate((f) => window.swap.resolved(f), fail);
  assert.equal(requests, 1);
  return {
    page,
    details: {
      ...first,
      ...check,
      requests,
      http: response.status(),
      afterReleaseMs: Date.now() - start,
    },
  };
}
try {
  const failed = await launch(true);
  result.failedSimplifier = failed.details;
  await failed.page.close();
  const { page, details } = await launch(false);
  result.delayedSimplifier = details;
  result.driver = await page.evaluate(() => window.salonBenchmark.driverInfo());
  console.log("Loaded avatars and checked fallback");
  result.coldVsCached = await page.evaluate(() => window.swap.repeat());
  result.shared = await page.evaluate(() => window.swap.checkShared());
  const cdp = await page.context().newCDPSession(page);
  const snapshot = async () => {
    await cdp.send("HeapProfiler.collectGarbage");
    const { jsEventListeners, nodes } = await cdp.send("Memory.getDOMCounters");
    const { usedSize } = await cdp.send("Runtime.getHeapUsage");
    return {
      ...(await page.evaluate(() => window.swap.snapshot())),
      jsEventListeners,
      nodes,
      usedSize,
    };
  };
  result.rounds = [];
  for (let i = 0; i < 4; i++) {
    const round = await page.evaluate(() => window.swap.round());
    result.rounds.push({ warmup: i === 0, ...round, after: await snapshot() });
    console.log("Round", i, round.swaps, round.totalMs);
  }
  const a = result.rounds[1].after,
    b = result.rounds.at(-1).after;
  result.delta = Object.fromEntries(Object.keys(a).map((k) => [k, b[k] - a[k]]));
  result.reopen = await page.evaluate(() => window.swap.reopen());
  result.errors = failures;
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, JSON.stringify(result, null, 2) + "\n");
  assert.deepEqual(failures, []);
  for (const key of [
    "geometries",
    "textures",
    "programs",
    "materials",
    "meshes",
    "actions",
    "bindings",
    "jsEventListeners",
  ]) {
    assert.equal(result.delta[key], 0, key + " count changed after warmup");
  }
  console.log(
    "Passed",
    result.rounds.map((r) => r.swaps),
    "swaps and two LOD loading paths.",
    result.delta,
  );
} finally {
  await browser.close();
}
