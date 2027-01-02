// Render both production rigs on a landscape page. Only --thumbs writes catalog assets.
import { chromium } from "playwright";
import { createServer } from "vite";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { maleCuts, isMaleCut } from "../src/identity/player-wardrobe.ts";
import {
  availableStyles,
  auditStyles,
  codes,
  mixCodes,
  modelGender,
  references,
} from "../tests/fixtures/collections/queue.mjs";
const root = fileURLToPath(new URL("..", import.meta.url));
const collection = process.argv
  .find((arg) => arg.startsWith("--collection="))
  ?.slice("--collection=".length);
const styled = process.argv.includes("--with-styling");
if (collection) {
  assert(auditStyles.includes(collection), "Unknown collection " + collection);
  assert(
    ["--t-pose", "--thumbs", "--preview-thumbs"].some((flag) => process.argv.includes(flag)),
    "--collection requires a sheet or thumbnail render",
  );
}
const output = resolve(process.env.COLLECTION_QA_OUTPUT || "/tmp/toko-collection-qa");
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
  const page = await browser.newPage({
    viewport: { width: 1440, height: 810 },
  });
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
  const render = async (name, options, directory = output) => {
    const png = await page.evaluate((opts) => window.collections.draw(opts), options);
    const bytes = Buffer.from(png.split(",")[1], "base64");
    assert(bytes.length > 2000, "Empty render " + name);
    assert.deepEqual(errors, []);
    await writeFile(directory + "/" + name + (options.audit === "mix" ? ".webp" : ".png"), bytes);
  };
  if (process.argv.includes("--mixes")) {
    const pieces = codes.slice(1);
    if (pieces.length > 9) throw Error("Extend the three-digit combination IDs");
    for (const [model, folder] of [
      ["aether", "Cowok"],
      ["oguri", "Cewek"],
    ]) {
      const directory = output + "/" + folder;
      await mkdir(directory, { recursive: true });
      const allowed = mixCodes(modelGender(model));
      for (const code of allowed) {
        await render(code, { model, styles: [code], tPose: true, audit: "mix" }, directory);
      }
      console.log(folder, allowed.length, pieces);
    }
  } else if (process.argv.includes("--t-pose")) {
    const audit = process.argv.includes("--audit");
    const all = process.argv.includes("--all-outfits") || !!collection;
    const styles = all ? auditStyles : [...references, ...(audit ? ["000"] : [])];
    if (all) {
      const catalog = await page.evaluate(() => window.collections.products());
      for (const { slot, styles: items } of catalog) {
        if (["top", "bottom", "footwear", "set"].includes(slot))
          assert(styles.includes(items[0]), "Missing sheet for " + items[0]);
      }
    }
    for (const [model, folder] of [
      ["aether", "Cowok"],
      ["oguri", "Cewek"],
    ]) {
      const directory = output + "/" + folder;
      await mkdir(directory, { recursive: true });
      const allowed = availableStyles(modelGender(model));
      for (const [i, style] of styles.entries()) {
        if (collection && style !== collection) continue;
        if (!audit && !collection && ["stock", "001"].includes(style)) continue;
        if (!["000", "001", "stock"].includes(style) && !allowed.has(style)) {
          assert(
            !references.includes(style),
            "Missing compatible primary variant " + style + " " + folder,
          );
          continue;
        }
        const title = style
          .split("-")
          .map((word) => word[0].toUpperCase() + word.slice(1))
          .join("-");
        const name =
          style === "000"
            ? "00-Netral-" + folder
            : [String(i + 1).padStart(2, "0"), title, folder].join("-");
        const options = {
          model,
          styles: [style],
          styled,
          tPose: true,
        };
        await render(name, { ...options, audit: audit ? "sheet" : undefined }, directory);
        if (audit) await render(name + "-detail", { ...options, audit: "detail" }, directory);
        console.log("Rendered", name);
      }
    }
  } else if (process.argv.includes("--thumbs") || process.argv.includes("--preview-thumbs")) {
    const folder = process.argv.includes("--thumbs") ? root + "public/assets/wardrobe" : output;
    const products = await page.evaluate(() => window.collections.products());
    const maleHair = process.argv.includes("--male-hair");
    const jobs = products.filter((job) =>
      maleHair ? isMaleCut(job.id) : !collection || job.styles?.[0] === collection,
    );
    if (maleHair) assert.equal(jobs.length, maleCuts.length);
    assert(jobs.length, "No thumbnails for " + collection);
    assert.equal(new Set(jobs.map((j) => j.name)).size, jobs.length, "Duplicate thumbnail");
    for (const { name, ...job } of jobs) {
      if (process.argv.includes("--references-only") && !references.includes(job.styles?.[0]))
        continue;
      await render(name, job, folder);
      console.log("Rendered", name);
    }
  } else
    for (const model of ["aether", "oguri"]) {
      const styles = [...references, "mix"];
      await render("collections-" + model, { styles, model });
      await render("run-" + model, { styles, model, run: true });
      if (process.argv.includes("--fits")) {
        for (const build of ["slim", "heavy", "muscular"])
          await render("fit-" + build + "-" + model, { styles, model, build });
        await render("side-" + model, { styles, model, side: true });
        await render("walk-" + model, { styles, model, walk: true });
      }
      console.log("Rendered", model, "in", output);
    }
} finally {
  await browser?.close();
  await server.close();
}
