// node --test relay/  — relay server + browser adapter against a real socket.
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { after, before, test } from "node:test";
import { createKalderaBook } from "./kaldera.mjs";
import { createRelay, verifyToken } from "./server.mjs";
import { RelayChannel } from "../src/net/relay.ts";
import { sharedAvatarModel } from "../src/net/avatar-model.ts";

const SECRET = "test-secret";
const sign = (claims, secret = SECRET) => {
  const enc = (v) => Buffer.from(JSON.stringify(v)).toString("base64url");
  const unsigned = `${enc({ alg: "HS256", typ: "JWT" })}.${enc(claims)}`;
  return `${unsigned}.${crypto.createHmac("sha256", secret).update(unsigned).digest("base64url")}`;
};
const token = (channel = "ch-1", conn = "c1", ttl = 90) =>
  sign({
    world_realtime: true,
    world_channel: channel,
    connection_id: conn,
    exp: Math.floor(Date.now() / 1000) + ttl,
  });

let relay;
let url;
const dir = mkdtempSync(tmpdir() + "/relay-world-");
before(async () => {
  const kalderaPath = dir + "/records.sqlite";
  const book = createKalderaBook(kalderaPath);
  book.clear({ id: "champion", name: "Sari" }, 1, 3, 3600);
  book.close();
  relay = createRelay({ secret: SECRET, sweepMs: 200, ratePerSec: 5, burst: 5, kalderaPath });
  await new Promise((r) => relay.server.listen(0, r));
  url = `ws://127.0.0.1:${relay.server.address().port}/realtime/ws`;
});
after(async () => {
  await relay.close();
  rmSync(dir, { recursive: true, force: true });
});

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function join(topic, key, tok) {
  const ch = new RelayChannel(url, topic, key, () => tok);
  return new Promise((resolve) => ch.subscribe((status, err) => resolve({ ch, status, err })));
}

test("verifyToken accepts valid tokens and rejects tampered, expired or foreign ones", () => {
  assert.equal(verifyToken(token(), SECRET).world_channel, "ch-1");
  assert.equal(verifyToken(token("ch-1", "c1", -1), SECRET), null);
  assert.equal(
    verifyToken(sign({ world_realtime: true, world_channel: "x", exp: 9e9 }, "other"), SECRET),
    null,
  );
  assert.equal(verifyToken(sign({ world_channel: "x", exp: 9e9 }), SECRET), null);
  assert.equal(verifyToken(token().slice(0, -2) + "xx", SECRET), null);
});

test("broadcast reaches peers but not the sender; presence syncs and clears on leave", async () => {
  const a = await join("world:ch-1", "pa", token("ch-1", "a"));
  const b = await join("world:ch-1", "pb", token("ch-1", "b"));
  assert.equal(a.status, "SUBSCRIBED");
  const gotA = [];
  const gotB = [];
  a.ch.on("broadcast", { event: "state" }, ({ payload }) => gotA.push(payload));
  b.ch.on("broadcast", { event: "state" }, ({ payload }) => gotB.push(payload));
  assert.equal(await a.ch.send({ type: "broadcast", event: "state", payload: { x: 1 } }), "ok");
  await a.ch.track({ name: "A", kalderaTier: 4 });
  await b.ch.track({ name: "B" });
  await wait(100);
  assert.deepEqual(gotB, [{ x: 1, id: "a" }]);
  assert.deepEqual(gotA, []);
  assert.deepEqual(Object.keys(b.ch.presenceState()).sort(), ["a", "b"]);
  assert.equal(b.ch.presenceState().a[0].name, "A");
  assert.equal(b.ch.presenceState().a[0].kalderaTier, undefined);
  a.ch.close();
  await wait(100);
  assert.deepEqual(Object.keys(b.ch.presenceState()), ["b"]);
  b.ch.close();
});

test("only the two built-in character models may be shared through presence", () => {
  assert.equal(sharedAvatarModel("aether"), "aether");
  assert.equal(sharedAvatarModel("oguri"), "oguri");
  for (const value of [undefined, null, "oguri.glb", "valeriy", "/assets/other.glb", ["aether"]])
    assert.equal(sharedAvatarModel(value), undefined);
});

