// Oyen in the real gang scene: stray, adoption, following, care panel. Transport is a fixture.
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
import { chromium } from "playwright";
const root = fileURLToPath(new URL("..", import.meta.url));
const qa = root + "/tests/fixtures/obby";
const output = process.env.QA_OUTPUT || "/tmp/tokocung-pets-qa";
await mkdir(output, { recursive: true });
const server = await createServer({
  configFile: false,
  root: qa,
  publicDir: root + "/public",
  plugins: [react(), tailwind()],
  define: {
    "import.meta.env.VITE_SUPABASE_URL": JSON.stringify("https://example.supabase.co"),
    "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify("test-key"),
  },
  resolve: {
    alias: [
      {
        find: "@/services/aiApi/npc.functions",
        replacement: root + "/tests/fixtures/hud/npc-api.ts",
      },
      { find: "@tanstack/react-start", replacement: root + "/tests/fixtures/hud/server-fn.ts" },
      { find: "@/services/world/client", replacement: qa + "/client.ts" },
      { find: "@/game/core/api.functions", replacement: root + "/tests/fixtures/hud/core-api.ts" },
      { find: "@", replacement: root + "/src" },
    ],
    dedupe: ["react", "react-dom", "three"],
  },
  server: { host: "127.0.0.1", port: 0, hmr: false, watch: null, fs: { allow: [root] } },
});
await server.listen();
let browser;
try {
  browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--enable-unsafe-swiftshader"],
  });
  const run = async ([width, height]) => {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 900 });
    page.setDefaultTimeout(20000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.stack));
    const shot = (name) => page.screenshot({ path: `${output}/${name}-${width}.png` });
    const look = (dx, dy, dz) =>
      page.evaluate(
        ([dx, dy, dz]) => {
          const [x, y, z] = window.petScene.position;
          window.obbyQA.bridgeOverview = {
            eye: [x + dx, y + dy, z + dz],
            target: [x, y + 0.3, z],
          };
        },
        [dx, dy, dz],
      );
    await page.goto(server.resolvedUrls.local[0] + "?gang&gang-life");
    await page.waitForFunction(() => window.obbyQA?.ready);
    await page.evaluate(() => {
      window.kebunTransport = async () => ({ plots: [], catalog: [], seeds: {}, produce: {} });
      window.startGangLifeFixture();
      window.game.setState({ pendingTeleport: [5994, 0.83, 3013.4] });
      // No account in this fixture, so PetHud does not load by itself.
      return window.loadPets();
    });
    await page.waitForFunction(() => window.petScene.position);
    await page.waitForTimeout(1500);
    await look(2.2, 1, 1.6);
    await page.waitForTimeout(400);
    await shot("stray");
    // The fixture counts every feed as a new day.
    for (let day = 1; day <= 3; day++) {
      await page.evaluate(() => window.feedPet());
      if (day < 3) await page.waitForTimeout(400);
    }
    await page.locator(".pet-modal").waitFor();
    await shot("adopted");
    await page.getByRole("button", { name: /Kasih makan/ }).click();
    await page.getByRole("button", { name: "Berguling" }).waitFor();
    await page.getByRole("button", { name: "Elus" }).click();
    await page.getByText("Sudah dielus").waitFor();
    const issues = await page
      .locator(".pet-body")
      .evaluate((modal) =>
        [...modal.querySelectorAll("button, .pet-bond, .pet-options")]
          .filter(
            (el) =>
              el.scrollWidth > el.clientWidth + 2 ||
              (el.tagName === "BUTTON" && el.offsetHeight < 44),
          )
          .map((el) => `${el.className} ${el.offsetHeight} ${el.scrollWidth}/${el.clientWidth}`),
      );
    assert.deepEqual(issues, []);
    await shot("panel");
    await page.getByRole("button", { name: "Berguling" }).click();
    await look(1.6, 0.8, 1.4);
    await page.waitForTimeout(450);
    await shot("roll");
    await page.waitForTimeout(5000);
    await look(1.4, 0.7, 1.4);
    await page.waitForTimeout(200);
    await shot("sit");
    // A second look with the last cosmetic.
    await page.evaluate(() => {
      const pet = window.pets.getState().data;
      window.pets.setState({
        data: { ...pet, levels: pet.levels.map((l) => ({ ...l, reached: true })) },
      });
    });
    await look(0.3, 0.6, 2);
    await page.waitForTimeout(300);
    await shot("scarf");
    const from = await page.evaluate(() => [...window.petScene.position]);
    await page.evaluate(() => (window.obbyQA.bridgeOverview = undefined));
    await page.keyboard.down("w");
    await page.waitForTimeout(1300);
    await look(2, 0.7, 0.4);
    await page.waitForTimeout(150);
    await shot("walk");
    await page.keyboard.up("w");
    await page.waitForTimeout(1500);
    const { cat, player } = await page.evaluate(() => ({
      cat: window.petScene.position,
      player: window.obbyQA.sample,
    }));
    assert(Math.hypot(cat[0] - from[0], cat[2] - from[2]) > 1, "the cat came along");
    assert(Math.hypot(cat[0] - player.x, cat[2] - player.z) < 2.5, "and stayed near");
    assert.deepEqual(errors, []);
    await page.close();
  };
  await Promise.all(
    [
      [740, 360],
      [844, 390],
      [1280, 800],
    ].map(run),
  );
  console.log(`PASS stray, adoption, care panel, trick and following. ${output}`);
} finally {
  await browser?.close();
  await server.close();
}
