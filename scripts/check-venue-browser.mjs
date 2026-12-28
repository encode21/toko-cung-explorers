// Optional browser harness: install Playwright separately or set PLAYWRIGHT_MODULE.
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { mkdir } from "node:fs/promises";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const root = fileURLToPath(new URL("..", import.meta.url)),
  qa = root + "/tests/fixtures/club";
const output = "/tmp/toko-venue-qa";
await mkdir(output, { recursive: true });
const server = await createServer({
  configFile: false,
  root: qa,
  publicDir: root + "/public",
  define: {
    "import.meta.env.VITE_SUPABASE_URL": JSON.stringify("https://example.supabase.co"),
    "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify("test-key"),
  },
  plugins: [react(), tailwind()],
  resolve: {
    alias: [
      { find: "@/services/world/client", replacement: qa + "/client.ts" },
      { find: "@", replacement: root + "/src" },
    ],
    dedupe: ["react", "react-dom", "three"],
  },
  server: {
    host: "127.0.0.1",
    port: 4219,
    hmr: false,
    watch: null,
    strictPort: true,
    fs: { allow: [root] },
  },
  optimizeDeps: { include: ["react", "react-dom/client", "react/jsx-runtime"] },
});
await server.listen();
const browser = await chromium.launch({
  headless: true,
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});

