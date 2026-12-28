// Real Player + Rapier + production HUD. Only backend transport is a fixture.
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
import { mkdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { BEACH } from "../src/game/swimming/model.ts";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const root = fileURLToPath(new URL("..", import.meta.url));
const qa = root + "/tests/fixtures/obby";
const output = process.env.SWIM_QA_OUTPUT || "/tmp/toko-swim-qa";
const port = Number(process.env.SWIM_QA_PORT || 4261);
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
const report = [];
let browser;
try {
  browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    // Keep the Web Audio clock running on headless machines with no output device.
    args: ["--enable-unsafe-swiftshader", "--disable-audio-output"],
  });
  for (const [width, height, mobile] of [
    [1280, 720, false],
    [740, 360, true],
  ]) {
    const label = mobile ? "mobile-landscape" : "desktop";
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: mobile,
      isMobile: mobile,
    });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await page.addInitScript(() => {
      window.waterSoundStarts = [];
      window.dryFootstepStarts = 0;
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        window.waterSoundStarts.push(this.buffer?.duration);
        if (new Error().stack?.includes("playFootstepSfx")) window.dryFootstepStarts++;
        return start.apply(this, args);
      };
    });
    await page.goto(`http://127.0.0.1:${port}/?world`);
    await page.waitForFunction(() => window.obbyQA?.ready, null, { timeout: 60000 });
    for (const name of ["Handphone", "Jelajah", /Pantai Cung/]) {
      const button = page.getByRole("button", { name, exact: true });
      if (mobile) await button.tap();
      else await button.click();
    }
    assert.equal(await page.evaluate(() => window.game.getState().waypoint), "venue-beach");
    await page.evaluate(async () => {
      await window.waterAudio.unlock();
      await window.waterAudio.preload();
    });
    const physicsHz = await page.evaluate(() => window.obbyQA.physicsHz);
    const expectedPhysicsHz = mobile ? 30 : 60;
    assert(
      Math.abs(physicsHz - expectedPhysicsHz) < 0.001,
      `${label}: Rapier must use production ${expectedPhysicsHz} Hz, measured ${physicsHz}`,
    );
    const cdp = mobile ? await page.context().newCDPSession(page) : null;
    const jumpBounds = mobile ? await page.locator("[data-mobile-jump]").boundingBox() : null;
    let heldKey = null;
    let touchPoint = null;
    let origin = null;
    const stop = async () => {
      if (heldKey) await page.keyboard.up(heldKey);
      heldKey = null;
      if (touchPoint)
        await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      touchPoint = null;
      origin = null;
      await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      );
    };
    const move = async (axis, sign) => {
      if (!mobile) {
        const key = axis === "x" ? (sign > 0 ? "d" : "a") : sign > 0 ? "s" : "w";
        if (heldKey === key) return;
        await stop();
        heldKey = key;
        await page.keyboard.down(key);
      } else {
        await stop();
        const ring = await page.locator("[data-mobile-joystick]").boundingBox();
        origin = { x: ring.x + ring.width / 2, y: ring.y + ring.height / 2 };
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchStart",
          touchPoints: [{ id: 1, ...origin }],
        });
        const active = await page.locator("[data-mobile-joystick]").boundingBox();
        origin = { x: active.x + active.width / 2, y: active.y + active.height / 2 };
        touchPoint = {
          id: 1,
          x: origin.x + (axis === "x" ? sign * 40 : 0),
          y: origin.y + (axis === "z" ? sign * 40 : 0),
        };
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [touchPoint],
        });
      }
    };
    const jump = async () => {
      if (!mobile) await page.keyboard.press("Space");
      else if (!touchPoint)
        await page.touchscreen.tap(
          jumpBounds.x + jumpBounds.width / 2,
          jumpBounds.y + jumpBounds.height / 2,
        );
      else {
        const rect = jumpBounds;
        const point = { id: 2, x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchStart",
          touchPoints: [...(touchPoint ? [touchPoint] : []), point],
        });
        // Keep both fingers down through flight; touchEnd releases all CDP contacts.
      }
    };
    const sample = () => page.evaluate(() => window.obbyQA.sample);
    const walkTo = async (axis, value) => {
      const before = await sample();
      if (Math.abs(before[axis] - value) < 0.07) return;
      const sign = Math.sign(value - before[axis]);
      await move(axis, sign);
      await page.waitForFunction(
        ({ axis, value, sign }) => sign * (window.obbyQA.sample[axis] - value) >= -0.04,
        { axis, value, sign },
        { timeout: 4000 },
      );
      await stop();
    };
    // One initial placement on the dry approach; all transitions below use real keyboard/touch input.
    await page.evaluate(() => window.obbyQA.place(-553, 0.84, -20.5));
    await page.waitForFunction(() => Math.abs(window.obbyQA.sample.x + 553) < 0.1);
    await page.waitForTimeout(700);
    const dry = await sample();
    assert(!dry.anim?.startsWith("Swim"));
    await page.screenshot({ path: `${output}/${label}-dry.png` });
    await walkTo("z", -24);
    await walkTo("z", -27.8);
    await page.waitForTimeout(500);
    const shallow = await sample();
    assert(!shallow.anim?.startsWith("Swim"), "shallow water remains walkable");
    assert(shallow.y < dry.y - 0.15, "character follows the actual sloping seabed");
    await page.screenshot({ path: `${output}/${label}-shallow.png` });
    assert(
      await page.evaluate(() => window.dryFootstepStarts > 0),
      "dry approach plays ordinary footsteps",
    );
    await page.evaluate(() => {
      window.waterSoundStarts = [];
      window.dryFootstepStarts = 0;
    });
    await walkTo("x", -550.3);
    await walkTo("x", -553);
    const puddleSteps = await page.evaluate(() => window.waterSoundStarts);
    assert(
      puddleSteps.filter((d) => d > 0.7 && d < 0.8).length >= 2,
      "shallow walking repeats the soft entry splash",
    );
    assert(
      !puddleSteps.some((d) => d > 0.3 && d < 0.4),
      "puddle steps do not use the paddle recording",
    );
    assert.equal(
      await page.evaluate(() => window.dryFootstepStarts),
      0,
      "dry footsteps do not overlap wet steps",
    );
    await walkTo("z", -33);
    await page.waitForFunction(() => window.obbyQA.sample.anim === "SwimIdle");
    await page.waitForTimeout(2500);
    const floating = await sample();
    assert(Math.abs(floating.y - (BEACH.surface - 0.1)) < 0.09, "idle buoyancy holds the surface");
    await page.screenshot({ path: `${output}/${label}-swim.png` });
    const jumpStart = await sample();
    await jump();
    await page.waitForFunction(() => window.obbyQA.sample.anim === "Jump");
    await page.waitForFunction(() => window.obbyQA.sample.anim === "SwimIdle");
    const arc = await page.evaluate(
      (at) => window.obbyQA.samples.filter((s) => s.at >= at),
      jumpStart.at,
    );
    const waterJumpRise = Math.max(...arc.map((s) => s.y)) - jumpStart.y;
    assert(waterJumpRise > 2.2 && waterJumpRise < 2.8, "a single water jump clears the surface");
    assert(
      arc.some((s) => s.anim === "JumpFall"),
      "fall before swimming again",
    );
    await page.waitForFunction(
      (rest) =>
        Math.abs(window.obbyQA.sample.y - rest) < 0.03 && Math.abs(window.obbyQA.sample.vy) < 0.1,
      floating.y,
    );
    await walkTo("x", -550);
    await walkTo("z", -26.2);
    await page.waitForTimeout(500);
    assert(!(await sample()).anim?.startsWith("Swim"), "swim exits in shallows");
    await walkTo("z", -24);
    await page.waitForTimeout(500);
    const exited = await sample();
    assert(
      exited.y > 0.7 && !exited.anim?.startsWith("Swim"),
      "exit returns to grounded locomotion",
    );
    await jump();
    await page.waitForFunction(() => window.obbyQA.sample.vy > 2, null, { timeout: 2500 });
    await page.waitForTimeout(900);
    await page.screenshot({ path: `${output}/${label}-exit.png` });
    // Water below a solid pier must not activate swimming. Walk off its end into deep water.
    await walkTo("z", -22.8);
    await walkTo("x", -556);
    await walkTo("z", -30.5);
    assert(!(await sample()).anim?.startsWith("Swim"), "standing on pier is dry");
    const soundIndex = await page.evaluate(() => {
      const { scene, camera, gl } = window.three;
      const [drops, rings] = scene.getObjectByName("WaterContactPool").children;
      let frames = 0;
      const capture = () => {
        const heights = rings.geometry.getAttribute("crestHeight");
        if (!heights.array.subarray(0, rings.count).some((h) => h > 0.7) || ++frames < 4) {
          requestAnimationFrame(capture);
          return;
        }
        gl.render(scene, camera);
        window.impact = {
          drops: drops.count,
          image: gl.domElement.toDataURL("image/png").split(",")[1],
        };
      };
      requestAnimationFrame(capture);
      return window.waterSoundStarts.length;
    });
    await jump();
    await walkTo("z", -34);
    await page.waitForFunction(() => window.obbyQA.sample.anim?.startsWith("Swim"));
    await page.waitForFunction(() => !!window.impact, null, { timeout: 3000 });
    const impact = await page.evaluate(() => window.impact);
    assert(impact.drops >= 10 && impact.drops <= 64);
    await writeFile(`${output}/${label}-plunge.png`, Buffer.from(impact.image, "base64"));
    const plunges = await page.evaluate(
      (index) => window.waterSoundStarts.slice(index).filter((d) => d > 1.3 && d < 1.5),
      soundIndex,
    );
    assert.equal(plunges.length, 1, "each pier jump triggers one impact sound");
    await walkTo("x", -561.5);
    await page.waitForTimeout(500);
    assert((await sample()).anim?.startsWith("Swim"), "the former west rim is now open sea");
    await walkTo("x", -569.5);
    await page.waitForTimeout(500);
    const boundary = await sample();
    assert(
      boundary.x < -568 && boundary.anim?.startsWith("Swim"),
      "swimmers reach the open sea off the headland",
    );
    await page.evaluate(() => window.obbyQA.place(-610, 0.5, -85));
    await page.waitForFunction(() => window.obbyQA.sample.anim === "SwimIdle");
    await page.waitForTimeout(700);
    assert(
      Math.abs((await sample()).y - (BEACH.surface - 0.1)) < 0.09,
      "open ocean beyond the coastal mesh still supports swimming",
    );
    await page.evaluate(() => window.obbyQA.place(-30, 1.5, -90));
    await page.waitForTimeout(1200);
    const offshoreRoad = await sample();
    assert(
      offshoreRoad.y > 0.7 && !offshoreRoad.anim?.startsWith("Swim"),
      "former north bridge is now paved mainland",
    );
    await page.evaluate(() => window.obbyQA.place(-34.2, 1.5, -90));
    await page.waitForTimeout(1200);
    assert(
      (await sample()).y > 0.7 && !(await sample()).anim?.startsWith("Swim"),
      "the north sidewalk stays on dry land",
    );
    await page.evaluate(() => window.obbyQA.place(-543, 0.85, 5));
    await page.evaluate(() => (window.obbyQA.beachOverview = true));
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${output}/${label}-beach-overview.png` });
    const sounds = await page.evaluate(() => window.waterSoundStarts);
    assert(
      sounds.some((d) => d > 0.3 && d < 0.4),
      "swim uses the short recording",
    );
    assert(
      sounds.some((d) => d > 0.7 && d < 0.8),
      "walking into water plays an entry splash",
    );
    assert(
      sounds.some((d) => d > 1.3 && d < 1.5),
      "jumping off the pier plays the plunge recording",
    );
    assert.deepEqual(errors, []);
    if (mobile) assert.equal(await page.locator("[data-mobile-jump]").count(), 1);
    report.push({
      label,
      passed: true,
      physicsHz,
      dry,
      shallow,
      floating,
      exited,
      boundary,
      waterJumpRise,
      pierDry: true,
      openOcean: true,
      offshoreRoad,
      offshoreSidewalkDry: true,
      errors,
      recordedWaterSounds: true,
    });
    if (process.env.SWIM_CITY_ONLY) {
      await page.close();
      continue;
    }
    await page.goto(`http://127.0.0.1:${port}/?gang`);
    await page.waitForFunction(() => window.obbyQA?.ready, null, { timeout: 60000 });
    await page.evaluate(() => {
      window.kebunTransport = async () => ({
        serverTime: Date.now(),
        level: 1,
        plots: [],
        catalog: [],
        seeds: {},
        produce: {},
        kas: { cash: 0, savings: 0 },
      });
      window.startGangFixture();
    });
    await page.waitForFunction(
      () =>
        window.three.scene.getObjectByName("GangBeach") &&
        window.three.scene.getObjectByName("GangSea"),
    );
    // The eastern embankment now borders the canal. The shallow beach is beside the north bridge.
    await page.evaluate(() => window.obbyQA.place(6018, 0.84, 2990));
    await page.waitForTimeout(700);
    const gangDry = await sample();
    await move("z", -1);
    await page.waitForFunction(() => window.obbyQA.sample.z < 2975, null, { timeout: 12000 });
    await page.waitForTimeout(500);
    await stop();
    const gangShore = await sample();
    assert(
      gangShore.z > 2974 && gangShore.y < gangDry.y - 1.4,
      "Gang beach slopes to a working boundary wall",
    );
    assert(!gangShore.anim?.startsWith("Swim"), "Gang wall keeps feet in shallow water");
    await page.evaluate(() => (window.obbyQA.gangOverview = true));
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${output}/${label}-gang-beach.png` });
    assert.deepEqual(errors, []);
    report.push({ label: `${label}-gang`, passed: true, gangDry, gangShore, errors });
    await page.close();
  }
} catch (error) {
  for (const context of browser?.contexts() ?? [])
    for (const page of context.pages()) {
      await page.screenshot({ path: `${output}/failure.png` }).catch(() => {});
      await writeFile(
        `${output}/failure-state.json`,
        JSON.stringify(
          await page
            .evaluate(() => ({
              sample: window.obbyQA?.sample,
              samples: window.obbyQA?.samples?.slice(-120),
              waterSounds: window.waterSoundStarts,
              dryFootstepStarts: window.dryFootstepStarts,
            }))
            .catch(() => ({})),
          null,
          2,
        ),
      );
    }
  throw error;
} finally {
  await browser?.close();
  await server.close();
  await writeFile(`${output}/report.json`, JSON.stringify(report, null, 2));
}
console.log(
  `PASS swimming desktop/mobile: dry, shallow, buoyancy, water jump, pier and exits; ${output}`,
);
