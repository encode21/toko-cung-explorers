// Export fixed-scale, head-local views from the gameplay rig. No player assets are written.
import { chromium } from "playwright";
import { createServer } from "vite";
import { resolve } from "node:path";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import sharp from "sharp";
import { HAIR_STYLES, SALON_STYLES } from "../src/identity/avatar.ts";
const out = resolve(process.argv[2] || ".cache/views");
const base = resolve("tests/fixtures/social-avatar");
const source = resolve("tests/fixtures/social-avatar/turn.ts.txt");
const server = await createServer({
  configFile: false,
  root: base,
  cacheDir: resolve(".cache/inspect"),
  publicDir: resolve("public"),
  server: { host: "127.0.0.1", watch: null, port: 4322, fs: { allow: [process.cwd()] } },
  plugins: [
    {
      name: "inspection",
      async transform(code, id) {
        if (id === base + "/hair.ts") return code + "\n" + (await readFile(source, "utf8"));
      },
    },
  ],
});
const palette = [...SALON_STYLES, ...HAIR_STYLES, { id: "bare", label: "Tanpa rambut" }];
const matte = process.argv.includes("--clay");
const selected = process.argv.slice(3).filter((v) => v !== "--clay");
let browser;
try {
  await server.listen();
  await mkdir(out, { recursive: true });
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const size = 420,
    page = await browser.newPage({ viewport: { width: 3 * size, height: 2 * size } });
  page.on("pageerror", (e) => console.error(e));
  await page.goto(server.resolvedUrls.local[0] + "hair.html");
  await page.waitForFunction(() => !!window.turn);
  const rows = [];
  for (const style of palette) {
    const { id, label } = style;
    if (selected.length && !selected.includes(id)) continue;
    const { image, stats } = await page.evaluate((s) => window.turn(s), { ...style, matte });
    await sharp(Buffer.from(image, "base64"))
      .webp({ quality: 94 })
      .toFile(out + "/" + id + ".webp");
    rows.push({ id, label, ...stats });
  }
  await writeFile(out + "/data.json", JSON.stringify(rows, null, 2));
  console.log("Rendered", rows.length, out);
} finally {
  await browser?.close();
  await server.close();
}
