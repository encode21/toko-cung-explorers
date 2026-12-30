import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createRelay } from "../relay/server.mjs";
import crypto from "node:crypto";
import { mkdir } from "node:fs/promises";
import { fighter, finish, start, retry, tick } from "../relay/combat.mjs";
import { DT, riseTicks } from "../relay/arena-world.mjs";
const secret = "local-arena-test";
const relay = createRelay({ secret });
await new Promise((resolve) => relay.server.listen(0, "127.0.0.1", resolve));
const ws = "ws://127.0.0.1:" + relay.server.address().port + "/realtime/ws";
function token(id, venue) {
  const enc = (data) => Buffer.from(JSON.stringify(data)).toString("base64url");
  const unsigned =
    enc({ alg: "HS256", typ: "JWT" }) +
    "." +
    enc({
      sub: id,
      name: "Pemain " + id,
      world_channel: "local",
      world_realtime: true,
      connection_id: id,
      exp: Math.floor(Date.now() / 1000) + 600,
      visit: { venue, visitId: id + "-visit", courts: 0 },
    });
  return unsigned + "." + crypto.createHmac("sha256", secret).update(unsigned).digest("base64url");
}
const out = process.env.ARENA_OUTPUT || "/tmp/arena-qa";
await mkdir(out, { recursive: true });
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const root = fileURLToPath(new URL("..", import.meta.url)).replace(/\/$/, "");
const server = await createServer({
  configFile: false,
  root: root + "/tests/fixtures/arena",
  publicDir: root + "/public",
  plugins: [react(), tailwind()],
  resolve: {
    alias: [
      { find: "@/services/world/client", replacement: root + "/tests/fixtures/venues/client.ts" },
      {
        find: "@/services/aiApi/npc.functions",
        replacement: root + "/tests/fixtures/hud/npc-api.ts",
      },
      { find: "@tanstack/react-start", replacement: root + "/tests/fixtures/hud/server-fn.ts" },
      { find: "@/game/core/api.functions", replacement: root + "/tests/fixtures/hud/core-api.ts" },
      { find: "@", replacement: root + "/src" },
    ],
    dedupe: ["react", "react-dom", "three"],
  },
  server: {
    host: "127.0.0.1",
    port: 4398,
    strictPort: true,
    hmr: false,
    watch: null,
    fs: { allow: [root] },
  },
});
await server.listen();
let browser;
try {
  browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"],
  });
  const errors = [];
  const weaponModels = new Set();
  async function open(id, venue, touch = false) {
    const page = await browser.newPage({
      viewport: touch ? { width: 844, height: 390 } : { width: 1366, height: 768 },
      hasTouch: touch,
    });
    page.on("response", (response) => {
      const model = response
        .url()
        .match(/\/arena\/((?:blade|staff|shield|dagger)-\w+|sword-grip)\.glb/);
      if (model && response.ok()) weaponModels.add(model[1]);
    });
    page.on("pageerror", (e) => {
      console.error(e.message.slice(0, 320));
      errors.push(e.message);
    });
    page.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 200));
    });
    await page.goto(
      server.resolvedUrls.local[0] +
        "?" +
        new URLSearchParams({
          id,
          ws,
          token: token(id, venue),
          ...(venue === "gun" ? { gun: "1" } : {}),
        }),
    );
    await page.locator(".prep-menu").waitFor({ timeout: 40000 });
    return page;
  }
  async function checkPad(page) {
    const { width, height } = page.viewportSize();
    const keys = await page
      .locator(".battle-pad button")
      .evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().toJSON()));
    assert.ok(keys.length >= 6);
    for (const [index, a] of keys.entries()) {
      assert.ok(
        a.width >= 44 &&
          a.height >= 44 &&
          a.right <= width &&
          a.bottom <= height &&
          a.y >= 0 &&
          a.x >= 0,
      );
      for (const b of keys.slice(index + 1)) {
        assert.ok(
          Math.min(a.right, b.right) <= Math.max(a.x, b.x) ||
            Math.min(a.bottom, b.bottom) <= Math.max(a.y, b.y),
          "overlapping action targets",
        );
      }
    }
  }
  async function shot(page, label, delay = 550) {
    await page.waitForTimeout(delay);
    await page.screenshot({ path: out + "/" + label + ".png" });
    const perf = await page.evaluate(() => {
      const { frames, ...stats } = window.metrics;
      const a = frames
        .splice(0)
        .slice(-60)
        .sort((a, b) => a - b);
      return { ...stats, medianMs: Math.round(a[Math.floor(a.length / 2)] || 0) };
    });
    console.log(label, perf);
  }
  const click = (page, text) => page.getByRole("button", { name: text, exact: true }).click();
  const phone = await open("p0", "sword", true);
  // Track the real decoded clips, including their lifecycle across repeated relay snapshots.
  await phone.evaluate(() => {
    const start = AudioBufferSourceNode.prototype.start;
    window.dungeonAudio = { loops: 0, casts: 0, blades: [], slams: 0, rises: [], impacts: [] };
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop) {
        window.dungeonAudio.loops++;
        this.addEventListener("ended", () => window.dungeonAudio.loops--);
      } else if (args[1] === 2) window.dungeonAudio.casts++;
      else if (args[2] === 0.635) window.dungeonAudio.blades.push(args[1]);
      else if (Math.abs(this.buffer?.duration - 2.16) < 0.01) window.dungeonAudio.slams++;
      else if (Math.abs(this.buffer?.duration - 2.5) < 0.01)
        window.dungeonAudio.rises.push(this.buffer.duration / this.playbackRate.value);
      else if (args.length <= 1 && Math.abs(this.buffer?.duration - 1.08) < 0.01)
        window.dungeonAudio.impacts.push("claw");
      else if (args.length <= 1 && Math.abs(this.buffer?.duration - 1.92) < 0.01)
        window.dungeonAudio.impacts.push("throw");
      return start.apply(this, args);
    };
  });
  const noHeroPicker = async () => {
    assert.equal(await phone.locator(".cave-hero, .cave-guide, .cave footer nav").count(), 0);
  };
  await noHeroPicker();
  await shot(phone, "lobby");
  await click(phone, "Prestasi");
  await phone.getByRole("dialog", { name: "Prestasi Kaldera" }).waitFor();
  await phone.getByText("Belum ada riwayat").waitFor();
  await click(phone, "Medali");
  await shot(phone, "progress");
  await click(phone, "Tutup prestasi");
  await click(phone, "Buat Lobby");
  await noHeroPicker();
  for (const [width, height] of [
    [667, 375],
    [740, 360],
    [844, 390],
    [932, 430],
    [1024, 768],
  ]) {
    await phone.setViewportSize({ width, height });
    for (const mode of ["Duel", "Tim", "Kesulitan", "Tahap"]) {
      if (mode === "Tim") await click(phone, "Dungeon");
      await click(phone, mode);
      const buttons = phone.locator(".cave-create button");
      assert.equal(await buttons.count(), mode === "Duel" ? 7 : 10);
      const cut = await buttons.evaluateAll((nodes) =>
        nodes
          .filter((node) => {
            const { x, y, right, bottom, width, height } = node.getBoundingClientRect();
            return (
              x < 0 ||
              y < 0 ||
              right > innerWidth ||
              bottom > innerHeight ||
              width < 44 ||
              height < 44 ||
              node.scrollHeight > node.clientHeight + 1 ||
              !node.contains(document.elementFromPoint(x + width / 2, y + height / 2))
            );
          })
          .map((node) => node.textContent),
      );
      assert.deepEqual(cut, [], mode + " " + width + "x" + height);
    }
  }
  await phone.setViewportSize({ width: 844, height: 390 });
  await click(phone, "Kesulitan");
  await click(phone, "Sulit");
  await click(phone, "Tim");
  await click(phone, "Undang teman");
  await click(phone, "Duel");
  await click(phone, "Dungeon");
  for (const [panel, name] of [
    ["Tim", "Undang teman"],
    ["Kesulitan", "Sulit"],
  ]) {
    await click(phone, panel);
    assert.equal(
      await phone.getByRole("button", { name, exact: true }).getAttribute("aria-pressed"),
      "true",
    );
  }
  await click(phone, "Tahap");
  assert.equal(await phone.locator(".cave-stages button:disabled").count(), 2);
  await shot(phone, "start-stage");
  await click(phone, "Buat Lobby");
  await phone.waitForFunction(() => window.arena.getState().data.room?.level === 2);
  await shot(phone, "room");
  // Check the role details on short screens.
  await click(phone, "Jurus");
  for (const [width, height] of [
    [667, 375],
    [740, 360],
    [844, 390],
    [932, 430],
    [1024, 768],
  ]) {
    await phone.setViewportSize({ width, height });
    for (const role of ["Tanker", "Mage", "Support", "Assassin", "Fighter"]) {
      await click(phone, role);
      const cut = await phone
        .locator(".cave-plaque, .cave button")
        .evaluateAll((nodes) =>
          nodes
            .filter((n) => n.scrollHeight > n.clientHeight + 1 || n.scrollWidth > n.clientWidth + 1)
            .map((n) => n.textContent),
        );
      assert.deepEqual(cut, [], role + " " + width + "x" + height);
    }
  }
  await phone.setViewportSize({ width: 844, height: 390 });
  await click(phone, "Tutup jurus");
  await click(phone, "Kostum berikutnya");
  await phone.getByText("Penyihir Bulan", { exact: true }).waitFor();
  for (const [role, costume, name] of [
    ["Tanker", "Benteng Embun", "tanker"],
    ["Assassin", "Bayang Gerhana", "assassin"],
    ["Support", "Penjaga Fajar", "support"],
    ["Fighter", "Kesatria Surya", "fighter"],
    ["Mage", "Penyihir Bulan", "witch"],
  ]) {
    await click(phone, role);
    await phone.getByText(costume, { exact: true }).waitFor();
    await shot(phone, name);
  }
  assert.deepEqual(
    weaponModels,
    new Set([
      "blade-0",
      "sword-grip",
      "staff-mage",
      "blade-2",
      "shield-frost",
      "dagger-abyss",
      "staff-support",
    ]),
  );
  await click(phone, "Tinggalkan ruang");
  await click(phone, "Main solo");
  await click(phone, "Normal");
  await phone.waitForFunction(() => {
    const room = window.arena.getState().data.room;
    return room?.access === "solo" && room.phase === "lobby" && room.level === 1;
  });
  await click(phone, "Masuk gua");
  await phone.waitForSelector(".battle-pad .is-fire");
  await phone.waitForFunction(() => window.metrics.triangles > 4000);
  assert.equal(await phone.evaluate(() => window.arena.getState().data.room.players[0].outfit), 1);
  await shot(phone, "sword");
  await checkPad(phone);
  const fingers = await phone.context().newCDPSession(phone);
  const walk = { id: 1, x: 241, y: 235 };
  const look = { id: 2, x: 593, y: 151 };
  const initial = await phone.evaluate(() => window.arena.getState().data.room.players[0]);
  await fingers.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [walk, look] });
  const base = await phone.locator(".battle-stick").boundingBox();
  const profile = await phone.locator(".battle-vitals").boundingBox();
  assert.ok(Math.abs(base.x + base.width / 2 - walk.x) < 1);
  assert.ok(Math.abs(base.y + base.height / 2 - walk.y) < 1);
  assert.ok(profile.y + profile.height < base.y);
  await fingers.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [
      { ...walk, y: walk.y - 38 },
      { ...look, x: look.x + 55 },
    ],
  });
  await phone.waitForFunction(({ z, yaw }) => {
    const p = window.arena.getState().data.room.players[0];
    return p.z < z - 0.2 && p.yaw > yaw + 0.15;
  }, initial);
  await fingers.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
  await phone.waitForFunction(() => window.arena.getState().data.room.players[0].speed < 0.1);
  assert.equal(await phone.locator(".battle-look[data-moving]").count(), 0);
  await phone.locator(".is-lock").tap();
  assert.ok(await phone.evaluate(() => window.arena.getState().locked));
  await phone.waitForFunction(() => window.arena.getState().data.room.intro <= 0);
  await phone.waitForFunction(() => window.dungeonAudio.loops === 2);
  const spawn = await phone.evaluate(() => window.arena.getState().data.room.players[0].z);
  await phone.locator(".is-dash").tap();
  await phone.waitForFunction((spawn) => {
    const p = window.arena.getState().data.room.players[0];
    return p.moveCD > 0 && p.ack > 0 && p.z < spawn - 2;
  }, spawn);
  await phone.locator(".is-two").tap();
  await phone.waitForFunction(() => window.arena.getState().data.room.players[0].cd2 > 0);
  await phone.waitForFunction(() => window.dungeonAudio.casts > 0);
  await phone.waitForTimeout(180);
  assert.equal(await phone.evaluate(() => window.dungeonAudio.casts), 1);
  await phone.waitForFunction(() => window.arena.getState().data.room.players[0].attack <= 0);
  await phone.locator(".is-ultimate").tap();
  await phone.waitForFunction(() => window.arena.getState().data.room.players[0].cd3 > 0);
  await phone.waitForFunction(() => window.arena.getState().data.room.players[0].pose === "chant");
  await shot(phone, "chant", 0);
  await phone.waitForFunction(() => window.arena.getState().data.room.players[0].pose === "skill3");
  await shot(phone, "tempest", 220);
  await phone.setViewportSize({ width: 1024, height: 768 });
  await checkPad(phone);
  await phone.evaluate(() => {
    window.lockAttempts = 0;
    document.querySelector(".battle-look").requestPointerLock = () => {
      window.lockAttempts++;
    };
  });
  await phone.mouse.click(480, 360);
  await phone.touchscreen.tap(480, 360);
  assert.equal(await phone.evaluate(() => window.lockAttempts), 0);
  assert.equal(await phone.locator(".battle-pad kbd").count(), 0);
  await phone.getByLabel("Menu arena").click();
  await phone.getByText(/Gerakkan analog/).waitFor();
  await shot(phone, "sword-tablet-menu");
  await click(phone, "Lanjut bermain");
  await phone.setViewportSize({ width: 844, height: 390 });
  await phone.getByLabel("Menu arena").tap();
  await click(phone, "Keluar pertandingan");
  await phone.getByRole("button", { name: "Main solo" }).waitFor();
  await phone.waitForFunction(() => window.dungeonAudio.loops === 0);
  const friend = await open("p3", "sword");
  await click(phone, "Buat Lobby");
  await click(phone, "Duel");
  await click(phone, "Best of 3");
  await noHeroPicker();
  await click(phone, "Buat Lobby");
  await phone.getByRole("button", { name: "Inferno", exact: true }).waitFor();
  assert.equal(await phone.getByRole("button", { name: "Kostum berikutnya" }).count(), 0);
  await click(friend, "Find Lobby");
  await friend.getByRole("button", { name: /Pemain p0.*Best of 3/ }).click();
  await click(friend, "Siap");
  await click(phone, "Mulai");
  await friend.waitForFunction(() => window.arena.getState().data.room.phase === "play");
  await friend.waitForFunction(() => window.arena.getState().data.room.intro <= 0);
  await friend.keyboard.down("w");
  await friend.waitForTimeout(380);
  await friend.keyboard.up("w");
  await phone.waitForFunction(() => window.arena.getState().data.room.players[1].z > -9);
  await shot(friend, "duel");
  await checkPad(friend);
  assert.deepEqual(await friend.locator(".battle-pad kbd").allTextContents(), [
    "Q",
    "E",
    "X",
    "R / Kanan",
    "F",
    "Spasi",
    "Kiri",
  ]);
  await friend.mouse.move(675, 380);
  await friend.mouse.down({ button: "right" });
  await friend.mouse.move(840, 365, { steps: 5 });
  await friend.mouse.up({ button: "right" });
  await friend.waitForFunction(
    () => Math.abs(window.arena.getState().data.room.players[1].yaw - Math.PI) > 0.3,
  );
  assert.equal(
    await friend.evaluate(() => window.arena.getState().data.room.players[1].guardCD),
    0,
  );
  await friend.mouse.click(675, 380, { button: "right" });
  await friend.waitForFunction(() => window.arena.getState().data.room.players[1].guardCD > 0);
  assert.equal(await friend.evaluate(() => !!document.pointerLockElement), false);
  await friend.mouse.click(675, 380);
  assert.equal(await friend.evaluate(() => !!document.pointerLockElement), false);
  await friend.keyboard.press("f");
  await friend.waitForFunction(
    () => window.arena.getState().locked && !!document.pointerLockElement,
  );
  await friend.keyboard.press("f");
  await friend.waitForFunction(
    () => !window.arena.getState().locked && !document.pointerLockElement,
  );
  assert.equal(await friend.evaluate(() => window.arena.getState().menu), false);
  await friend.keyboard.press("Escape");
  await friend.getByText("Klik kanan / R").waitFor();
  await friend.waitForFunction(() => !document.pointerLockElement);
  await shot(friend, "sword-desktop-menu");
  await click(friend, "Keluar pertandingan");
  await phone.getByText("Kamu menang!").waitFor();
  await click(phone, "Tinggalkan ruang");
  for (const page of [phone, friend]) await page.locator(".cave-go").waitFor();
  // Run both perspectives through the same lava hits, then replay the result snapshot.
  const party = {
    id: "fall",
    game: 1,
    mode: "hunt",
    host: "p0",
    gun: false,
    players: [fighter("p0", "Penjelajah", 0, 0), fighter("p3", "Rekan", 0, 1)],
  };
  start(party);
  party.stage = 1;
  retry(party);
  party.map.trail.phase = "fight";
  party.roundTick = 29;
  const [first, last] = party.players;
  Object.assign(first, { x: 0, z: 0, hp: 1, immune: 0, outfit: 0 });
  Object.assign(last, { x: 1, z: 4, hp: 1, immune: 0, outfit: 1 });
  const updateParty = () =>
    Promise.all(
      [phone, friend].map((page) => page.evaluate((room) => window.arenaMessage({ room }), party)),
    );
  await updateParty();
  await phone.waitForFunction(() => window.dungeonAudio.loops === 2);
  tick(party, new Map());
  assert.equal(first.fellAt, party.roundTick);
  await updateParty();
  await phone.waitForSelector(".battle-pad .is-fire", { state: "detached" });
  assert.equal(await phone.locator(".battle-watch, .battle-hit").count(), 0);
  await shot(phone, "dungeon-fall", 650);
  for (let i = 0; i < 59; i++) tick(party, new Map());
  await updateParty();
  await phone.waitForSelector(".battle-watch");
  await shot(friend, "dungeon-fallen-ally", 1400);
  last.z = 1;
  tick(party, new Map());
  assert.equal(party.winner, 1);
  await updateParty();
  await shot(phone, "dungeon-wipe", 780);
  await updateParty();
  for (const page of [phone, friend]) {
    assert.ok(await page.evaluate(() => window.arena.getState().finale));
    assert.equal(await page.locator(".battle-panel").count(), 0);
  }
  await click(phone, "Lanjut");
  await phone.getByText("Ulang tahap", { exact: true }).waitFor();
  await click(phone, "Detail Rekan");
  await phone.locator(".result-name").getByText("Rekan").waitFor();
  await click(phone, "Hasil tim");
  await phone.waitForFunction(() => window.dungeonAudio.loops === 0);
  party.game++;
  retry(party);
  assert.equal(first.fellAt, undefined);
  await updateParty();
  await phone.waitForSelector(".battle-pad .is-fire");
  await phone.waitForFunction(() => window.dungeonAudio.loops === 2);
  await friend.close();
  // Freeze four server-generated encounters to inspect all assets without replaying a run.
  const m = {
    id: "sample",
    game: 1,
    mode: "hunt",
    host: "p0",
    gun: false,
    access: "solo",
    players: [fighter("p0", "Penjelajah", 0, 0)],
  };
  start(m);
  for (const stage of [0, 1, 2, 3]) {
    m.stage = stage;
    retry(m);
    m.intro = 0;
    await phone.evaluate((room) => window.arena.setState({ data: { room } }), m);
    await shot(phone, "path-" + stage);
    m.bots.forEach((b) => (b.hp = 0));
    tick(m, new Map());
    m.players[0].z = stage === 1 ? 8 : 5;
    tick(m, new Map());
    assert.equal(m.map.trail.phase, "fight");
    m.players[0].kit = stage;
    for (const b of m.bots) b.z += stage > 1 ? 3 : 0;
    const beforeRise = await phone.evaluate(() => window.dungeonAudio);
    while (m.bots.some((b) => b.rise)) {
      await phone.evaluate((room) => window.arenaMessage({ room }), m);
      await phone.waitForTimeout(65);
      tick(m, new Map());
      tick(m, new Map());
    }
    await phone.evaluate((room) => window.arena.setState({ data: { room } }), m);
    await phone.waitForTimeout(800);
    await shot(phone, "stage-" + stage);
    // One continuous rock slide per monster, with attack impacts reserved for combat.
    const afterRise = await phone.evaluate(() => window.dungeonAudio);
    assert.equal(afterRise.slams, beforeRise.slams);
    const rises = afterRise.rises.slice(beforeRise.rises.length).sort();
    const expected = m.bots.map((b) => DT * riseTicks(b.boss)).sort();
    assert.equal(rises.length, expected.length);
    expected.forEach((duration, i) => assert.ok(Math.abs(rises[i] - duration) < 0.01));
    if (stage === 2) {
      // Verify the swish, then a distinct contact sound exactly once across packets.
      m.bots = [m.bots[0]];
      m.bots[0].z = m.players[0].z - 2.6;
      tick(m, new Map([["p0", { ticks: 1, x: 0, z: 0, yaw: 0, pitch: 0, press: { fire: true } }]]));
      await phone.evaluate((room) => window.arena.setState({ data: { room } }), m);
      await phone.waitForFunction(() => window.dungeonAudio.blades.length > 0);
      assert.deepEqual(await phone.evaluate(() => window.dungeonAudio.blades), [0]);
      for (let i = 0; i < 4; i++) tick(m, new Map());
      for (let i = 0; i < 2; i++) {
        await phone.evaluate((room) => window.arena.setState({ data: { room } }), m);
        await phone.waitForTimeout(100);
      }
      assert.deepEqual(await phone.evaluate(() => window.dungeonAudio.blades), [0, 1.28]);
    }
    if (stage === 0 || stage === 2) {
      const monster = m.bots[0];
      m.bots = [monster];
      const pose = stage === 0 ? "claw" : "throw";
      monster.attack = 0;
      monster.turn = stage === 2 ? 1 : 0;
      monster.x = m.players[0].x;
      monster.z = m.players[0].z - (stage === 0 ? 2.8 : 6);
      tick(m, new Map());
      assert.equal(monster.pose, pose);
      assert.equal(monster.marks.length, stage === 2 ? 2 : 0);
      for (let i = 0; i < 40 && monster.wind > 0; i++) tick(m, new Map());
      assert.ok(m.effects.some((e) => e.kind === "slam" && e.actor === monster.id));
      // A repeated packet and a three-rock volley should each sound only once.
      for (let i = 0; i < 2; i++) {
        await phone.evaluate((room) => window.arena.setState({ data: { room } }), m);
        await phone.waitForTimeout(60);
      }
      await shot(phone, "kaldera-" + pose, stage === 0 ? 280 : 130);
      assert.deepEqual(
        await phone.evaluate(() => window.dungeonAudio.impacts),
        stage === 0 ? ["claw"] : ["claw", "throw"],
      );
    }
    if (stage === 3) {
      const previousSlams = await phone.evaluate(() => window.dungeonAudio.slams);
      const boss = m.bots[0];
      m.players[0].z = boss.z + 3;
      // One rumble per ground strike, even with several vents and repeated snapshots.
      for (const [pose, count] of [
        ["slam", 1],
        ["fissure", 2],
        ["spin", 2],
      ]) {
        boss.attack = 0;
        tick(m, new Map());
        assert.equal(boss.pose, pose);
        for (let i = 0; i < 40 && boss.wind > 0; i++) tick(m, new Map());
        assert.ok(m.effects.some((e) => e.kind === "slam"));
        for (let i = 0; i < 2; i++) {
          await phone.evaluate((room) => window.arena.setState({ data: { room } }), m);
          await phone.waitForTimeout(65);
        }
        await shot(phone, "kaldera-" + pose);
        assert.equal(await phone.evaluate(() => window.dungeonAudio.slams), previousSlams + count);
      }
    }
  }
  await phone.setViewportSize({ width: 1024, height: 768 });
  await shot(phone, "tablet");
  let initialGeometries = 0;
  for (let i = 1; i <= 3; i++) {
    await phone.evaluate(() => window.scene(false));
    await phone.waitForTimeout(250);
    await phone.evaluate(() => window.scene(true));
    await shot(phone, "remount-" + i);
    if (i === 1) initialGeometries = await phone.evaluate(() => window.metrics.geometries);
    if (i === 3)
      assert.ok((await phone.evaluate(() => window.metrics.geometries)) <= initialGeometries);
  }
  for (const stage of [3, 4, 5]) {
    if (stage > 3) {
      const prior = await phone.evaluate(() => window.dungeonAudio);
      m.stage = stage;
      m.game++;
      retry(m);
      while (m.bots[0].rise) {
        tick(m, new Map());
        tick(m, new Map());
        await phone.evaluate((room) => window.arenaMessage({ room }), m);
        await phone.waitForTimeout(65);
      }
      await shot(phone, "boss-" + stage);
      const challenge = await phone.evaluate(() => window.dungeonAudio);
      assert.equal(challenge.slams, prior.slams);
      assert.equal(challenge.rises.length, prior.rises.length + 1);
    }
    const boss = m.bots[0];
    Object.assign(m.players[0], { x: boss.x, z: boss.z + 2, hp: 100 });
    Object.assign(boss, { hp: 1, attack: 3, wind: 0, enraged: true });
    tick(m, new Map([["p0", { ticks: 1, x: 0, z: 0, yaw: 0, pitch: 0, press: { fire: true } }]]));
    for (let i = 0; i < 12 && m.phase === "play"; i++) tick(m, new Map());
    assert.equal(m.winner, 0);
    await phone.evaluate((room) => window.arenaMessage({ room }), m);
    assert.ok(await phone.evaluate(() => window.arena.getState().finale));
    await shot(phone, "shatter-" + stage, 320);
    await phone.getByRole("region", { name: "Hasil pribadi" }).waitFor();
    await shot(phone, "won-" + stage, 900);
    await click(phone, "Lanjut");
    await phone.getByText("Main lagi", { exact: true }).waitFor();
    assert.equal(await phone.getByText("Tantang bos").count(), stage < 5 ? 1 : 0);
    assert.equal(await phone.getByRole("button", { name: /^Detail / }).count(), 1);
  }
  // Start on our own hero even when somebody else is MVP. Keep the selected hero on sync.
  m.players = Array.from({ length: 5 }, (_, i) => fighter("p" + i, "Hero " + i, 0, i));
  start(m);
  m.game++;
  m.stage = 4;
  m.players[2].dealt = 987;
  finish(m, 0);
  const results = {
    room: m,
    fights: Array.from({ length: 8 }, (_, i) => ({
      at: Date.now() - i * 90000,
      stage: 4,
      level: 1,
      kit: i % 5,
      ticks: 1400,
      hp: i ? 30 : 0,
      attempt: 8 - i,
    })),
  };
  const syncResults = () => phone.evaluate((d) => window.arenaMessage(d), results);
  await syncResults();
  await phone.locator(".result-name").getByText("Hero 0").waitFor();
  await click(phone, "Lanjut");
  assert.equal(await phone.getByRole("button", { name: /^Detail / }).count(), 5);
  assert.equal(await phone.getByRole("button", { name: /World|Exit/ }).count(), 0);
  await shot(phone, "dungeon-team");
  await click(phone, "Detail Hero 2");
  await syncResults();
  await phone.locator(".result-name").getByText("MVP").waitFor();
  await phone.getByText("987").waitFor();
  await click(phone, "Prestasi");
  await phone.getByText("Diulang 7×").waitFor();
  await shot(phone, "dungeon-history");
  await click(phone, "Lebih lama");
  await phone.waitForFunction(() => document.querySelector(".record-strip").scrollLeft > 0);
  await click(phone, "Tutup prestasi");
  await click(phone, "Hasil tim");
  await phone.close();
  const a = await open("p1", "gun");
  const b = await open("p2", "gun", true);
  await shot(a, "gun-lobby", 1100);
  // The mode, the map and the team size are picked before the room opens.
  await click(a, "Buat Lobby");
  await a.getByRole("button", { name: /^Capture Point/ }).click();
  await a.getByRole("button", { name: /^Markas Cawang/ }).click();
  await click(a, "2 vs 2");
  await shot(a, "gun-create");
  await a.locator(".prep-create .prep-go").click();
  await click(b, "Find Lobby");
  await b.locator(".prep-room", { hasText: "Pemain p1" }).click();
  await click(b, "Kostum");
  for (let outfit = 0; outfit < 5; outfit++) {
    await b.waitForFunction((n) => (window.arena.getState().data.outfit ?? 0) === n, outfit);
    await shot(b, "outfit-" + outfit);
    await click(b, "Kostum berikutnya");
  }
  await click(b, "Kostum sebelumnya");
  await b.waitForFunction(() => window.arena.getState().data.outfit === 4);
  await click(b, "Tutup");
  await b.setViewportSize({ width: 1024, height: 768 });
  await shot(b, "gun-tablet");
  await b.setViewportSize({ width: 844, height: 390 });
  await click(b, "Tim Blue");
  await a.waitForFunction(() => window.arena.getState().data.room.players[1].team === 0);
  for (const page of [a, b]) await page.locator(".prep-tag").nth(1).waitFor();
  await shot(b, "gun-teammates");
  await click(b, "Tim Red");
  await a.waitForFunction(() => window.arena.getState().data.room.players[1].team === 1);
  await click(b, "Siap");
  await a.getByRole("button", { name: "Isi slot Blue" }).click();
  await click(a, "Isi semua slot");
  await a.waitForFunction(() => window.arena.getState().data.room.players.length === 4);
  for (const n of [1, 2]) {
    await a.getByRole("button", { name: "Hapus Bot " + n, exact: true }).click();
  }
  await click(a, "Bot");
  await click(a, "Sulit");
  await click(a, "Tutup");
  await b.waitForFunction(() => window.arena.getState().data.room.level === 2);
  assert.equal(await a.evaluate(() => window.arena.getState().data.room.players[1].outfit), 4);
  await a.evaluate(() => document.activeElement?.blur());
  await a.keyboard.press("Enter");
  await a.keyboard.type("siap?");
  await a.keyboard.press("Enter");
  await b.locator(".prep-said", { hasText: "siap?" }).waitFor();
  await b.getByRole("button", { name: /^Chat/ }).click();
  await b.locator(".arena-chat-lines", { hasText: "siap?" }).waitFor();
  await shot(b, "gun-room-chat");
  await a.evaluate(() => document.activeElement?.blur());
  await a.keyboard.press("Enter");
  assert.ok(await a.getByLabel("Pesan chat").evaluate((v) => v === document.activeElement));
  await click(b, "Tutup");
  await click(a, "Tutup");
  await shot(a, "gun-room");
  await shot(b, "gun-room-phone");
  await click(a, "Mulai");
  await a.waitForSelector(".battle-cross");
  await b.waitForSelector(".battle-pad .is-fire");
  await a.waitForFunction(() => window.arena.getState().data.room.intro <= 0);
  for (const page of [a, b]) {
    await page.locator(".battle-loader").waitFor({ state: "detached", timeout: 20000 });
    assert.ok(await page.evaluate(() => window.metrics.field()), "the map stays after the lobby");
  }
  // Typing in the chat must neither move nor arm the fighter, even with a key still held.
  const chatStart = await a.evaluate(() => window.arena.getState().data.room.players[0].z);
  await a.keyboard.press("Shift+Enter");
  await a.keyboard.type("wasd g");
  await a.waitForTimeout(400);
  assert.ok(
    Math.abs((await a.evaluate(() => window.arena.getState().data.room.players[0].z)) - chatStart) <
      0.1,
    "typing does not walk",
  );
  await a.keyboard.press("Enter");
  await a.locator(".arena-chat-form").waitFor({ state: "detached" });
  await b.locator(".arena-chat", { hasText: "wasd g" }).waitFor();
  await a.keyboard.press("Enter");
  await a.locator(".arena-chat-form").waitFor();
  await a.evaluate(() => document.dispatchEvent(new Event("pointerlockchange")));
  await a.locator(".arena-chat-form").waitFor({ state: "detached" });
  const chatButton = await b.locator(".arena-chat-open").boundingBox();
  assert.ok(chatButton.width >= 44 && chatButton.height >= 44);
  await b.locator(".arena-chat-open").tap();
  // A tap on the channel must keep the field, and with it the keyboard, open.
  await b.locator(".arena-chat-form button").first().tap();
  assert.ok(await b.getByLabel("Pesan chat").evaluate((v) => v === document.activeElement));
  await b.keyboard.type("oke");
  await shot(b, "gun-chat-phone");
  await b.getByLabel("Kirim pesan").tap();
  await a.locator(".arena-chat", { hasText: "oke" }).waitFor();
  await b.locator(".arena-chat-open").tap();
  await b.locator(".arena-chat-open").tap();
  await b.locator(".arena-chat-form").waitFor({ state: "detached" });
  const gunSpawn = await b.evaluate(() => window.arena.getState().data.room.players[0].z);
  await a.keyboard.down("w");
  await a.waitForTimeout(450);
  await a.keyboard.up("w");
  await b.waitForFunction(
    (spawn) => window.arena.getState().data.room.players[0].z < spawn - 1,
    gunSpawn,
  );
  await shot(a, "gun");
  assert.deepEqual(
    await a.evaluate(() => window.arena.getState().data.room.players.map((p) => [p.team, p.yaw])),
    [
      [0, 0],
      [1, Math.PI],
    ],
    "both players face the central zone even if the scene loads late",
  );
  await shot(b, "gun-phone");
  await checkPad(b);
  const touch = await b.context().newCDPSession(b);
  const jet = await b.locator(".is-jump").boundingBox();
  const pad = await b.locator(".battle-stick").boundingBox();
  const fire = await b.locator(".is-fire").boundingBox();
  await b.evaluate(() => {
    const start = AudioBufferSourceNode.prototype.start;
    window.rifleShots = 0;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (Math.abs(this.buffer?.duration - 0.62) < 0.001) window.rifleShots++;
      return start.apply(this, args);
    };
  });
  await b.locator(".is-aim").tap();
  await a.waitForFunction(() => window.arena.getState().data.room.players[1].ads);
  await shot(b, "aim-phone");
  const trigger = { id: 2, x: fire.x + fire.width / 2, y: fire.y + fire.height / 2 };
  const strafe = { id: 1, x: pad.x + pad.width * 0.7, y: pad.y + pad.height / 2 };
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [strafe, trigger],
  });
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [strafe, { ...trigger, x: trigger.x + 35 }],
  });
  await a.waitForFunction(() => {
    const p = window.arena.getState().data.room.players[1];
    return p.fired >= 2 && p.speed > 0 && p.yaw > Math.PI + 0.03;
  });
  await a.waitForFunction(() => window.arena.getState().data.room.players[1].reload > 0);
  await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await shot(b, "reload-phone", 490);
  assert.equal(await b.evaluate(() => window.rifleShots), 30);
  await a.waitForFunction(() => {
    const p = window.arena.getState().data.room.players[1];
    return p.ads && p.ammo[0] === 30 && p.fired === 30;
  });
  await b.locator(".is-aim").tap();
  await a.waitForFunction(() => !window.arena.getState().data.room.players[1].ads);
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [
      { id: 1, x: jet.x + 19, y: jet.y + 17 },
      { id: 2, x: pad.x + pad.width / 2, y: pad.y + 4 },
    ],
  });
  await a.waitForFunction(
    () =>
      window.arena.getState().data.room.players[1].fuel < 97 &&
      window.arena.getState().data.room.players[1].speed > 0,
  );
  await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  // 1 primary, 2 pistol, 3 knife, 4 grenade, 5 smoke.
  for (const [key, slot, hold] of [
    ["3", 0, 3],
    ["4", 0, 1],
    ["5", 0, 2],
    ["1", 0, 0],
    ["2", 1, 0],
  ]) {
    await a.keyboard.press(key);
    await b.waitForFunction(
      ([slot, hold]) => {
        const p = window.arena.getState().data.room.players[0];
        return p.slot === slot && p.hold === hold;
      },
      [slot, hold],
    );
    if (key === "3") await shot(b, "knife-seen");
  }
  await b.setViewportSize({ width: 1024, height: 768 });
  await shot(b, "combat-tablet");
  await checkPad(b);
  const stick = await b.locator(".battle-stick").boundingBox();
  const shoot = await b.locator(".is-fire").boundingBox();
  await b.locator(".is-aim").tap();
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [
      { id: 1, x: stick.x + stick.width / 2, y: stick.y + 6 },
      { id: 2, x: shoot.x + shoot.width / 2, y: shoot.y + shoot.height / 2 },
    ],
  });
  await a.waitForFunction(() => {
    const p = window.arena.getState().data.room.players[1];
    return p.ads && p.fired > 30 && p.speed > 0;
  });
  await touch.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
  await b.locator(".is-reload").tap();
  await a.waitForFunction(() => window.arena.getState().data.room.players[1].reload > 0);
  await b.locator(".is-aim").tap();
  await a.waitForFunction(() => {
    const p = window.arena.getState().data.room.players[1];
    return p.reload <= 0 && !p.ads && p.ammo[0] === 30 && p.speed < 0.1;
  });
  await a.waitForTimeout(350);
  assert.equal(await a.evaluate(() => window.arena.getState().data.room.players[1].ammo[0]), 30);
  await b.close();
  await a.waitForFunction(() => window.arena.getState().data.room.pause > 0);
  await a.getByLabel("Menu arena").click();
  await click(a, "Keluar pertandingan");
  await a.getByText("Buat Lobby", { exact: true }).waitFor();
  // Freeze the three zones, a grenade and a planted bomb to inspect them on a computer and a phone.
  const c = await open("p1", "gun", true);
  for (const mode of ["capture", "bomb"]) {
    const g = {
      id: mode,
      game: 1,
      level: 0,
      mode,
      host: "p1",
      gun: true,
      access: "solo",
      players: [fighter("p1", "Pemain", 0, 0), fighter("p2", "Lawan", 1, 1)],
    };
    start(g);
    g.intro = 0;
    const [zone, middle] = g.points;
    Object.assign(g.players[0], { x: zone.x, y: 0, z: 10, yaw: 0.6, pitch: 0, nadeCD: 4 });
    if (mode === "capture") {
      Object.assign(zone, { team: 0, fill: 100 });
      Object.assign(middle, { fill: -64, on: [0, 1] });
      Object.assign(g.players[1], { x: 0, y: 0, z: 0 });
      g.nades = [{ id: 1, x: zone.x + 1, y: 1.2, z: 1, vx: 0, vy: 0, vz: 0, by: "p2", ttl: 1 }];
      g.effects = [{ id: 9, kind: "boom", actor: "p2", x: zone.x + 2, y: 0.2, z: -4, age: 0 }];
    } else {
      Object.assign(g.players[0], { team: 1, z: 1.5, use: 2 });
      g.bomb = { x: zone.x, y: 0, z: zone.z, ttl: 17 };
    }
    for (const [page, label] of [
      [a, mode],
      [c, mode + "-phone"],
    ]) {
      await page.evaluate((room) => window.arena.setState({ data: { room } }), g);
      await page.waitForSelector(mode === "capture" ? ".battle-zones" : ".battle-use");
      await page.locator(".battle-loader").waitFor({ state: "detached", timeout: 20000 });
      if (mode === "capture")
        assert.match(await page.locator(".battle-hint.blast").innerText(), /\d+ m/);
      await shot(page, label);
    }
    await checkPad(c);
  }
  await c.close();
  await a.evaluate(() => window.arena.setState({ data: { room: null, rooms: [] } }));
  await click(a, "Exit");
  await a.waitForSelector(".battle", { state: "detached" });
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
  await relay.close();
}
