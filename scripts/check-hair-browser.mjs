// Renders every hair style from four angles, then every headwear on each style, for visual QA.
import { createServer } from "vite";
import { isPlayerItem } from "../src/identity/player-wardrobe.ts";
import { chromium } from "playwright";
import { mkdir, readFile } from "node:fs/promises";
import assert from "node:assert/strict";
const root = new URL("..", import.meta.url).pathname;
const output = process.env.HAIR_QA_OUTPUT || root + "docs/qa/social-avatar-v3/hair";
await mkdir(output, { recursive: true });
const catalog = JSON.parse(await readFile(root + "src/identity/wardrobe-catalog.json", "utf8"));
const styles = [
  "short",
  "spiky",
  "bob",
  "buns",
  "buzz",
  "sidepart",
  "ponytail",
  "twintails",
  "waves",
  "braids",
  "hijab",
  "curtains",
  "pixie",
  "curls",
  "hime",
  "topknot",
  "sidetail",
];
const hats = catalog.filter((i) => i.slot === "headwear").map((i) => i.id);
const server = await createServer({
  configFile: false,
  root: root + "tests/fixtures/social-avatar",
  publicDir: root + "public",
  server: { host: "127.0.0.1", port: 4274, strictPort: true, fs: { allow: [root] } },
});
await server.listen();
let browser;
try {
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const errors = [];
  const sheet = async (name, cells, columns) => {
    const size = 240;
    const page = await browser.newPage({
      viewport: { width: columns * size, height: Math.ceil(cells.length / columns) * size },
    });
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(server.resolvedUrls.local[0] + "hair.html");
    await page.waitForFunction(() => window.hairSheet?.ready);
    await page.evaluate(({ cells, columns }) => window.hairSheet.render(cells, columns), {
      cells,
      columns,
    });
    await page.screenshot({ path: `${output}/${name}.png` });
    await page.close();
  };
  // Rows: styles. Columns: front, three-quarter, side, back.
  await sheet(
    "styles",
    styles.flatMap((hair) => [0, 40, 90, 180].map((angle) => ({ hair, angle }))),
    4,
  );
  // Rows: styles. Columns: every headwear, three-quarter view, so no hat exposes a bald scalp.
  for (const [name, angle] of [
    ["hats-front", 35],
    ["hats-back", 150],
  ])
    await sheet(
      name,
      styles.flatMap((hair) => hats.map((headwear) => ({ hair, headwear, angle }))),
      hats.length,
    );
  await sheet(
    "accessories",
    catalog
      .filter((i) => ["hairDecoration", "eyewear", "audio", "neck"].includes(i.slot))
      .map((i) => ({ hair: "bob", [i.slot]: i.id, angle: 25, height: 0.1 })),
    6,
  );
  // Render the actual equipped cut at shop scale. Reuse one rig and WebGL context.
  const ids = (process.env.WARDROBE_THUMBS || "").split(",").filter(Boolean);
  if (ids.length) {
    const page = await browser.newPage({ viewport: { width: 320, height: 320 } });
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(server.resolvedUrls.local[0] + "hair.html");
    await page.waitForFunction(() => window.hairSheet?.ready);
    const framing = {
      top: [1.155, 1.57, 8],
      bottom: [0.59, 1.71, 11],
      footwear: [0.19, 1.16, 27],
      back: [1.23, 3.91, 177],
      aura: [1.12, 3.24, -14],
      set: [1.13, 4.69, 9],
      neck: [1.24, 1.27, 13],
      hairDecoration: [1.86, 1.48, -27],
    };
    const sets = catalog.filter((v) => v.preset);
    for (const id of ids) {
      const item = catalog.find((i) => i.id === id);
      assert(item, `Missing item ${id}`);
      // Only trails use this renderer in the current shop. Player products
      // must stay isolated even if their IDs are supplied to this old job.
      if (isPlayerItem(item) && item.slot !== "aura") continue;
      const back = item.preset?.back ?? (item.slot === "back" ? id : null);
      const wide = catalog.some((v) => v.wing && v.id === back);
      const [focus, distance, angle] = wide
        ? item.preset
          ? [1.22, 8.57, 6]
          : [1.26, 8.86, 179]
        : (framing[item.slot] ?? [1.82, 2.4, 20]);
      const matching = sets.find((v) => v.preset[item.slot] === id);
      const palette = item.colors ??
        matching?.colors ?? {
          jacket: "#604789",
          trim: "#ffca74",
          pants: "#394a72",
          hem: "#f2ae76",
          shoes: "#683c5b",
          laces: "#ffdb8c",
          accessory: "#fda847",
          backpack: "#6748a4",
          glow: "#57e8f7",
        };
      const cell = {
        top: "tshirt",
        bottom: "shorts",
        footwear: "sneakers",
        hair: "short",
        ...(item.preset ?? { [item.slot]: id }),
        palette,
        angle,
        focus,
        distance,
        height: item.slot === "footwear" ? 0.21 : 0.07,
      };
      const background = item.slot === "aura" || item.preset ? "#393059" : "#c3dde1";
      await page.evaluate(
        ({ cell, background }) => window.hairSheet.render([cell], 1, background),
        { cell, background },
      );
      await page.screenshot({ path: `${root}public/assets/wardrobe/${id}.png` });
    }
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log(`PASS hair sheets: ${output} (hats: ${hats.join(", ")})`);
} finally {
  await browser?.close();
  await server.close();
}