for (const [venue, mode, model] of [
  ["gun", "deathmatch", "aether"],
  ["sword", "hunt", "aether"],
  ["gun", "deathmatch", "oguri"],
  ["sword", "hunt", "oguri"],
]) {
  test(`Late ${mode} joiners see ${model} from World`, { timeout: 5000 }, async (t) => {
    const channel = "models-" + venue + "-" + model;
    const claims = (id, inside) => ({
      sub: id,
      world_realtime: true,
      world_channel: channel,
      connection_id: "tab-" + id,
      exp: Date.now() / 1000 + 90,
      visit: inside ? { venue, visitId: "visit-" + id } : undefined,
    });
    const topic = "world:" + channel;
    let auth = sign(claims("a", false));
    const sender = new RelayChannel(url, topic, "tab-a", () => auth);
    t.after(() => sender.close());
    await new Promise((resolve) => sender.subscribe(resolve));
    const nextRoom = (client) =>
      new Promise((resolve) =>
        client.on("broadcast", { event: "arena_state" }, ({ payload }) => {
          if (payload.room) resolve(payload.room);
        }),
      );
    const hosting = nextRoom(sender);
    await sender.track({ avatarModel: sharedAvatarModel(model), pose: { id: "tab-a" } });
    auth = sign(claims("a", true));
    sender.refreshAuth();
    await sender.send({ type: "broadcast", event: "arena", payload: { action: "create", mode } });
    const room = await hosting;
    const { ch: peer } = await join(topic, "tab-b", sign(claims("b", true)));
    t.after(() => peer.close());
    const joined = nextRoom(peer);
    await peer.send({
      type: "broadcast",
      event: "arena",
      payload: { action: "join", id: room.id },
    });
    const match = await joined;
    const fighter = match.players.find((player) => player.id === "a");
    const remote = () => peer.presenceState()[fighter.connection][0];
    assert.equal(remote().inArena, true);
    assert.equal(remote().pose, undefined);
    assert.equal(sharedAvatarModel(remote().avatarModel), model);

    const changed = new Promise((resolve) => peer.on("presence", { event: "sync" }, resolve));
    await sender.track({ avatarModel: sharedAvatarModel(null) });
    await changed;
    assert.equal(sharedAvatarModel(remote().avatarModel), undefined);
    assert.equal(remote().inArena, true);
  });
}

test("a World peer sees the blade earned by the signed account after a restart", async (t) => {
  const a = await join(
    "world:kaldera",
    "a",
    sign({
      world_realtime: true,
      world_channel: "kaldera",
      connection_id: "a",
      sub: "champion",
      exp: 9e9,
    }),
  );
  const b = await join("world:kaldera", "b", token("kaldera", "b"));
  t.after(() => {
    a.ch.close();
    b.ch.close();
  });
  await a.ch.track({ kalderaTier: 1 });
  await wait(100);
  assert.equal(b.ch.presenceState().a[0].kalderaTier, 4);
  await a.ch.track({ hideKalderaBlade: true });
  await wait(100);
  assert.equal(b.ch.presenceState().a[0].hideKalderaBlade, true);
  await a.ch.track({ hideKalderaBlade: false });
  await wait(100);
  assert.equal(b.ch.presenceState().a[0].hideKalderaBlade, false);
  assert.equal(b.ch.presenceState().a[0].kalderaTier, 4);
});

test("a peer sees the equipped rod, cast, wait, reel and clear without private cast data", async (t) => {
  const a = await join("world:rods", "a", token("rods", "a"));
  const b = await join("world:rods", "b", token("rods", "b"));
  t.after(() => {
    a.ch.close();
    b.ch.close();
  });
  const seen = [];
  b.ch.on("broadcast", { event: "state" }, ({ payload }) => seen.push(payload.rod));
  const modes = ["carry", "ready", "cast", "wait", "reel"];
  for (const mode of modes) {
    const rod = { rodId: "aurora", mode, biteAt: 123, catch: "hidden" };
    const payload = { id: "a", anim: mode === "carry" ? "Walk" : "CarryBox", rod };
    assert.equal(await a.ch.send({ type: "broadcast", event: "state", payload }), "ok");
    // This fixture allows a burst of five. Wait for the float to land before the last three events.
    if (mode === "cast") await wait(260);
  }
  const cleared = { id: "a", rod: null };
  assert.equal(await a.ch.send({ type: "broadcast", event: "state", payload: cleared }), "ok");
  await wait(100);
  assert.deepEqual(seen, [...modes.map((mode) => ({ rodId: "aurora", mode })), null]);
});

