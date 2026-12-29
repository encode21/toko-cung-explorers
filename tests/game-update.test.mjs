import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { parseReleaseHistory } from "../src/lib/game-release-history.ts";

globalThis.__GAME_BUILD_ID__ = "build-a";
const { watchGameVersion } = await import("../src/lib/game-version.ts");
delete globalThis.__GAME_BUILD_ID__;

test("release notes use only new entries in the file, across the whole push", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "game-notes-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const script = fileURLToPath(new URL("../scripts/game-release-notes.mjs", import.meta.url));
  const run = (cmd, ...args) => execFileSync(cmd, args, { cwd: dir, encoding: "utf8" });
  const build = (...args) => JSON.parse(run(process.execPath, script, ...args));
  run("git", "init", "-q");
  function change(path, content) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), content);
    run("git", "add", "--", path);
    run(
      "git",
      "-c",
      "user.name=Test",
      "-c",
      "user.email=test@example.org",
      "commit",
      "--no-gpg-sign",
      "-qm",
      "Internal subject\n\nGame-New: Private detail",
    );
  }

  const file = "docs/catatan-rilis.md";
  const previous = "- Game-New: Catatan lama.\n";
  change(file, previous);
  const base = run("git", "rev-parse", "HEAD").trim();
  const added = "### Camping\n- Game-New: Ajak teman berkemah.\nPilih lokasi dan warna tenda.\n";
  change(file, added + previous);
  change(file, added + added + "- Game-Fix: Tenda bisa dilipat lagi.\n- Game-New:  \n" + previous);
  change("src/game/bromo/camping.ts", "private");
  assert.deepEqual(build(base), [
    { kind: "new", text: "Ajak teman berkemah." },
    { kind: "fix", text: "Tenda bisa dilipat lagi." },
  ]);

  // A manual rebuild compares only the latest change and never replays old notes.
  const [automatic] = build();
  assert.equal(automatic.kind, "info");
  assert.match(automatic.text, /perkemahan/);
  assert.doesNotMatch(automatic.text, /Private|camping.ts|lama|Ajak/);
  change("src/game/assets/cars/vehicle-warmup.ts", "private");
  assert.equal(build()[0].text.match(/kendaraan/g)?.length, 1);
  change("src/unknown/internal.ts", "private");
  assert.deepEqual(build(), [{ kind: "info", text: "Game mendapat pembaruan teknis." }]);
});

test("the inbox preserves dated topics, details, and older notes without topic headings", () => {
  const history = parseReleaseHistory(
    [
      "# Game",
      "Ignored introduction",
      "## 22 Desember 2026",
      "### Camping",
      "- Game-New: Ajak teman berkemah.",
      "",
      "Pilih warna.",
      "Ketuk Pasang.",
      "### Perjalanan",
      "- Game-Fix: Tombol terlihat.",
      "## 21 Desember 2026",
      "- Game-New: Aplikasi baru.",
      "## 20 Desember 2026",
    ].join("\r\n"),
  );
  assert.deepEqual(history, [
    {
      date: "22 Desember 2026",
      topics: [
        {
          title: "Camping",
          notes: [{ kind: "new", text: "Ajak teman berkemah." }],
          paragraphs: ["Pilih warna.", "Ketuk Pasang."],
        },
        {
          title: "Perjalanan",
          notes: [{ kind: "fix", text: "Tombol terlihat." }],
          paragraphs: [],
        },
      ],
    },
    {
      date: "21 Desember 2026",
      topics: [{ title: "", notes: [{ kind: "new", text: "Aplikasi baru." }], paragraphs: [] }],
    },
  ]);
});

test("only inbox requests receive the archive, even when already on the current version", async (t) => {
  const archive = parseReleaseHistory("## 22 Desember 2026\n### Camping\nBuka Menu.");
  globalThis.__GAME_RELEASE_HISTORY__ = archive;
  t.after(() => delete globalThis.__GAME_RELEASE_HISTORY__);
  const { default: server } = await import("../src/server.ts");
  const response = await server.fetch(new Request("https://world.test/game-version"));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const payload = await response.json();
  assert.equal(payload.version, "build-a");
  assert.ok(Array.isArray(payload.notes));
  assert.equal("history" in payload, false);
  const details = await server.fetch(new Request("https://world.test/game-version?history=1"));
  assert.equal(details.headers.get("cache-control"), "no-store");
  assert.deepEqual(await details.json(), { ...payload, history: archive });
});

