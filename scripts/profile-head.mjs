// npm dependencies and local Chrome. Run identically on both snapshots.
import { build, preview } from "vite";
import { chromium } from "playwright";
import { mkdir, writeFile, readFile, copyFile, stat } from "node:fs/promises";
import { resolve } from "node:path";
import catalog from "../src/identity/wardrobe-catalog.json" with { type: "json" };
const output = resolve(process.argv[2] || ".cache/head-report"),
  duration = Number(process.env.ROUND_MS || 60000);
const fixture = resolve("tests/fixtures/social-avatar");
const outDir = resolve(".cache/head-release");
const scenarios = [
  [1, false],
  [10, false],
  [25, true],
  [25, false],
];
const cuts =
  "visor rose aqua crest mint flat center lilac antenna ivy samurai vanilla hawk bubble peach oasis recede forest ruby puff gold smart plait afro brush"
    .split(" ")
    .map((id) => catalog.find((c) => c.id === "salon-" + id))
    .map((c) => ({ id: c.id, shade: c.colors.hair }));
await mkdir(output, { recursive: true });
const config = {
  configFile: false,
  root: fixture,
  publicDir: false,
  cacheDir: resolve(".cache/profile-head"),
  logLevel: "error",
  build: { outDir, rollupOptions: { input: resolve(fixture, "hair.html") }, target: "esnext" },
  preview: { host: "127.0.0.1", port: 4319 },
  plugins: [
    {
      name: "head-test",
      async transform(source, id) {
        if (id === fixture + "/hair.ts")
          return source + "\n" + (await readFile(resolve(fixture, "crowd.ts.txt"), "utf8"));
      },
    },
  ],
};
await build(config);
await mkdir(outDir + "/assets/characters", { recursive: true });
for (const file of ["base-avatar-v2.glb", "chibi-v4.glb"])
  await copyFile("public/assets/characters/" + file, outDir + "/assets/characters/" + file);
const server = await preview(config);
let browser;
try {
  browser = await chromium.launch({
    headless: true,
    channel: "chrome",
    args: ["--enable-precise-memory-info"],
  });
  const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
  page.on("pageerror", (e) => console.error(e.message));
  page.on("console", (e) => {
    if (e.type() === "error") console.error(e.text());
  });
  const load = async () => {
    const t = Date.now();
    await page.goto(server.resolvedUrls.local[0] + "hair.html");
    await page.waitForFunction(() => !!window.crowd);
    return Date.now() - t;
  };
  const data = {
    duration,
    chrome: browser.version(),
    size: (await stat("public/assets/characters/chibi-v4.glb")).size,
    cold: await load(),
    warm: await load(),
    gpu: await page.evaluate(() => window.salonBenchmark.driverInfo()),
    rows: [],
  };
  console.log(data);
  for (const [n, same] of scenarios) {
    if (process.argv.includes("--crowd") && n < 25) continue;
    const result = await page.evaluate((opts) => window.crowd(opts), { n, same, cuts, duration });
    data.rows.push(result);
    console.log(
      new Date(),
      n,
      same,
      result.rounds.map((r) => r.fps),
      result.calls,
      result.triangles,
    );
    await writeFile(output + "/frames.json", JSON.stringify(data, null, 2));
    await page.screenshot({ path: output + "/" + n + (same ? "-same" : "") + ".png" });
  }
} finally {
  await browser?.close();
  await server.close();
}
