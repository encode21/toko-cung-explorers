import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

globalThis.__GAME_BUILD_ID__ = "build-a";
const { watchGameVersion } = await import("../src/lib/game-version.ts");
delete globalThis.__GAME_BUILD_ID__;

test("the build collects only player-facing lines from all commits in this push", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "game-notes-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const event = join(dir, "push.json");
  function build(...messages) {
    writeFileSync(event, JSON.stringify({ commits: messages.map((message) => ({ message })) }));
    return JSON.parse(
      execFileSync(process.execPath, ["scripts/game-release-notes.mjs"], {
        env: { ...process.env, GITHUB_EVENT_PATH: event },
        encoding: "utf8",
      }),
    );
  }
  assert.deepEqual(
    build(
      'Internal title\n\nGame-New: Lihat isi pembaruan sebelum memilih "Nanti".\nTechnical details',
      "Fix display\r\n\r\nGame-Fix: Tombol terlihat di layar pendek.\r\nGame-New:  ",
      'Merge\n\nGame-New: Lihat isi pembaruan sebelum memilih "Nanti".',
    ),
    [
      { kind: "new", text: 'Lihat isi pembaruan sebelum memilih "Nanti".' },
      { kind: "fix", text: "Tombol terlihat di layar pendek." },
    ],
  );
  assert.deepEqual(build("Internal change\n\nFix: private details"), []);
});

test("the version endpoint serves the running build without browser or proxy caching", async () => {
  const { default: server } = await import("../src/server.ts");
  const response = await server.fetch(new Request("https://world.test/game-version"));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const payload = await response.json();
  assert.equal(payload.version, "build-a");
  assert.ok(Array.isArray(payload.notes));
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
  const note = { kind: "new", text: "Baca ringkasan pembaruan." };
  result = Response.json({ version: "build-b", notes: [note, null, { kind: "other", text: "x" }] });
  doc.hidden = false;
  doc.dispatchEvent(new Event("visibilitychange"));
  await flush();
  const update = { version: "build-b", notes: [note] };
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
