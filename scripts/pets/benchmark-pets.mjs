// Measure the same minified production fixture against two source trees (see docs/pet-benchmark.md).
import { createServer } from "node:http";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { resolve, join, extname, sep } from "node:path";
import { gzipSync } from "node:zlib";
import { chromium } from "playwright";
import { build } from "vite";
const { values } = parseArgs({
  options: {
    source: { type: "string", default: "." },
    bundle: { type: "string" },
    label: { type: "string", default: "after" },
    output: { type: "string" },
    frames: { type: "string" },
    scenario: { type: "string" },
    quick: { type: "boolean" },
    assets: { type: "boolean" },
    only: { type: "string" },
  },
});
const source = resolve(values.source);
const publicDir = resolve(source, "public");
const output = resolve(
  values.output ??
    (values.quick || values.only || values.scenario ? ".output/pet-smoke" : "docs/qa/pet-glb"),
);
if (values.only && !values.assets) throw Error("--only requires --assets");
const baseline = values.label === "before";
const frames = Number(values.frames ?? (values.quick ? 10 : 100));
if (!["before", "after"].includes(values.label) || !Number.isInteger(frames) || frames < 1)
  throw Error("Check --label or --frames");
await mkdir(output, { recursive: true });
const views = [
  [844, 390],
  [1024, 768],
  [1920, 1080],
];
const plan = [
  ...[1, 5, 10, 20, 30].map((n) => ["gorilla", n]),
  ["mixed", 10],
  ["mixed", 20],
  ["mounted", 30],
  ["swap", 1],
  ["lod", 4],
  ["catalog", 1],
  ["scene", 5],
  ["remote", 20],
];
if (values.scenario && !plan.some(([name]) => name === values.scenario))
  throw Error("Unknown scenario");
