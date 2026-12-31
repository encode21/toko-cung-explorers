// Benni follows a new player in the real city scene and speaks up when they stand still.
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const root = fileURLToPath(new URL("..", import.meta.url));
const qa = root + "/tests/fixtures/obby";
const output = process.env.QA_OUTPUT || "/tmp/tokocung-companion-qa";
const port = 4266;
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
  args: ["--enable-unsafe-swiftshader"],
});
const errors = [];
try {
  await Promise.all(
    [
      ["phone", { width: 740, height: 360 }],
      ["desktop", { width: 1280, height: 720 }],
    ].map(async ([name, viewport]) => {
      const phone = name === "phone";
      const page = await browser.newPage({ viewport, hasTouch: phone, isMobile: phone });
      page.setDefaultTimeout(30000);
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 300)));
      const shot = (s) => page.screenshot({ path: `${output}/${name}-${s}.png` });
      const spot = () =>
        page.evaluate(() => {
          const at = (n) => {
            const o = window.three.scene.getObjectByName(n);
            return o && o.getWorldPosition(o.position.clone()).toArray();
          };
          const friend = window.three.scene.getObjectByName("Companion");
          return {
            player: at("Player"),
            friend: at("Companion"),
            visible: friend?.visible,
            bubble: !!document.querySelector(".companion-bubble"),
          };
        });
      const gap = (s) => Math.hypot(s.player[0] - s.friend[0], s.player[2] - s.friend[2]);

      await page.goto(`http://127.0.0.1:${port}?world&companion`);
      await page.waitForFunction(() => window.obbyQA?.ready);
      await page.evaluate(() => window.obbyQA.place(0, 0.83, 24));
      await page.evaluate(async (src) => {
        const { useWorldMissions } = await import(`/@fs${src}/game/world-missions/store.ts`);
        const main = {
          kind: "phase",
          why: "Menuju Pemilik Usaha",
          label: "Selesaikan 3 trip ojek",
          progress: 0,
          target: 3,
          metric: "ojek_trip",
        };
        const board = (phase) => ({
          daily: [],
          dailyBonus: { ready: false },
          weekly: [],
          lines: [],
          regulars: [],
          journey: {
            phase,
            phases: 5,
            name: "Pendatang",
            next: null,
            goals: [],
            main,
            leisure: { metric: "fish", label: "Mancing" },
            bookAt: null,
          },
        });
        window.board = board;
        window.missions = useWorldMissions;
        useWorldMissions.setState({ board: board(1) });
        const { useGame } = await import(`/@fs${src}/state/game-store.ts`);
        window.game = useGame;
        useGame.getState().setWaypoint("map-store");
      }, root + "src");
      await page.waitForFunction(() => window.three.scene.getObjectByName("Companion")?.visible);
      assert.equal((await spot()).bubble, false, "quiet at first");
      assert.equal(await page.locator(".companion-bubble").count(), 0, "hidden until asked");
      await page.waitForSelector(".companion-ask[data-nudge]");
      await shot("nudge");
      await page.getByRole("button", { name: "Tanya Benni" }).click({ force: true });
      await page.waitForSelector(".companion-bubble");
      await page.waitForTimeout(1500);
      const covered = await page.evaluate(() => {
        const a = document.querySelector(".companion-bubble").getBoundingClientRect();
        return [...document.querySelectorAll("[data-hud-control], .mmo-side-button")]
          .filter((e) => !e.closest(".companion-bubble"))
          .map((e) => ({ e, b: e.getBoundingClientRect() }))
          .filter(
            ({ b }) =>
              b.width &&
              b.left < a.right &&
              b.right > a.left &&
              b.top < a.bottom &&
              b.bottom > a.top,
          )
          .map(({ e }) => e.getAttribute("aria-label") ?? e.className);
      });
      assert.deepEqual(covered, [], "bubble clear of the HUD");
      await shot("hint");
      assert.ok(gap(await spot()) < 3, `stays close: ${gap(await spot())}`);

      await page.locator(".companion-bubble").click({ force: true });
      await page.waitForSelector(".companion-bubble", { state: "detached" });

      const from = await spot();
      await page.keyboard.down("w");
      await page.waitForTimeout(4000);
      await shot("walk");
      await page.keyboard.up("w");
      const to = await spot();
      const walked = Math.hypot(to.player[0] - from.player[0], to.player[2] - from.player[2]);
      const followed = Math.hypot(to.friend[0] - from.friend[0], to.friend[2] - from.friend[2]);
      assert.ok(walked > 1, `player walked ${walked}`);
      assert.ok(followed > walked / 2 && gap(to) < 4, `followed ${followed}, gap ${gap(to)}`);
      await page.waitForTimeout(1000);
      await shot("rest");

      await page.evaluate(async (src) => {
        const { useHud } = await import(`/@fs${src}/state/hud-store.ts`);
        window.hudStore = useHud;
        useHud.getState().setSheet("phone");
      }, root + "src");
      const apps = page.locator(".phone-app-grid");
      await apps.first().waitFor();
      // Opening the phone refreshed the board from the fixture transport.
      await page.waitForTimeout(500);
      await page.evaluate(() => window.missions.setState({ board: window.board(1) }));
      await page.waitForTimeout(200);
      assert.equal(await apps.count(), 2, "core apps first, the rest below");
      assert.equal(await apps.first().getByRole("button").count(), 9);
      await page.waitForTimeout(500);
      await shot("apps");
      await page.locator(".phone-app-more").scrollIntoViewIfNeeded();
      await page.waitForTimeout(300);
      await shot("apps-more");
      await page.evaluate(() => window.hudStore.getState().setSheet(null));

      await page.evaluate(() => window.missions.setState({ board: window.board(2) }));
      await page.waitForFunction(() => !window.three.scene.getObjectByName("Companion"));

      // The Rumah: a small room with the camera close by.
      await page.goto(`http://127.0.0.1:${port}?rumah&companion`);
      await page.waitForFunction(() => window.obbyQA?.ready);
      await page.evaluate(async (src) => {
        const { useProlog } = await import(`/@fs${src}/game/prolog/store.ts`);
        const { useHome } = await import(`/@fs${src}/game/home/store.ts`);
        const { HOME_ORIGIN } = await import(`/@fs${src}/game/home/model.ts`);
        const { useWorldMissions } = await import(`/@fs${src}/game/world-missions/store.ts`);
        useHome.setState({ inside: true });
        useProlog.setState({ data: null });
        window.obbyQA.place(HOME_ORIGIN[0], 0.83, HOME_ORIGIN[2] + 1);
        const goal = { progress: 0, target: 3, metric: "ojek_trip", why: "", kind: "phase" };
        const main = { ...goal, label: "Selesaikan 3 trip ojek" };
        const leisure = { metric: "fish", label: "Mancing" };
        const journey = { phase: 1, phases: 5, name: "Pendatang", next: null, goals: [] };
        const lists = { daily: [], weekly: [], lines: [], regulars: [] };
        useWorldMissions.setState({
          board: {
            ...lists,
            dailyBonus: { ready: false },
            journey: { ...journey, main, leisure, bookAt: null },
          },
        });
      }, root + "src");
      await page.waitForSelector(".companion-ask");
      await page.waitForTimeout(1500);
      await shot("rumah-ask");
      await page.getByRole("button", { name: "Tanya Benni" }).click({ force: true });
      await page.waitForSelector(".companion-bubble");
      await page.waitForTimeout(1000);
      await shot("rumah");
      console.log(name, "ok", { walked, followed, gap: gap(to) });
    }),
  );
  assert.deepEqual(errors, []);
} catch (e) {
  console.error(errors.slice(0, 5));
  throw e;
} finally {
  await browser.close();
  await server.close();
}