test("only a different live release triggers a notice, including on return to a hidden tab", async (t) => {
  const doc = new EventTarget();
  const seen = [];
  let tick,
    signal,
    calls = 0;
  let result = Response.json({ version: "build-a" });
  globalThis.document = doc;
  globalThis.window = {
    setInterval(callback, ms) {
      assert.equal(ms, 60_000);
      tick = callback;
      return 7;
    },
    clearInterval(timer) {
      assert.equal(timer, 7);
      tick = undefined;
    },
  };
  t.after(() => {
    delete globalThis.document;
    delete globalThis.window;
  });
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, "/game-version");
    assert.equal(options.cache, "no-store");
    signal = options.signal;
    calls++;
    return result;
  });
  const flush = () => new Promise((resolve) => setImmediate(resolve));
  const stop = watchGameVersion((version) => seen.push(version));
  await flush();
  assert.deepEqual(seen, [null]);
  doc.hidden = true;
  await tick();
  assert.equal(calls, 1);
  const notes = [
    { kind: "info", text: "Pembaruan pada perkemahan di Bromo." },
    { kind: "new", text: "Ajak teman berkemah." },
    { kind: "fix", text: "Tenda bisa dilipat lagi." },
  ];
  result = Response.json({
    version: "build-b",
    notes: [...notes, null, { kind: "other", text: "x" }],
  });
  doc.hidden = false;
  doc.dispatchEvent(new Event("visibilitychange"));
  await flush();
  const update = { version: "build-b", notes };
  assert.deepEqual(seen, [null, update]);
  result = new Response("updating", { status: 503 });
  await tick();
  result = new Response("<html>offline</html>");
  await tick();
  assert.equal(seen.length, 2);
  result = Response.json({ version: "legacy" });
  await tick();
  assert.deepEqual(seen.at(-1), { version: "legacy", notes: [] });
  result = Response.json({ version: "build-a" });
  await tick();
  assert.equal(seen.at(-1), null, "rollback cancels the notification");
  result = Response.json({ version: "build-c" });
  const pending = tick();
  stop();
  await pending;
  assert.equal(signal.aborted, true);
  assert.equal(tick, undefined);
  doc.dispatchEvent(new Event("visibilitychange"));
  await flush();
  assert.equal(calls, 7);
  assert.deepEqual(seen, [null, update, { version: "legacy", notes: [] }, null]);
});

test("a broken tab reloads once per newer release, and never for the version it runs", async (t) => {
  const { reloadWhenOutdated } = await import("../src/lib/game-version.ts");
  const saved = new Map();
  let reloads = 0;
  let version = "build-a";
  const old = Object.getOwnPropertyDescriptors(globalThis);
  const fakes = {
    document: { hidden: false, addEventListener() {}, removeEventListener() {} },
    window: { setInterval: () => 0, clearInterval() {} },
    sessionStorage: { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v) },
    location: { reload: () => reloads++ },
    fetch: async () => (version ? Response.json({ version }) : new Response("", { status: 502 })),
  };
  for (const [key, value] of Object.entries(fakes))
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  t.after(() => {
    for (const key of Object.keys(fakes))
      if (old[key]) Object.defineProperty(globalThis, key, old[key]);
      else delete globalThis[key];
  });
  const open = async () => {
    const stop = reloadWhenOutdated();
    await new Promise((done) => setTimeout(done, 5));
    stop();
    return reloads;
  };
  assert.equal(await open(), 0);
  version = "";
  assert.equal(await open(), 0, "a server that is restarting");
  version = "build-b";
  assert.equal(await open(), 1);
  assert.equal(await open(), 1, "no reload loop");
  version = "build-c";
  assert.equal(await open(), 2);
});
