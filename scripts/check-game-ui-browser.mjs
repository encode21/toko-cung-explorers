// Isolated real HUD components, mocked transport; no live account required.
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { mkdir } from "node:fs/promises";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const root = fileURLToPath(new URL("..", import.meta.url));
const qa = root + "/tests/fixtures/hud";
const output = process.env.HUD_QA_OUTPUT || "/tmp/toko-hud-qa/screenshots";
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
      { find: "@/services/aiApi/npc.functions", replacement: qa + "/npc-api.ts" },
      { find: "@tanstack/react-start", replacement: qa + "/server-fn.ts" },
      { find: "@/services/world/client", replacement: qa + "/client.ts" },
      { find: "@/net/useWorldChannel", replacement: qa + "/world-channel.ts" },
      { find: "@/game/core/api.functions", replacement: qa + "/core-api.ts" },
      { find: "@", replacement: root + "/src" },
    ],
    dedupe: ["react", "react-dom", "three"],
  },
  server: { host: "127.0.0.1", port: 4221, strictPort: true, fs: { allow: [root] } },
});
await server.listen();
const browser = await chromium.launch({ headless: true, channel: "chrome" });
const errors = [];
const sizes = [
  [667, 375],
  [740, 360],
  [844, 390],
  [932, 430],
  [1024, 768],
  [1280, 720],
];
const checkPanel = async (page, label) => {
  const panel = page.locator("[data-game-panel]").last();
  await panel.waitFor();
  await panel.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  const bounds = await panel.boundingBox();
  const viewport = page.viewportSize();
  assert(
    bounds.x >= -1 &&
      bounds.y >= -1 &&
      bounds.x + bounds.width <= viewport.width + 1 &&
      bounds.y + bounds.height <= viewport.height + 1,
    `${label}: panel overflow ${JSON.stringify(bounds)}`,
  );
  const close = panel.locator("[data-game-close]:visible, .appearance-back").first();
  await panel.locator(":scope > .game-scroll").evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  const cb = await close.boundingBox();
  assert(
    cb.y >= bounds.y && cb.y + cb.height <= bounds.y + bounds.height + 1,
    `${label}: close outside panel`,
  );
  assert.equal(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth > innerWidth ||
        document.documentElement.scrollHeight > innerHeight,
    ),
    false,
    `${label}: page scroll`,
  );
  assert.equal(
    await panel.evaluate((el) => el.scrollWidth > el.clientWidth + 2),
    false,
    `${label}: horizontal panel overflow`,
  );
  return panel;
};
const closePanel = async (page) => {
  await page.locator("[data-game-panel]").last().locator("[data-game-close]").click();
};
const phoneApps = [
  "Warungku, warung simulasi",
  "Toko Grosir: belanja grosir online, diantar truk",
  "Ojek, narik penumpang",
  "Usaha: warung, warteg, kos, ojek",
  "CNG Bank: saldo Kas, mutasi, bayar sewa",
  "Chat: Koko Cung & pelanggan",
  "Bareng, teman, klub mobil, festival dan duel",
  "Kalender dunia: tanggal, hujan, jatuh tempo utang",
  "Notes: catatan utang & pengeluaran",
  "Garasi, panggil atau parkir kendaraanmu",
  "Paspor Petualangan",
  "Mandalika Racing",
  "Misi Harian",
  "Kerja Sambilan",
  "Peta",
  "Inventory",
  "Kamera selfie dan belakang",
  "CungGram: update status & upload klip",
  "Toko",
  "Pakaian",
  "Login Harian",
  "Jelajah",
  "Arsip rahasia",
  "Panduan kontrol",
];
const checkPhoneLayout = async (page, label) => {
  const panel = await checkPanel(page, label);
  const phone = panel.locator("[data-phone-panel]");
  const bounds = await panel.boundingBox();
  const viewport = page.viewportSize();
  const rightInset = viewport.width - bounds.x - bounds.width;
  assert(bounds.x > rightInset + 20, `${label}: the phone is anchored on the right`);
  const grid = phone.locator(".phone-app-grid");
  assert.equal(await grid.getByRole("button").count(), phoneApps.length);
  for (const name of phoneApps) {
    assert.equal(await grid.getByRole("button", { name, exact: true }).count(), 1);
  }
  assert.equal(await grid.getByRole("button", { name: "Atur volume musik & efek" }).count(), 0);
  assert.equal(await phone.locator("[data-phone-audio]").count(), 0);
  assert.equal(
    await grid.evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(/\s+/).length),
    3,
    `${label}: the phone keeps a three-column app grid`,
  );
  await phone
    .locator("[data-phone-status]")
    .getByRole("button", { name: "Notifikasi", exact: true })
    .waitFor();
  assert.match(
    await phone.locator("time.phone-clock").getAttribute("aria-label"),
    /^Waktu dunia \d{2}:\d{2}$/,
  );
  const footer = phone.locator(".phone-footer");
  assert.equal(await footer.getByRole("button").count(), 4);
  assert.deepEqual(await footer.getByRole("button").allTextContents(), [
    "Home",
    "Aktivitas",
    "Infoku",
    "Pengaturan",
  ]);
  for (const name of ["Home, kembali ke dunia", "Aktivitas dunia", "Infoku", "Buka pengaturan"]) {
    assert.equal(await footer.getByRole("button", { name, exact: true }).isVisible(), true);
  }
  const phoneBounds = await phone.boundingBox();
  const before = await footer.boundingBox();
  assert(
    before.x >= phoneBounds.x &&
      before.y >= phoneBounds.y &&
      before.x + before.width <= phoneBounds.x + phoneBounds.width + 1 &&
      before.y + before.height <= phoneBounds.y + phoneBounds.height + 1,
    `${label}: the footer stays inside the phone`,
  );
  const scrolled = await phone.locator(".phone-content").evaluate(async (el) => {
    el.scrollTop = el.scrollHeight;
    await new Promise(requestAnimationFrame);
    return { top: el.scrollTop, overflowing: el.scrollHeight > el.clientHeight };
  });
  if (scrolled.overflowing) assert(scrolled.top > 0, `${label}: the app content can scroll`);
  const after = await footer.boundingBox();
  for (const edge of ["x", "y", "width", "height"]) {
    assert(
      Math.abs(before[edge] - after[edge]) <= 1,
      `${label}: scrolling preserves footer ${edge}`,
    );
  }
  await phone.locator(".phone-content").evaluate((el) => {
    el.scrollTop = 0;
  });
};
const checkPhoneShortcuts = async (page, label) => {
  const launch = page.locator('[data-side-action="phone"]');
  const checkRoute = async (button, sheet) => {
    await launch.click();
    await page.locator("[data-phone-panel]").locator(button).click();
    await page.waitForFunction((sheet) => window.hud.getState().sheet === sheet, sheet);
    await page.locator("[data-phone-panel]").waitFor({ state: "hidden" });
    const panel = await checkPanel(page, `${label} ${sheet} route`);
    if (sheet === "feed") {
      await panel
        .getByRole("tab", { name: button.includes("footer") ? "Aktivitas" : "Kotak Masuk" })
        .waitFor();
      const bounds = await panel.boundingBox();
      const world = await page.locator(".world-viewport").boundingBox();
      assert(Math.abs(bounds.x + bounds.width / 2 - world.x - world.width / 2) < 2);
      assert.equal(await panel.locator(".phone-app-screen").count(), 0);
    }
    await closePanel(page);
    if (sheet === "feed") await closePanel(page);
  };
  for (const [name, sheet] of [
    ["Aktivitas dunia", "feed"],
    ["Infoku", "profile"],
    ["Buka pengaturan", "settings"],
  ]) {
    await checkRoute(`.phone-footer button[aria-label="${name}"]`, sheet);
  }
  await checkRoute("button.phone-notification", "feed");
  for (const method of ["home", "escape", "backdrop", "close"]) {
    await launch.click();
    await page.locator("[data-phone-panel]").waitFor();
    if (method === "home")
      await page.getByRole("button", { name: "Home, kembali ke dunia", exact: true }).click();
    else if (method === "escape") await page.keyboard.press("Escape");
    else if (method === "backdrop") await page.mouse.click(4, page.viewportSize().height / 2);
    else await closePanel(page);
    await page.locator("[data-phone-panel]").waitFor({ state: "hidden" });
    assert.equal(await page.evaluate(() => window.hud.getState().sheet), null);
    await page.waitForFunction(() => document.activeElement?.matches('[data-side-action="phone"]'));
  }
};
const checkSettingsLayout = async (page, label) => {
  const panel = await checkPanel(page, label);
  assert.equal(await panel.getAttribute("aria-modal"), "true");
  await panel.getByRole("heading", { name: "Pengaturan Game", exact: true }).waitFor();
  assert.equal(await page.locator(".game-settings-modal").count(), 1);
  const layout = panel.locator("[data-game-settings]");
  const viewport = page.viewportSize();
  assert.equal(
    await layout.evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(/\s+/).length),
    viewport.width >= 760 || (viewport.width >= 600 && viewport.width > viewport.height) ? 2 : 1,
    `${label}: settings columns adapt to the viewport`,
  );
  const audio = layout.locator("[data-settings-audio]");
  for (const name of ["Semua suara", "BGM", "Efek suara"]) {
    assert.equal(await audio.getByRole("switch", { name, exact: true }).isVisible(), true);
  }
  assert.equal(
    await audio.getByRole("slider", { name: "Volume utama", exact: true }).isVisible(),
    true,
  );
  const advancedVolumes = ["Musik (BGM)", "Efek (SFX)", "Suasana dunia", "Kendaraan"];
  for (const name of advancedVolumes) {
    assert.equal(await audio.getByLabel(name, { exact: true }).isVisible(), false);
  }
  const graphics = layout.getByRole("group", { name: "Kualitas grafis", exact: true });
  for (const name of ["Otomatis", "Rendah", "Sedang", "Tinggi"]) {
    assert.match(
      await graphics.getByRole("button", { name, exact: true }).getAttribute("aria-pressed"),
      /^(true|false)$/,
    );
  }
  await audio.locator("summary").filter({ hasText: "Volume lanjutan" }).click();
  for (const name of advancedVolumes) {
    assert.equal(await audio.getByRole("slider", { name, exact: true }).isVisible(), true);
  }
  await checkPanel(page, `${label} expanded audio`);
  await audio.locator("summary").filter({ hasText: "Volume lanjutan" }).click();
};
const checkSettingsAudio = async (page, label) => {
  const audio = page.locator("[data-settings-audio]");
  const graphics = page.getByRole("group", { name: "Kualitas grafis", exact: true });
  const originalGraphics = await graphics.locator('[aria-pressed="true"]').innerText();
  const allSounds = audio.getByRole("switch", { name: "Semua suara", exact: true });
  const originalEnabled = await allSounds.getAttribute("aria-checked");
  const volumes = [
    ["Volume utama", 37],
    ["Musik (BGM)", 46],
    ["Efek (SFX)", 58],
    ["Suasana dunia", 24],
    ["Kendaraan", 31],
  ];
  const originalVolumes = [];
  const setVolume = async (name, value) => {
    await audio.getByLabel(name, { exact: true }).evaluate((input, value) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(
        input,
        String(value),
      );
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }, value);
  };
  await audio.locator("summary").filter({ hasText: "Volume lanjutan" }).click();
  for (const [name, value] of volumes) {
    originalVolumes.push([name, await audio.getByLabel(name, { exact: true }).inputValue()]);
    await setVolume(name, value);
  }
  for (const [name, slider, value] of [
    ["BGM", "Musik (BGM)", 46],
    ["Efek suara", "Efek (SFX)", 58],
  ]) {
    const toggle = audio.getByRole("switch", { name, exact: true });
    await setVolume(slider, 0);
    assert.equal(await toggle.getAttribute("aria-checked"), "false");
    await toggle.click();
    assert.equal(
      await audio.getByLabel(slider, { exact: true }).inputValue(),
      String(value),
      `${label}: ${name} restores the last positive slider volume`,
    );
    await toggle.click();
    assert.equal(await toggle.getAttribute("aria-checked"), "false");
    assert.equal(await audio.getByLabel(slider, { exact: true }).inputValue(), "0");
    await toggle.click();
    assert.equal(await toggle.getAttribute("aria-checked"), "true");
    assert.equal(await audio.getByLabel(slider, { exact: true }).inputValue(), String(value));
  }
  if ((await allSounds.getAttribute("aria-checked")) === "true") await allSounds.click();
  assert.equal(await allSounds.getAttribute("aria-checked"), "false");
  await graphics.getByRole("button", { name: "Rendah", exact: true }).click();
  const persisted = await page.evaluate(() => {
    const audio = JSON.parse(localStorage.getItem("tokocung-world-audio-v1"));
    return {
      master: audio.master,
      ambience: audio.ambience,
      vehicle: audio.vehicle,
      muted: audio.muted,
      bgm: Number(localStorage.getItem("tokocung-explorers-bgm-volume")),
      sfx: Number(localStorage.getItem("tokocung-explorers-sfx-volume")),
      graphics: JSON.parse(localStorage.getItem("toko-cung-game-settings")).state.graphics,
    };
  });
  assert.deepEqual(
    persisted,
    {
      master: 0.37,
      ambience: 0.24,
      vehicle: 0.31,
      muted: true,
      bgm: 0.46,
      sfx: 0.58,
      graphics: "LOW",
    },
    `${label}: controls use the persisted audio and graphics settings`,
  );
  await closePanel(page);
  await page.locator('[data-side-action="phone"]').click();
  await page
    .locator(".phone-footer")
    .getByRole("button", { name: "Buka pengaturan", exact: true })
    .click();
  await checkPanel(page, `${label} reopened settings`);
  assert.equal(await allSounds.getAttribute("aria-checked"), "false");
  for (const name of ["BGM", "Efek suara"]) {
    assert.equal(
      await audio.getByRole("switch", { name, exact: true }).getAttribute("aria-checked"),
      "true",
    );
  }
  assert.equal(
    await graphics
      .getByRole("button", { name: "Rendah", exact: true })
      .getAttribute("aria-pressed"),
    "true",
  );
  for (const [name, value] of volumes) {
    assert.equal(
      await audio.getByLabel(name, { exact: true }).inputValue(),
      String(value),
      `${label}: ${name} persists after reopening`,
    );
  }
  for (const [name, value] of originalVolumes) await setVolume(name, value);
  if ((await allSounds.getAttribute("aria-checked")) !== originalEnabled) await allSounds.click();
  assert.equal(await allSounds.getAttribute("aria-checked"), originalEnabled);
  await graphics.getByRole("button", { name: originalGraphics, exact: true }).click();
};
const rectanglesOverlap = (a, b) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const checkIdleControlPlacement = async (page, label) => {
  const joystick = await page.locator("[data-mobile-joystick] .mmo-joystick-ring").boundingBox();
  const jump = await page.locator("[data-mobile-jump]").boundingBox();
  const chat = await page.locator("[data-chat-dock]").boundingBox();
  const quest = await page.locator('[data-side-action="daily-missions"]').boundingBox();
  const phone = await page.locator('[data-side-action="phone"]').boundingBox();
  const viewport = page.viewportSize();
  assert(
    Math.abs(joystick.y + joystick.height / 2 - jump.y - jump.height / 2) <= 1,
    `${label}: idle joystick and jump share the same vertical centre`,
  );
  for (const [name, bounds] of [
    ["joystick", joystick],
    ["jump", jump],
  ]) {
    assert(
      bounds.x >= 0 &&
        bounds.y >= 0 &&
        bounds.x + bounds.width <= viewport.width &&
        bounds.y + bounds.height <= viewport.height,
      `${label}: ${name} remains inside the viewport`,
    );
    assert(!rectanglesOverlap(bounds, chat), `${label}: ${name} does not overlap the chat capsule`);
  }
  assert(
    !rectanglesOverlap(joystick, quest),
    `${label}: idle joystick does not overlap the Quest shortcut`,
  );
  assert(!rectanglesOverlap(jump, phone), `${label}: jump does not overlap the Handphone shortcut`);
};
const checkSideMenus = async (page, label) => {
  const dock = page.locator("[data-world-dock]");
  const modern = await page.locator(".mmo-hud[data-modern]").count();
  const viewport = page.viewportSize();
  const bounds = [];
  const trackers = await page.locator("[data-hud-trackers] > [data-hud-control]:visible").all();
  for (const [side, actions] of [
    ["left", ["daily-missions", "beginner-guide", "kulakan-book"]],
    ["right", modern ? ["phone", "map", "inventory"] : ["phone", "inventory"]],
  ]) {
    const menu = dock.locator(`nav[data-side-menu="${side}"]`);
    assert.equal(await menu.locator("[data-side-action]").count(), actions.length);
    for (const action of actions) {
      const button = menu.locator(`[data-side-action="${action}"]`);
      const rect = await button.boundingBox();
      assert(rect, `${label}: ${action} is visible`);
      assert(rect.width >= 44 && rect.height >= 44, `${label}: ${action} has a 44px touch target`);
      assert(
        rect.x >= -1 &&
          rect.y >= -1 &&
          rect.x + rect.width <= viewport.width + 1 &&
          rect.y + rect.height <= viewport.height + 1,
        `${label}: ${action} fits the viewport`,
      );
      assert(
        side === "left" ? rect.x < viewport.width / 2 : rect.x > viewport.width / 2,
        `${label}: ${action} is on the ${side} side`,
      );
      for (const tracker of trackers) {
        const other = await tracker.boundingBox();
        assert(
          rect.x + rect.width <= other.x + 1 ||
            other.x + other.width <= rect.x + 1 ||
            rect.y + rect.height <= other.y + 1 ||
            other.y + other.height <= rect.y + 1,
          `${label}: ${action} stays clear of the quest/mission tracker`,
        );
      }
      bounds.push({ action, ...rect });
    }
  }
  for (let index = 0; index < bounds.length; index++) {
    const rect = bounds[index];
    for (const other of bounds.slice(index + 1)) {
      assert(
        rect.x + rect.width <= other.x + 1 ||
          other.x + other.width <= rect.x + 1 ||
          rect.y + rect.height <= other.y + 1 ||
          other.y + other.height <= rect.y + 1,
        `${label}: ${rect.action} and ${other.action} do not overlap`,
      );
    }
  }
};
const checkChatDock = async (page, label) => {
  const dock = page.locator("[data-chat-dock]");
  const bounds = await dock.boundingBox();
  const viewport = page.viewportSize();
  assert(
    Math.abs(bounds.x + bounds.width / 2 - viewport.width / 2) <= 2,
    `${label}: the chat capsule is horizontally centred`,
  );
  assert(
    bounds.x >= 0 &&
      bounds.y > viewport.height / 2 &&
      bounds.x + bounds.width <= viewport.width &&
      bounds.y + bounds.height <= viewport.height + 1,
    `${label}: chat sits inside the bottom of the viewport`,
  );
  const touch = await page.evaluate(() => matchMedia("(pointer: coarse)").matches);
  if (!touch) assert(bounds.width <= 345, `${label}: idle desktop chat stays compact`);
  const input = await dock.locator("[data-chat-input]").boundingBox();
  const capsule = await dock.getByRole("form", { name: "Chat dunia" }).boundingBox();
  const quick = await dock.locator("[data-chat-quick-toggle]").boundingBox();
  const emote = await dock.locator("[data-chat-emote-toggle]").boundingBox();
  assert(
    quick.x + quick.width <= input.x + 1 && input.x + input.width <= emote.x + 1,
    `${label}: quick chat is left of the input and emotes are on the right`,
  );
  assert(
    input.height >= 24 &&
      [quick, emote].every(({ height }) => height >= 32 && height <= 34) &&
      (touch
        ? capsule.height >= 40 && capsule.width >= Math.min(320, viewport.width * 0.32)
        : capsule.height === 32),
    `${label}: larger touch composer with compact side controls`,
  );
  for (const kind of ["quick", "emote"]) {
    const toggle = dock.locator(`[data-chat-${kind}-toggle]`);
    await toggle.click();
    const tray = dock.locator(`[data-chat-tray="${kind}"]`);
    const trayBounds = await tray.boundingBox();
    assert(
      trayBounds.x >= 0 &&
        trayBounds.y >= 0 &&
        trayBounds.x + trayBounds.width <= viewport.width &&
        trayBounds.y + trayBounds.height <= viewport.height,
      `${label}: ${kind} options fit the viewport`,
    );
    assert.equal(await toggle.getAttribute("aria-expanded"), "true");
    assert.equal(await toggle.getAttribute("aria-controls"), await tray.getAttribute("id"));
    await page.waitForFunction(
      (kind) =>
        document.activeElement ===
        document.querySelector(`[data-chat-tray="${kind}"] .mmo-chat-options button`),
      kind,
    );
    await page.keyboard.press("Escape");
    await tray.waitFor({ state: "hidden" });
    assert.equal(await toggle.evaluate((element) => document.activeElement === element), true);
  }
};
const checkInlineChat = async (page, label) => {
  const previous = await page.evaluate(() => {
    const net = window.net.getState();
    const hud = window.hud.getState();
    return {
      net: {
        chat: structuredClone(net.chat),
        unread: net.unread,
        chatOpen: net.chatOpen,
        connected: net.connected,
      },
      hud: {
        chatDraft: hud.chatDraft,
        sheet: hud.sheet,
        events: structuredClone(hud.events),
        unseen: hud.unseen,
      },
      toast: window.game.getState().toast,
      transport: ["chatSendStatus", "chatSendDelay", "chatSendCalls"].map((key) => ({
        key,
        present: Object.hasOwn(window, key),
        value: structuredClone(window[key]),
      })),
    };
  });
  try {
    await page.evaluate(() => {
      window.chatSendStatus = "ok";
      window.chatSendDelay = 0;
      window.chatSendCalls = [];
    });
    const dock = page.locator("[data-chat-dock]");
    const input = dock.locator("[data-chat-input]");
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press("m");
    const map = page.locator(".game-map-sheet");
    await map.waitFor();
    await page.keyboard.press("Escape");
    await map.waitFor({ state: "hidden" });
    await input.waitFor();
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.activeElement?.matches("[data-chat-input]"));
    await page.keyboard.type("mancing");
    assert.equal(await input.inputValue(), "mancing");
    assert.equal(await map.count(), 0);
    await page.keyboard.press("Escape");
    await page.keyboard.down("Enter");
    await page.keyboard.down("Enter");
    await page.keyboard.up("Enter");
    assert.equal(await input.inputValue(), "mancing");
    assert.equal(await page.evaluate(() => window.chatSendCalls.length), 0);
    const countBefore = await page.evaluate(() => window.net.getState().chat.length);
    await input.fill("   ");
    await input.press("Enter");
    assert.equal(await page.evaluate(() => window.net.getState().chat.length), countBefore);
    assert.equal(
      await page.locator(".game-chat-sheet").count(),
      0,
      "inline typing stays in the world",
    );
    assert.equal(await input.getAttribute("maxlength"), "200");
    await input.fill("Draft saat jaringan gagal");
    await page.evaluate(() => {
      window.chatSendStatus = "error";
    });
    await input.press("Enter");
    await page.getByText("Pesan belum terkirim. Coba lagi.", { exact: true }).waitFor();
    assert.equal(await input.inputValue(), "Draft saat jaringan gagal");
    assert.equal(
      await page.evaluate(() => window.net.getState().chat.length),
      countBefore,
      `${label}: failed transport neither clears the draft nor appends a local message`,
    );
    await page.evaluate(() => {
      window.chatSendStatus = "ok";
      window.net.setState({ connected: false });
    });
    await input.press("Enter");
    await page
      .getByText("Chat belum tersambung. Coba lagi setelah terhubung.", { exact: true })
      .waitFor();
    assert.equal(await input.inputValue(), "Draft saat jaringan gagal");
    assert.equal(await page.evaluate(() => window.net.getState().chat.length), countBefore);
    await page.evaluate(() => window.net.setState({ connected: true }));
    await input.press("Enter");
    await page.waitForFunction(
      () =>
        document.querySelector("[data-chat-input]")?.value === "" &&
        window.net.getState().chat.at(-1)?.text === "Draft saat jaringan gagal",
    );
    await dock.locator("[data-chat-quick-toggle]").click();
    const quick = page.locator('[data-chat-tray="quick"]');
    await quick.waitFor();
    assert.equal(
      await dock.locator("[data-chat-quick-toggle]").getAttribute("aria-expanded"),
      "true",
    );
    await quick.getByRole("button", { name: "Halo!", exact: true }).click();
    await page.waitForFunction(() => window.net.getState().chat.at(-1)?.text === "Halo!");
    if (await quick.isVisible()) await dock.locator("[data-chat-quick-toggle]").click();
    const emotes = page.locator('[data-chat-tray="emote"]');
    await dock.locator("[data-chat-emote-toggle]").click();
    await emotes.waitFor();
    assert.equal(
      await emotes.getByRole("button", { name: /^(Duduk|Tiduran|Marah|Ketawa)$/ }).count(),
      4,
      `${label}: the emote tray offers the four requested poses`,
    );
    assert.equal(
      await emotes.getByRole("button", { name: "Berhenti pose", exact: true }).count(),
      0,
      `${label}: the emote tray has no stop button`,
    );
    for (const [name, id] of [
      ["Duduk", "sit"],
      ["Tiduran", "lie"],
      ["Marah", "angry"],
      ["Ketawa", "laugh"],
    ]) {
      if (!(await emotes.isVisible())) await dock.locator("[data-chat-emote-toggle]").click();
      const pose = emotes.getByRole("button", { name, exact: true });
      assert.equal((await pose.innerText()).trim(), "", `${name}: the pose is shown as an icon`);
      await pose.click();
      await page.waitForFunction((id) => window.getActiveChatEmote() === id, id);
    }
    if (!(await emotes.isVisible())) await dock.locator("[data-chat-emote-toggle]").click();
    await page.keyboard.press("Escape");
    await emotes.waitFor({ state: "hidden" });
    await page.waitForFunction(() => window.getActiveChatEmote() === null, undefined, {
      timeout: 5000,
    });
    await input.fill("Draft lintas panel");
    assert.equal(await dock.getAttribute("data-typing"), "true");
    await page.locator('[data-side-action="phone"]').click();
    await page.locator(".game-phone-sheet").waitFor();
    await closePanel(page);
    await input.waitFor();
    assert.equal(
      await input.inputValue(),
      "Draft lintas panel",
      "other panels preserve chat drafts",
    );
    await page.evaluate(() => window.hud.getState().setSheet("chat"));
    const drawerInput = page
      .locator(".game-chat-sheet")
      .getByRole("textbox", { name: "Pesan chat" });
    await drawerInput.waitFor();
    assert.equal(await drawerInput.inputValue(), "Draft lintas panel");
    await closePanel(page);
    await input.waitFor();
    assert.equal(
      await input.inputValue(),
      "Draft lintas panel",
      "drawer and capsule share the draft",
    );
    await page.waitForFunction(() => document.activeElement?.matches("[data-chat-quick-toggle]"));
    await input.fill("");
    await input.press("Escape");
    assert.equal(await dock.getAttribute("data-typing"), "false");
    await page.screenshot({ path: `${output}/${label}-inline-chat.png` });
  } finally {
    await page.evaluate((previous) => {
      document.querySelector("[data-chat-input]")?.blur();
      window.hud.setState({ sheet: previous.hud.sheet, chatDraft: previous.hud.chatDraft });
      window.net.setState(previous.net);
      for (const { key, present, value } of previous.transport) {
        if (present) window[key] = value;
        else delete window[key];
      }
    }, previous);
    // Let panel-close and chat-feed effects settle before restoring their counters/history.
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
    await page.evaluate((previous) => {
      window.net.setState({ unread: previous.net.unread, chatOpen: previous.net.chatOpen });
      window.hud.setState({ events: previous.hud.events, unseen: previous.hud.unseen });
      window.game.setState({ toast: previous.toast });
    }, previous);
  }
};
const checkMapCanvas = async (page, label) => {
  await page.waitForFunction(() => {
    const stage = document.querySelector(".game-map-stage");
    const canvas = stage?.querySelector('canvas[aria-label="Peta Toko Cung"]');
    if (!canvas) return false;
    const bounds = stage.getBoundingClientRect();
    const drawn = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    return (
      Math.abs(bounds.x - drawn.x) <= 2 &&
      Math.abs(bounds.y - drawn.y) <= 2 &&
      Math.abs(bounds.width - drawn.width) <= 2 &&
      Math.abs(bounds.height - drawn.height) <= 2 &&
      Math.abs(canvas.width - drawn.width * dpr) <= 2 &&
      Math.abs(canvas.height - drawn.height * dpr) <= 2
    );
  });
  const stage = await page.locator(".game-map-stage").boundingBox();
  const viewport = page.viewportSize();
  assert(
    stage.width > 0 &&
      stage.height > 0 &&
      stage.x >= -1 &&
      stage.y >= -1 &&
      stage.x + stage.width <= viewport.width + 1 &&
      stage.y + stage.height <= viewport.height + 1,
    `${label}: map canvas fits its available stage without overflow`,
  );
  return stage;
};
const checkFullscreenMap = async (page, label) => {
  const map = page.locator(".game-map-sheet");
  const bounds = await map.boundingBox();
  const viewport = page.viewportSize();
  assert(
    Math.abs(bounds.x) <= 1 &&
      Math.abs(bounds.y) <= 1 &&
      Math.abs(bounds.width - viewport.width) <= 2 &&
      Math.abs(bounds.height - viewport.height) <= 2,
    `${label}: map fills the entire game viewport`,
  );
  assert.equal(await map.getAttribute("aria-modal"), "true");
  assert.equal(await page.locator(".game-modal-backdrop").count(), 1);
  assert.equal(await map.locator(".game-world-map").count(), 1);
  const toggle = map.getByRole("button", { name: "Buka legenda peta", exact: true });
  assert.equal(await toggle.getAttribute("aria-expanded"), "false");
  assert.equal(await map.locator(".game-map-drawer").isVisible(), false);
  assert.equal(
    await toggle.evaluate((el) => {
      const drawer = document.getElementById(el.getAttribute("aria-controls"));
      return drawer?.classList.contains("game-map-drawer") && drawer.hidden;
    }),
    true,
    `${label}: legend toggle controls its collapsed drawer`,
  );
  return checkMapCanvas(page, label);
};
// Run these cases in fresh contexts so a chosen pet or vehicle never leaks into other HUD checks.
async function checkChatCollections(width, height, touch) {
  const context = await browser.newContext({
    viewport: { width, height },
    hasTouch: touch,
    isMobile: touch,
  });
  try {
    const page = await context.newPage();
    const label = `${width}x${height}`;
    page.on("pageerror", (error) => errors.push(error.message));
    await page.route("**/*", (route) =>
      new URL(route.request().url()).hostname === "127.0.0.1" ? route.continue() : route.abort(),
    );
    await page.goto("http://127.0.0.1:4221/");
    const dock = page.locator("[data-chat-dock]");
    await dock.waitFor();
    await page.evaluate(
      async (src) => {
        const { useTravelScene } = await import(src + "/ui/hud/travel-loader.ts");
        const { kinds } = await import(src + "/game/pets/model.ts");
        const { loadPets, usePets } = await import(src + "/game/pets/store.ts");
        const { useGarasi } = await import(src + "/game/garasi/store.ts");
        const { SHOWROOM_EXHIBITS } = await import(src + "/game/showroom/models.ts");
        const city = { key: "0/city", art: "kota", title: "Kota", revision: 0 };
        useTravelScene.setState({ mounted: city, target: city, ready: true });
        window.game.setState({ inside: false, nearby: null, playerPos: [10, 0.83, 12] });
        window.channels.setState({ lease: { channel: "CHANNEL-01" } });
        window.dockCalls = [];
        window.dockTransport = (op, { action, kind, summonVehicle, summonAt }) => {
          const owned = window.dockOwned;
          if (op === "mobility") {
            if (action === "vehicle-summon")
              window.dockCalls.push([action, summonVehicle, summonAt]);
            return { serverTime: Date.now(), vehicles: [], carries: [] };
          }
          if (op === "garasi") {
            const car = SHOWROOM_EXHIBITS.filter((v) => v.kind === "car");
            const showroom = SHOWROOM_EXHIBITS.filter((v) => v.kind === "showroom");
            const entries = [...car, ...showroom].filter((v) => owned && v.id !== "bima");
            return {
              catalog: { car, showroom, paint: [] },
              garasi: { owned: entries.map((v) => ({ kind: v.kind, itemId: v.id })) },
            };
          }
          if (action === "select") window.dockCalls.push([action, kind]);
          const catalog = Object.fromEntries(
            kinds.map((name) => [
              name,
              {
                name: name.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase()),
                owned: owned && name !== "husky",
                bond: 435,
                egg: false,
              },
            ]),
          );
          return {
            enabled: true,
            catalog,
            adopted: owned,
            kind: kind ?? "oyen",
            name: catalog[kind ?? "oyen"].name,
            levels: [],
            bond: 435,
            egg: false,
          };
        };
        window.setCollection = async (owned) => {
          window.dockOwned = owned;
          useGarasi.setState({ data: null });
          usePets.setState({ out: false });
          await loadPets();
        };
        await window.setCollection(false);
      },
      "/@fs" + root + "src",
    );
    await checkChatDock(page, label);
    await page.screenshot({ path: `${output}/${label}-dock-idle.png` });
    if (touch) {
      const area = await page.locator("[data-mobile-move-zone]").boundingBox();
      const finger = { x: area.x + area.width * 0.4, y: area.y + area.height / 2 };
      const session = await context.newCDPSession(page);
      await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [finger] });
      await session.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x: finger.x + 25, y: finger.y - 18 }],
      });
      const stick = page.locator('[data-mobile-joystick][data-moving="true"] .mmo-joystick-disc');
      await stick.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
      assert(
        !rectanglesOverlap(await stick.boundingBox(), await dock.boundingBox()),
        label + ": moving analog clears chat",
      );
      await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await session.detach();
    }
    const trigger = (el) => (touch ? el.tap() : el.click());
    const toggle = (name) => dock.locator(`[data-chat-${name}-toggle]`);
    const tray = (name) => dock.locator(`[data-chat-tray="${name}"]`);
    for (const [name, message] of [
      ["pets", "Belum punya pet."],
      ["garage", "Garasi kosong."],
    ]) {
      await trigger(toggle(name));
      await tray(name).getByRole("status").filter({ hasText: message }).waitFor();
      await page.keyboard.press("Escape");
      await tray(name).waitFor({ state: "hidden" });
    }
    await page.evaluate(() => window.setCollection(true));
    const actions = [
      ["pets", "pet-kind", "naga_merah", "husky", ["select", "naga_merah"]],
      ["garage", "vehicle-id", "cung-rx7", "bima", ["vehicle-summon", "cung-rx7", "here"]],
    ];
    for (const [name, attr, chosen, unowned, expected] of actions) {
      await trigger(toggle(name));
      const rail = tray(name).locator(".mmo-chat-options");
      const item = rail.locator(`[data-${attr}="${chosen}"]`);
      await item.waitFor({ state: "attached" });
      assert.equal(await rail.locator(`[data-${attr}="${unowned}"]`).count(), 0);
      assert.equal(await toggle(name).getAttribute("aria-expanded"), "true");
      await tray(name).evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
      await page.screenshot({ path: `${output}/${label}-dock-${name}.png` });
      const { x, y, width: w, height: h } = await rail.boundingBox();
      const trayBounds = await tray(name).boundingBox();
      assert(w >= trayBounds.width - 10, label + ": choices use the full tray");
      assert(x >= 0 && x + w <= width && y >= 0 && y + h <= height);
      assert(
        await rail.evaluate((el) => {
          const edge = el.getBoundingClientRect().right;
          return Array.from(el.querySelectorAll("button")).every((card) => {
            const { left, right } = card.getBoundingClientRect();
            return right <= edge + 1 || left >= edge - 1;
          });
        }),
        label + ": " + name + " opens with complete cards",
      );
      if (touch) {
        const session = await context.newCDPSession(page);
        for (const fraction of [0.85, 0.65, 0.45, 0.25]) {
          await session.send("Input.dispatchTouchEvent", {
            type: fraction === 0.85 ? "touchStart" : "touchMove",
            touchPoints: [{ x: x + fraction * w, y: y + h / 2 }],
          });
        }
        await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        await session.detach();
      } else {
        await page.mouse.move(x + w * 0.7, y + h / 2);
        await page.mouse.down();
        await page.mouse.move(x + w * 0.4, y + h / 2, { steps: 5 });
        await page.mouse.up();
        const left = await rail.evaluate((el) => el.scrollLeft);
        assert(left > 10, "dragging with the mouse moves the rail");
        await page.mouse.wheel(0, 110);
        await page.waitForFunction(({ el, left }) => el.scrollLeft > left, {
          el: await rail.elementHandle(),
          left,
        });
      }
      await page.waitForFunction((el) => el.scrollLeft > 10, await rail.elementHandle());
      assert.deepEqual(await page.evaluate(() => window.dockCalls), [], "scrolling never summons");
      await trigger(item);
      await tray(name).waitFor({ state: "hidden" });
      await page.waitForFunction(() => window.dockCalls.length > 0);
      assert.deepEqual(await page.evaluate(() => window.dockCalls.splice(0)), [expected]);
      if (name === "pets") {
        await trigger(toggle(name));
        await item.waitFor({ state: "attached" });
        assert.equal(await item.getAttribute("aria-pressed"), "true");
        await trigger(item);
        await tray(name).waitFor({ state: "hidden" });
        await trigger(toggle(name));
        assert.equal(await item.getAttribute("aria-pressed"), "false");
        await trigger(item);
        await tray(name).waitFor({ state: "hidden" });
        assert.deepEqual(
          await page.evaluate(() => window.dockCalls),
          [],
          "recall the active pet locally",
        );
      }
    }
    if (process.env.CHAT_DOCK_ONLY && width !== 667) await checkInlineChat(page, label);
    assert.deepEqual(errors, []);
    console.log(
      `PASS ${label}: quick chat, emotes, empty collections, horizontal scroll and summons`,
    );
  } finally {
    await context.close();
  }
}

