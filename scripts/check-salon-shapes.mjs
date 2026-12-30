// Compare two snapshots using the same fixture, pose, camera, and dye values.
// node scripts/check-salon-shapes.mjs /tmp/shapes-before Sebelum
// node scripts/check-salon-shapes.mjs /tmp/shapes-after Sesudah center afro clip dandy
// Append --all to render the whole catalog. The nine reference cuts keep full resolution.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { createServer } from "vite";
import catalog from "../src/identity/wardrobe-catalog.json" with { type: "json" };

const [directory = "/tmp/salon-shapes", revision = "Pratinjau", ...selected] =
  process.argv.slice(2);
const root = fileURLToPath(new URL("..", import.meta.url));
const output = resolve(directory);
const defaults = ["center", "afro", "clip", "dandy", "coral", "part", "neat", "smart", "crop"];
const all = selected.includes("--all");
const ids = all
  ? [
      ...defaults,
      ...catalog
        .filter((c) => c.slot === "hair" && !defaults.includes(c.id.slice(6)))
        .map((c) => c.id.slice(6)),
    ]
  : selected.length
    ? selected
    : defaults;
const cuts = ids.map((name) => {
  const cut = catalog.find((item) => item.slot === "hair" && item.id === "salon-" + name);
  assert(cut?.colors?.hair, "Missing cut " + name);
  return cut;
});
const side = 400;
const columns = ["Depan", "Serong 45°", "Kiri", "Kanan", "Belakang", "Atas"];
const rowNames = ["Warna asli", "Abu-abu polos", "Hitam", "Cokelat", "Pirang"];
const server = await createServer({
  configFile: false,
  root: root + "tests/fixtures/social-avatar",
  cacheDir: root + ".cache/salon-shapes",
  publicDir: root + "public",
  server: { host: "127.0.0.1", port: 4283, fs: { allow: [root] }, watch: null },
});
let browser;
try {
  await mkdir(output, { recursive: true });
  await server.listen();
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const viewport = { width: side * columns.length, height: side * rowNames.length };
  for (const scale of all ? [1, 0.5] : [1]) {
    const page = await browser.newPage({ viewport, deviceScaleFactor: scale });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    await page.goto(server.resolvedUrls.local[0] + "hair.html");
    await page.waitForFunction(() => window.hairSheet?.ready);
    // Put labels in separate gutters. Keep every pixel of each WebGL viewport.
    await page.addStyleTag({
      content: `
      body { display:grid; grid-template:92px auto / 240px auto; background:#252b34;
             color:#f9f8f6; font:600 23px system-ui; }
      canvas { grid-area:2/2; }
      header, aside { display:flex; }
      header { grid-area:1/2; }
      aside { grid-area:2/1; flex-direction:column; background:#353d47; }
      b, section { display:flex; flex:1; align-items:center; justify-content:center; }
      section { flex-direction:column; align-items:start; padding-left:28px; gap:6px; }
      aside section+section { border-top:1px solid #48515b; }
      small { font:500 18px system-ui; color:#cbd4df; }
      main { display:contents; }
    `,
    });
    for (const cut of cuts) {
      const name = cut.id.slice(6);
      const featured = defaults.includes(name);
      if (all && (scale === 1) !== featured) continue;
      const tall = ["antenna", "quiff", "brush", "sun", "scarlet"].includes(name);
      const long = ["vanilla", "waterfall", "ruby", "lilac", "rose", "forest"].includes(name);
      const distance = featured
        ? 2.58
        : name === "scarlet"
          ? 4.05
          : long || tall || name === "visor"
            ? 3.48
            : 2.97;
      const shades = [cut.colors.hair, null, "#161619", "#80482c", "#f1cd83"];
      const views = [0, 45, 90, -90, 180].map((angle) => ({
        angle,
        distance,
        height: 0.11,
        lift: tall ? 0.262 : long ? 0.013 : 0.15,
      }));
      // Leave a small horizontal offset to stabilize the camera at the pole.
      views.push({ angle: 0, distance: 0.001, height: distance, lift: 0.15 });
      const cells = shades.flatMap((shade) =>
        views.map((view) => ({
          ...view,
          hair: cut.id,
          age: "adult",
          tier: "HIGH",
          palette: { hair: shade ?? cut.colors.hair },
          clay: shade === null,
        })),
      );
      await page.evaluate(
        ({ cells, label, revision, columns, rowNames, shades }) => {
          window.hairSheet.render(cells, columns.length, "#b3a29c");
          document.querySelector("main")?.remove();
          const labels = document.createElement("main");
          function title(name, caption) {
            const box = document.createElement("section");
            const sub = document.createElement("small");
            sub.textContent = caption;
            box.append(name, sub);
            return box;
          }
          const header = document.createElement("header");
          for (const angle of columns) {
            const text = document.createElement("b");
            text.textContent = angle;
            header.append(text);
          }
          const rows = document.createElement("aside");
          rowNames.forEach((name, i) =>
            rows.append(title(name, shades[i]?.toUpperCase() ?? "Tanpa tekstur")),
          );
          labels.append(title(label, revision), header, rows);
          document.body.append(labels);
        },
        { cells, label: cut.label, revision, columns, rowNames, shades },
      );
      const file = resolve(output, name + ".png");
      await page.screenshot({ path: file, fullPage: true });
      assert.deepEqual(errors, []);
      console.log(file);
    }
    await page.close();
  }
} finally {
  await browser?.close();
  await server.close();
}
