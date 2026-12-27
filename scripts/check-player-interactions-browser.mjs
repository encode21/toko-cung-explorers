// Isolated real HUD components, mocked transport; no live account required.
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { mkdir } from "node:fs/promises";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const root = fileURLToPath(new URL("..", import.meta.url)).replace(/\/$/, "");
const qa = root + "/tests/fixtures/hud";
const output = process.env.QA_OUTPUT || "/tmp/toko-social-qa";
await mkdir(output, { recursive: true });
const server = await createServer({
  configFile: false,
  cacheDir: output + "/vite",
  root: qa,
  publicDir: root + "/public",
  define: {
    "import.meta.env.VITE_SUPABASE_URL": JSON.stringify("https://example.supabase.co"),
    "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify("test-key"),
  },
  plugins: [react(), tailwind()],
  resolve: {
    alias: [
      { find: "@/services/aiApi/npc.functions", replacement: qa + "/npc-api.ts" },
      { find: "@tanstack/react-start", replacement: qa + "/server-fn.ts" },
      { find: "@/services/world/client", replacement: qa + "/client.ts" },
      { find: "@/net/useWorldChannel", replacement: qa + "/world-channel.ts" },
      { find: "@/game/core/api.functions", replacement: qa + "/core-api.ts" },
      { find: "@", replacement: root + "/src" },
    ],
    dedupe: ["react", "react-dom", "three"],
  },
  server: { host: "127.0.0.1", port: 4597, strictPort: true, fs: { allow: [root] } },
});
await server.listen();
const browser = await chromium.launch({ headless: true, channel: "chrome" });
const errors = [];
async function prepare(page) {
  page.setDefaultTimeout(6000);
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.stack);
  });
  await page.goto("http://127.0.0.1:4597/", { timeout: 45000 });
  await page.waitForFunction(() => window.mobility && window.mounts > 0, null, { timeout: 45000 });
  await page.evaluate(async (root) => {
    const load = (p) => import("/@fs" + root + "/src/" + p);
    const { remoteStates } = await load("net/net-store.ts");
    const { useGang } = await load("game/gang/store.ts");
    const { useCommunity, openCommunity } = await load("game/social/community.ts");
    window.openFriends = () => openCommunity("people");
    const { vehicleAccess, vehicleWalkClear, useVehicleBoarding } = await load(
      "game/vehicles/runtime.ts",
    );
    window.game.setState({
      inside: false,
      nearby: null,
      playerPos: [1.5, 0.83, 20],
      playerGrounded: true,
    });
    window.calls = [];
    window.boarding = useVehicleBoarding;
    window.adventureTransport = (op, data) => {
      window.calls.push(data);
      return { vehicles: window.mobility.getState().vehicles, carries: [], serverTime: Date.now() };
    };
    window.communityTransport = (d) => {
      if (d.action === "inbox") return { invitations: [], peers: {}, visits: [] };
      if (d.action === "people") return { friends: [], players: [], leader: false, book: [] };
      window.calls.push(d);
      return {};
    };
    window.channels.setState({ playing: true, lease: { channel: "CHANNEL-01", playerId: "test" } });
    window.profile.setState({
      profile: { ...window.profile.getState().profile, level: 8, title: "Penjelajah" },
    });
    useGang.setState({
      data: {
        text: { visit_home: "Kunjungi rumah" },
        houses: [],
        home: { gang: 1, slot: 1 },
        gangCount: 1,
        layout: { gate: { x: 1500, z: 1500 }, origin: [1500, 0, 1500], house_spacing: 40 },
      },
    });
    const bob = {
      ...window.net.getState().roster[0],
      userId: "bob",
      level: 8,
      title: "Penjelajah",
      name: "Budi",
      id: "bob",
    };
    window.people = [bob, { ...bob, name: "Ana Petualang Nusantara", id: "ana", userId: "ana" }];
    window.net.setState({ roster: [bob] });
    window.pendingFriend = () =>
      useCommunity.setState({
        inbox: {
          invitations: [{ id: "friend-id", kind: "friend", player: "bob", sent: false }],
          peers: {},
          visits: [],
        },
      });
    for (const { id } of window.people) remoteStates.set(id, { id, x: 1, y: 0.83, z: 20, ry: 0 });
    vehicleAccess.set("ride", () => [1.5, 0.83, 20]);
    vehicleWalkClear.set("ride", () => true);
    window.place = ({
      incoming = false,
      model = "sport",
      speed = 0,
      full = false,
      gang = null,
    } = {}) =>
      window.mobility.setState({
        vehicles: [
          {
            id: "ride",
            model,
            pose: { x: 0, y: 0, z: 20, yaw: 0, speed, gang },
            color: "#88c",
            revision: 1,
            occupants: [
              { connectionId: incoming ? "bob" : window.connectionId, seat: 0, status: "active" },
              ...(incoming
                ? [{ connectionId: window.connectionId, seat: 1, status: "pending" }]
                : []),
              ...(full ? [{ connectionId: "third", seat: 1, status: "active" }] : []),
            ],
          },
        ],
      });
  }, root);
}
async function fits(page, name, forbidden) {
  const selector = page.locator(name);
  await selector.waitFor();
  await selector.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  const problems = await selector.evaluate((el, forbidden) => {
    const r = el.getBoundingClientRect();
    const result = [];
    if (
      r.left < 0 ||
      r.top < 0 ||
      r.right > innerWidth ||
      r.bottom > innerHeight ||
      el.scrollWidth > el.clientWidth + 1
    )
      result.push("bounds " + JSON.stringify(r));
    for (const control of el.querySelectorAll("button,select")) {
      const c = control.getBoundingClientRect();
      if (c.width < 43.99 || c.height < 43.99)
        result.push("touch " + control.outerHTML.slice(0, 80));
    }
    if (forbidden)
      for (const other of document.querySelectorAll(forbidden)) {
        const b = other.getBoundingClientRect();
        if (
          b.width &&
          b.height &&
          r.left < b.right &&
          r.right > b.left &&
          r.top < b.bottom &&
          r.bottom > b.top
        )
          result.push(other.className + " " + JSON.stringify(b) + " vs " + JSON.stringify(r));
      }
    return result;
  }, forbidden);
  if (problems.length)
    errors.push(name + " " + page.viewportSize().width + " " + problems.join("; "));
}
try {
  for (const [width, height] of [
    [844, 390],
    [568, 320],
    [667, 375],
    [1024, 768],
    [1280, 720],
  ]) {
    const touch = width < 1100;
    const page = await browser.newPage({
      viewport: { width, height },
      isMobile: touch,
      hasTouch: touch,
    });
    const button = (name) => page.getByRole("button", { name, exact: true });
    const press = (name) => (touch ? button(name).tap() : button(name).click());
    const shot = (name) => page.screenshot({ path: output + "/" + width + "-" + name + ".png" });
    const sent = (action) =>
      page
        .waitForFunction((a) => window.calls.find((c) => c.action === a), action)
        .then((r) => r.jsonValue());
    const card = page.locator(".player-interaction");
    const open = () => page.evaluate(() => window.hud.setState({ selectedPlayer: "bob" }));
    try {
      await prepare(page);
      await open();
      await button("Tambah teman").waitFor();
      await fits(page, ".player-interaction");
      const bounds = await card.boundingBox();
      assert(bounds.x > width / 2 && bounds.y < 36 && width - bounds.x - bounds.width < 44);
      assert.match(await card.innerText(), /Lv. 8/);
      await shot("pemain");
      await press("Tambah teman");
      assert.equal((await sent("invite")).target, "bob");
      await button("Terkirim").waitFor();
      await page.keyboard.press("Escape");
      await card.waitFor({ state: "hidden" });
      await page.evaluate(() => window.pendingFriend());
      await open();
      await press("Terima teman");
      assert.equal((await sent("accept")).id, "friend-id");
      await button("Berteman").waitFor();
      await page.mouse.click(width / 2, height / 2);
      await card.waitFor({ state: "hidden" });

      await press("Buka riwayat chat");
      await page.getByRole("tab", { name: "Pemain", exact: true }).click();
      await page.locator(".game-chat-player").filter({ hasText: "Budi" }).click();
      await card.waitFor();
      await press("Tutup kartu pemain");
      await card.waitFor({ state: "hidden" });
      assert(await page.locator(".game-chat-sheet").isVisible());
      await page.keyboard.press("Escape");
      await page.locator(".game-chat-sheet").waitFor({ state: "hidden" });

      const driver = ".vehicle-invite-driver",
        rider = ".vehicle-invite-rider";
      const controls =
        ".drive-actions, .drive-map, .drive-nav, .vehicle-instruments, .vehicle-gauge, .vehicle-drive-action, .mmo-utilitybar, .mmo-minimap, .mmo-side-menu-right";
      await page.evaluate(() => window.place());
      await fits(page, driver, controls);
      await shot("ajak");
      await page.evaluate(() => window.net.setState({ roster: window.people }));
      await page.getByLabel("Pilih penumpang").selectOption("ana");
      await fits(page, driver, controls);
      await shot("pilih");
      await press("Ajak ikut");
      assert.equal((await sent("vehicle-invite")).target, "ana");
      for (const state of [{ speed: 2 }, { gang: 3 }, { model: "motorcycle", full: true }]) {
        await page.evaluate((s) => window.place(s), state);
        await page.locator(driver).waitFor({ state: "hidden" });
      }
      await page.evaluate(() => window.place({ model: "motorcycle" }));
      await button("Ajak bonceng").waitFor();
      await page.getByLabel("Pilih penumpang").selectOption("ana");
      await fits(page, driver, controls);
      await shot("motor");
      await page.evaluate(() => {
        window.mobility.setState({ vehicles: [] });
        window.game.setState({ nearby: { id: "bob", kind: "player", label: "Budi" } });
      });
      const greeting = page.locator("[data-context-panel]");
      await greeting.waitFor({ state: "attached" });
      await page.evaluate(() => window.place({ incoming: true }));
      await greeting.waitFor({ state: "detached" });
      await fits(page, rider, controls);
      await shot("terima");
      await page.evaluate(() => window.boarding.setState({ vehicleId: "ride" }));
      await page.getByText("Menuju pintu…").waitFor();
      assert.equal(await button("Terima").count(), 0);
      await press("Tolak");
      assert.equal((await sent("vehicle-decline")).vehicleId, "ride");
      await page.evaluate(() => {
        window.boarding.setState({ vehicleId: null });
        window.place({ incoming: true });
      });
      await press("Terima");
      assert.equal((await sent("vehicle-accept")).vehicleId, "ride");
      await page.evaluate(() => window.mobility.setState({ vehicles: [] }));
      await greeting.waitFor({ state: "attached" });
      await page.evaluate(() => {
        window.net.setState({ roster: [] });
        const previous = window.communityTransport;
        window.communityTransport = (d) =>
          d.action === "people"
            ? {
                friends: [
                  { id: "offline", name: "Budi" },
                  { id: "preset", name: "Sari" },
                ],
                players: [{ id: "visitor", name: "Ana" }],
                book: [],
                leader: false,
              }
            : previous(d);
        const photos = {
          offline: document.createElement("canvas").toDataURL("image/jpeg"),
          preset: "preset:musisi",
        };
        window.publicProfileTransport = (id) => ({
          ...window.profile.getState().profile,
          id,
          photo: photos[id] ?? null,
        });
        window.openFriends();
      });
      const friends = page.locator(".bareng-friend");
      await friends
        .filter({ hasText: "Budi" })
        .locator('img[src^="data:image/jpeg;base64,"]')
        .waitFor();
      await friends.filter({ hasText: "Sari" }).locator('img[src*="musisi"]').waitFor();
      await page
        .locator('.bareng-friends .adventure-row .player-portrait :is(img, [role="img"])')
        .waitFor();
      await shot("profil-teman");
      console.log("Checked", width, height);
    } catch (e) {
      await shot("error");
      console.error(
        await page.evaluate(() => [
          document.body.innerText.slice(0, 500),
          window.calls?.map((c) => c.action),
        ]),
        errors,
      );
      throw e;
    } finally {
      await page.close();
    }
  }
  assert.deepEqual(errors, []);
  console.log(
    "PASS player card, friend actions, passenger selection, full/moving vehicles, accept and decline",
  );
} finally {
  await browser.close();
  await server.close();
}
