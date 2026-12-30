// Exercise the actual Nitro production routes with a local account + channel listing.
// No user profile, network credentials or deployed backend involved.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { build } from "vite";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";

const [dir = ".", label = "after", out = "docs/qa/pet-glb"] = process.argv.slice(2);
assert.ok(["before", "after"].includes(label));
await mkdir(out, { recursive: true });
const root = resolve(dir, ".output/public");
const preview = await build({
  configFile: false,
  root: resolve(dir),
  publicDir: false,
  logLevel: "error",
  resolve: {
    alias: { "@": resolve(dir, "src") },
    dedupe: ["react", "react-dom", "@react-three/fiber", "three"],
  },
  build: {
    write: false,
    minify: true,
    rolldownOptions: {
      input: fileURLToPath(new URL("./benchmark-preview.mjs", import.meta.url)),
      output: { entryFileNames: "preview.js" },
    },
  },
});
const modules = new Map(preview.output.map((o) => ["/" + o.fileName, o.code ?? o.source]));
const worker = (await import(pathToFileURL(resolve(dir, ".output/server/index.mjs")))).default;
const user = { id: "test-pet-render", displayName: "Uji Pet" };
const api = {
  me: {
    user,
    profile: { ...user, avatar: {} },
    owned: [],
    game: {},
    introSeenAt: "2026-01-01T00:00:00Z",
  },
  channels: [{ id: "CHANNEL-01", capacity: 30, occupied: 0 }],
  dungeon: { instance: null, config: {} },
  funnel: { ok: true },
};
const report = { errors: [], api: [], checks: [] };
process.env.TOKO_CUNG_API_URL = "https://pets.invalid";
globalThis.fetch = async (url) => {
  const name = String(url).replace("https://pets.invalid/api/world/", "");
  report.api.push(name);
  if (!Object.hasOwn(api, name)) throw Error("Unexpected request " + name);
  return Response.json(api[name]);
};
const types = {
  ".js": "text/javascript",
  ".css": "text/css",
  ".html": "text/html",
  ".glb": "model/gltf-binary",
  ".wasm": "application/wasm",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".mp3": "audio/mpeg",
  ".mp4": "video/mp4",
};
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, process.env.WORLD_ORIGIN);
    if (url.pathname === "/preview-fixture")
      return res
        .writeHead(200, { "Content-Type": "text/html" })
        .end(
          '<!doctype html><link rel="icon" href="data:,"><style>.pet-stage{width:300px;height:300px}</style><main></main><script type="module" src="/preview.js"></script>',
        );
    if (modules.has(url.pathname))
      return res
        .writeHead(200, { "Content-Type": "text/javascript" })
        .end(modules.get(url.pathname));
    if (req.method === "GET" && types[extname(url.pathname)]) {
      const path = resolve(root, "." + url.pathname);
      assert.ok(path.startsWith(root + sep));
      const data = await readFile(path).catch(() => null);
      if (!data) return res.writeHead(404).end();
      return res.writeHead(200, { "Content-Type": types[extname(path)] }).end(data);
    }
    const request = new Request(url, {
      method: req.method,
      headers: { ...req.headers, cookie: "__Host-tc_world=local-test-fixture" },
      ...(req.method === "POST" ? { body: req, duplex: "half" } : {}),
    });
    const response = await worker.fetch(request, {}, { waitUntil() {} });
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    report.errors.push(String(error));
    res.writeHead(500).end();
  }
});
let browser;
try {
  await new Promise((resolve, reject) =>
    server.once("error", reject).listen(0, "127.0.0.1", resolve),
  );
  const origin = (process.env.WORLD_ORIGIN = "http://127.0.0.1:" + server.address().port);
  browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--enable-unsafe-swiftshader"],
  });
  for (const [width, height] of [
    [844, 390],
    [1024, 768],
    [1920, 1080],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: width < 1280,
      serviceWorkers: "block",
    });
    const error = (m) => {
      report.errors.push(m);
      console.error(m);
    };
    page.on("response", (r) => {
      if (r.status() >= 400) error(r.status() + " " + new URL(r.url()).pathname);
    });
    page.on("console", (msg) => {
      if (msg.type() === "error") error(msg.text());
    });
    page.on("pageerror", (e) => error(e.message));
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.origin === origin) return route.continue();
      if (url.hostname === "fonts.googleapis.com")
        return route.fulfill({ contentType: "text/css", body: "" });
      return route.abort();
    });
    for (const [path, selector] of [
      ["/", ".entry-title-primary"],
      ["/world", "[role=option]"],
    ]) {
      const response = await page.goto(origin + path);
      assert.equal(response.status(), 200);
      await page.locator(selector).first().waitFor({ timeout: 14000 });
      if (await page.locator(".studio-splash").count()) await page.keyboard.press("Escape");
      await page.locator(".studio-splash").waitFor({ state: "hidden" });
      assert.equal(new URL(page.url()).pathname, path);
      if (path === "/world") await page.getByRole("button", { name: "Masuk Dunia" }).waitFor();
      const stats = await page.evaluate(() => {
        const entries = performance.getEntriesByType("resource");
        const js = entries.filter((e) => e.name.endsWith(".js"));
        const pets = entries.filter((e) => e.name.includes("/assets/pets/"));
        return {
          readyMs: Math.round(performance.now()),
          jsRequests: js.length,
          jsBodyBytes: js.reduce((n, e) => n + e.encodedBodySize, 0),
          petRequests: pets.length,
        };
      });
      report.checks.push({ path, width, height, status: response.status(), ...stats });
      console.log(path, width, height, stats);
      if (width === 844)
        await page.screenshot({
          path: resolve(out, label + (path === "/" ? "-home" : "-world") + ".jpg"),
          quality: 83,
        });
    }
    await page.goto(origin + "/preview-fixture");
    const { times, sheet } = await page.evaluate(() => window.checkCatalog());
    report.checks.push({ width, height, path: "PetPreview", times });
    if (width === 844)
      await writeFile(
        resolve(out, label + "-preview.webp"),
        Buffer.from(sheet.split(",")[1], "base64"),
      );
    await page.close();
  }
  assert.deepEqual(report.errors, []);
} finally {
  await writeFile(resolve(out, label + "-routes.json"), JSON.stringify(report, null, 2) + "\n");
  await browser?.close();
  server.close();
}
