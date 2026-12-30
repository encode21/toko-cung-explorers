// Compare revisions with the same script and fixture. Use a different output directory
// for each checkout, e.g. node scripts/profile-salon.mjs /tmp/salon-before
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { createServer } from "vite";
import catalog from "../src/identity/wardrobe-catalog.json" with { type: "json" };

const root = fileURLToPath(new URL("..", import.meta.url));
const output = resolve(process.argv[2] || "/tmp/toko-salon-benchmark");
await mkdir(output, { recursive: true });
const cuts = ["crest", "center", "maple", "afro", "plum"].map((name) => {
  const item = catalog.find((i) => i.slot === "hair" && i.id === "salon-" + name);
  assert(item?.colors?.hair, "Missing benchmark cut " + name);
  return { id: item.id, label: item.label, shade: item.colors.hair };
});
// The first seven distances use unscaled rig units. Gameplay uses the world camera's
// 58-degree FOV, 5.6-metre boom and 0.18-radian pitch with the live Explorer scale.
const views = [
  { label: "Depan", yaw: 0, pitch: 0.06, distance: 3.15 },
  { label: "Serong 45°", yaw: 45, pitch: 0.06, distance: 3.15 },
  { label: "Kiri", yaw: 90, pitch: 0.06, distance: 3.15 },
  { label: "Kanan", yaw: -90, pitch: 0.06, distance: 3.15 },
  { label: "Belakang", yaw: 180, pitch: 0.06, distance: 3.15 },
  { label: "Atas", yaw: 0, pitch: Math.PI / 2 - 0.001, distance: 3.15 },
  { label: "Detail", yaw: -22, pitch: 0.18, distance: 2.52 },
  { label: "Jarak bermain", yaw: 20, pitch: 0.18, distance: 5.6, gameplay: true },
];
const config = {
  width: 844,
  height: 390,
  warmup: 30,
  frames: 120,
  rounds: 3,
  timestepSeconds: 1 / 60,
  movement: "Walk",
  speed: 4.2,
  cuts,
  views,
  timing:
    "Wall time of five rotating adult avatars, including animation, hair update, render, gl.finish and one pixel readback. Excludes initial load and warmup. No frame pacing.",
  counts:
    "Per cut, the change in renderer.info.render after hiding that cut alone in a frozen frame. Material count is the number of distinct visible materials under that cut.",
};
const server = await createServer({
  configFile: false,
  root: root + "tests/fixtures/social-avatar",
  cacheDir: root + ".cache/profile-salon",
  publicDir: root + "public",
  server: { host: "127.0.0.1", port: 4281, fs: { allow: [root] }, watch: null },
});
const errors = [];
let browser;
const timings = {};
function summarize(samples) {
  const sorted = [...samples].sort((a, b) => a - b);
  const n = sorted.length;
  const round = (value) => +value.toFixed(3);
  return {
    count: n,
    medianMs: round((sorted[Math.floor((n - 1) / 2)] + sorted[Math.floor(n / 2)]) / 2),
    p95Ms: round(sorted[Math.ceil(n * 0.95) - 1]),
    meanMs: round(sorted.reduce((sum, n) => sum + n, 0) / n),
  };
}
async function makePage(width, height) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  await page.goto(server.resolvedUrls.local[0] + "hair.html");
  await page.waitForFunction(() => !!window.salonBenchmark);
  return page;
}
try {
  await server.listen();
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const page = await makePage(config.width, config.height);
  const gpu = await page.evaluate(() => window.salonBenchmark.driverInfo());
  assert.equal(gpu.width, config.width);
  assert.equal(gpu.height, config.height);
  assert.equal(gpu.shadows, false);
  console.log("Driver", gpu);
  // Rotate the order every round so no quality tier is always first.
  for (const order of [
    ["HIGH", "MEDIUM", "LOW"],
    ["MEDIUM", "LOW", "HIGH"],
    ["LOW", "HIGH", "MEDIUM"],
  ]) {
    for (const tier of order) {
      const result = await page.evaluate(
        ({ cuts, tier, warmup, frames }) =>
          window.salonBenchmark.profileTier(cuts, tier, warmup, frames),
        { ...config, tier },
      );
      const entry = (timings[tier] ??= { scene: result.scene, hair: result.hair, rounds: [] });
      assert.deepEqual(result.hair, entry.hair);
      assert.equal(result.elapsedMs.length, config.frames);
      entry.rounds.push({ ...summarize(result.elapsedMs), elapsedMs: result.elapsedMs });
      entry.summary = summarize(entry.rounds.flatMap((row) => row.elapsedMs));
      console.log(tier, entry.rounds.length, entry.summary);
      if (entry.rounds.length === 1) {
        console.table(entry.hair);
        await page.screenshot({ path: resolve(output, "actors-" + tier + ".png") });
      }
    }
  }
  await writeFile(
    resolve(output, "profile.json"),
    JSON.stringify({ chrome: browser.version(), gpu, config, tiers: timings }, null, 2) + "\n",
  );
  await page.close();
  const side = 400;
  const labelHeight = 42;
  const sheet = await makePage(side * 4, (side + labelHeight) * 2);
  for (const age of ["adult", "child"]) {
    for (const cut of cuts) {
      await sheet.evaluate(
        ({ cut, age, views, side, labelHeight }) => {
          window.salonBenchmark.renderAngles(cut, age, views);
          document.querySelectorAll("label").forEach((el) => el.remove());
          for (const [i, view] of views.entries()) {
            const tag = document.createElement("label");
            tag.textContent = [cut.label, age === "adult" ? "Dewasa" : "Anak", view.label].join(
              "   ·   ",
            );
            Object.assign(tag.style, {
              position: "absolute",
              left: (i % 4) * side + "px",
              top: Math.floor(i / 4) * (side + labelHeight) + side + "px",
              width: side + "px",
              height: labelHeight + "px",
              font: "600 16px system-ui",
              display: "grid",
              placeItems: "center",
              background: "#4e3c39",
              color: "#fff4e6",
            });
            document.body.append(tag);
          }
        },
        { cut, age, views, side, labelHeight },
      );
      const name = age + "-" + cut.id.slice(6) + ".png";
      await sheet.screenshot({ path: resolve(output, name) });
      console.log(name);
    }
  }
  await sheet.close();
  assert.deepEqual(errors, []);
  console.log("PASS", output);
} finally {
  await browser?.close();
  await server.close();
}