test("ordinary jumps show a parcel or shoulder rod without leaking cargo data", async (t) => {
  const a = await join("world:jumpitems", "a", token("jumpitems", "a"));
  const b = await join("world:jumpitems", "b", token("jumpitems", "b"));
  t.after(() => {
    a.ch.close();
    b.ch.close();
  });
  const seen = [];
  b.ch.on("broadcast", { event: "state" }, ({ payload }) => seen.push(payload));
  const send = (payload) =>
    a.ch.send({ type: "broadcast", event: "state", payload: { id: "a", ...payload } });
  const rod = { mode: "carry", rodId: "bamboo" };
  await a.ch.track({ pose: { id: "a", anim: "Jump", parcel: true } });
  await send({ anim: "JumpFall", parcel: true });
  await send({ anim: "Jump", rod });
  await send({ anim: "Parachute", rod, parcel: true });
  await send({ anim: "JumpLand", parcel: { private: "secret" } });
  await wait(100);
  assert.equal(b.ch.presenceState().a[0].pose.parcel, true);
  assert.deepEqual(seen, [
    { id: "a", anim: "JumpFall", parcel: true },
    { id: "a", anim: "Jump", rod },
    { id: "a", anim: "Parachute", rod: null },
    { id: "a", anim: "JumpLand" },
  ]);
});

test("presence shares the shoulder rod with late arrivals and clears it on incompatible poses", async (t) => {
  const a = await join("world:shoulder", "a", token("shoulder", "a"));
  const rod = { rodId: "bamboo", mode: "carry" };
  const track = (pose) => a.ch.track({ pose: { id: "a", rod, ...pose } });
  await track({ rod: { ...rod, title: "hidden" } });
  await wait(60);
  const b = await join("world:shoulder", "b", token("shoulder", "b"));
  t.after(() => {
    a.ch.close();
    b.ch.close();
  });
  await wait(60);
  assert.deepEqual(b.ch.presenceState().a[0].pose.rod, rod);
  const seen = [];
  b.ch.on("presence", { event: "sync" }, () => seen.push(b.ch.presenceState().a[0].pose.rod));
  await track({ anim: "JetSki:1" });
  await track({ anim: "CarryBox", rod: { rodId: "unknown", mode: "wait" } });
  await track({ anim: "Run", rod: { ...rod, mode: "cast" } });
  await track({ anim: "CarryBox", rod: { ...rod, mode: "unknown" } });
  await wait(100);
  assert.deepEqual(seen, [null, null, null, null]);
});

test("entering Markas Cawang clears the gate pose until the player returns", async (t) => {
  const claims = {
    world_realtime: true,
    world_channel: "cawang",
    connection_id: "a",
    sub: "player-a",
    exp: Math.floor(Date.now() / 1000) + 90,
  };
  let auth = sign(claims);
  const player = new RelayChannel(url, "world:cawang", "a", () => auth);
  await new Promise((resolve) => player.subscribe(resolve));
  const { ch: outside } = await join("world:cawang", "b", token("cawang", "b"));
  t.after(() => {
    player.close();
    outside.close();
  });
  const seen = [];
  outside.on("broadcast", { event: "state" }, ({ payload }) => seen.push(payload));
  const pose = { x: 298, y: 0.83, z: -46, ry: 0 };
  const track = () => player.track({ pose, available: true });
  const move = () => player.send({ type: "broadcast", event: "state", payload: pose });
  const peer = () => outside.presenceState().a[0];
  await track();
  await wait(60);
  assert.equal(peer().pose.x, 298);
  auth = sign({ ...claims, visit: { venue: "gun", visitId: "ticket" } });
  player.refreshAuth();
  await wait(60);
  assert.equal(peer().inArena, true);
  assert.equal(peer().available, false);
  assert.equal(peer().pose, undefined);
  await track();
  await move();
  const { ch: late } = await join("world:cawang", "c", token("cawang", "c"));
  t.after(() => late.close());
  await wait(60);
  assert.equal(late.presenceState().a[0].pose, undefined);
  assert.equal(seen.length, 0);
  auth = sign(claims);
  player.refreshAuth();
  await track();
  await move();
  await wait(60);
  assert.equal(peer().inArena, false);
  assert.equal(peer().available, true);
  assert.deepEqual(seen, [{ ...pose, id: "a" }]);
});