const result = await build({
  root: source,
  configFile: false,
  publicDir: false,
  logLevel: "error",
  resolve: {
    alias: {
      "@rig": join(source, "src/game/pets", baseline ? "companion.ts" : "hybrid.ts"),
      "@": join(source, "src"),
    },
    dedupe: ["three"],
  },
  build: {
    write: false,
    minify: true,
    rolldownOptions: {
      input: fileURLToPath(
        new URL(
          values.assets ? "./benchmark-assets.mjs" : "./benchmark-browser.mjs",
          import.meta.url,
        ),
      ),
      output: { entryFileNames: "bench.js" },
    },
  },
});
const files = new Map(result.output.map((o) => ["/" + o.fileName, o.code ?? o.source]));
const types = {
  ".js": "text/javascript",
  ".glb": "model/gltf-binary",
  ".png": "image/png",
  ".webp": "image/webp",
  ".wasm": "application/wasm",
};
const server = createServer(async (req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  res.setHeader("Cross-Origin-Embedder-Policy", "require-corp");
  res.setHeader("Cache-Control", "public, max-age=3600");
  if (path === "/") {
    res.setHeader("Content-Type", "text/html");
    return res.end(
      '<!doctype html><link rel="icon" href="data:,"><body style="margin:0"><script type="module" src="/bench.js"></script>',
    );
  }
  try {
    const file = resolve(publicDir, "." + path);
    if (!file.startsWith(publicDir + sep)) throw Error("Bad path");
    const body = files.get(path) ?? (await readFile(file));
    res.setHeader("Content-Type", types[extname(path)] ?? "application/octet-stream");
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
});
async function jsSize() {
  const bundle = resolve(values.bundle ?? source, ".output/public/assets");
  const all = { files: 0, bytes: 0, gzip: 0, petChunks: [] };
  const files = await readdir(bundle).catch((error) => {
    if (error.code !== "ENOENT") throw error;
    console.warn("Run npm run build to include the application bundle sizes.");
    return null;
  });
  if (!files) return null;
  for (const name of files.sort()) {
    if (!name.endsWith(".js")) continue;
    const content = await readFile(join(bundle, name));
    const gzip = gzipSync(content).length;
    all.files++;
    all.bytes += content.length;
    all.gzip += gzip;
    if (/^(pet-|pets-|companion-|hybrid-)/i.test(name))
      all.petChunks.push({ name, bytes: content.length, gzip });
  }
  return all;
}
const report = {
  label: values.label,
  bundle: values.assets ? undefined : await jsSize(),
  samples: [],
  errors: [],
};
const save = () =>
  writeFile(
    join(output, values.label + (values.assets ? "-assets.json" : ".json")),
    JSON.stringify(report, (_, v) => (typeof v === "number" ? Math.round(v * 1000) / 1000 : v), 2) +
      "\n",
  );
let browser;
try {
  await new Promise((resolve, reject) =>
    server.once("error", reject).listen(0, "127.0.0.1", resolve),
  );
  const origin = "http://127.0.0.1:" + server.address().port;
  browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--enable-unsafe-swiftshader", "--enable-precise-memory-info"],
  });
  report.browser = browser.version();
  async function visit(width, height) {
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: width < 1280,
      deviceScaleFactor: 1,
    });
    const log = (message) => {
      report.errors.push(message);
      console.error(message);
    };
    page.on("pageerror", (err) => log(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") log(msg.text());
    });
    page.on("response", (r) => {
      if (r.status() >= 400) log(r.status() + " " + new URL(r.url()).pathname);
    });
    await page.goto(origin);
    await page.waitForFunction(() => !!(window.benchmark || window.scan), null, { timeout: 12000 });
    report.device ??= await page.evaluate(() => window.device);
    return page;
  }
  if (values.assets) {
    const page = await visit(1920, 1080);
    const data = await page.evaluate((options) => window.scan(options), {
      baseline,
      only: values.only?.split(","),
    });
    report.samples = data.results;
    report.files = data.files;
    for (const name of ["ages", "mounted"])
      await writeFile(
        join(output, values.label + "-" + name + ".webp"),
        Buffer.from(data[name].split(",")[1], "base64"),
      );
    console.log(report.samples.length, "rigs", report.files, "unique GLBs");
    await page.close();
  } else {
    if (!values.scenario) {
      const gallery = await visit(1920, 1080);
      const data = await gallery.evaluate(() => window.compare());
      await writeFile(
        join(output, values.label + ".webp"),
        Buffer.from(data.split(",")[1], "base64"),
      );
      await gallery.close();
    }
    for (const [width, height] of values.quick ? views.slice(0, 1) : views) {
      for (const [name, count] of plan) {
        if (values.scenario && values.scenario !== name) continue;
        const page = await visit(width, height);
        const cdp = await page.context().newCDPSession(page);
        await cdp.send("Performance.enable", { timeDomain: "threadTicks" });
        const cpuTime = async () =>
          (await cdp.send("Performance.getMetrics")).metrics.find((m) => m.name === "TaskDuration")
            ?.value;
        for (const warm of [false, true]) {
          const cpuStart = await cpuTime();
          const row = await page.evaluate((opts) => window.benchmark(opts), {
            name,
            count,
            warm,
            frames,
          });
          const cpuEnd = await cpuTime();
          report.samples.push({
            width,
            height,
            ...row,
            mainThreadCpuMs: cpuEnd == null || cpuStart == null ? null : 1000 * (cpuEnd - cpuStart),
          });
          console.log(
            width,
            name,
            count,
            warm ? "warm" : "cold",
            row.fps.toFixed(1),
            "fps",
            row.draws.toFixed(0),
            "draws",
            row.glbs,
            "GLBs",
            row.gpuSamples,
            "GPU samples",
          );
        }
        await page.close();
        await save();
      }
    }
  }
  if (report.errors.length) throw Error("Browser errors: " + report.errors.length);
} finally {
  await save();
  await browser?.close();
  server.close();
}
