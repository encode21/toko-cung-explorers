// Fixed-camera stills of the club, mosque and mountain waterfall for visual QA.
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const root = fileURLToPath(new URL("..", import.meta.url));
const fixture = root + "/tests/fixtures/landmarks";
const output = process.env.LANDMARKS_QA_OUTPUT || root + "/docs/qa/landmarks";
await mkdir(output, { recursive: true });
const mosqueFront = "35,11,-1496,6,10,-1496";
const SHOTS = {
  "yacht-shore": ["-581,5,-20,-572,-1,-8", "12:00"],
  "yacht-beach": ["1004,4,370,989,0,362", "13:00"],
  "yacht-wide": ["-583,12,-74,-559,0,-55", "13:00"],
  "yacht-water": ["-566,1.75,-49,-571,0,-44", "16:00"],
  "yacht-city": ["-555,6,-36,-570,1,-46", "12:00"],
  "yacht-mountain": ["987,6,387,971,1.8,373", "13:00"],
  "ec135-east": ["67,2.2,50,60,1.6,48", "12:00"],
  "ec135-west": ["53,2.4,46,60,1.6,48", "13:00"],
  "ec135-front": ["65,2.9,55,60,1.5,49", "13:00"],
  "smg-street": ["-168,3.4,-420,-150,6,-480", "15:00"],
  "smg-night": ["-105,22,-395,-170,2,-490", "21:00"],
  "smg-aerial": ["-70,75,-370,-160,0,-485", "15:00"],
  "smg-lrt": ["-136,15,-592,-161,11,-500", "15:00"],
  "smg-mobile": ["-168,3,-590,-160,8,-490", "15:00"],
  "gbk-garden": ["-257,2.4,-303,-266,1,-313", "15:00"],
  "gbk-plaza": ["-368,3,-289,-368,9,-350", "15:00"],
  "gbk-plaza-night": ["-368,3,-289,-368,9,-350", "21:00"],
  "monas-aerial": ["-60,95,-1245,-165,0,-1395", "15:00"],
  "monas-gate": ["-160,3,-1262,-160,22,-1380", "15:00"],
  "monas-lawn": ["-114,2.4,-1349,-107,1,-1361", "15:00"],
  "monas-night": ["-160,4,-1246,-160,46,-1380", "21:00"],
  "monas-mobile": ["-151,3,-1300,-168,14,-1380", "15:00"],
  "blokm-aerial": ["-330,85,50,-420,0,-50", "15:00"],
  "blokm-street": ["-420,3,-120,-414,6,-50", "15:00"],
  "blokm-plaza": ["-434,2.6,-20,-442,1,-33", "15:00"],
  "blokm-shops": ["-424.5,2.8,17,-446,2.8,-4", "15:00"],
  "blokm-night": ["-424.5,2.8,17,-446,2.8,-4", "21:00"],
  "blokm-mobile": ["-420,3,-120,-414,6,-50", "15:00"],
  "scbd-aerial": ["70,95,-250,-40,0,-390", "15:00"],
  "scbd-street": ["24,3,-396,-14,9,-440", "15:00"],
  "scbd-night": ["24,3,-396,-14,9,-440", "21:00"],
  "scbd-plaza": ["12,2.6,-298,12,1,-312", "15:00"],
  "scbd-lobby": ["22,2.6,-416,31,2,-437", "21:00"],
  "scbd-mobile": ["24,3,-396,-14,9,-440", "15:00"],
  "kuningan-aerial": ["480,95,-420,360,0,-580", "15:00"],
  "kuningan-street": ["372,3,-560,384,10,-660", "15:00"],
  "kuningan-night": ["372,3,-560,384,10,-660", "21:00"],
  "kuningan-plaza": ["431,2.6,-600,438,1.5,-588", "15:00"],
  "kuningan-mobile": ["372,3,-560,384,10,-660", "15:00"],
  "gbk-wide": ["-360,186,-309,-360,0,-371", "12:00"],
  "gbk-istora": ["-2998,5,2726,-3000,5,2690", "12:00"],
  "gbk-akuatik": ["-2985,5,3030,-3002,3,2990", "12:00"],
  "gbk-madya": ["-2990,6,3345,-3000,1,3290", "15:00"],
  "gbk-east": ["-323,3,-358,-272,5,-366", "12:00"],
  "summit-flag": ["988,100,-101,993,102,-107", "12:00"],
  "gbk-flags": ["-370.5,5.1,-293.6,-374.5,6.1,-298", "12:00"],
  "gbk-flight": ["-362,3,-342,-387,5,-367", "12:00"],
  "gbk-stadium": ["-2993,3,2121,-3020,6,2082", "12:00"],
  "gbk-entry": ["-367,3,-279,-367,4,-350", "16:00"],
  "gbk-night": ["-343,3.5,-304,-353,6,-357", "21:00"],
  "gbk-aerial": ["-353,147,-219,-363,0,-363", "15:30"],
  "gbk-walk-mobile": ["-319,3,-372,-283,4,-352", "16:00"],
  "hi-approach": ["-77,3.2,-992.8,-160,2,-995", "12:00"],
  "gbk-mobile": ["-255,24,-311,-374,6,-367", "18:25"],
  "hi-lanes": ["-160,8,-909,-160,1,-947", "12:00"],
  "hi-driver": ["-117,3.3,-992.9,-160,2,-1000", "15:00"],
  "club-night": ["22,2.6,19,22,4,35", "21:00"],
  "club-day": ["16,3,21,22,3.5,35", "12:00"],
  "hi-day": ["-134,16,-976,-160,6,-1000", "12:00"],
  "hi-street": ["-161,7,-1026,-160,9,-1000", "15:00"],
  "hi-wide": ["-160,43,-952,-126,1,-1000", "12:00"],
  "hi-pavement": ["-160,4,-1062,-143,5,-1079", "15:00"],
  "hi-night": ["-161,7,-1026,-160,9,-1000", "21:00"],
  "hi-plaza": ["-197.5,1.9,-985.5,-201.5,1.2,-993", "15:00"],
  "hi-plaza-night": ["-197.5,1.9,-985.5,-201.5,1.2,-993", "21:00"],
  "hi-street-night": ["-160,4,-1062,-143,5,-1079", "21:00"],
  "hi-skyline": ["-176,34,-1010,-90,48,-925", "15:00"],
  "hi-night-mobile": ["-160,4,-1062,-143,5,-1079", "21:00"],
  "hi-mobile": ["-152,3,-958,-160,5,-1000", "15:00"],
  "busway-stairs": ["-162,8.45,-831.45,-160,3,-841", "21:00"],
  "busway-dusk": ["-169,7,-818,-159.3,4.8,-833", "18:20"],
  "busway-night": ["-165,5.8,-813,-160,4.7,-835", "21:00"],
  "busway-corner": ["-167.5,7.1,-863,-160,3.2,-844", "12:00"],
  "busway-front": ["-160,3.6,-815,-160,4.9,-836", "12:00"],
  "busway-inside": ["-160,2.7,-840.8,-160,1.3,-846", "12:00"],
  "monas-district": ["-5,104,-1230,-83,44,-1440", "12:00"],
  "mosque-front": [mosqueFront, "12:00"],
  "mosque-corner": ["34,16,-1456,6,14,-1496", "12:00"],
  "cathedral-front": ["19,5,-1502,51,14,-1502", "12:00"],
  "cathedral-corner": ["13,11,-1472,51,14,-1502", "12:00"],
  "civic-street": ["28,13,-1452,28,13,-1499", "12:00"],
  "civic-aerial": ["-35,61,-1425,25,0,-1486", "12:00"],
  "city-hall": ["18,10,-1477,18,12,-1441", "12:00"],
  "mosque-night": [mosqueFront, "21:00"],
  "mosque-mobile": [mosqueFront, "12:00"],
  "street-night": ["28.5,5,10,28.5,4,35", "21:00"],
  "waterfall-day": ["355,13,42,355,17,10", "12:00"],
  "waterfall-close": ["349,10,27,355,13,12", "16:30"],
  "trees-day": ["372,24,30,385,24,10", "12:00"],
};
const only = (process.env.LANDMARKS_SHOTS || "").split(",").filter(Boolean);
const server = await createServer({
  configFile: false,
  root: fixture,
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
      { find: "@/services/world/client", replacement: root + "/tests/fixtures/mountain/client.ts" },
      { find: "@/game/core/api.functions", replacement: root + "/tests/fixtures/hud/core-api.ts" },
      { find: "@", replacement: root + "/src" },
    ],
    dedupe: ["react", "react-dom", "three"],
  },
  server: { host: "127.0.0.1", port: 4275, strictPort: true, hmr: false, fs: { allow: [root] } },
});
await server.listen();
let browser;
try {
  browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--enable-unsafe-swiftshader"],
  });
  const errors = [];
  for (const [name, [cam, time]] of Object.entries(SHOTS)) {
    if (only.length && !only.includes(name)) continue;
    const page = await browser.newPage({
      hasTouch: name.endsWith("-mobile"),
      viewport: name.endsWith("-mobile")
        ? { width: 740, height: 360 }
        : { width: 1100, height: 700 },
    });
    const models = [];
    page.on("response", (response) => {
      const path = new URL(response.url()).pathname;
      if (response.ok() && /\/gbk(-interior(-lite)?)?\.glb$/.test(path)) models.push(path);
    });
    page.on("pageerror", (e) => errors.push(`${name}: ${e.message}`));
    page.on("console", (msg) => {
      if (msg.type() === "error" && msg.text().includes("Shader Error")) {
        errors.push(`${name}: ${msg.text()}`);
      }
    });
    const benchmark = process.env.LANDMARKS_BENCHMARK ? "&benchmark" : "";
    if (benchmark)
      await page.addInitScript(() => {
        window.gpuBytes = 0;
        const send = WebGL2RenderingContext.prototype.bufferSubData;
        WebGL2RenderingContext.prototype.bufferSubData = function (...args) {
          const [, , data, , length] = args;
          window.gpuBytes += length ? length * data.BYTES_PER_ELEMENT : data.byteLength;
          return send.apply(this, args);
        };
      });
    const flags = name === "gbk-flags" || name === "summit-flag" ? "&flags" : "";
    // The coast must render even if the yacht download is still pending.
    let yacht;
    if (name === "yacht-city")
      await page.route("**/yacht.glb", (route) => {
        yacht = route;
      });
    await page.goto(`http://127.0.0.1:4275/?cam=${cam}&worldTime=${time}${benchmark}${flags}`);
    await page.waitForFunction(() => window.landmarksReady, null, { timeout: 60000 });
    if (name === "yacht-city") {
      await page.waitForFunction(() => window.waveFrame >= 0);
      assert(yacht, "expected a pending yacht request");
      await yacht.continue();
    }
    await page.waitForTimeout(2500);
    if (name.startsWith("yacht-")) {
      await page.waitForFunction(() => window.yachtReady && window.waveFrame >= 0);
      const frame = await page.evaluate(() => window.waveFrame);
      await page.waitForFunction(
        (previous) => window.waveFrame >= 0 && window.waveFrame !== previous,
        frame,
      );
    }
    if (name.startsWith("ec135-")) await page.waitForFunction(() => window.ec135Ready);
    if (name.startsWith("hi-")) await page.waitForFunction(() => window.hiReady);
    if (name.startsWith("busway-")) {
      await page.waitForFunction(() => window.stationQA?.detailed && window.stationQA.meshes > 0);
      if (name === "busway-inside") await page.waitForFunction(() => window.stationQA.meshes > 1);
      const qa = await page.evaluate(() => window.stationQA);
      assert.equal(qa.connections, 12, JSON.stringify(qa));
      assert(Math.abs(qa.floor - 2.36) < 0.01, JSON.stringify(qa));
      assert(Math.abs(qa.ramp - 1.83) < 0.01, JSON.stringify(qa));
      assert(Math.abs(qa.span - 2.3) < 0.01, JSON.stringify(qa));
      for (const stair of qa.stairs) assert(Math.abs(stair - 2.108) < 0.01, JSON.stringify(qa));
      if (name !== "busway-inside") assert.equal(qa.meshes, 1);
      console.log("PASS platform, ramp and passenger LOD", name, qa);
    }
    if (+cam.split(",")[2] < -1200) {
      await page.waitForFunction(
        () => window.mosqueQA?.floor != null && window.mosqueQA.meshes > 0,
      );
      if (name.startsWith("cathedral")) await page.waitForFunction(() => window.mosqueQA.cathedral);
      if (name === "civic-street")
        await page.waitForFunction(() => window.mosqueQA.detailed && window.mosqueQA.cathedral);
      if (name === "city-hall") await page.waitForFunction(() => window.mosqueQA.office);
      if (name.startsWith("mosque")) await page.waitForFunction(() => window.mosqueQA.detailed);
      const qa = await page.evaluate(() => window.mosqueQA);
      assert.equal(qa.retiredDungeon, false);
      assert(Math.abs(qa.courtyardToHall - 7.8) < 0.01, JSON.stringify(qa));
      assert(Math.abs(qa.floor - 1.96) < 0.01, JSON.stringify(qa));
      assert(Math.abs(qa.dome - 7.4) < 0.01, JSON.stringify(qa));
      assert(Math.abs(qa.minaret - 2.44) < 0.01, JSON.stringify(qa));
      assert(Math.abs(qa.portico - 2.49) < 0.01, JSON.stringify(qa));
      assert(Math.abs(qa.colonnade - 1.65) < 0.01, JSON.stringify(qa));
      assert(Math.abs(qa.terrace - 1.94) < 0.01, JSON.stringify(qa));
      assert(qa.meshes < 25 && qa.instances < 200, JSON.stringify(qa));
      console.log("PASS mosque geometry, approach, colliders and render budget", name, qa);
    }
    if (flags) {
      const count = name === "gbk-flags" ? 6 : 1;
      await page.waitForFunction((n) => window.folds?.length === n, count);
      const start = await page.evaluate(() => window.folds);
      await page.waitForFunction(
        (initial) =>
          window.folds.every(
            ([pin, edge], i) => Math.abs(pin) < 1e-6 && Math.abs(edge - initial[i][1]) > 0.001,
          ),
        start,
      );
      console.log("PASS waving flags with fixed hoist edges", name, count);
    }
    if (name.startsWith("gbk-")) {
      if (name === "gbk-stadium" || name === "gbk-flight") {
        if (name === "gbk-flight") {
          await page.waitForFunction(() => window.drawQA?.calls > 30);
          assert.deepEqual(models, ["/assets/world/gbk.glb"]);
        } else {
          await page.waitForFunction(() => window.arenaQA?.floor != null);
          assert.equal(models.length, 1);
          assert.match(models[0], /^\/assets\/world\/gbk-interior(-lite)?\.glb$/);
        }
        console.log("PASS stadium model", name, models);
      } else if (+cam.split(",")[0] < -2900) {
        await page.waitForFunction(() => window.arenaQA?.exit != null);
        const { floor, exit, roof, indoor } = await page.evaluate(() => window.arenaQA);
        assert(Math.abs(floor - 1) < 0.02 && Math.abs(exit - 1) < 0.02);
        assert(indoor ? roof > 10 : roof === null);
      } else await page.waitForFunction(() => window.drawQA?.calls > 30);
    }
    if (/^(smg|monas|blokm|scbd|kuningan)-/.test(name))
      await page.waitForFunction(() => window.drawQA?.calls > 30);
    if (benchmark) {
      // A still camera must not send the scenery to the GPU again. That was a regular tablet hitch.
      const idleKB = await page.evaluate(async () => {
        let most = 0;
        for (let i = 0; i < 90; i++) {
          window.gpuBytes = 0;
          await new Promise(requestAnimationFrame);
          most = Math.max(most, window.gpuBytes);
        }
        return Math.round(most / 1024);
      });
      console.log(name, { ...(await page.evaluate(() => window.drawQA)), idleKB });
      assert(idleKB < 400, `${name}: ${idleKB} KB sent in one frame while standing still`);
    }
    if (name === "yacht-shore") {
      await page.screenshot({ path: `${output}/${name}-before.png` });
      await page.waitForTimeout(1800);
    }
    await page.screenshot({ path: `${output}/${name}.png` });
    if (flags) {
      await page.emulateMedia({ reducedMotion: "reduce" });
      const folds = await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => resolve(window.folds))),
      );
      await page.waitForTimeout(350);
      assert.deepEqual(
        await page.evaluate(() => window.folds),
        folds,
        "reduced motion holds the folds",
      );
    }
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log(`PASS landmark stills: ${output}`);
} finally {
  await browser?.close();
  await server.close();
}
