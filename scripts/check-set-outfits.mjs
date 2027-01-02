// Render equipped sets on the production rig. Add --thumbs to write catalog PNGs.
import { canWear } from "../src/identity/garment-variants.ts";
import { chromium } from "playwright";
import { createServer } from "vite";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import catalog from "../src/identity/wardrobe-catalog.json" with { type: "json" };
import { isPlayerItem } from "../src/identity/player-wardrobe.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const server = await createServer({
  configFile: false,
  cacheDir: root + ".cache/sets",
  root: root + "tests/fixtures/social-avatar",
  publicDir: root + "public",
  server: { host: "127.0.0.1", watch: null, fs: { allow: [root] } },
});
const output = process.env.OUTFIT_QA_OUTPUT ?? "/tmp/cung-outfit-preview";
const selected = process.env.OUTFIT_COLLECTION;
// Fitted collections use the player rig in check-wardrobe-browser.mjs --collections.
const sets = catalog.filter(
  (i) => i.preset && !i.setOnly && i.collection && (!selected || i.collection === selected),
);
assert(sets.length > 0, "No matching outfit collection");
const fullSets = sets.filter((i) => i.id === "set-" + i.collection);
for (const set of fullSets) assert.ok(canWear(set.id, "male") || canWear(set.id, "female"), set.id);
const items = new Map(catalog.map((i) => [i.id, i]));
const errors = [];
await mkdir(output, { recursive: true });
await server.listen();
let browser;
try {
  browser = await chromium.launch({ channel: "chrome", headless: true });
  async function start(width, height, icons = false) {
    const page = await browser.newPage({ viewport: { width, height } });
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(server.resolvedUrls.local[0] + "hair.html" + (icons ? "?outfit" : ""));
    await page.waitForFunction(() => window.hairSheet?.ready);
    return page;
  }
  const cell = (item) => ({
    hair: "short",
    top: "tshirt",
    bottom: "shorts",
    footwear: "sneakers",
    ...item.preset,
    gender:
      canWear(item.id, "male") || canWear("set-" + item.collection, "male") ? "male" : "female",
    focus: 1.08,
    distance: 4.64,
    height: 0.12,
    palette: { skin: "#f6d7bd", ...item.colors },
  });
  const page = await start(1640, 820);
  for (const set of fullSets) {
    const cells = [0, 45, 90, 180, -45, -90, 0, 20].map((angle, i) => ({
      ...cell(set),
      angle,
      ...(i === 6
        ? {
            age: "child",
            build: "heavy",
            focus: 1.0,
            gender: canWear(set.id, "female") ? "female" : "male",
          }
        : i === 7
          ? { build: "muscular" }
          : {}),
    }));
    await page.evaluate(({ cells, bg }) => window.hairSheet.render(cells, 4, bg), {
      cells,
      bg:
        set.collection === "forest"
          ? "#a4a9ef"
          : set.collection === "gloomy"
            ? "#637fd3"
            : "#83b9e5",
    });
    await page.screenshot({ path: output + "/" + set.id + ".png" });
  }
  for (const set of fullSets) {
    const faces = [0, 36, 90, 180, -36, -90, 138, 0].map((angle, index) => ({
      ...cell(set),
      angle,
      focus: 1.76,
      distance: 2.92,
      ...(index === 7 ? { age: "child", focus: 1.51, distance: 2.99 } : {}),
    }));
    await page.evaluate((cells) => window.hairSheet.render(cells, 4, "#809aca"), faces);
    await page.screenshot({ path: output + "/" + set.id + "-faces.png" });
  }
  if (!selected) {
    const faces = fullSets
      .slice(0, 2)
      .flatMap((s) =>
        [0, 36, 90, 180].map((angle) => ({ ...cell(s), angle, focus: 1.76, distance: 2.79 })),
      );
    await page.evaluate((cells) => window.hairSheet.render(cells, 4, "#809aca"), faces);
    await page.screenshot({ path: output + "/faces.png" });
  }
  if (process.argv.includes("--thumbs")) {
    const screen = await start(800, 400, true);
    const frames = {
      neck: [1.25, 1.5, 0],
      top: [1.146, 1.76, 8],
      bottom: [0.581, 2.26, 9],
      footwear: [0.273, 1.48, 32],
      headwear: [1.77, 2.58, 20],
      audio: [1.75, 2.25, 0],
      eyewear: [1.75, 2.72, 0],
      expression: [1.75, 2.72, 0],
    };
    const ids = new Set(sets.flatMap((i) => [i.id, ...Object.values(i.preset)]));
    if (ids.has("set-forest")) ids.add("forest-gown");
    for (const id of ids) {
      // Keep the full set thumbnails rendered by check-wardrobe-browser.mjs --thumbs.
      if (id === "none" || (items.has(id) && isPlayerItem(items.get(id)))) continue;
      const item = items.get(id === "forest-gown" ? "set-forest" : id),
        slot = item.slot;
      const c = cell(item);
      c.angle = 9;
      if (!item.preset) {
        c[slot] = id;
        c.isolate = slot;
        if (slot === "hair") {
          c.focus = 1.63;
          c.distance = 3.68;
        } else {
          [c.focus, c.distance, c.angle] = frames[slot];
        }
      }
      if (id === "forest-gown") {
        c.focus = 0.87;
        c.distance = 3.7;
        c.isolate = "gown";
      }
      if (id === "forest-skirt") {
        c.focus = 0.688;
        c.distance = 2.7;
      }
      if (id === "forest-crown") {
        c.focus = 1.99;
        c.distance = 2.95;
      }
      if (id === "salon-forest") {
        c.focus = 1.48;
        c.distance = 4.04;
      }
      if (id === "set-oasis-look") {
        c.focus = 1.598;
        c.distance = 3.1;
      }
      const png = await screen.evaluate((c) => {
        window.hairSheet.render([c], 2);
        const src = document.querySelector("canvas"),
          can = document.createElement("canvas");
        can.width = can.height = 400;
        const ctx = can.getContext("2d");
        ctx.drawImage(src, 0, 0);
        // Bring the two studs together on the icon so they remain readable at 48px.
        if (c.isolate === "audio") {
          const img = ctx.getImageData(0, 0, 400, 400);
          let l = 0,
            r = 399;
          const occupied = (x) => {
            for (let y = 0; y < 400; y++) if (img.data[(y * 400 + x) * 4 + 3]) return true;
            return false;
          };
          while (l < 200 && !occupied(l)) l++;
          while (r > 200 && !occupied(r)) r--;
          ctx.clearRect(0, 0, 400, 400);
          ctx.drawImage(src, 0, 0, 200, 400, 175 - l, 0, 200, 400);
          ctx.drawImage(src, 200, 0, 200, 400, 425 - r, 0, 200, 400);
        }
        const data = ctx.getImageData(0, 0, 400, 400).data;
        let x1 = 400,
          y1 = 400,
          x2 = 0,
          y2 = 0;
        for (let i = 0; i < data.length; i += 4)
          if (data[i + 3]) {
            const x = (i / 4) % 400,
              y = Math.floor(i / 1600);
            x1 = Math.min(x, x1);
            x2 = Math.max(x, x2);
            y1 = Math.min(y, y1);
            y2 = Math.max(y, y2);
          }
        if (x1 >= x2 || y1 >= y2) throw new Error("Empty item " + JSON.stringify(c));
        const pose = c.isolate || c.distance > 4;
        if (pose && (x1 === 0 || y1 === 0 || x2 === 399 || y2 === 399))
          throw new Error("Clipped " + JSON.stringify(c));
        const cx = (x1 + x2) / 2,
          cy = (y1 + y2) / 2;
        let radius = 1;
        if (pose)
          for (let i = 0; i < data.length; i += 4)
            if (data[i + 3])
              radius = Math.max(
                radius,
                Math.hypot(((i / 4) % 400) - cx, Math.floor(i / 1600) - cy),
              );
        const side = pose ? Math.ceil(radius * 2.08) : 400;
        const content = document.createElement("canvas");
        content.width = content.height = 400;
        content.getContext("2d").drawImage(can, 0, 0);
        can.width = can.height = 256;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(
          content,
          pose ? cx - side / 2 : 0,
          pose ? cy - side / 2 : 0,
          side,
          side,
          0,
          0,
          256,
          256,
        );
        return can.toDataURL().split(",")[1];
      }, c);
      await writeFile(root + "public/assets/wardrobe/" + id + ".png", Buffer.from(png, "base64"));
      console.log(id);
    }
  }
  assert.deepEqual(errors, []);
  console.log("PASS outfit sheets");
} finally {
  await browser?.close();
  await server.close();
}
