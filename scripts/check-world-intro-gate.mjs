import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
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
const browser = await chromium.launch({ headless: true });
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
  // A guest on an upright phone waits for the rotation, then enters the first open channel once.
  const phone = await browser.newPage({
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
  await phone.getByRole("dialog", { name: "Putar perangkat" }).waitFor();
  assert.equal(await phone.evaluate(() => window.joined), undefined);
  assert.deepEqual(await steps(), ["visit", "rotate"]);
  await phone.setViewportSize({ width: 844, height: 390 });
  await phone.getByText("Game canvas", { exact: true }).waitFor();
  assert.deepEqual(await phone.evaluate(() => window.joined), ["CHANNEL-02"]);
  assert.deepEqual(await steps(), ["visit", "rotate", "lobby", "enter"]);
  await phone.evaluate(() => window.leaveCity());
  await phone.getByRole("heading", { name: "Lobby", exact: true }).waitFor();
  await phone.waitForTimeout(300);
  assert.equal(await phone.evaluate(() => window.joined.length), 1);
  assert.deepEqual(errors, []);
  console.log(
    "PASS actual /world entry: lobby opens without intro, intro is marked seen, dungeon resumes, game mounts, guests enter by themselves",
  );
} finally {
  await browser.close();
  await server.close();
}
