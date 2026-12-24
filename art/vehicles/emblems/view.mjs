// Contact sheets of the badge areas. node art/vehicles/emblems/view.mjs <outDir> [glb ...]
import { createServer } from "vite";
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import { mkdirSync, writeFileSync, globSync } from "node:fs";
import { execFileSync } from "node:child_process";
export const root = fileURLToPath(new URL("../../..", import.meta.url)).replace(/\/$/, "");
export async function open(port = 4398) {
  const server = await createServer({
    configFile: false,
    root: root + "/art/vehicles/emblems",
    publicDir: root + "/public",
    logLevel: "error",
    cacheDir: "/tmp/tokocung-emblems-vite",
    server: {
      host: "127.0.0.1",
      port,
      strictPort: true,
      hmr: false,
      watch: null,
      fs: { allow: [root] },
    },
  });
  await server.listen();
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--use-angle=metal", "--enable-gpu"],
  });
  const page = async () => {
    const p = await browser.newPage();
    p.on("pageerror", (e) => console.log(e.message));
    await p.goto(`http://127.0.0.1:${port}/view.html`);
    await p.waitForFunction(() => window.ready);
    return p;
  };
  return {
    page,
    close: async () => {
      await browser.close();
      await server.close();
    },
  };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [out, ...files] = process.argv.slice(2);
  mkdirSync(out, { recursive: true });
  const { page, close } = await open();
  const queue = files.length
    ? files
    : globSync("public/assets/vehicles/{garage,showroom,fleet,motorcycles}/*.glb", {
        cwd: root,
      }).filter((f) => !/-lite/.test(f));
  await Promise.all(
    [0, 1, 2].map(async () => {
      const p = await page();
      for (let f; (f = queue.shift());) {
        const name = f.split("/").pop().replace(".glb", "");
        const [a, b] = await p.evaluate(
          (u) => window.load(u),
          f.replace("public", "") + "?" + Date.now(),
        );
        const c = [0, 1, 2].map((i) => (a[i] + b[i]) / 2),
          w = b[0] - a[0],
          l = b[2] - a[2];
        const shots = [
          [[c[0], c[1] * 0.95, c[2]], [0, 0.15, 1], w * 1.02],
          [[c[0], c[1], c[2]], [0, 0.15, -1], w * 1.02],
          [[c[0], c[1], c[2]], [1, 0.1, 0], l * 1.02],
        ];
        const parts = [];
        for (const [i, [at, dir, width]] of shots.entries()) {
          const url = await p.evaluate(
            ([x, y, z]) => window.shot(x, y, z, 1000, 640),
            [at, dir, width],
          );
          parts.push(`${out}/${name}-${i}.jpg`);
          writeFileSync(parts[i], Buffer.from(url.split(",")[1], "base64"));
        }
        execFileSync("ffmpeg", [
          "-v",
          "error",
          "-y",
          ...parts.flatMap((x) => ["-i", x]),
          "-filter_complex",
          "hstack=3",
          `${out}/${name}.jpg`,
        ]);
      }
    }),
  );
  await close();
}