async function checkGameUI() {
  for (const [width, height] of process.env.GUIDANCE_QA_ONLY ? [] : sizes) {
    const touch = width !== 1280;
    const context = await browser.newContext({
      viewport: { width, height },
      hasTouch: touch,
      isMobile: touch,
    });
    const page = await context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("http://127.0.0.1:4221/");
    await page.locator("[data-player-status]").waitFor();
    console.log(`Checking ${width}x${height}`);
    const name = `${width}x${height}`;
    // Exercise the default HUD, then keep the original layout checks on HUD Lama.
    await page.locator(".mmo-hud[data-modern]").waitFor();
    await page.evaluate(() => window.warung.setState({ data: { warung: null, savings: 73455 } }));
    await page.locator(".mmo-player-cluster [data-hud-resource]").waitFor();
    await page.locator(".hud-weather-clock [data-weather-shortcut]").waitFor();
    await page.locator(".hud-weather-clock .mmo-clock-shortcut").waitFor();
    await checkSideMenus(page, name);
    await page.locator('[data-side-action="map"]').click();
    await page.locator(".game-map-sheet .game-world-map").waitFor();
    await page.keyboard.press("Escape");
    await page.waitForFunction(() =>
      document.activeElement?.matches('[data-side-action="map"], .mmo-minimap'),
    );
    if (touch) await checkIdleControlPlacement(page, name);
    const meter = page.getByRole("meter", { name: "Energi 78 dari 100" });
    await meter.waitFor();
    const energy = await meter.boundingBox();
    const xp = await page.locator(".mmo-player-info .mmo-xp").boundingBox();
    const balance = await page.locator(".mmo-player-cluster [data-hud-resource]").boundingBox();
    const clock = await page.locator(".hud-weather-clock").boundingBox();
    const map = page.locator(".mmo-topbar .walking-minimap");
    await map.waitFor();
    const circle = await map.boundingBox();
    assert(energy.y >= xp.y + xp.height && energy.width > 74, "Energy sits below XP");
    assert(
      balance.x >= energy.x + energy.width && balance.x < width / 2,
      "Money stays beside the profile",
    );
    assert(
      clock.x > balance.x + balance.width && clock.x + clock.width < circle.x,
      "Clock precedes map",
    );
    await page.locator(".hud-weather-clock .mmo-clock-date").waitFor();
    assert.equal(await page.locator(".mmo-minimap:visible").count(), 1);
    await page.locator(".walking-stop").click();
    await page.locator(".mmo-minimap").waitFor({ state: "hidden" });
    await page.keyboard.press("m");
    await page.locator(".game-map-sheet").waitFor();
    await closePanel(page);
    await page.locator(".mmo-minimap").waitFor({ state: "hidden" });
    await page.locator("[data-hotkeys]").click();
    await page.locator(".game-hotkeys").waitFor();
    await page.keyboard.press("F1");
    await page.locator(".game-hotkeys").waitFor({ state: "hidden" });
    await page.keyboard.press("?");
    await page.locator(".game-hotkeys").waitFor();
    await closePanel(page);
    await page.locator('[data-side-action="phone"]').click();
    await page.locator('[data-phone-shortcut="settings"]').click();
    await page.getByRole("button", { name: "HUD Lama" }).click();
    await page.locator(".mmo-hud:not([data-modern])").waitFor();
    await page.reload();
    await page.locator(".mmo-topbar .mmo-minimap").waitFor();
    await checkSideMenus(page, name);
    await checkChatDock(page, name);
    if (width === 844 || width === 1280) await checkInlineChat(page, name);
    const priorWarung = await page.evaluate(() => {
      const before = window.warung.getState().data;
      window.warung.setState({ data: { ...before, warung: null, savings: 0 } });
      return before;
    });
    const cash = page.locator("[data-utility-bar] [data-hud-resource]:visible");
    await page.getByLabel("Tabungan modal Rp0", { exact: true }).waitFor();
    assert.equal(await cash.count(), 1);
    await page.evaluate(() => window.warung.setState({ data: { warung: { cash: 23500 } } }));
    await page.getByLabel("Kas usaha Rp23.500", { exact: true }).waitFor();
    assert.equal(await cash.count(), 1);
    const profileBounds = await page.locator("[data-player-status]").boundingBox();
    const utilityBounds = await page.locator("[data-utility-bar]").boundingBox();
    const minimapBounds = await page.getByRole("button", { name: "Perbesar peta" }).boundingBox();
    assert(utilityBounds.x >= profileBounds.x + profileBounds.width, "utilities beside profile");
    assert(utilityBounds.x + utilityBounds.width < minimapBounds.x, "utilities clear of minimap");
    await page.evaluate((data) => window.warung.setState({ data }), priorWarung);
    const portrait = page.locator(".mmo-portrait-media img");
    await portrait.evaluate((image) => image.decode());
    const starter = await portrait.getAttribute("src");
    assert.match(starter, /default-explorer\.webp/);
    await page.getByRole("button", { name: "Buka profil dan progression", exact: true }).click();
    const profilePhoto = page.locator(".profile-identity .profile-avatar img");
    assert.equal(await profilePhoto.getAttribute("src"), starter);
    await checkPanel(page, `${name} wallet`);
    await closePanel(page);
    await page.locator('[data-side-action="phone"]').click();
    await page.locator("button.phone-notification").click();
    await checkPanel(page, `${name} notifications`);
    await page.getByRole("tab", { name: "Aktivitas", exact: true }).click();
    await page.getByText("Belum ada aktivitas NPC yang tercatat di sesi ini.").waitFor();
    assert.equal(await page.getByText("Transaksi kasir", { exact: true }).count(), 0);
    await page.evaluate(() => {
      window.hud.getState().pushEvent("QA dummy scheduled event", "ops");
      window.hud.getState().pushEvent("Nakama gudang menaruh dus di palet", "npc", "Nakama Gudang");
    });
    await page.getByText("Nakama gudang menaruh dus di palet", { exact: true }).waitFor();
    assert.equal(await page.getByText("QA dummy scheduled event", { exact: true }).count(), 0);

    await closePanel(page);
    await page.getByRole("button", { name: "Tutup Handphone" }).click();

    await page.locator('[data-side-action="daily-missions"]').click();
    const dailyPanel = await checkPanel(page, `${name} daily missions empty`);
    assert.equal(await dailyPanel.getAttribute("aria-modal"), "true");
    await dailyPanel.getByText("Daily Mission belum tersedia.", { exact: true }).waitFor();
    await page.locator('.daily-mission-panel[aria-busy="false"]').waitFor();
    assert.equal(await dailyPanel.locator(".daily-mission-item").count(), 0);
    const originalSnapshot = await page.evaluate(async () => {
      const original = structuredClone(window.core.getState().snapshot);
      window.dailyFixture = window.createDailyFixture();
      window.dailyFixture.quests.forEach((q) => {
        q.status = "ACTIVE";
      });
      const completed = window.dailyFixture.quests[0];
      completed.status = "CLAIMED";
      completed.progress = [1];
      completed.receipt = { cungPoint: 7, requestedPoint: 20, xp: 42, bonusXp: 0 };
      window.dailyFixture.completedCount = 1;
      window.dailyFixture.claimedCount = 1;
      await window.dailyCommand("read");
      return original;
    });
    await dailyPanel.locator('.daily-mission-item[data-state="active"]').first().waitFor();
    assert.equal(await dailyPanel.locator(".daily-mission-item").count(), 5);
    const dailyProgress = dailyPanel.getByRole("progressbar", { name: "Misi harian selesai" });
    assert.equal(await dailyProgress.getAttribute("value"), "1");
    assert.equal(await dailyProgress.getAttribute("max"), "5");
    const completedDaily = dailyPanel.locator('[data-daily-quest="daily-0"]');
    assert.equal(await completedDaily.getAttribute("data-state"), "completed");
    assert.match(await completedDaily.getByLabel("Hadiah diterima").innerText(), /\+42\s*XP/);
    assert.doesNotMatch(
      await completedDaily.getByLabel("Hadiah diterima").innerText(),
      /\b(CP|Point)\b/,
    );
    await dailyPanel.getByRole("button", { name: "Track", exact: true }).first().click();
    assert.equal(await page.evaluate(() => window.daily.getState().tracked), "daily-1");
    assert.equal(
      await page.evaluate(() => window.core.getState().snapshot.active.id),
      "run",
      "daily tracking preserves story quest",
    );
    await checkPanel(page, `${name} daily missions populated`);
    await page.screenshot({ path: `${output}/${name}-daily-missions.png` });
    assert.equal(
      await page.evaluate(() => window.core.getState().snapshot.wallet.current_balance),
      originalSnapshot.wallet.current_balance,
      "viewing and tracking never credits locally",
    );
    await closePanel(page);
    await page.evaluate(async () => {
      window.dailyFixture = null;
      await window.dailyCommand("read");
      window.hud.setState({ tracker: null });
    });

    const shortcut = page.locator('[data-side-action="daily-login"]');
    assert.equal(await shortcut.count(), 0);
    await page.evaluate(() => {
      window.login.setState({
        status: { enabled: true, kas: { hasWarung: true, claimedToday: false, amount: 10000 } },
      });
    });
    await shortcut.click();
    const loginPanel = await checkPanel(page, `${name} daily login`);
    assert.equal(await loginPanel.getAttribute("aria-modal"), "true");
    await loginPanel.getByText("Event tidak aktif").waitFor();
    assert.equal(await loginPanel.locator(".daily-login-calendar li").count(), 7);
    assert.equal(
      await loginPanel.getByRole("button", { name: "Event tidak aktif" }).isDisabled(),
      true,
    );
    assert.equal(
      await page.evaluate(() => window.core.getState().snapshot.wallet.current_balance),
      originalSnapshot.wallet.current_balance,
      `${name}: unavailable login rewards do not change the wallet`,
    );
    await page.screenshot({ path: `${output}/${name}-daily-login.png` });
    await closePanel(page);
    await page.locator(".daily-login-panel").waitFor({ state: "hidden" });
    assert.equal(await shortcut.count(), 0);
    await page.locator('[data-side-action="beginner-guide"]').click();
    await checkPanel(page, `${name} beginner guide shortcut`);
    await page.locator(".beginner-guide-book").waitFor();
    await closePanel(page);
    await page.locator('[data-side-action="phone"]').click();
    await page.locator('[data-phone-app="shop"]').click();
    await checkPanel(page, `${name} phone shop`);
    await page.locator(".game-shop-panel").waitFor();
    await closePanel(page);

    await page.evaluate(() =>
      window.net.setState({
        chat: [
          {
            id: "chat-1",
            from: "bob",
            name: "Budi",
            text: "Ketemu di depan toko, yuk!",
            at: Date.now() - 2000,
          },
          {
            id: "chat-2",
            from: "sari",
            name: "Sari",
            text: "Aku sedang mencari petunjuk di gudang.",
            at: Date.now() - 1000,
          },
          {
            id: "chat-3",
            from: "bob",
            name: "Budi",
            text: "Oke, nanti lanjut quest bersama.",
            at: Date.now(),
          },
        ],
      }),
    );
    for (const button of ["Perbesar peta", "Jelajah", "Buka riwayat chat"]) {
      await page.getByRole("button", { name: button, exact: true }).click();
      await checkPanel(page, `${name} ${button}`);
      if (button === "Perbesar peta") {
        const fullStage = await checkFullscreenMap(page, `${name} minimap entry`);
        await page.getByRole("button", { name: "Buka legenda peta", exact: true }).click();
        const toggle = page.getByRole("button", { name: "Tutup legenda peta", exact: true });
        assert.equal(await toggle.getAttribute("aria-expanded"), "true");
        const drawer = page.locator(".game-map-drawer");
        await drawer.waitFor({ state: "visible" });
        await drawer.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
        const openStage = await checkMapCanvas(page, `${name} map legend open`);
        const drawerBounds = await drawer.boundingBox();
        assert(
          drawerBounds.x >= -1 &&
            drawerBounds.x + drawerBounds.width < openStage.x + openStage.width &&
            Math.abs(openStage.width - fullStage.width) <= 2,
          `${name}: the left legend overlays the map without changing its projection`,
        );
        for (const tabName of ["Informasi Wilayah", "Penduduk", "Pemain di Sekitar"]) {
          const tab = drawer.getByRole("tab", { name: tabName, exact: true });
          await tab.click();
          assert.equal(await tab.getAttribute("aria-selected"), "true");
          assert.equal(await drawer.getByRole("tabpanel").count(), 1);
          if (tabName === "Pemain di Sekitar") {
            await drawer.getByText("Belum ada pemain lain di area ini.", { exact: true }).waitFor();
            assert.equal(await drawer.getByText("Budi", { exact: true }).count(), 0);
          }
          await checkPanel(page, `${name} map ${tabName}`);
        }
        await drawer.getByRole("tab", { name: "Informasi Wilayah", exact: true }).click();
        await page.screenshot({ path: `${output}/${name}-map-legend.png` });
        await toggle.click();
        await drawer.waitFor({ state: "hidden" });
        assert.equal(
          await page
            .getByRole("button", { name: "Buka legenda peta", exact: true })
            .getAttribute("aria-expanded"),
          "false",
        );
        const restoredStage = await checkMapCanvas(page, `${name} map legend closed`);
        assert(
          Math.abs(restoredStage.width - fullStage.width) <= 2,
          `${name}: collapsing the legend restores the map width`,
        );
        assert.equal(
          await page.evaluate(() => document.activeElement?.getAttribute("aria-label")),
          "Buka legenda peta",
          `${name}: collapsing the legend keeps focus on its toggle`,
        );
      }
      if (button === "Buka riwayat chat") {
        const chatSheet = page.locator(".game-chat-sheet");
        await chatSheet.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
        const cb = await chatSheet.boundingBox();
        assert(
          cb.x <= 1 && cb.y <= 1 && cb.height >= height - 2 && cb.width < width,
          `${name}: chat fills the left side and leaves some world visible`,
        );
        assert.equal(await chatSheet.getAttribute("aria-modal"), "true");
        assert.equal(await page.locator(".game-modal-backdrop").count(), 1);
        const composer = await page.getByRole("textbox", { name: "Pesan chat" }).boundingBox();
        const tablist = await chatSheet.getByRole("tablist").boundingBox();
        const messages = await chatSheet.locator(".game-chat-messages:visible").boundingBox();
        assert(composer.height >= 40, `${name}: composer remains easy to tap`);
        assert(
          composer.y >= cb.y + cb.height - 84 && composer.y + composer.height <= cb.y + cb.height,
          `${name}: composer stays at the bottom of the drawer`,
        );
        assert(
          tablist.y + tablist.height <= messages.y && messages.y + messages.height <= composer.y,
          `${name}: tabs sit above history and history stays clear of the composer`,
        );
        assert.notEqual(
          await chatSheet.evaluate((el) => getComputedStyle(el).backgroundColor),
          "rgba(0, 0, 0, 0)",
          `${name}: chat has its own readable panel background`,
        );
        const activeTab = chatSheet.getByRole("tab", { name: "Dunia", exact: true });
        assert.equal(await activeTab.getAttribute("aria-selected"), "true");
        assert.equal(await chatSheet.getByRole("tabpanel").count(), 1);
        assert.equal(
          await activeTab.evaluate((el) => {
            const panel = document.getElementById(el.getAttribute("aria-controls"));
            return panel?.getAttribute("aria-labelledby") === el.id && !panel.hidden;
          }),
          true,
          `${name}: selected tab is linked to its visible panel`,
        );
        assert.equal(await chatSheet.locator(".game-chat-line:visible").count(), 3);
        assert.equal(await chatSheet.locator(".game-chat-avatar:visible").count(), 3);
        assert.equal(await chatSheet.locator(".game-chat-bubble:visible").count(), 3);
        await page.screenshot({ path: `${output}/${name}-chat-slide.png` });
      }

      await closePanel(page);
      if (button === "Perbesar peta")
        await page.waitForFunction(() =>
          document.activeElement?.matches('button[aria-label="Perbesar peta"]'),
        );
    }
    await page.getByRole("button", { name: "Perbesar peta", exact: true }).click();
    await checkPanel(page, `${name} minimap entry`);
    await checkFullscreenMap(page, `${name} minimap entry`);
    await page.keyboard.press("Escape");
    await page.locator(".game-map-sheet").waitFor({ state: "hidden" });
    await page.waitForFunction(() =>
      document.activeElement?.matches('button[aria-label="Perbesar peta"]'),
    );
    await page.getByRole("button", { name: "Buka riwayat chat", exact: true }).click();
    if (width === 1280) {
      const tabs = page.locator(".game-chat-sheet").getByRole("tab");
      const assertSelectedTab = async (label) => {
        const selected = tabs.filter({ hasText: label });
        assert.equal(await selected.getAttribute("aria-selected"), "true");
        assert.equal(await selected.getAttribute("tabindex"), "0");
        assert.equal(await selected.evaluate((el) => document.activeElement === el), true);
        assert.equal(await page.locator('.game-chat-sheet [role="tab"][tabindex="0"]').count(), 1);
      };
      await page.getByRole("tab", { name: "Dunia", exact: true }).focus();
      for (const [key, label] of [
        ["ArrowRight", "Pemain"],
        ["ArrowLeft", "Dunia"],
        ["Home", "Sekitar"],
        ["End", "Sistem"],
        ["ArrowRight", "Sekitar"],
        ["ArrowLeft", "Sistem"],
        ["Home", "Sekitar"],
        ["ArrowRight", "Dunia"],
      ]) {
        await page.keyboard.press(key);
        await assertSelectedTab(label);
      }
      const input = page.getByRole("textbox", { name: "Pesan chat" });
      const countBefore = await page.evaluate(() => window.net.getState().chat.length);
      await input.fill("   ");
      assert.equal(
        await page.getByRole("button", { name: "Kirim", exact: true }).isDisabled(),
        true,
      );
      await input.press("Enter");
      assert.equal(
        await page.evaluate(() => window.net.getState().chat.length),
        countBefore,
        "whitespace-only chat is not sent",
      );
      await input.fill("x".repeat(199));
      await input.press("End");
      await input.press("z");
      await input.press("z");
      assert.equal(
        (await input.inputValue()).length,
        200,
        "chat input limits messages to 200 characters",
      );
      await input.press("Enter");
      assert.equal(await input.inputValue(), "", "successful submission clears the composer");
      assert.equal(
        await page.evaluate(() => window.net.getState().chat.at(-1).text),
        "x".repeat(199) + "z",
        "message is retained through the existing chat transport",
      );
    }
    await page.mouse.click(width - 12, height / 2);
    await page.locator(".game-chat-sheet").waitFor({ state: "hidden" });
    assert.equal(await page.evaluate(() => window.net.getState().chatOpen), false);
    await page.waitForFunction(() => document.activeElement?.matches("[data-chat-preview]"));
    await page.getByRole("button", { name: "Buka riwayat chat", exact: true }).click();
    await page.getByRole("tab", { name: "Pemain", exact: true }).click();
    await page.getByRole("button", { name: /Budi/ }).click();
    await checkPanel(page, `${name} nested player`);
    await page.keyboard.press("Escape");
    assert.equal(await page.locator("[data-game-panel]").count(), 1);
    if (width === 1280)
      await page.waitForFunction(() => document.activeElement?.matches(".game-chat-player"));
    await closePanel(page);
    await page.getByRole("button", { name: "Buka profil dan progression" }).click();
    await checkPanel(page, `${name} profile`);
    const profilePage = page.getByRole("main", { name: "Profil", exact: true });
    const profilePageBounds = await profilePage.boundingBox();
    const gameUiBounds = await page.locator("[data-game-ui-root]").boundingBox();
    for (const dimension of ["x", "y", "width", "height"]) {
      assert(
        Math.abs(profilePageBounds[dimension] - gameUiBounds[dimension]) < 2,
        `${name}: profile fills game viewport (${dimension})`,
      );
    }
    assert.equal(
      await page.locator(".game-modal-backdrop").count(),
      0,
      "profile is a page without a modal backdrop",
    );
    await page.getByRole("button", { name: "Edit profil", exact: true }).click();
    await page.getByRole("textbox", { name: "Nama tampilan" }).fill("Nama panjang QA");
    await checkPanel(page, `${name} edit profile`);
    await page.getByRole("button", { name: "Batal edit" }).click();
    assert.equal(await page.getByRole("button", { name: "Koleksi", exact: true }).count(), 0);
    await page.getByRole("button", { name: "Edit profil", exact: true }).click();
    assert.notEqual(
      await page.getByRole("textbox", { name: "Nama tampilan" }).inputValue(),
      "Nama panjang QA",
    );
    await page.keyboard.press("Escape");
    assert.equal(await page.locator(".player-profile-page").count(), 1);
    await page.getByRole("button", { name: "Pencapaian", exact: true }).click();
    await checkPanel(page, `${name} achievements`);
    await page.getByRole("button", { name: "Utama", exact: true }).click();
    await page.getByRole("button", { name: "Penampilan", exact: true }).click();
    await page.getByRole("button", { name: "Lemari", exact: true }).click();
    await page.getByRole("button", { name: "Set outfit", exact: true }).click();
    await checkPanel(page, `${name} designer`);
    await page.getByRole("button", { name: "Aksesori", exact: true }).click();
    await page.getByRole("button", { name: "Kembali ke profil" }).click();
    assert.equal(await page.evaluate(() => window.profile.getState().appearanceDraft), null);
    await closePanel(page);
    await page.getByRole("button", { name: "Quest", exact: true }).click();
    await checkPanel(page, `${name} quest journal`);
    const questDrawer = page.locator(".game-quest-drawer");
    const qb = await questDrawer.boundingBox();
    assert(
      qb.x < 20 && qb.width < width * 0.85,
      "quest drawer opens at left and leaves world visible",
    );
    assert.equal(await page.locator(".game-modal-backdrop").count(), 0);
    await page.screenshot({ path: `${output}/${name}-quest-drawer.png` });

    await page.getByRole("button", { name: "Batalkan quest", exact: true }).click();
    await checkPanel(page, `${name} cancel confirmation`);
    await page.getByRole("button", { name: "Tetap lanjut", exact: true }).click();
    await page.getByRole("button", { name: "Riwayat", exact: true }).click();
    await closePanel(page);
    if (width === 1280) await checkPhoneShortcuts(page, name);
    await page.locator('[data-side-action="phone"]').click();
    await checkPhoneLayout(page, `${name} phone apps`);
    await page
      .locator(".phone-footer")
      .getByRole("button", { name: "Buka pengaturan", exact: true })
      .click();
    await checkSettingsLayout(page, `${name} settings`);
    await page
      .getByRole("group", { name: "Ukuran UI", exact: true })
      .getByRole("button", { name: "Nyaman", exact: true })
      .click();
    await checkPanel(page, `${name} comfortable settings`);
    await page
      .getByRole("group", { name: "Ukuran UI", exact: true })
      .getByRole("button", { name: "Ringkas", exact: true })
      .click();
    if (width === 1280) await checkSettingsAudio(page, name);
    await closePanel(page);
    await page.locator('[data-side-action="phone"]').click();
    await page
      .locator(".phone-app-grid")
      .getByRole("button", { name: "Peta", exact: true })
      .click();
    await checkPanel(page, `${name} phone map`);
    await checkFullscreenMap(page, `${name} phone map`);
    await closePanel(page);
    await page.waitForFunction(() =>
      document.activeElement?.matches('button[aria-label="Perbesar peta"]'),
    );
    await page.evaluate(() =>
      window.game.setState({
        overlay: "dialogue",
        activeNpc: "npc-nakama-warehouse",
        dialogue: [{ role: "npc", text: "Percakapan panjang. ".repeat(100) }],
      }),
    );
    await checkPanel(page, `${name} NPC`);
    // Simulate the visualViewport event used by a software keyboard (not an OS keyboard).
    await page.evaluate(() => {
      Object.defineProperty(window.visualViewport, "height", { configurable: true, value: 180 });
      window.visualViewport.dispatchEvent(new Event("resize"));
    });
    await page.waitForFunction(
      () => document.querySelector(".world-viewport").getBoundingClientRect().height === 180,
    );
    const keyboardPanel = await checkPanel(page, `${name} keyboard viewport`);
    const keyboardBounds = await keyboardPanel.boundingBox();
    assert(keyboardBounds.y + keyboardBounds.height <= 181);
    await closePanel(page);
    await page.evaluate(() => {
      delete window.visualViewport.height;
      window.visualViewport.dispatchEvent(new Event("resize"));
    });
    await page.waitForFunction(
      () => document.querySelector(".world-viewport").getBoundingClientRect().height > 180,
    );
    for (const sheet of ["feed", "archive", "help"]) {
      await page.evaluate((sheet) => window.hud.getState().setSheet(sheet), sheet);
      await checkPanel(page, `${name} ${sheet}`);
      await closePanel(page);
    }
    await page.evaluate(() => {
      window.dungeon.setState({
        data: {
          config: { entrance: [0, 0, 0], spawn: [0, 0, 0], objectives: [], chapters: [] },
          quests: [],
          instance: null,
        },
      });
      window.hud.setState({ principalPanel: "missions" });
    });
    await checkPanel(page, `${name} principal missions`);
    await page.getByRole("button", { name: "Leaderboard", exact: true }).click();
    await page.getByText("Belum ada catatan. Selesaikan misi untuk masuk peringkat.").waitFor();
    await checkPanel(page, `${name} leaderboard`);
    await closePanel(page);
    await page.evaluate(() => window.dungeon.setState({ data: null }));
    await page.evaluate(() => {
      const snapshot = window.core.getState().snapshot;
      snapshot.quests[0].objectives[0].secret = {
        archiveId: "qa",
        archiveIndex: 1,
        title: "Jejak rahasia",
        interactionType: "TRIVIA",
        question: "Temukan jawaban yang sesuai dengan petunjuk di ruangan.",
        answers: ["Jawaban pertama", "Jawaban kedua", "Jawaban ketiga"],
        discoveryText: "Petunjuk panjang. ".repeat(30),
      };
      window.core.setState({ snapshot: { ...snapshot } });
      window.secret.setState({ open: false, objectiveIndex: null, feedback: null });
    });
    assert.equal(
      await page.locator("[data-quest-interaction]").count(),
      0,
      "no quest action outside radius",
    );
    await page.evaluate(() => window.game.setState({ playerPos: [12, 0.83, 12] }));
    await page.getByRole("button", { name: "Selidiki jejak", exact: true }).waitFor();
    assert.equal(
      await page.locator("[data-mobile-action]").count(),
      0,
      "quest action replaces unrelated nearby control",
    );
    await page.screenshot({ path: `${output}/${name}-quest-action.png` });
    if (touch) await page.getByRole("button", { name: "Selidiki jejak", exact: true }).click();
    else await page.keyboard.press("f");
    await checkPanel(page, `${name} secret`);
    await closePanel(page);
    await page.getByRole("button", { name: "Selidiki jejak", exact: true }).waitFor();
    await page.evaluate(() => window.game.setState({ playerPos: [0, 0.83, 0] }));
    await page.locator("[data-quest-interaction]").waitFor({ state: "hidden" });

    await page.evaluate(() =>
      window.dialogue.getState().open({
        name: "Koordinator",
        role: "Gudang",
        kind: "talk",
        lines: [
          { speaker: "npc", text: "Cerita misi panjang. ".repeat(100) },
          { speaker: "player", text: "Baik!" },
        ],
      }),
    );
    await checkPanel(page, `${name} dungeon dialogue`);
    await closePanel(page);
    await page.evaluate(() =>
      window.completion.setState({
        result: {
          title: "Quest selesai",
          theme: "rahasia-dunia",
          xpAwarded: 100,
          clueXp: 50,
          pointAwarded: 50,
          durationSeconds: 125,
        },
      }),
    );
    await checkPanel(page, `${name} completion`);
    await closePanel(page);
    await page.evaluate(() => {
      const id = window.connectionId;
      window.club.setState({
        inside: true,
        data: {
          members: {
            [id]: { name: "Cung", dance: null },
            bob: { name: "Budi", dance: { id: "disco", startedAt: Date.now(), groupId: "bob" } },
          },
          activeDjId: id,
          queue: [{ id: "q", mediaId: "cung-underground-set" }],
          requests: [{ id: "r", mediaId: "cung-underground-set" }],
          waiting: [],
          playbackStatus: "paused",
          mediaId: "cung-underground-set",
          positionSeconds: 0,
          provider: "mock",
        },
      });
      window.editor.setState({
        targets: [
          {
            id: "booth",
            type: "DJ_BOOTH",
            active: true,
            position: { x: 0, y: 0, z: 0 },
            radius: 3,
            tags: [],
          },
        ],
      });
      window.hud.getState().setSheet("dance");
    });
    await checkPanel(page, `${name} dance`);
    await page.screenshot({ path: `${output}/${name}-dance.png` });
    await closePanel(page);
    await page.evaluate(() => window.hud.getState().setSheet("club"));
    await checkPanel(page, `${name} club`);
    await page.getByRole("button", { name: "Antrean", exact: true }).click();
    await page.getByRole("button", { name: "Ruang DJ", exact: true }).click();
    await checkPanel(page, `${name} DJ`);
    await page.screenshot({ path: `${output}/${name}-dj.png` });
    await closePanel(page);
    await page.evaluate(() => window.club.setState({ inside: false, data: null }));
    // Exercise the same canvas wheel hook used by Player, with UI lock and bounds.
    await page.evaluate(() => window.zoom.setState({ distance: 1 }));
    if (!touch) {
      await page.mouse.move(width / 2, height / 2);
      await page.mouse.wheel(0, 120);
      await page.waitForFunction(() => window.zoom.getState().distance > 1);
      await page.mouse.wheel(0, -120);
      await page.waitForFunction(() => Math.abs(window.zoom.getState().distance - 1) < 0.001);
      await page.getByRole("button", { name: "Buka riwayat chat", exact: true }).click();
      await page.locator("[data-zoom-canvas]").dispatchEvent("wheel", { deltaY: 120 });
      assert(Math.abs((await page.evaluate(() => window.zoom.getState().distance)) - 1) < 0.001);
      await closePanel(page);
    }
    if (touch) {
      const bounds = await page.locator("[data-mobile-look]").boundingBox();
      const pinchSession = await context.newCDPSession(page);
      const a = {
        id: 10,
        x: Math.round(bounds.x + 50),
        y: Math.round(bounds.y + bounds.height / 2),
      };
      const b = { id: 11, x: a.x + 70, y: a.y };
      await pinchSession.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [a, b],
      });
      b.x += 60;
      await pinchSession.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [a, b],
      });
      await page.waitForFunction(() => window.zoom.getState().distance < 0.8);
      assert.equal(
        await page.evaluate(() => window.touchDrive.getState().lookX),
        0,
        "pinch must not rotate",
      );
      b.x -= 60;
      await pinchSession.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [a, b],
      });
      await page.waitForFunction(() => window.zoom.getState().distance > 0.9);
      await pinchSession.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      b.x = a.x + 35;
      await pinchSession.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [a, b],
      });
      b.x = a.x + 210;
      await pinchSession.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [a, b],
      });
      await page.waitForFunction(() => window.zoom.getState().distance === 0.5);
      await pinchSession.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await pinchSession.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [a, b],
      });
      b.x = a.x + 35;
      await pinchSession.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [a, b],
      });
      await page.waitForFunction(() => window.zoom.getState().distance === 1.6);
      await pinchSession.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      assert.equal(
        await page.getByRole("button", { name: /Perbesar tampilan|Perkecil tampilan/ }).count(),
        0,
      );
      await page.locator("[data-mobile-move-zone]").waitFor();
      const left = await page.locator("[data-mobile-move-zone]").boundingBox();
      const right = await page.locator("[data-mobile-look]").boundingBox();
      const joystick = page.locator("[data-mobile-joystick]");
      const idleBounds = await joystick.boundingBox();
      const checkJoystickIdle = async (reason) => {
        await page.waitForFunction(() => {
          const stick = document.querySelector("[data-mobile-joystick]");
          const direction = stick?.querySelector(".mmo-joystick-direction");
          return (
            stick?.dataset.active === "false" &&
            stick.dataset.moving === "false" &&
            direction &&
            getComputedStyle(direction).opacity === "0"
          );
        });
        assert(
          (await joystick.evaluate((el) => Number(getComputedStyle(el).opacity))) > 0,
          `${name}: idle analog remains visible after ${reason}`,
        );
        const currentBounds = await joystick.boundingBox();
        assert(
          Math.abs(currentBounds.x - idleBounds.x) < 1 &&
            Math.abs(currentBounds.y - idleBounds.y) < 1,
          `${name}: analog returns to its default corner after ${reason}`,
        );
        assert.equal(await page.evaluate(() => window.touchDrive.getState().active), false);
        await checkIdleControlPlacement(page, `${name} after ${reason}`);
      };
      const checkJoystickDirection = async () => {
        await page.waitForFunction(() => {
          const stick = document.querySelector("[data-mobile-joystick]");
          const direction = stick?.querySelector(".mmo-joystick-direction");
          return (
            stick?.dataset.moving === "true" &&
            direction &&
            Number(getComputedStyle(direction).opacity) > 0
          );
        });
        const direction = await page.evaluate(() => {
          const state = window.touchDrive.getState();
          const arc = document.querySelector(".mmo-joystick-direction");
          const rotation = arc.getAttribute("transform").match(/rotate\(\s*([-\d.]+)/);
          return {
            actual: rotation ? Number(rotation[1]) : NaN,
            expected: (Math.atan2(state.moveY, state.moveX) * 180) / Math.PI,
          };
        });
        assert(
          Math.abs(direction.actual - direction.expected) < 1,
          `${name}: cyan arc follows movement direction ${JSON.stringify(direction)}`,
        );
      };
      await checkJoystickIdle("initial render");
      assert.equal(await joystick.locator(".mmo-joystick-cardinals path").count(), 4);
      await page.screenshot({ path: `${output}/${name}-analog-idle.png` });
      const session = await context.newCDPSession(page);
      const move = {
        x: Math.round(left.x + left.width * 0.4),
        y: Math.round(left.y + left.height * 0.55),
        id: 1,
      };
      const look = {
        x: Math.round(right.x + right.width * 0.5),
        y: Math.round(right.y + right.height * 0.5),
        id: 2,
      };
      await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [move] });
      assert.equal(await joystick.getAttribute("data-moving"), "false");
      move.x += 25;
      move.y -= 18;
      await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [move] });
      await checkJoystickDirection();
      await joystick
        .locator(".mmo-joystick-disc")
        .evaluate((el) => Promise.all(el.getAnimations().map((animation) => animation.finished)));
      const movingRing = await joystick.locator(".mmo-joystick-ring").boundingBox();
      const chat = await page.locator("[data-chat-dock]").boundingBox();
      assert(movingRing.width > idleBounds.width * 1.3, `${name}: moving analog expands`);
      assert(
        movingRing.x >= 0 &&
          movingRing.y >= 0 &&
          movingRing.x + movingRing.width <= width &&
          movingRing.y + movingRing.height <= height,
        `${name}: moving analog remains in the viewport`,
      );
      assert(!rectanglesOverlap(movingRing, chat), `${name}: moving analog does not overlap chat`);
      const jump = await page.locator("[data-mobile-jump]").boundingBox();
      assert(!rectanglesOverlap(jump, chat), `${name}: jump does not overlap chat while moving`);
      await page.screenshot({ path: `${output}/${name}-analog-active.png` });
      await session.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [move, look],
      });
      look.x += 30;
      await session.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [move, look],
      });
      await page.waitForFunction(() => window.touchDrive.getState().lookX !== 0, null, {
        timeout: 3000,
      });
      const input = await page.evaluate(() => {
        const s = window.touchDrive.getState();
        return { move: s.moveX, look: s.lookX };
      });
      assert(
        input.move > 0 && input.look !== 0,
        `${name}: independent multitouch ${JSON.stringify(input)}`,
      );
      await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [look] });
      assert((await page.evaluate(() => window.touchDrive.getState().moveX)) > 0);
      await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      assert.equal(await page.evaluate(() => window.touchDrive.getState().active), false);
      await checkJoystickIdle("release");

      // Exercise the opposite quadrant and interrupted gestures, without leaving movement stuck.
      const interruptedMove = {
        x: Math.round(left.x + left.width * 0.4),
        y: Math.round(left.y + left.height * 0.55),
        id: 3,
      };
      await session.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [interruptedMove],
      });
      interruptedMove.x -= 25;
      interruptedMove.y += 18;
      await session.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [interruptedMove],
      });
      await checkJoystickDirection();
      await session.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
      await checkJoystickIdle("cancellation");

      interruptedMove.id = 4;
      await session.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [interruptedMove],
      });
      interruptedMove.x += 25;
      await session.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [interruptedMove],
      });
      await checkJoystickDirection();
      await page.evaluate(() => window.dispatchEvent(new Event("blur")));
      await checkJoystickIdle("window blur");
      await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await page.setViewportSize({ width: 390, height: 844 });
      await page.getByRole("dialog", { name: "Putar perangkat" }).waitFor();
      assert.equal(await page.locator("[data-game-ui-root]").getAttribute("inert"), "");
      await page.setViewportSize({ width, height });
      await page.getByRole("dialog", { name: "Putar perangkat" }).waitFor({ state: "hidden" });
      assert.equal(
        await page.evaluate(() => window.mounts),
        1,
        "rotation must not remount session",
      );
    }
    await page.waitForFunction(
      ({ width, height }) => {
        const r = document.querySelector(".world-viewport").getBoundingClientRect();
        return Math.abs(r.width - width) < 1 && Math.abs(r.height - height) < 1;
      },
      { width, height },
    );
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
    await checkSideMenus(page, `${name} after gameplay`);
    if (touch) {
      await checkIdleControlPlacement(page, `${name} after rotation`);
    }
    await page.screenshot({ path: `${output}/${name}-hud.png` });
    await context.close();
  }
  const historyPage = await browser.newPage({ viewport: { width: 844, height: 390 } });
  historyPage.on("pageerror", (e) => errors.push(e.message));
  await historyPage.goto("http://127.0.0.1:4221/");
  await historyPage.locator("[data-chat-preview]").waitFor();
  await historyPage.evaluate(() =>
    window.net.setState({
      chat: Array.from({ length: 30 }, (_, n) => ({
        id: `history-${n}`,
        from: "bob",
        name: "Budi",
        text: `Pesan riwayat ${n}`,
        at: Date.now() - (n === 29 ? 8500 : 60000 - n * 1000),
      })),
    }),
  );
  await historyPage.locator("[data-chat-latest]").waitFor();
  assert.match(
    await historyPage.locator("[data-chat-latest]").getAttribute("title"),
    /\d{2}[.:]\d{2}/,
  );
  await historyPage.locator("[data-chat-latest]").waitFor({ state: "hidden", timeout: 5000 });
  assert.equal(
    await historyPage.evaluate(() => window.net.getState().chat.length),
    30,
    "expiry preserves messages",
  );
  await historyPage.getByRole("button", { name: "Buka riwayat chat", exact: true }).click();
  assert.equal(
    await historyPage.locator(".game-chat-messages:visible .game-chat-line time").count(),
    30,
    "click restores timestamped history",
  );
  const history = historyPage.getByLabel("Riwayat chat", { exact: true });
  assert(
    await history.evaluate((el) => el.scrollHeight > el.clientHeight),
    "history is scrollable",
  );
  await history.evaluate((el) => {
    el.scrollTop = 0;
    el.dispatchEvent(new Event("scroll"));
  });
  await historyPage.evaluate(() =>
    window.net.setState((s) => ({
      chat: [
        ...s.chat,
        {
          id: "fresh-message",
          from: "bob",
          name: "Budi",
          text: "Pesan terbaru",
          at: Date.now(),
        },
      ],
    })),
  );
  await historyPage
    .locator(".game-chat-messages:visible")
    .getByText("Pesan terbaru", { exact: true })
    .waitFor();
  assert.equal(
    await history.evaluate((el) => el.scrollTop),
    0,
    "new messages preserve reading position",
  );
  await closePanel(historyPage);
  await historyPage
    .locator("[data-chat-latest]")
    .getByText("Pesan terbaru", { exact: false })
    .waitFor();
  assert.equal(
    await historyPage.locator("[data-chat-latest]").count(),
    1,
    "closing history shows only the recent message in the capsule",
  );
  await historyPage.close();
  console.log(
    "PASS chat timestamps, automatic expiry, retained scrollable history and stable reading position",
  );
  const preview = await browser.newPage({ viewport: { width: 844, height: 390 } });
  preview.on("pageerror", (e) => errors.push(e.message));
  await preview.goto("http://127.0.0.1:4221/?guidance");
  await preview.waitForFunction(
    () => window.guidanceScene?.getObjectByName("quest-foot-guidance")?.visible,
  );
  await preview.evaluate(() => {
    const snapshot = structuredClone(window.core.getState().snapshot);
    snapshot.quests[0].objectives[0].position = [4, 0, -3];
    window.core.setState({ snapshot });
  });
  await preview.waitForFunction(
    () =>
      Math.abs(
        window.guidanceScene.getObjectByName("quest-direction").rotation.y - Math.atan2(4, -3),
      ) < 0.001,
  );
  const markerY = await preview.evaluate(
    () => window.guidanceScene.getObjectByName("quest-foot-guidance").position.y,
  );
  assert(Math.abs(markerY - 0.11) < 0.001, "guidance rests at the feet");
  const arrowTrail = await preview.evaluate(async () => {
    const direction = window.guidanceScene.getObjectByName("quest-direction");
    const trail = direction.getObjectByName("quest-arrow-trail");
    if (!trail?.isInstancedMesh) return { instanced: false };
    const colors = trail.geometry.getAttribute("color");
    const palette = new Map();
    for (let index = 0; index < (colors?.count ?? 0); index++) {
      const color = [colors.getX(index), colors.getY(index), colors.getZ(index)];
      palette.set(color.map((value) => value.toFixed(5)).join(","), color);
    }
    let meshes = 0;
    direction.traverse((object) => {
      if (object.isMesh) meshes++;
    });
    const before = Array.from(trail.instanceMatrix.array);
    const version = trail.instanceMatrix.version;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const after = Array.from(trail.instanceMatrix.array);
    return {
      instanced: true,
      count: trail.count,
      meshes,
      palette: [...palette.values()],
      colorsMatchVertices: colors?.count === trail.geometry.getAttribute("position").count,
      matricesChanged: before.some((value, index) => Math.abs(value - after[index]) > 1e-6),
      matricesUploaded: trail.instanceMatrix.version > version,
      forwardPositions: Array.from({ length: trail.count }, (_, index) => after[index * 16 + 14]),
      opacityCount: trail.geometry.getAttribute("trailOpacity").count,
      materialStrength: trail.material.uniforms?.strength?.value ?? 0,
    };
  });
  assert.equal(arrowTrail.instanced, true, "ground arrows use one InstancedMesh");
  assert.equal(arrowTrail.count, 18, "the trail has eighteen reusable arrow instances");
  assert.equal(arrowTrail.meshes, 1, "arrows do not allocate a separate mesh per marker");
  assert.equal(arrowTrail.opacityCount, 18, "each arrow fades independently at trail edges");
  assert(
    arrowTrail.materialStrength > 0.01,
    "animation updates the mounted shader material's strength, not a detached uniform descriptor",
  );
  assert.equal(arrowTrail.colorsMatchVertices, true);
  assert.equal(arrowTrail.palette.length, 2, "arrow geometry contains orange and white regions");
  assert(
    arrowTrail.palette.some(([r, g, b]) => r > 0.95 && g > 0.2 && g < 0.6 && b < 0.3) &&
      arrowTrail.palette.some(([r, g, b]) => r > 0.85 && g > 0.85 && b > 0.85),
    "the trail keeps its orange centre and white border in linear vertex colors",
  );
  assert(
    arrowTrail.matricesChanged && arrowTrail.matricesUploaded,
    "arrow instance transforms advance and are uploaded across two animation frames",
  );
  for (let index = 1; index < arrowTrail.forwardPositions.length; index++)
    assert(
      Math.abs(arrowTrail.forwardPositions[index] - arrowTrail.forwardPositions[index - 1] - 1.35) <
        1e-5,
      "rendered arrow instances retain uniform forward spacing",
    );
  const orangeTrailPixels = await preview.evaluate(async () => {
    const renderer = window.guidanceRenderer;
    const scene = window.guidanceScene;
    const trail = scene.getObjectByName("quest-arrow-trail");
    const capture = async () => {
      renderer.render(scene, window.guidanceCamera);
      const image = new Image();
      image.src = renderer.domElement.toDataURL();
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext("2d");
      context.drawImage(image, 0, 0);
      return context.getImageData(0, 0, canvas.width, canvas.height).data;
    };
    const wasVisible = trail.visible;
    try {
      trail.visible = false;
      const baseline = await capture();
      trail.visible = wasVisible;
      const rendered = await capture();
      let count = 0;
      for (let index = 0; index < rendered.length; index += 4) {
        const r = rendered[index],
          g = rendered[index + 1],
          b = rendered[index + 2];
        if (
          r > 200 &&
          g >= 80 &&
          g <= 190 &&
          b >= 40 &&
          b <= 140 &&
          r - g > 45 &&
          Math.abs(r - baseline[index]) +
            Math.abs(g - baseline[index + 1]) +
            Math.abs(b - baseline[index + 2]) >
            20
        )
          count++;
      }
      return count;
    } finally {
      trail.visible = wasVisible;
    }
  });
  assert(
    orangeTrailPixels > 20,
    `the canvas renders orange arrow interiors: ${orangeTrailPixels} pixels added by the trail`,
  );
  await preview.screenshot({ path: `${output}/quest-ground-guidance.png` });
  await preview.evaluate(() => window.game.setState({ playerPos: [1, 0.83, 2] }));
  await preview.waitForFunction(
    () =>
      Math.abs(window.guidanceScene.getObjectByName("quest-foot-guidance").position.x - 1) <
        0.001 &&
      Math.abs(
        window.guidanceScene.getObjectByName("quest-direction").rotation.y - Math.atan2(3, -5),
      ) < 0.001,
  );
  // Move the rendered player every frame while its 150ms store snapshot stays fixed.
  const motion = await preview.evaluate(async () => {
    const actor = window.guidanceScene.getObjectByName("Player");
    const feet = window.guidanceScene.getObjectByName("quest-foot-guidance");
    const arrow = window.guidanceScene.getObjectByName("quest-direction");
    let maxLag = 0,
      maxStep = 0,
      maxAngleError = 0,
      movedFrames = 0;
    let lastX = feet.position.x,
      lastZ = feet.position.z;
    for (let n = 1; n <= 90; n++) {
      // A right-angle walking path. Keep the objective fixed throughout the turn.
      actor.position.x = 1 + Math.min(n, 45) / 45;
      actor.position.z = 2 - Math.max(0, n - 45) / 45;
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const step = Math.hypot(feet.position.x - lastX, feet.position.z - lastZ);
      maxStep = Math.max(maxStep, step);
      if (step > 0.0001) movedFrames++;
      maxLag = Math.max(
        maxLag,
        Math.hypot(feet.position.x - actor.position.x, feet.position.z - actor.position.z),
      );
      const expected = Math.atan2(4 - feet.position.x, -3 - feet.position.z);
      maxAngleError = Math.max(
        maxAngleError,
        Math.abs(
          Math.atan2(Math.sin(expected - arrow.rotation.y), Math.cos(expected - arrow.rotation.y)),
        ),
      );
      lastX = feet.position.x;
      lastZ = feet.position.z;
    }
    return {
      maxLag,
      maxStep,
      maxAngleError,
      movedFrames,
      storedX: window.game.getState().playerPos[0],
    };
  });
  assert.equal(motion.storedX, 1, "render-only guidance never writes player state");
  assert(
    motion.maxLag < 0.15 && motion.maxStep < 0.08 && motion.movedFrames >= 85,
    `continuous following without 150ms snapping: ${JSON.stringify(motion)}`,
  );
  assert(motion.maxAngleError < 0.12, `accurate aim during turns: ${JSON.stringify(motion)}`);
  console.log("Guidance movement", motion);
  await preview.evaluate(() => window.game.setState({ playerPos: [4, 0.83, -3] }));
  await preview.waitForFunction(
    () => window.guidanceScene.getObjectByName("quest-direction").visible === false,
  );
  assert.equal(
    await preview.evaluate(() => {
      const trail = window.guidanceScene.getObjectByName("quest-arrow-trail");
      let visible = true;
      for (let object = trail; object; object = object.parent) visible &&= object.visible;
      const alpha = trail.geometry.getAttribute("trailOpacity");
      return !visible && Array.from(alpha.array).every((value) => value === 0);
    }),
    true,
    "arriving at the objective hides the complete trail and clears every arrow opacity",
  );
  await preview.evaluate(() => {
    const s = structuredClone(window.core.getState().snapshot);
    s.active.status = "COMPLETED";
    window.core.setState({ snapshot: s });
  });
  await preview.waitForFunction(() => !window.guidanceScene.getObjectByName("quest-foot-guidance"));
  await preview.goto("http://127.0.0.1:4221/?guidance&road");
  await preview.waitForFunction(() => window.guidanceScene?.getObjectByName("ConnectedAsphalt"));
  await preview.evaluate(() => {
    window.game.setState({ playerPos: [0, 0.79, 20] });
    const snapshot = structuredClone(window.core.getState().snapshot);
    snapshot.quests[0].objectives[0].position = [4, 0, 14];
    window.core.setState({ snapshot });
  });
  await preview.waitForFunction(
    () => window.guidanceScene.getObjectByName("quest-foot-guidance")?.position.z === 20,
  );
  // At the real physics floor, the old marker Y=.015 sat below asphalt .042 and zebra .0675.
  await preview.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
  const changedPixels = await preview.evaluate(async () => {
    const source = window.guidanceRenderer.domElement;
    const img = new Image();
    img.src = source.toDataURL();
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = source.width;
    canvas.height = source.height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0);
    const foot = window.guidanceScene
      .getObjectByName("quest-foot-guidance")
      .position.clone()
      .project(window.guidanceCamera);
    const x = Math.round(((foot.x + 1) * canvas.width) / 2),
      y = Math.round(((1 - foot.y) * canvas.height) / 2);
    const data = ctx.getImageData(x - 70, y - 35, 140, 70).data;
    window.guidanceScene.getObjectByName("quest-foot-guidance").visible = false;
    window.guidanceRenderer.render(window.guidanceScene, window.guidanceCamera);
    const clean = new Image();
    clean.src = source.toDataURL();
    await clean.decode();
    ctx.drawImage(clean, 0, 0);
    const baseline = ctx.getImageData(x - 70, y - 35, 140, 70).data;
    let count = 0;
    for (let i = 0; i < data.length; i += 4)
      if (
        Math.abs(data[i] - baseline[i]) +
          Math.abs(data[i + 1] - baseline[i + 1]) +
          Math.abs(data[i + 2] - baseline[i + 2]) >
        20
      )
        count++;
    window.guidanceScene.getObjectByName("quest-foot-guidance").visible = true;
    return count;
  });
  assert(
    changedPixels > 40 && changedPixels < 140 * 70 * 0.3,
    `thin translucent guidance readable over road paint: ${changedPixels} changed pixels`,
  );
  await preview.screenshot({ path: `${output}/quest-guidance-crosswalk.png` });
  await preview.goto("http://127.0.0.1:4221/?guidance&bright");
  await preview.waitForFunction(
    () => window.guidanceScene?.getObjectByName("quest-foot-guidance")?.visible,
  );
  await preview.evaluate(() => {
    const snapshot = structuredClone(window.core.getState().snapshot);
    snapshot.quests[0].objectives[0].position = [4, 0, -3];
    window.core.setState({ snapshot });
  });
  await preview.waitForFunction(
    () =>
      Math.abs(
        window.guidanceScene.getObjectByName("quest-direction").rotation.y - Math.atan2(4, -3),
      ) < 0.001,
  );
  await preview.screenshot({ path: `${output}/quest-guidance-bright.png` });
  await preview.evaluate(() => {
    const snapshot = structuredClone(window.core.getState().snapshot);
    snapshot.quests[0].objectives[0].position = [0, 0, -6];
    window.core.setState({ snapshot });
    window.guidanceCamera.position.set(0, 2.8, 8);
    window.guidanceCamera.lookAt(0, 0.8, 0);
  });
  await preview.waitForFunction(
    () =>
      Math.abs(
        Math.abs(window.guidanceScene.getObjectByName("quest-direction").rotation.y) - Math.PI,
      ) < 0.001,
  );
  const occlusion = await preview.evaluate(async () => {
    const renderer = window.guidanceRenderer;
    const scene = window.guidanceScene;
    const camera = window.guidanceCamera;
    const foot = scene.getObjectByName("quest-foot-guidance");
    const halo = scene.getObjectByName("quest-objective-halo");
    const capture = async () => {
      renderer.render(scene, camera);
      const img = new Image();
      img.src = renderer.domElement.toDataURL();
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0);
      return ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    };
    foot.visible = halo.visible = false;
    const clean = await capture();
    foot.visible = halo.visible = true;
    const actual = await capture();
    const materials = [];
    for (const group of [foot, halo])
      group.traverse((obj) => {
        if (obj.material) materials.push(obj.material);
      });
    const usesDepth = materials.every((material) => material.depthTest && !material.depthWrite);
    materials.forEach((material) => {
      material.depthTest = false;
    });
    const oldBehavior = await capture();
    materials.forEach((material) => {
      material.depthTest = true;
    });
    const torso = scene.getObjectByName("guidance-test-body");
    const center = torso.getWorldPosition(torso.position.clone()).project(camera);
    const cx = Math.floor(((center.x + 1) * renderer.domElement.width) / 2);
    const cy = Math.floor(((1 - center.y) * renderer.domElement.height) / 2);
    const index = (cy * renderer.domElement.width + cx) * 4;
    const bodyColor = [clean[index], clean[index + 1], clean[index + 2]];
    let bodyPixels = 0,
      coveredNow = 0,
      coveredBefore = 0;
    for (let i = 0; i < clean.length; i += 4) {
      // Flat blue test torso: exclude antialiased silhouette pixels.
      if (
        Math.abs(clean[i] - bodyColor[0]) > 2 ||
        Math.abs(clean[i + 1] - bodyColor[1]) > 2 ||
        Math.abs(clean[i + 2] - bodyColor[2]) > 2
      )
        continue;
      bodyPixels++;
      if (
        Math.abs(actual[i] - clean[i]) +
          Math.abs(actual[i + 1] - clean[i + 1]) +
          Math.abs(actual[i + 2] - clean[i + 2]) >
        12
      )
        coveredNow++;
      if (
        Math.abs(oldBehavior[i] - clean[i]) +
          Math.abs(oldBehavior[i + 1] - clean[i + 1]) +
          Math.abs(oldBehavior[i + 2] - clean[i + 2]) >
        12
      )
        coveredBefore++;
    }
    renderer.render(scene, camera);
    return { bodyPixels, coveredNow, coveredBefore, usesDepth };
  });
  assert(
    occlusion.bodyPixels > 50 && occlusion.coveredBefore > 5,
    `occlusion test reproduces old overlap: ${JSON.stringify(occlusion)}`,
  );
  assert(
    occlusion.usesDepth && occlusion.coveredNow === 0,
    `guidance never paints over torso: ${JSON.stringify(occlusion)}`,
  );
  console.log("PASS guidance occlusion", occlusion);
  await preview.screenshot({ path: `${output}/quest-guidance-character-occlusion.png` });
  await preview.evaluate(() => {
    window.net.getState().pushChat({
      id: "bubble-local",
      from: window.connectionId,
      name: "Kamu",
      text: "Halo! Ayo lanjut quest di toko.",
      at: Date.now(),
    });
    window.net.getState().pushChat({
      id: "bubble-other",
      from: "bubble-remote",
      name: "Budi",
      text: "Aku ikut!",
      at: Date.now(),
    });
  });
  await preview.waitForFunction(
    () =>
      window.guidanceScene.getObjectByName(`chat-bubble-${window.connectionId}`) &&
      window.guidanceScene.getObjectByName("chat-bubble-bubble-remote"),
  );
  await preview.waitForFunction(() => {
    const group = window.guidanceScene.getObjectByName(`chat-bubble-${window.connectionId}`);
    let ready = false;
    group.traverse((o) => {
      if (o.text === "Halo! Ayo lanjut quest di toko." && o.textRenderInfo) ready = true;
    });
    return ready;
  });
  await preview.screenshot({ path: `${output}/player-chat-bubbles.png` });
  await preview.evaluate(() => {
    const actor = window.guidanceScene.getObjectByName("Player");
    actor.position.x += 1;
    const bubble = window.guidanceScene.getObjectByName(`chat-bubble-${window.connectionId}`);
    const world = bubble.getWorldPosition(bubble.position.clone());
    if (Math.abs(world.x - actor.position.x) > 0.001)
      throw new Error("bubble detached from player");
    window.net.getState().pushChat({
      id: "bubble-replace",
      from: window.connectionId,
      name: "Kamu",
      text: "Pesan pengganti",
      at: Date.now() - 7000,
    });
  });
  await preview.waitForFunction(() => {
    const bubble = window.guidanceScene.getObjectByName(`chat-bubble-${window.connectionId}`);
    let replaced = false;
    bubble?.traverse((o) => {
      if (o.text === "Pesan pengganti") replaced = true;
    });
    return replaced;
  });
  await preview.waitForFunction(
    () => !window.guidanceScene.getObjectByName(`chat-bubble-${window.connectionId}`),
    null,
    { timeout: 5000 },
  );
  assert(
    await preview.evaluate(() => window.net.getState().chat.some((m) => m.id === "bubble-replace")),
    "bubble expiry preserves chat history",
  );
  console.log(
    "PASS local/remote chat bubbles, rendered text, following, replacement and timed expiry",
  );
  await preview.close();
  assert.deepEqual(errors, []);
  console.log(
    process.env.GUIDANCE_QA_ONLY
      ? "PASS focused guidance and chat history checks (mock transport)."
      : "PASS six landscape sizes: panels, nested profile/designer/quest, inventory, settings/audio, secret, dialogue, rewards, club/DJ, multitouch, orientation state preservation. Mock transport; not real-device or multiplayer certification.",
  );
}

try {
  if (!process.env.GUIDANCE_QA_ONLY) {
    await checkChatCollections(667, 375, true);
    await checkChatCollections(740, 360, true);
    await checkChatCollections(844, 390, true);
    await checkChatCollections(962, 445, true);
    await checkChatCollections(1280, 720, false);
  }
  if (!process.env.CHAT_DOCK_ONLY) await checkGameUI();
} finally {
  await browser.close();
  await server.close();
}