const errors = [];
try {
  for (const [width, height] of process.env.VENUE_QA_MOBILE
    ? [[740, 360]]
    : [
        [1280, 720],
        [740, 360],
      ]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 1000 });
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    await page.goto("http://127.0.0.1:4219");
    await page.waitForFunction(
      () => window.club?.getState().inside && window.game.getState().playerPos[1] < -12,
    );
    const teleport = async (x, z, y = -13.17) => {
      await page.evaluate(
        ([x, z, y]) => window.game.setState({ pendingTeleport: [x, y, z] }),
        [x, z, y],
      );
      await page.waitForFunction(
        ([x, z]) => {
          const p = window.game.getState().playerPos;
          return Math.abs(p[0] - x) < 1 && Math.abs(p[2] - z) < 1;
        },
        [x, z],
      );
    };
    const walkUntil = async (key, condition) => {
      await page.keyboard.down(key);
      try {
        await page.waitForFunction(condition, undefined, { timeout: 10000 });
      } finally {
        await page.keyboard.up(key);
      }
    };
    const walkThroughDoor = async () => {
      if (width < 1000) {
        await walkUntil("s", () => window.gameUi.getState().clubWalk);
      } else {
        // Desktop entry rings show a manual action. Touch walks through automatically.
        const door = page.getByRole("button", { name: /^Buka pintu/ });
        await page.keyboard.down("s");
        try {
          await door.waitFor({ state: "visible", timeout: 10000 });
        } finally {
          await page.keyboard.up("s");
        }
        await page.keyboard.press("f");
        await page.waitForFunction(() => window.gameUi.getState().clubWalk);
      }
      await page.waitForFunction(() => !window.gameUi.getState().clubWalk);
    };
    const clickMesh = async (name) => {
      await page.waitForTimeout(700);
      const point = await page.evaluate((name) => {
        const object = window.three.scene.getObjectByName(name);
        if (!object) throw new Error("Missing clickable object: " + name);
        const v = object.position.clone();
        object.getWorldPosition(v);
        if (name.startsWith("vendor")) {
          // Click the visible counter, clear of the avatar in the middle.
          v.x += 1.05;
          v.y += 0.2;
        }
        v.project(window.three.camera);
        return { x: ((v.x + 1) * innerWidth) / 2, y: ((1 - v.y) * innerHeight) / 2 };
      }, name);
      assert(
        point.x >= 0 && point.x < width && point.y >= 0 && point.y < height,
        "clickable mesh in camera view: " + name + JSON.stringify(point),
      );
      if (width < 1000) await page.touchscreen.tap(point.x, point.y);
      else await page.mouse.click(point.x, point.y);
    };
    // Touch input is handled by the shared surface above the HUD discs.
    const tapControl = async (control) => {
      await control.waitFor({ state: "visible" });
      const box = await control.boundingBox();
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    };
    const standWithJump = async () => {
      await page.locator("[data-context-panel]").waitFor({ state: "hidden" });
      assert.equal(
        await page.getByRole("button", { name: /^Berdiri(?: ·.*)?$/ }).count(),
        1,
        "a seated player has one contextual stand action in addition to jump",
      );
      if (width < 1000) {
        const jump = page.locator("[data-mobile-jump]");
        await jump.waitFor({ state: "visible" });
        assert.equal(await jump.isEnabled(), true, "jump stays enabled while seated");
        await tapControl(jump);
      } else await page.keyboard.press("Space");
      await page.waitForFunction(() => !window.game.getState().sitting);
    };
    assert.equal(
      await page.locator("[data-club-actions]").count(),
      0,
      "no avatar-obscuring action toolbar",
    );
    assert.equal(
      await page.getByRole("button", { name: /Masuk arena konser|Masuk Cung Underground/ }).count(),
      0,
    );
    await teleport(-2, 1.5);
    await page.getByRole("button", { name: "Sapa · Budi", exact: true }).click();
    await page.waitForFunction(
      () => Math.abs(window.three.scene.getObjectByName("RightWrist")?.quaternion.z ?? 0) > 0.03,
    );
    await page.screenshot({ path: output + "/wave-" + width + ".png" });
    await page.waitForTimeout(2500);
    await page.getByRole("button", { name: "Dance", exact: true }).click();
    await page.getByRole("button", { name: "Disco", exact: true }).click();
    await page.waitForFunction(
      () => window.club.getState().data.members[window.playerId]?.dance?.id === "disco",
    );
    await page.keyboard.down("w");
    await page.waitForTimeout(550);
    await page.keyboard.up("w");
    await page.waitForFunction(() => window.club.getState().suppressed);
    await teleport(-2, 1.5);
    await page.waitForFunction(() => window.game.getState().nearby?.id === "bob");
    await page
      .locator("[data-context-conversation]")
      .getByRole("button", { name: "Sync dance · Budi", exact: true })
      .click();
    await page.waitForFunction(
      () => window.club.getState().data.members[window.playerId]?.dance?.groupId === "bob",
    );
    // The pit staircase runs along X. The upper flight turns back along Z.
    await teleport(6.5, 9.48);
    await walkUntil("d", () => window.game.getState().playerPos[0] > 11.25);
    await page.waitForFunction(() => Math.abs(window.game.getState().playerPos[1] + 11.48) < 0.15);
    await walkUntil("a", () => window.game.getState().playerPos[0] < 6.8);
    await page.waitForFunction(() => Math.abs(window.game.getState().playerPos[1] + 13.17) < 0.15);
    await teleport(12, -16.4, -9.98);
    await walkUntil("s", () => window.game.getState().playerPos[2] > -10.5);
    await page.waitForFunction(() => Math.abs(window.game.getState().playerPos[1] + 7.12) < 0.15);
    await walkUntil("w", () => window.game.getState().playerPos[2] < -15.6);
    await page.waitForFunction(() => Math.abs(window.game.getState().playerPos[1] + 9.98) < 0.15);

    const drink = async () => {
      await page.getByRole("button", { name: "Drink · Minum es jeruk", exact: true }).click();
      await page.waitForFunction(
        () => window.three.scene.getObjectByName("Player")?.getObjectByName("DrinkCup")?.visible,
      );
    };
    const finishDrink = () =>
      page.waitForFunction(
        () => !window.three.scene.getObjectByName("Player")?.getObjectByName("DrinkCup")?.visible,
      );
    const sit = async (id, label) => {
      await page.waitForFunction((id) => window.game.getState().nearby?.id === id, id);
      const action = page.getByRole("button", { name: "Duduk · " + label, exact: true });
      await action.waitFor({ state: "visible" });
      if (width < 1000) await tapControl(action);
      else await page.keyboard.press("f");
      await page.waitForFunction((id) => window.game.getState().sittingBenchId === id, id);
    };
    await teleport(8.85, 1.61);
    await sit("club-seat-1-2", "Sofa lounge");
    await page.waitForTimeout(700);
    await page.screenshot({ path: output + "/sit-" + width + ".png" });
    await drink();
    const drift = await page.evaluate(async () => {
      const player = window.three.scene.getObjectByName("Player");
      const start = player.position.clone();
      let distance = 0;
      for (let i = 0; i < 24; i++) {
        await new Promise(requestAnimationFrame);
        if (window.game.getState().sittingBenchId !== "club-seat-1-2")
          throw new Error("Drinking left the sofa");
        distance = Math.max(distance, player.position.distanceTo(start));
      }
      return distance;
    });
    assert(drift < 0.001, "seated avatar moved while drinking: " + drift);
    await finishDrink();
    await standWithJump();
    await page.waitForFunction(() => Math.abs(window.game.getState().playerPos[1] + 13.17) < 0.15);

    await teleport(3.07, 15.42, -7.12);
    await sit("club-upper-2", "Kursi bar balkon");
    await page.waitForTimeout(500);
    assert(
      (await page.evaluate(() => window.game.getState().playerPos[1])) > -8,
      "balcony seat preserves floor",
    );
    await page.screenshot({ path: output + "/club-balcony-" + width + ".png" });
    await standWithJump();
    await teleport(1.8, 14.24, -11.48);
    await drink();
    await page.screenshot({ path: output + "/drink-" + width + ".png" });
    await finishDrink();
    await sit("club-bar-1", "Kursi mini bar");
    await standWithJump();
    await page.waitForFunction(() => {
      const [, y, z] = window.game.getState().playerPos;
      return Math.abs(y + 11.48) < 0.15 && z < 14.6;
    });
    await teleport(0, 6);
    await walkThroughDoor();
    await page.waitForFunction(() => !window.club.getState().inside);
    await teleport(41, 7, 0.83);
    await page.waitForFunction(() => window.club.getState().outdoor);
    assert(
      (await page.evaluate(() => window.game.getState().playerPos[1])) > 0,
      "concert stays in city",
    );
    await page.waitForTimeout(800);
    await page.screenshot({ path: output + "/concert-" + width + ".png" });
    console.log(
      "Concert render calls",
      width,
      await page.evaluate(() => window.three.gl.info.render.calls),
    );
    if (width < 1000) {
      const before = await page.evaluate(() => window.game.getState().playerPos);
      const stick = await page.getByLabel("Analog gerak", { exact: true }).boundingBox();
      const input = await page.context().newCDPSession(page);
      const x = stick.x + stick.width / 2,
        y = stick.y + stick.height / 2;
      await input.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      await input.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x: x + 35, y }],
      });
      await page.waitForTimeout(650);
      await input.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await input.detach();
      const after = await page.evaluate(() => window.game.getState().playerPos);
      assert(
        Math.hypot(after[0] - before[0], after[2] - before[2]) > 0.5,
        "mobile analog moves the player: " + JSON.stringify({ before, after }),
      );
      await tapControl(page.getByRole("button", { name: "Loncat", exact: true }));
      await page.waitForFunction(() => window.game.getState().playerPos[1] > 1.2);
      await page.waitForTimeout(800);
    }
    await teleport(41, -3, 0.83);
    await walkUntil("w", () => window.game.getState().playerPos[2] < -7.25);
    const stage = await page.evaluate(() => window.game.getState().playerPos);
    assert(stage[2] < -6.5 && stage[1] > 1, "ramp reaches raised stage: " + stage);
    for (const side of [-1, 1]) {
      // Approach the inner seat on each front bench from the aisle.
      await teleport(41 + side * 4.55, 3.1, 0.92);
      await walkUntil(side < 0 ? "a" : "d", () =>
        window.game.getState().nearby?.id.startsWith("concert-seat-"),
      );
      await page.waitForTimeout(350);
      await sit(`concert-seat-${side}-0${side > 0 ? "-2" : ""}`, "Bangku arena konser");
      await page.waitForTimeout(400);
      await page.screenshot({ path: output + "/concert-seat-" + width + "-" + side + ".png" });
      await standWithJump();
      const booth = 41 + side * 9.45;
      await teleport(booth, 1.5, 0.92);
      await clickMesh("vendor-" + booth);
      await page.waitForFunction(() => window.three.scene.getObjectByName("DrinkCup")?.visible);
      await finishDrink();
    }
    await teleport(22, 27.05, 0.83);
    // The nearest walkable tile is inside the touch ring's rearm distance.
    // Step away before walking in, just as a visitor arriving from the street would.
    await walkUntil("w", () => window.game.getState().playerPos[2] < 25.9);
    await page.waitForFunction(() => !window.club.getState().inside);
    await walkThroughDoor();
    await page.waitForFunction(
      () => window.club.getState().inside && !window.club.getState().outdoor,
    );

    await teleport(0, -4.8, -12.42);
    await page.getByRole("button", { name: "Request musik", exact: true }).click();
    await page.getByRole("button", { name: "Jadi DJ", exact: true }).click();
    await page.waitForFunction(() => window.club.getState().data.activeDjId === window.playerId);
    await page.getByRole("button", { name: "Kirim request", exact: true }).click();
    await page.getByRole("button", { name: "Ruang DJ", exact: true }).click();
    await page.getByRole("button", { name: "Terima Cung Underground Set", exact: true }).click();
    await page.getByRole("button", { name: "Lanjutkan", exact: true }).click();
    await page.waitForFunction(() => window.club.getState().data.playbackStatus === "playing");
    await page.getByRole("button", { name: "Laut", exact: true }).click();
    await page.waitForFunction(() => window.club.getState().data.lighting === "ocean");
    await page.screenshot({ path: output + "/dj-" + width + ".png" });
    await page.getByRole("button", { name: /Tutup/ }).click();
    await teleport(0, 6);
    await walkThroughDoor();
    await page.waitForFunction(() => !window.club.getState().inside);
    await page.waitForFunction(() => window.game.getState().playerPos[2] < 30);
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
      false,
    );
    console.log("PASS venue interactions and physical navigation", width, height);
    await page.goto("http://127.0.0.1:4219/?map");
    await page.getByRole("button", { name: "Buka legenda peta", exact: true }).click();
    await page
      .getByRole("navigation", { name: "Daftar lokasi" })
      .getByRole("button", { name: "Cung Live · Arena konser", exact: true })
      .click();
    await page.getByRole("button", { name: "Petunjuk Jalan", exact: true }).click();
    assert.equal(await page.evaluate(() => window.game.getState().waypoint), "venue-concert");
    await page.evaluate(() => window.club.setState({ inside: true }));
    await page.waitForTimeout(200);
    await page.screenshot({ path: output + "/venue-map-" + width + ".png" });
    await page.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
