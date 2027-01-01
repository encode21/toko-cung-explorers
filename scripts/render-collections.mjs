// Render both production rigs on a landscape page. Only --thumbs writes catalog assets.
import { chromium } from "playwright";
import { createServer } from "vite";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
const root = fileURLToPath(new URL("..", import.meta.url));
const output = process.env.COLLECTION_QA_OUTPUT || "/tmp/toko-collection-qa";
await mkdir(output, { recursive: true });
const server = await createServer({
  configFile: false,
  root: root + "tests/fixtures/collections",
  cacheDir: output + "/.vite",
  publicDir: root + "public",
  server: { host: "127.0.0.1", watch: null, fs: { allow: [root] } },
  resolve: { alias: { "@": root + "src" }, dedupe: ["three"] },
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 810 } });
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  page.on("console", (m) => {
    if (m.type() === "error") {
      console.error(m.text());
      errors.push(m.text());
    }
  });
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => !!window.collections);
  await page.evaluate(() => window.collections.init());
  for (const model of ["aether", "oguri"]) {
    const render = async (name, options, icon = false) => {
      const png = await page.evaluate((opts) => window.collections.draw(opts), {
        model,
        ...options,
      });
      const bytes = Buffer.from(png.split(",")[1], "base64");
      assert(bytes.length > 2000, "Empty render " + name);
      assert.deepEqual(errors, []);
      await writeFile(
        (icon ? root + "public/assets/wardrobe" : output) + "/" + name + "-" + model + ".png",
        bytes,
      );
    };
    const styles = [
      "basic-casual",
      "toko-cung-starter",
      "midnight-comet",
      "mampang-65",
      "bromo-sunrise",
      "mix",
    ];
    await render("collections", { styles });
    await render("run", { styles, run: true });
    if (process.argv.includes("--fits")) {
      for (const build of ["slim", "heavy", "muscular"])
        await render("fit-" + build, { styles, build });
      await render("side", { styles, side: true });
      await render("walk", { styles, walk: true });
    }
    if (process.argv.includes("--thumbs")) {
      for (const style of styles.slice(0, -1)) {
        const slots =
          style === "midnight-comet" || style === "bromo-sunrise"
            ? ["set"]
            : ["top", "bottom", "footwear"];
        for (const slot of slots)
          await render(
            slot === "set" ? "set-" + style : style + "-" + slot,
            { styles: [style], slot },
            true,
          );
      }
    }
    console.log("Rendered", model, "in", output);
  }
} finally {
  await browser?.close();
  await server.close();
}