test("only signed fish records reach peers through poses and presence", async () => {
  const a = await join("world:fish", "a", token("fish", "a"));
  const b = await join("world:fish", "b", token("fish", "b"));
  const seen = [];
  b.ch.on("broadcast", { event: "state" }, ({ payload }) => seen.push(payload.trophy));
  const proof = crypto.createHmac("sha256", SECRET).update("fish:fish:a:koi:357").digest("hex");
  const record = { fishId: "koi", bestCm: 35.7 };
  const pose = { id: "a", anim: "CarryBox", trophy: { ...record, proof } };
  const send = (payload) => a.ch.send({ type: "broadcast", event: "state", payload });
  await send(pose);
  await send({ ...pose, trophy: { ...pose.trophy, bestCm: 120 } });
  await send({ ...pose, id: "b" });
  await a.ch.track({ pose });
  await wait(100);
  assert.deepEqual(seen, [record, undefined, undefined]);
  assert.deepEqual(b.ch.presenceState().a[0].pose.trophy, record);
  a.ch.close();
  b.ch.close();
});

test("a signed fish stays visible throughout an ordinary jump and in presence", async (t) => {
  const a = await join("world:jumpfish", "a", token("jumpfish", "a"));
  const b = await join("world:jumpfish", "b", token("jumpfish", "b"));
  t.after(() => {
    a.ch.close();
    b.ch.close();
  });
  const proof = crypto.createHmac("sha256", SECRET).update("fish:jumpfish:a:koi:357").digest("hex");
  const fish = { fishId: "koi", bestCm: 35.7, show: 1 };
  const pose = (anim) => ({ id: "a", anim, trophy: { ...fish, proof } });
  const seen = [];
  b.ch.on("broadcast", { event: "state" }, ({ payload }) => seen.push(payload));
  const phases = ["JumpAnticipation", "Jump", "JumpFall", "JumpLand"];
  for (const anim of phases) {
    if (anim === "Jump") await a.ch.track({ pose: pose(anim) });
    assert.equal(await a.ch.send({ type: "broadcast", event: "state", payload: pose(anim) }), "ok");
  }
  await wait(100);
  assert.deepEqual(
    seen,
    phases.map((anim) => ({ id: "a", anim, trophy: fish })),
  );
  assert.deepEqual(b.ch.presenceState().a[0].pose.trophy, fish);
});

test("a jump still requires a verified fish and unrelated poses hide it", async (t) => {
  const a = await join("world:hidefish", "a", token("hidefish", "a"));
  const b = await join("world:hidefish", "b", token("hidefish", "b"));
  t.after(() => {
    a.ch.close();
    b.ch.close();
  });
  const proof = crypto.createHmac("sha256", SECRET).update("fish:hidefish:a:koi:357").digest("hex");
  const seen = [];
  b.ch.on("broadcast", { event: "state" }, ({ payload }) => seen.push(payload.trophy));
  for (const anim of ["Parachute", "Swim", "Sit", "Jump"]) {
    const trophy = { fishId: "koi", bestCm: anim === "Jump" ? 120 : 35.7, proof };
    const payload = { id: "a", anim, trophy };
    assert.equal(await a.ch.send({ type: "broadcast", event: "state", payload }), "ok");
  }
  await wait(100);
  assert.deepEqual(seen, [undefined, undefined, undefined, undefined]);
});

test("showing a fish shares only a tap number and a verified fish, never rod, proof or text", async (t) => {
  const a = await join("world:show", "a", token("show", "a"));
  const b = await join("world:show", "b", token("show", "b"));
  t.after(() => {
    a.ch.close();
    b.ch.close();
  });
  const seen = [];
  b.ch.on("broadcast", { event: "state" }, ({ payload }) => seen.push(payload.trophy));
  const proof = crypto.createHmac("sha256", SECRET).update("fish:show:a:koi:357").digest("hex");
  const record = { fishId: "koi", bestCm: 35.7 };
  const pose = { id: "a", anim: "CarryBox", rod: { rodId: "sun", mode: "reel" } };
  const send = (show, bestCm = record.bestCm) =>
    a.ch.send({
      type: "broadcast",
      event: "state",
      payload: { ...pose, trophy: { ...record, bestCm, proof, show, name: "hidden" } },
    });
  await send(1);
  await send(2, 115);
  await send("text");
  await send(2147483648);
  await a.ch.track({ pose: { ...pose, trophy: { ...record, proof, show: 2 } } });
  await wait(100);
  assert.deepEqual(seen, [{ ...record, show: 1 }, undefined, record, record]);
  assert.deepEqual(b.ch.presenceState().a[0].pose, {
    id: "a",
    anim: "CarryBox",
    rod: null,
    trophy: { ...record, show: 2 },
  });
});

