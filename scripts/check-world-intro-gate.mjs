import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
const { chromium, webkit } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const root = fileURLToPath(new URL("..", import.meta.url)),
  qa = root + "/tests/fixtures/world-entry";
const alias = [
  ["@/game/editor/store", qa + "/editor.ts"],
  ["@/auth/useSession", qa + "/session.ts"],
  ["@/net/channel-store", qa + "/channels.ts"],
  ["@/game/dungeon/store", qa + "/dungeon.ts"],
  ["@/game/engine/GameCanvas", qa + "/children.tsx"],
  ["@/ui/GameUi", qa + "/children.tsx"],
  ["@/ui/entry/WorldLobby", qa + "/children.tsx"],
  ["@/services/world/client", qa + "/client.ts"],
  ["@", root + "/src"],
].map(([find, replacement]) => ({ find, replacement }));
const server = await createServer({
  configFile: false,
  root: qa,
  publicDir: root + "/public",
  plugins: [react(), tailwind()],
  resolve: { alias },
  server: { host: "127.0.0.1", port: 4245, strictPort: true, fs: { allow: [root] } },
});
await server.listen();
const [browser, safari] = await Promise.all([
  chromium.launch({ headless: true }),
  webkit.launch({ headless: true }),
]);
try {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:4245/world");
  await page.getByRole("heading", { name: "Lobby", exact: true }).waitFor();
  assert.equal(await page.locator("video").count(), 0);
  assert.equal(await page.evaluate(() => window.resumeCalls), 1);
  assert.equal(await page.evaluate(() => window.gameMounts ?? 0), 0);
  // The prolog needs intro_seen_at, so entry must save it without any click.
  await page.waitForFunction(() => window.introState().seenAt && !window.introState().pending);
  assert.equal(await page.evaluate(() => window.introCalls), 1);
  assert.equal(await page.evaluate(() => window.joined), undefined);
  await page.getByRole("button", { name: "Masuk channel" }).click();
  await page.getByText("Game canvas", { exact: true }).waitFor();
  await page.evaluate(() => window.expireSession());
  await page.getByRole("heading", { name: "Masuk lagi", exact: true }).waitFor();
  // A guest on an upright phone plays at once in a sideways frame, and turning the phone keeps the visit.
  for (const engine of [browser, safari]) {
    const phone = await engine.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    phone.on("pageerror", (e) => errors.push(e.message));
    await phone.addInitScript(() =>
      localStorage.setItem("world-funnel", JSON.stringify({ sent: ["visit"] })),
    );
    const steps = () => phone.evaluate(() => JSON.parse(localStorage["world-funnel"]).sent);
    await phone.goto("http://127.0.0.1:4245/world?guest");
    const world = phone.frameLocator("iframe");
    await world.getByText("Game canvas", { exact: true }).waitFor();
    const frame = phone.frame("world-turned");
    assert.equal(await world.getByRole("dialog", { name: "Putar perangkat" }).count(), 0);
    assert.deepEqual(await frame.evaluate(() => [innerWidth, innerHeight]), [844, 390]);
    assert.deepEqual(await frame.evaluate(() => window.joined), ["CHANNEL-02"]);
    assert.deepEqual(await steps(), ["visit", "lobby", "enter"]);
    // Down the upright screen is right in the game; its left edge is the bottom of the game.
    await frame.evaluate(() =>
      addEventListener("pointerdown", (e) => (window.tapped = [e.clientX, e.clientY]), true),
    );
    await phone.touchscreen.tap(100, 700);
    const [x, y] = await frame.evaluate(() => window.tapped);
    assert.ok(Math.abs(x - 700) <= 1 && Math.abs(y - 290) <= 1, `tap landed at ${x},${y}`);
    await phone.setViewportSize({ width: 844, height: 390 });
    await phone.waitForFunction(() => {
      const box = document.querySelector("iframe").getBoundingClientRect();
      return box.left === 0 && box.top === 0 && box.width === 844 && box.height === 390;
    });
    assert.deepEqual(await frame.evaluate(() => window.joined), ["CHANNEL-02"]);
    await frame.evaluate(() => window.leaveCity());
    await world.getByRole("heading", { name: "Lobby", exact: true }).waitFor();
    await phone.waitForTimeout(300);
    assert.equal(await frame.evaluate(() => window.joined.length), 1);
  }
  // Turning a phone upright in the middle of a landscape visit still asks to turn it back.
  const turnedBack = await browser.newPage({
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    isMobile: true,
  });
  await turnedBack.goto("http://127.0.0.1:4245/world?guest");
  await turnedBack.getByText("Game canvas", { exact: true }).waitFor();
  await turnedBack.setViewportSize({ width: 390, height: 844 });
  await turnedBack.getByRole("dialog", { name: "Putar perangkat" }).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "PASS actual /world entry: lobby opens without intro, intro is marked seen, dungeon resumes, game mounts, guests enter by themselves, upright phones play sideways",
  );
} finally {
  await Promise.all([browser.close(), safari.close()]);
  await server.close();
}
