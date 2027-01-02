// SALON_IDS=ivy,aqua restricts either run. Add --thumbs to bake the actual catalog PNGs.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { createServer } from "vite";
import catalog from "../src/identity/wardrobe-catalog.json" with { type: "json" };
import { isMaleCut, isPlayerItem } from "../src/identity/player-wardrobe.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const output = process.env.SALON_QA_OUTPUT || "/tmp/toko-salon-qa";
const thumbs = process.argv.includes("--thumbs");
const angles = process.argv.includes("--angles");
const filter = (process.env.SALON_IDS || "")
  .split(",")
  .filter(Boolean)
  .map((id) => id.replace(/^salon-/, ""));
const styles = catalog.filter(
  (item) => item.slot === "hair" && (!filter.length || filter.includes(item.id.slice(6))),
);
assert(
  styles.length && (!filter.length || styles.length === new Set(filter).size),
  "Unknown salon ID",
);
const server = await createServer({
  configFile: false,
  cacheDir: root + ".cache/salon-qa",
  root: root + "tests/fixtures/social-avatar",
  publicDir: root + "public",
  server: { host: "127.0.0.1", port: 4276, fs: { allow: [root] } },
});
await server.listen();
let browser;
try {
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const errors = [];
  const rows = 5,
    columns = 8,
    size = 224;
  const page = await browser.newPage({
    viewport: thumbs ? { width: 960, height: 480 } : { width: columns * size, height: rows * size },
  });
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto(server.resolvedUrls.local[0] + "hair.html" + (thumbs ? "?thumbnail" : ""));
  await page.waitForFunction(() => window.hairSheet?.ready);
  if (thumbs) {
    // Show rear fasteners and high ponytails from an angle where the knot can be seen.
    const views = {
      bow: 152,
      sport: 58,
      samurai: 68,
      cocoa: 54,
      plum: 39,
      vixen: 34,
      cornrows: 35,
      iris: 32,
      punk: 31,
    };
    for (const item of styles) {
      // The fitted cuts are rendered by check-wardrobe-browser.mjs --thumbs.
      if (isPlayerItem(item)) continue;
      const cell = {
        hair: item.id,
        angle: views[item.id.slice(6)] ?? 13,
        distance: 4.2,
        lift: item.id === "salon-forest" ? -0.05 : 0.15,
        palette: { ...item.colors, skin: "#ffdaaf" },
      };
      const url = await page.evaluate((cell) => {
        window.hairSheet.render([cell], 2);
        const source = document.querySelector("canvas");
        const side = source.height;
        const output = document.createElement("canvas");
        output.width = output.height = side;
        const ctx = output.getContext("2d");
        ctx.drawImage(source, 0, 0);
        const pixels = ctx.getImageData(0, 0, side, side).data;
        let left = side,
          right = 0,
          top = side,
          bottom = 0;
        for (let y = 0; y < side; y++)
          for (let x = 0; x < side; x++) {
            if (pixels[(y * side + x) * 4 + 3] === 0) continue;
            left = Math.min(left, x);
            right = Math.max(right, x);
            top = Math.min(top, y);
            bottom = Math.max(bottom, y);
          }
        if (
          left >= right ||
          top >= bottom ||
          left === 0 ||
          top === 0 ||
          right === side - 1 ||
          bottom === side - 1
        )
          throw new Error("Empty or clipped preview for " + cell.hair);
        // Fit the silhouette inside the circular tier badge without clipping any tips.
        const cx = (left + right) / 2,
          cy = (top + bottom) / 2;
        let r2 = 0;
        for (let y = top; y <= bottom; y++)
          for (let x = left; x <= right; x++) {
            if (pixels[(y * side + x) * 4 + 3]) r2 = Math.max(r2, (x - cx) ** 2 + (y - cy) ** 2);
          }
        const r = Math.ceil(Math.sqrt(r2) * 1.05);
        output.width = output.height = 192;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(source, cx - r, cy - r, r * 2, r * 2, 0, 0, 192, 192);
        return output.toDataURL("image/png").split(",")[1];
      }, cell);
      await writeFile(
        root + "public/assets/wardrobe/" + item.id + ".png",
        Buffer.from(url, "base64"),
      );
    }
  } else {
    await mkdir(output, { recursive: true });
    for (let i = 0; i < styles.length; i += rows) {
      const batch = styles.slice(i, i + rows);
      const cells = batch.flatMap(({ id, colors }) => {
        // Keep both the longest ends and the tallest crown visible through a full turn.
        const cut = id.slice(6);
        const long = ["waterfall", "vanilla", "ruby", "lilac", "rose", "forest"].includes(cut);
        const high = ["antenna", "brush", "sun", "quiff", "scarlet"].includes(cut);
        const base = {
          hair: id,
          palette: colors,
          distance: cut === "scarlet" ? 3.98 : long ? 3.36 : 3.04,
          lift: high ? 0.274 : long ? -0.015 : 0.08,
        };
        const child = {
          ...base,
          age: "child",
          gender: isMaleCut(id) ? "male" : "female",
          build: "heavy",
        };
        if (angles)
          return [
            { ...base, angle: -90 },
            { ...base, angle: 0, height: base.distance, distance: 0.02 },
            { ...base, angle: -45 },
            { ...child, angle: 180 },
            { ...base, angle: 20, tier: "MEDIUM", distance: 5.6 },
            { ...base, angle: 30, tier: "LOW", distance: 8.8 },
            { ...base, angle: -23, audio: "headphones", eyewear: "round-glasses" },
            { ...child, angle: 18, headwear: "cat-band" },
          ];
        return [0, 40, 90, 180]
          .map((angle) => ({ ...base, angle }))
          .concat([
            { ...child, angle: -35 },
            { ...child, headwear: "explorer-cap", angle: 28 },
            { ...base, headwear: "beanie", angle: 155 },
            { ...base, headwear: "bucket-hat", angle: 90 },
          ]);
      });
      await page.evaluate(
        ({ cells, columns, size }) => {
          window.hairSheet.render(cells, columns);
          document.querySelectorAll("label").forEach((el) => el.remove());
          for (let i = 0; i < cells.length; i += columns) {
            const name = document.createElement("label");
            name.textContent = cells[i].hair;
            name.style.cssText =
              "position:absolute;left:4px;color:white;font:bold 13px sans-serif;top:" +
              ((i / columns) * size + 4) +
              "px";
            document.body.append(name);
          }
        },
        { cells, columns, size },
      );
      const name = "salon-" + String(i / rows + 1).padStart(2, "0");
      await page.screenshot({
        path: output + "/" + name + ".png",
        clip: { x: 0, y: 0, width: columns * size, height: batch.length * size },
      });
      console.log(name, batch.map((item) => item.id).join(", "));
    }
  }
  assert.deepEqual(errors, []);
  console.log(
    "PASS",
    styles.length,
    thumbs ? "salon thumbnails" : "salon styles at eight views in " + output,
  );
} finally {
  await browser?.close();
  await server.close();
}
