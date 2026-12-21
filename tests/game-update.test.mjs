import assert from "node:assert/strict";
import test from "node:test";

globalThis.__GAME_BUILD_ID__ = "build-a";
const { watchGameVersion } = await import("../src/lib/game-version.ts");
delete globalThis.__GAME_BUILD_ID__;

test("the version endpoint serves the running build without browser or proxy caching", async () => {
  const { default: server } = await import("../src/server.ts");
  const response = await server.fetch(new Request("https://world.test/game-version"));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), { version: "build-a" });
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
  result = Response.json({ version: "build-b" });
  doc.hidden = false;
  doc.dispatchEvent(new Event("visibilitychange"));
  await flush();
  assert.deepEqual(seen, [null, "build-b"]);
  result = new Response("updating", { status: 503 });
  await tick();
  result = new Response("<html>offline</html>");
  await tick();
  assert.equal(seen.length, 2);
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
  assert.equal(calls, 6);
  assert.deepEqual(seen, [null, "build-b", null]);
});
