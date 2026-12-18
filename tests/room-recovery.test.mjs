import assert from "node:assert/strict";
import test, { mock } from "node:test";
import { createRoomRecovery } from "../src/net/room-recovery.ts";

const settle = () => new Promise((r) => setImmediate(r));

test("a dropped room reconnects at once, then backs off while the server is away", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  let connected = false,
    allowed = true,
    joins = 0,
    asked = 0;
  const recovery = createRoomRecovery({
    current: () => true,
    connected: () => connected,
    online: () => true,
    authorize: async () => (asked++, allowed),
    reconnect: () => {
      joins++;
      connected = true;
    },
  });
  const pass = async (ms) => {
    mock.timers.tick(ms);
    await settle();
  };
  recovery.schedule(0);
  await pass(299);
  assert.equal(joins, 0);
  await pass(1);
  assert.equal(joins, 1);
  recovery.connected();
  // The server refuses: the second try waits 4 s, not 300 ms.
  connected = false;
  allowed = false;
  recovery.schedule(0);
  await pass(300);
  assert.equal(asked, 2);
  await pass(3999);
  assert.equal(asked, 2);
  await pass(1);
  assert.equal(asked, 3);
  assert.equal(joins, 1);
  recovery.dispose();
  mock.timers.reset();
});
