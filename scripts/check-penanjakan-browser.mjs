// Walk the Penanjakan 1 terrace and tribune, take a selfie and find it again in the album.
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
import { chromium } from "playwright";
const root = fileURLToPath(new URL("..", import.meta.url));
const output = process.env.QA_OUTPUT || "/tmp/tokocung-penanjakan-qa";
await mkdir(output, { recursive: true });
const server = await createServer({
  configFile: false,
  root: root + "tests/fixtures/penanjakan",
  cacheDir: root + "node_modules/.vite-penanjakan",
  publicDir: root + "public",
  plugins: [react(), tailwind()],
  define: {
    "import.meta.env.VITE_SUPABASE_URL": JSON.stringify("https://example.supabase.co"),
    "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify("test-key"),
  },
  resolve: {
    alias: [
      {
        find: "@/services/aiApi/npc.functions",
        replacement: root + "tests/fixtures/hud/npc-api.ts",
      },
      { find: "@tanstack/react-start", replacement: root + "tests/fixtures/hud/server-fn.ts" },
      { find: "@/services/world/client", replacement: root + "tests/fixtures/mountain/client.ts" },
      { find: "@/game/core/api.functions", replacement: root + "tests/fixtures/hud/core-api.ts" },
      { find: "@", replacement: root + "src" },
    ],
    dedupe: ["react", "react-dom", "three"],
  },
  server: { host: "127.0.0.1", port: 0, hmr: false, watch: null, fs: { allow: [root] } },
});
await server.listen();
const url = `http://127.0.0.1:${server.httpServer.address().port}/`;
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
});
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true });
  page.setDefaultTimeout(30000);
  page.on("pageerror", (e) => errors.push(e.message));
  const shot = (name) => page.screenshot({ path: `${output}/${name}.png` });
  const pos = () => page.evaluate(() => window.game.getState().playerPos);
  const go = async (x, y, z) => {
    await page.evaluate((p) => window.game.getState().requestTeleport(p), [x, y + 0.83, z]);
    await page.waitForFunction(() => !window.game.getState().pendingTeleport);
    await page.waitForTimeout(700);
  };
  const push = async (key, ms) => {
    await page.keyboard.down(key);
    await page.waitForTimeout(ms);
    await page.keyboard.up(key);
    await page.waitForTimeout(250);
    return pos();
  };
  await page.goto(url);
  await page.waitForFunction(() => window.controls?.getState().playerReady, null, {
    timeout: 60000,
  });
  await page.waitForTimeout(1500);
  await shot("terrace");

  // Feet rest on every step instead of inside it.
  for (let row = 0; row < 6; row++) {
    const top = 1260 + (row + 1) * 0.42;
    await go(-5590, top + 0.1, -9639.4 - row * 1.15);
    const [, y] = await pos();
    assert.ok(Math.abs(y - 0.83 - top) < 0.08, `row ${row + 1}: ${(y - 0.83 - top).toFixed(2)} m`);
  }
  await shot("tribune");

  // Walk with each key from the middle: up the steps, then against the wall and handrail.
  let highest = 0,
    south = -Infinity;
  for (const key of ["w", "s", "a", "d"]) {
    await go(-5592, 1260.05, -9636);
    const [x, y, z] = await push(key, key === "w" ? 5000 : 3600);
    console.log(key, [x, y - 0.83, z].map((n) => n.toFixed(2)).join(" "));
    highest = Math.max(highest, y - 0.83);
    south = Math.max(south, z);
    assert.ok(y - 0.83 > 1259.95, `${key}: feet stay on the paving`);
    assert.ok(z > -9646.4, `${key}: the back rail holds`);
  }
  assert.ok(highest > 1262.3, `reached the top step on foot (${highest.toFixed(2)})`);
  assert.ok(south > -9628 && south < -9620.7, `the wall stops the walk (${south.toFixed(1)})`);

  await go(-5599, 1260, -9626.4);
  await page.evaluate(() => window.hud.getState().setSheet("camera"));
  await page.waitForFunction(() => window.photo.getState().ready);
  await page.waitForTimeout(400);
  await shot("selfie");
  for (const save of [1, 2]) {
    await page.getByRole("button", { name: "Ambil foto", exact: true }).click();
    const button = page.getByRole("button", { name: "Simpan ke Album" });
    if (save === 1) {
      await page.evaluate(() => {
        window.openDb = IDBFactory.prototype.open;
        IDBFactory.prototype.open = () => {
          throw new Error("blocked");
        };
      });
      await button.click();
      await page.getByText("Belum masuk Album").waitFor();
      await shot("save-failed");
      await page.evaluate(() => (IDBFactory.prototype.open = window.openDb));
    }
    await button.click();
    await page.getByText("Tersimpan! Lihat lagi").waitFor();
    assert.ok(await page.getByRole("button", { name: "Tersimpan" }).isDisabled());
    await shot("saved");
    await page.getByRole("button", { name: "Ambil ulang" }).click();
    await page.waitForFunction(() => window.photo.getState().ready);
  }
  await page.evaluate(() => window.hud.getState().setSheet("album"));
  await page.getByText("2 / 60 foto").waitFor();
  assert.equal(await page.getByText("Sampai di Penanjakan 1!").count(), 2);
  await page.waitForTimeout(300);
  await shot("album");
  await page.locator(".album-photo").first().click();
  await page.waitForTimeout(200);
  await shot("album-photo");
  await page.getByRole("button", { name: "Hapus" }).click();
  await page.getByRole("button", { name: "Yakin hapus?" }).click();
  await page.getByText("1 / 60 foto").waitFor();
  assert.deepEqual(errors, []);
  console.log("PASS: steps, wall, selfie and album");
} finally {
  await browser.close();
  await server.close();
}