test("players cannot speak as the GM or as another player", async () => {
  const lease = (conn, extra) =>
    sign({ world_realtime: true, world_channel: "id", connection_id: conn, exp: 9e9, ...extra });
  const victim = await join("world:id", "victim", lease("victim", { sub: "u-victim" }));
  const evil = await join("world:id", "victim", lease("evil", { sub: "u-evil", name: "Budi" }));
  const legacy = await join("world:id", "old", lease("old"));
  const got = [];
  for (const event of ["chat", "state", "vehicle_pose", "traffic"])
    victim.ch.on("broadcast", { event }, ({ payload }) => got.push([event, payload]));
  await victim.ch.track({ userId: "u-victim" });
  await evil.ch.track({ userId: "u-victim", playerId: "u-victim", pose: { id: "victim" } });
  const say = (ch, event, payload) => ch.send({ type: "broadcast", event, payload });
  await say(evil.ch, "chat", { from: "gm", name: "GM Toko Cung", text: "palsu", at: "x" });
  await say(evil.ch, "state", { id: "victim" });
  await say(evil.ch, "vehicle_pose", { driver: "victim" });
  await say(evil.ch, "traffic", { host: "victim" });
  await say(legacy.ch, "chat", { from: "gm", name: "GM Toko Cung", text: "palsu" });
  await wait(100);
  const [chat, state, vehicle, traffic, old] = got.map(([, p]) => p);
  assert.deepEqual([chat.from, chat.name, chat.text], ["evil", "Budi", "palsu"]);
  assert.ok(Number.isFinite(chat.at));
  assert.deepEqual([state.id, vehicle.driver, traffic.host], ["evil", "evil", "evil"]);
  assert.deepEqual([old.from, old.name], ["old", "Pemain"]);
  const roster = victim.ch.presenceState();
  assert.equal(roster.victim[0].userId, "u-victim");
  assert.deepEqual(
    [roster.evil[0].userId, roster.evil[0].playerId, roster.evil[0].pose.id],
    ["u-evil", "u-evil", "evil"],
  );
  const anonymous = await join(
    "world:id",
    "x",
    sign({ world_realtime: true, world_channel: "id", exp: 9e9 }),
  );
  assert.equal(anonymous.status, "CHANNEL_ERROR");
  for (const p of [victim, evil, legacy]) p.ch.close();
});

test("rooms are isolated and a token cannot join another room", async () => {
  const bad = await join("world:ch-2", "px", token("ch-1", "x"));
  assert.equal(bad.status, "CHANNEL_ERROR");
  assert.match(bad.err.message, /topic_not_allowed/);
  const forged = await join(
    "world:ch-1",
    "py",
    sign({ world_realtime: true, world_channel: "ch-1", exp: 9e9 }, "nope"),
  );
  assert.equal(forged.status, "CHANNEL_ERROR");
});

test("expired lease is closed; refreshed lease keeps the socket open", async () => {
  const stale = await join("world:ch-3", "p1", token("ch-3", "s", 1));
  const kept = { tok: token("ch-3", "k", 1) };
  const ch = new RelayChannel(url, "world:ch-3", "p2", () => kept.tok);
  const statuses = [];
  await new Promise((r) => ch.subscribe((s) => (statuses.push(s), r())));
  kept.tok = token("ch-3", "k", 90);
  ch.refreshAuth();
  await wait(2200); // both 1s tokens are past exp; the sweeper runs every 200ms
  assert.equal(stale.ch.state, "closed");
  assert.equal(ch.state, "joined");
  assert.deepEqual(statuses, ["SUBSCRIBED"]);
  ch.close();
});

test("excess messages are dropped without disconnecting", async () => {
  const a = await join("world:ch-4", "pa", token("ch-4", "a"));
  const b = await join("world:ch-4", "pb", token("ch-4", "b"));
  let n = 0;
  b.ch.on("broadcast", { event: "spam" }, () => n++);
  for (let i = 0; i < 20; i++) await a.ch.send({ type: "broadcast", event: "spam", payload: i });
  await wait(100);
  assert.ok(n >= 5 && n < 20, `delivered ${n}`);
  assert.equal(a.ch.state, "joined");
  a.ch.close();
  b.ch.close();
});

