import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("..", import.meta.url)),
  qa = root + "/tests/fixtures/obby",
  output = process.env.QA_OUTPUT || "/tmp/toko-boundary-qa";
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
    port: 4268,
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
const page = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
try {
  await page.goto("http://127.0.0.1:4268/?world");
  await page.waitForFunction(() => window.obbyQA?.ready, null, { timeout: 60000 });
  assert.equal(await page.getByRole("button", { name: /Test.*Finish/i }).count(), 0);
  await page.evaluate(async (root) => {
    const load = (path) => import(`/@fs${root}src/${path}`);
    window.boundaryQA = {
      ...(await load("game/vehicles/runtime.ts")),
      ...(await load("game/mobility/store.ts")),
      ...(await load("net/channel-store.ts")),
    };
  }, root);
  const report = [];
  const control = (action) => page.locator(`[data-vehicle-drive-action="${action}"]`);
  const key = control("ignition");
  for (const [name, x, z, yaw, axis, sign] of [
    ["east", 711, 20, Math.PI / 2, "x", 1],
    ["west", -527, 20, -Math.PI / 2, "x", -1],
    ["north", -30, -1547, Math.PI, "z", -1],
    ["south", -30, 879, 0, "z", 1],
    ["bundaran-hi", -160, -968, Math.PI, "z", -1],
  ]) {
    await page.evaluate(
      ({ name, x, z, yaw }) => {
        const q = window.boundaryQA;
        q.useMobility.setState({
          vehicles: [
            {
              id: name,
              model: "car",
              color: "#39bedc",
              revision: 1,
              pose: { x, y: 0, z, yaw, speed: 0 },
              occupants: [{ connectionId: q.connectionId, seat: 0, status: "active" }],
            },
          ],
        });
      },
      { name, x, z, yaw },
    );
    await page.waitForFunction((name) => window.boundaryQA.renderedVehicles.has(name), name);
    await key.waitFor({ state: "visible" });
    assert.equal(await key.getAttribute("aria-pressed"), "false");
    if (name === "east") {
      await page.keyboard.down("w");
      await page.waitForTimeout(350);
      await page.keyboard.up("w");
      assert.equal(
        await page.evaluate(() => window.boundaryQA.renderedVehicles.get("east").speed),
        0,
      );
    }
    // The shared mobile touch surface receives the gesture at the button's position.
    const box = await key.boundingBox();
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await page.locator('[data-vehicle-drive-action="ignition"][aria-pressed="true"]').waitFor();
    if (name === "east") {
      await page.keyboard.press("ShiftLeft");
      assert.equal(
        await page.evaluate(() => window.boundaryQA.useVehicleInput.getState().boostVehicleId),
        null,
      );
    }
    await page.keyboard.down("w");
    const fountain = name === "bundaran-hi";
    if (!fountain) {
      await page.waitForFunction(
        () => window.boundaryQA.useVehicleInput.getState().boundaryWarning,
      );
      await page.locator(".vehicle-boundary-warning").waitFor({ state: "visible" });
    }
    if (name === "east") {
      await page.screenshot({ path: output + "/warning-mobile.png" });
      const warning = await page.locator(".vehicle-boundary-warning").boundingBox();
      const wheel = await control("steering").boundingBox();
      assert(warning.y + warning.height < wheel.y, "warning must leave the wheel clear");
    }
    // Nothing stops the car at the edge: it falls, sinks and comes back to a road.
    const submerged = (value) =>
      page.waitForFunction(
        (value) => window.boundaryQA.useVehicleInput.getState().submerged === value,
        value,
        { timeout: 20000 },
      );
    await submerged("sinking");
    const left = await page.evaluate(
      (name) => ({ ...window.boundaryQA.renderedVehicles.get(name) }),
      name,
    );
    if (fountain) assert(Math.hypot(left.x + 160, left.z + 1000) < 8.9, "car crossed the pool rim");
    await page.waitForFunction(
      (name) =>
        window.boundaryQA.renderedVehicles.get(name).y < (name === "bundaran-hi" ? 0.26 : -0.5),
      name,
    );
    await page.screenshot({ path: output + `/fall-${name}.png` });
    await page.waitForFunction(
      (name) =>
        window.boundaryQA.renderedVehicles.get(name).y < (name === "bundaran-hi" ? -0.36 : -1.6),
      name,
    );
    await page.screenshot({ path: output + `/splash-${name}.png` });
    await submerged("dark");
    await page.keyboard.up("w");
    await submerged(false);
    const returned = await page.evaluate(
      (name) => ({ ...window.boundaryQA.renderedVehicles.get(name) }),
      name,
    );
    await page.waitForTimeout(700);
    await page.screenshot({ path: output + `/returned-${name}.png` });
    assert(Math.abs(returned.y) < 0.01 && returned.speed === 0, name);
    assert((left[axis] - returned[axis]) * sign > 10, `${name}: back on land`);
    assert(returned.speed === 0 && Math.abs(returned.yaw - yaw) > 1, `${name}: faces inland`);
    const player = await page.evaluate(async (root) => {
      const { useGame } = await import(`/@fs${root}src/state/game-store.ts`);
      return useGame.getState().playerPos;
    }, root);
    assert(Math.hypot(player[0] - returned.x, player[2] - returned.z) < 3, `${name}: driver too`);
    report.push({ name, left, returned });
  }
  await page.evaluate(() => {
    const q = window.boundaryQA;
    q.useMobility.setState({
      vehicles: [
        {
          id: "legacy-ocean",
          model: "convertible",
          color: "#ffffff",
          revision: 1,
          pose: { x: -550, y: -0.4, z: 0, yaw: -Math.PI / 2, speed: 0 },
          occupants: [{ connectionId: q.connectionId, seat: 0, status: "active" }],
        },
      ],
    });
  });
  await page.waitForFunction(() => window.boundaryQA.renderedVehicles.has("legacy-ocean"));
  await page.keyboard.press("KeyK");
  assert.equal(await key.getAttribute("aria-pressed"), "true");
  assert.equal(await control("nos").count(), 1, "Sport roadster has NOS");
  await page.keyboard.down("s");
  await page.waitForFunction(
    () => window.boundaryQA.renderedVehicles.get("legacy-ocean").x > -534,
    null,
    { timeout: 20000 },
  );
  await page.keyboard.up("s");
  const recovered = await page.evaluate(() => {
    const q = window.boundaryQA;
    return {
      pose: q.renderedVehicles.get("legacy-ocean"),
      door: q.vehicleAccess.get("legacy-ocean")?.(0),
    };
  });
  assert(Math.abs(recovered.pose.y) < 1e-6, "old sunken asphalt pose recovers to road level");
  assert(recovered.door, "driver can leave after reversing to land");
  report.push({ legacyRecovery: recovered });
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.evaluate(
    (pose) => {
      const q = window.boundaryQA;
      q.useMobility.setState({
        vehicles: [
          {
            id: "large-warning",
            model: "car",
            color: "#39bedc",
            revision: 1,
            pose,
            occupants: [{ connectionId: q.connectionId, seat: 0, status: "active" }],
          },
        ],
      });
    },
    { x: 712, y: 0, z: 20, yaw: Math.PI / 2, speed: 0 },
  );
  await page.locator(".vehicle-boundary-warning").waitFor({ state: "visible" });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: output + "/warning-large.png" });
  for (const [width, height] of [
    [844, 390],
    [740, 360],
    [640, 320],
    [480, 270],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(200);
    const controls = [];
    assert.equal(await control("nos").count(), 0, "ordinary cars have no NOS");
    for (const action of ["camera", "horn", "exit", "ignition", "steering", "gas", "brake"]) {
      const b = await control(action).boundingBox();
      assert(
        b &&
          b.width >= 44 &&
          b.height >= 44 &&
          b.x >= 0 &&
          b.y >= 0 &&
          b.x + b.width <= width &&
          b.y + b.height <= height,
      );
      controls.push(b);
    }
    const [camera, horn] = controls;
    assert(Math.abs(camera.x + horn.x + horn.width - width) < 1, "tools centred together");
    assert(camera.y === horn.y && camera.y + camera.height >= height - 10);
    controls.push(await page.locator(".vehicle-hud").boundingBox());
    assert.equal(await page.locator("[data-mobile-joystick]:visible").count(), 0);
    for (let i = 0; i < controls.length; i++)
      for (let j = i + 1; j < controls.length; j++) {
        const a = controls[i],
          b = controls[j];
        assert(
          a &&
            b &&
            !(
              a.x < b.x + b.width &&
              a.x + a.width > b.x &&
              a.y < b.y + b.height &&
              a.y + a.height > b.y
            ),
          `${width}×${height}: driving controls ${i}/${j} do not overlap`,
        );
      }
    await page.screenshot({ path: output + `/reverse-controls-${width}.png` });
  }
  assert.deepEqual(errors, []);
  await writeFile(output + "/report.json", JSON.stringify({ report, errors }, null, 2));
  console.log(
    "PASS: no Finish test button; four city edges warn, vehicles recover from the sea and the Bundaran HI pool; old sunken convertible reverses from deep ocean and can exit; four touch viewport sizes",
  );
} catch (error) {
  console.log(
    await page.evaluate(() => ({
      poses: [...(window.boundaryQA?.renderedVehicles ?? [])],
      input: window.boundaryQA?.useVehicleInput.getState(),
      sample: window.obbyQA?.sample,
      vehicles: window.boundaryQA?.useMobility.getState().vehicles,
    })),
  );
  await page.screenshot({ path: output + "/failure.png" });
  throw error;
} finally {
  await browser.close();
  await server.close();
}