test("Laravel GM chat endpoint broadcasts only to the token's room", async () => {
  const p = await join("world:ch-5", "pa", token("ch-5", "a"));
  const got = [];
  p.ch.on("broadcast", { event: "chat" }, ({ payload }) => got.push(payload));
  const base = url.replace("ws://", "http://").replace("/realtime/ws", "");
  const post = (tok, topic) =>
    fetch(`${base}/realtime/v1/api/broadcast`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${tok}`,
        apikey: "ignored",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        messages: [{ topic, event: "chat", private: true, payload: { text: "halo" } }],
      }),
    });
  const gm = sign({ world_realtime: true, world_channel: "ch-5", exp: 9e9 });
  assert.equal((await post(gm, "world:ch-5")).status, 202);
  assert.equal((await post(gm, "world:ch-6")).status, 403);
  // A player's own lease must not reach the server-only endpoint.
  assert.equal((await post(token("ch-5", "a"), "world:ch-5")).status, 403);
  assert.equal((await post("bad", "world:ch-5")).status, 401);
  const health = await fetch(`${base}/health`);
  assert.equal(health.status, 200);
  assert.equal((await health.json()).sports, true);
  await wait(100);
  assert.deepEqual(got, [{ text: "halo" }]);
  p.ch.close();
});

function sportsVisitors(t) {
  const clients = [];
  t.after(() => clients.forEach(({ ch }) => ch.close()));
  async function visitor(id, venue = "gbk", channel = "stadium") {
    const tok = sign({
      world_realtime: true,
      world_channel: channel,
      connection_id: id,
      exp: Math.floor(Date.now() / 1000) + 90,
      visit: venue && { venue, courts: 1, visitId: id + "-ticket" },
    });
    const { ch, status } = await join("world:" + channel, id, tok);
    assert.equal(status, "SUBSCRIBED");
    const client = {
      ch,
      matches: [],
      send: (action, data = {}) =>
        ch.send({ type: "broadcast", event: "sports", payload: { action, ...data } }),
    };
    clients.push(client);
    ch.on("broadcast", { event: "sports_state" }, ({ payload }) => {
      if (payload.matches) client.matches = payload.matches;
      if (payload.error) client.error = payload.error;
    });
    return client;
  }
  return visitor;
}

test("Basketball shares the court and server score with a ticketed opponent", async (t) => {
  const visitor = sportsVisitors(t);
  const blue = await visitor("shooter", "basketball", "senayan");
  const red = await visitor("opponent", "basketball", "senayan");
  const outside = await visitor("visitor", "tennis", "senayan");
  const until = async (client, condition) => {
    for (let i = 0; i < 100; i++) {
      const m = client.matches[0];
      if (m && condition(m)) return;
      await wait(25);
    }
    assert.fail("Expected basketball state was not broadcast");
  };
  const wing = await visitor("wing", "basketball", "senayan");
  const corner = await visitor("corner", "basketball", "senayan");
  const fourth = await visitor("fourth", "basketball", "senayan");
  await blue.send("create", { court: 0, team: 0, size: 3 });
  await until(red, (m) => m.phase === "lobby" && m.players.length === 6);
  await red.send("join", { court: 0, team: 1 });
  await wing.send("join", { court: 0, team: 0 });
  await until(blue, (m) => m.players[1].id === "wing" && m.players[3].id === "opponent");
  await corner.send("join", { court: 0, team: 0 });
  await until(fourth, (m) => m.players[2].id === "corner");
  await fourth.send("join", { court: 0, team: 0 });
  for (let i = 0; !fourth.error && i < 40; i++) await wait(25);
  assert.match(fourth.error, /penuh/);
  await blue.send("start");
  await until(red, (m) => m.phase === "playing");
  await red.send("input", { x: 0, z: 0, hit: "shoot", score: [0, 11] });
  await blue.send("input", { x: -1, z: 0, hit: "pass" });
  await until(wing, (m) => m.carrier === 1);
  assert.deepEqual(wing.matches[0].score, [0, 0]);
  await wing.send("input", { x: 0, z: 0, hit: "shoot" });
  // A defender can block the release between two relay snapshots.
  await until(red, (m) => m.basket.state === "shot" || m.basket.event === "block");
  const points = { miss: 0, block: 0, two: 2, three: 3 };
  await until(blue, (m) => Object.hasOwn(points, m.basket.event));
  const { score, tick, basket } = blue.matches[0];
  assert.deepEqual(score, [points[basket.event], 0]);
  await until(red, (m) => m.tick >= tick && m.score.join() === score.join());
  wing.ch.close();
  await until(blue, (m) => m.players[1].id === null);
  assert.equal(blue.matches[0].players.length, 6);
  assert.equal(outside.matches.length, 0);
});

test("GBK only accepts paid peers from the same channel, reserves both keepers and replaces disconnected players", async (t) => {
  const visitor = sportsVisitors(t);
  const host = await visitor("host");
  const peer = await visitor("peer");
  const others = [
    await visitor("no-ticket", null),
    await visitor("elsewhere", "tennis"),
    await visitor("other", "gbk", "other"),
  ];
  const watcher = await visitor("watcher");
  await host.send("create", { court: 0, team: 0, size: 1 });
  await wait(60);
  assert.equal(host.matches[0].phase, "lobby");
  await peer.send("join", { court: 0, team: 1 });
  await peer.send("start");
  await others[0].ch.send({
    type: "broadcast",
    event: "sports_state",
    payload: { matches: [{ phase: "forged" }] },
  });
  for (let i = 0; i < 6; i++) {
    const player = await visitor("player-" + i);
    await player.send("join", { court: 0, team: i % 2 });
  }
  await wait(80);
  assert.equal(watcher.matches[0].phase, "lobby");
  assert.equal(watcher.matches[0].players.filter((p) => p.id).length, 8);
  assert.ok(watcher.matches[0].players.filter((p) => p.keeper).every((p) => !p.id));
  assert.ok(others.every((c) => c.matches.length === 0));
  await watcher.send("join", { court: 0, team: 0 });
  await host.send("start");
  await wait(150);
  assert.match(watcher.error, /penuh/);
  const match = peer.matches[0];
  assert.equal(match.phase, "playing");
  assert.ok(match.tick > 0);
  const late = await visitor("late");
  const tick = watcher.matches[0].tick;
  await peer.send("tactic", { mode: 1, team: 0 });
  await peer.send("tactic", { mode: 8 });
  await peer.send("input", { x: 1, z: 0, hit: "sprint" });
  await watcher.send("tactic", { mode: -1 });
  await wait(160);
  for (const viewer of [host, watcher, late]) {
    const live = viewer.matches[0];
    assert.equal(live.phase, "playing");
    assert.ok(live.tick > tick);
    assert.deepEqual(live.tactics, [0, 1]);
    assert.ok(live.players.find((p) => p.id === "peer").boost > 0);
    assert.equal(live.players.filter((p) => p.id).length, 8);
  }
  await peer.send("input", { x: 1, z: 0, hit: "pass" });
  host.ch.close();
  await wait(170);
  assert.notEqual(peer.matches[0].host, "host");
  assert.ok(
    peer.matches[0].players.find((p) => p.id === "peer").x >
      match.players.find((p) => p.id === "peer").x,
  );
  assert.equal(peer.matches[0].players.filter((p) => p.id).length, 7);
  assert.ok(others.every((c) => c.matches.length === 0));
});

test("signed visit refresh enables solo, serves and releases the court on exit", async (t) => {
  let tok = token("club", "visitor");
  const ch = new RelayChannel(url, "world:club", "visitor", () => tok);
  t.after(() => ch.close());
  const updates = [];
  ch.on("broadcast", { event: "sports_state" }, ({ payload }) => updates.push(payload));
  await new Promise((resolve) => ch.subscribe(resolve));
  const send = (action, extra = {}) =>
    ch.send({ type: "broadcast", event: "sports", payload: { action, ...extra } });
  await send("solo", { team: 0, size: 2, court: 0 });
  await wait(40);
  assert.equal(updates.length, 0);
  tok = sign({
    world_realtime: true,
    world_channel: "club",
    connection_id: "visitor",
    exp: Math.floor(Date.now() / 1000) + 90,
    visit: { venue: "republic", visitId: "one", courts: 9 },
  });
  ch.refreshAuth();
  await send("solo", { team: 0, size: 2, court: 8 });
  await wait(90);
  const match = updates.at(-1).matches[0];
  assert.equal(match.phase, "playing");
  assert.equal(match.players.length, 4);
  assert.equal(match.players[0].id, "visitor");
  await send("input", { x: 0, z: 0, hit: "hit" });
  await wait(110);
  assert.equal(updates.at(-1).matches[0].serve, -1);
  await send("leave");
  await wait(70);
  assert.deepEqual(updates.at(-1).matches, []);
});
test("a lobby invitation reaches a friend elsewhere in the channel, and players cannot forge one", async (t) => {
  const enter = async (id, channel, visit) => {
    const claims = {
      sub: id,
      name: "Nama " + id,
      world_realtime: true,
      world_channel: channel,
      connection_id: id,
      exp: Date.now() / 1000 + 90,
      visit,
    };
    const { ch } = await join("world:" + channel, id, sign(claims));
    t.after(() => ch.close());
    const got = [];
    ch.on("broadcast", { event: "arena_invite" }, ({ payload }) => got.push(payload));
    return { ch, got };
  };
  const host = await enter("host", "ch-invite", { venue: "gun", visitId: "v1" });
  const friend = await enter("friend", "ch-invite");
  const other = await enter("friend", "ch-other");
  const say = (event, payload) => host.ch.send({ type: "broadcast", event, payload });
  await say("arena_invite", { name: "Admin" });
  await say("arena", { action: "create", mode: "capture", seats: 1 });
  await say("arena", { action: "invite", id: "friend" });
  await wait(100);
  assert.deepEqual(friend.got, [{ name: "Nama host" }]);
  assert.deepEqual(other.got, []);
});

test("arena chat stays in the room, teams keep secrets, and nobody can forge or flood it", async (t) => {
  const enter = async (id, name = "Nama " + id) => {
    const claims = {
      sub: id,
      name,
      world_realtime: true,
      world_channel: "ch-chat",
      connection_id: id,
      exp: Date.now() / 1000 + 90,
      visit: { venue: "gun", visitId: "v-" + id },
    };
    const { ch } = await join("world:ch-chat", id, sign(claims));
    t.after(() => ch.close());
    const got = [];
    let room;
    ch.on("broadcast", { event: "arena_chat" }, ({ payload }) => got.push(payload));
    ch.on("broadcast", { event: "arena_state" }, ({ payload }) => (room = payload));
    const say = (action, args) =>
      ch.send({ type: "broadcast", event: "arena", payload: { action, ...args } });
    return { ch, got, say, last: () => room };
  };
  const [a, b, c, out] = [
    await enter("a"),
    await enter("b", "Admin Toko Cung"),
    await enter("c"),
    await enter("d"),
  ];
  const texts = (v) => v.got.map((l) => l.text);
  await a.say("create", { mode: "deathmatch", seats: 1 });
  await wait(60);
  const id = a.last().room.id;
  // The third person only finds a place to watch.
  await b.say("join", { id });
  await wait(60);
  await c.say("join", { id });
  await wait(60);
  assert.equal(c.last().room.players.find((p) => p.id === "c").team, -1);
  await out.ch.send({ type: "broadcast", event: "arena_chat", payload: { text: "palsu" } });
  await out.say("chat", { text: "dari luar" });
  await b.say("chat", { text: "  " + "x".repeat(300), team: true });
  await wait(60);
  for (const v of [a, b, c]) assert.deepEqual(texts(v), ["x".repeat(120)]);
  assert.equal(a.got[0].name, "Pemain", "no fake staff");
  assert.deepEqual(texts(out), []);
  await b.say("ready");
  await wait(60);
  await a.say("start");
  await wait(120);
  await a.say("chat", { text: "rahasia", team: true });
  await b.say("chat", { text: "halo semua" });
  await c.say("chat", { text: "dia di kiri" });
  await wait(60);
  assert.deepEqual(texts(a).slice(1), ["rahasia", "halo semua"]);
  assert.deepEqual(texts(b).slice(1), ["halo semua"]);
  assert.deepEqual(texts(c).slice(1), ["halo semua", "dia di kiri"]);
  for (let i = 0; i < 6; i++) {
    await a.say("chat", { text: "spam " + i });
    await wait(150);
  }
  await wait(60);
  assert.ok(texts(b).filter((v) => v.startsWith("spam")).length <= 4);
  assert.match(texts(a).at(-1), /Tunggu/);
});
