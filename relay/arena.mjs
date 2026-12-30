import { randomUUID } from "node:crypto";
import {
  DT,
  chatLimit,
  gunModes,
  gunTeamSize,
  gunSpectators,
  duelModes,
  fields,
  gunMaps,
  playable,
  clamp,
  outfits,
  dungeonOutfits,
  stages,
} from "./arena-world.mjs";
import { fighter, start, finish, tick, retry } from "./combat.mjs";
import { newBrain, think } from "./bots.mjs";

const actions = [
  "fire",
  "lob",
  "jump",
  "slide",
  "dash",
  "hook",
  "swap",
  "reload",
  "one",
  "two",
  "ultimate",
  "parry",
  "nade",
  "smoke",
  "give",
  "knife",
];
export const RESERVED_NAME = /\bgm\b|game\s*master|admin|toko\s*cung/i;
/** One message per this many ms, after a short burst. */
const PACE = 1500;
/** How long a dropped player keeps the slot. Only 1v1 waits, so there it is shared by the whole match. */
const HOLD = 30000;
const waits = (m) => m.mode !== "hunt" && m.size === 1;
const number = (v, limit) => (Number.isFinite(v) ? clamp(v, -limit, limit) : 0);
const seated = (m, t) => m.players.filter((p) => p.team === t).length;
/** No seat left, not even one held by a bot, and no room to watch. */
const full = (m) =>
  m.players.filter((p) => !p.bot && p.team >= 0).length >= 2 * m.seats &&
  seated(m, -1) >= gunSpectators;
function allowed(r, a) {
  const m = r.match;
  if (m.phase !== "lobby" && !(m.phase === "play" && m.mode === "hunt" && m.stage < 3))
    return false;
  if (m.gun ? full(m) : m.players.length >= (m.mode === "hunt" ? 5 : 2)) return false;
  return m.access === "public" || r.invites.has(a.id);
}
function balanced(m) {
  const count = (t) => m.players.filter((p) => p.team === t).length;
  return (
    m.mode === "hunt" ||
    (count(0) > 0 && count(0) === count(1) && count(0) <= (m.gun ? m.seats : 1))
  );
}
/** `reach` finds the socket of a player anywhere in that channel. */
export function createArena(send, book, reach) {
  const groups = new Map();
  let lines = 0;
  /** Tk. 5 and Tk. 6 open up once the boss before them fell, at this difficulty or a harder one. */
  const opened = (id, level, stage) =>
    stage < 4 || !!book?.records(id).some((v) => v.stage >= stage - 1 && v.level >= level);
  const from = (id, level, stage) =>
    [4, 5].includes(stage) && opened(id, level, stage) ? stage : 0;
  function state(a, error) {
    if (!a?.ws || a.ws.bufferedAmount > 128 * 1024) return;
    const m = a.room?.match ?? null;
    const payload = {
      // The client knows the base map. Red Rock only needs the broken section IDs.
      room: m && Object.hasOwn(fields, m.field ?? "") ? { ...m, map: undefined } : m,
      error,
      outfit: a.outfit,
      kit: a.kit,
    };
    if (book && a.room?.match.phase !== "play") {
      if (a.group.gun) payload.career = book.gunner(a.id);
      else {
        payload.medals = book.records(a.id);
        payload.fights = book.fights(a.id);
        payload.attempts = book.attempts(a.id);
        payload.leaders = book.leaders(a.id);
      }
    }
    if (!a.room) {
      payload.rooms = [];
      for (const r of a.group.rooms) {
        const m = r.match;
        if (allowed(r, a))
          payload.rooms.push({
            id: m.id,
            mode: m.mode,
            host: m.players.find((p) => p.id === m.host)?.name,
            // A newcomer takes the seat of a bot, so only people count.
            count: m.players.filter((p) => !m.gun || (!p.bot && p.team >= 0)).length,
            seats: m.seats,
            field: m.field,
            level: m.level,
            from: m.from ?? 0,
            stage: m.phase === "play" ? m.stage : null,
            invited: r.invites.has(a.id),
          });
      }
    } else if (m.host === a.id && (m.access === "friends" || (m.gun && m.phase === "lobby"))) {
      payload.invited = [...a.room.invites];
      payload.available = [...a.group.members.values()]
        .filter((v) => v.ws && !v.room)
        .map((v) => ({ id: v.id, name: v.name, invited: a.room.invites.has(v.id) }));
    }
    send(a.ws, { t: "bc", event: "arena_state", payload });
  }
  function notify(g) {
    for (const a of g.members.values()) state(a);
  }
  function pause(m, now) {
    const deadlines = m.players.filter((p) => p.team >= 0 && p.offline).map((p) => p.offline);
    m.pause =
      m.phase === "play" && waits(m) && deadlines.length
        ? Math.max(0, Math.ceil((Math.min(...deadlines) - now) / 1000))
        : 0;
  }
  /** Once per finished gun match. Whoever left early gets nothing. */
  function settle(m) {
    if (!book || !m.gun || m.phase !== "done" || m.settled === m.game) return;
    m.settled = m.game;
    for (const p of m.players) if (!p.bot && p.team >= 0) book.fought(p, p.team === m.winner);
  }
  function newBot(m, team, kit) {
    let n = 1;
    while (m.players.some((v) => v.id === "bot-" + n)) n++;
    return {
      ...fighter("bot-" + n, "Bot " + n, team, kit),
      outfit: n % outfits.length,
      bot: true,
      ready: true,
    };
  }
  function leave(a, remove = false) {
    const g = a.group,
      r = a.room;
    if (r) {
      const m = r.match,
        p = a.player;
      const seat = m.players.indexOf(p);
      m.players.splice(seat, 1);
      r.inputs.delete(a.id);
      const humans = m.players.filter((v) => !v.bot);
      if (!humans.length) g.rooms.delete(r);
      else {
        if (m.host === a.id) {
          m.host = (humans.find((v) => !v.offline) ?? humans[0]).id;
          if (m.mode === "hunt") m.from = from(m.host, m.level, m.from);
        }
        if (m.phase === "play" && p.team >= 0) {
          if (m.mode === "hunt") {
            if (!m.players.some((v) => !v.waiting)) finish(m, 1, "Kelompok keluar");
          } else if (!m.players.some((v) => v.team === p.team)) {
            finish(m, 1 - p.team, "Lawan keluar");
            settle(m);
          } else if (m.gun) {
            // A bot takes over the body where it stands, so the team keeps its number.
            const fresh = {
              deaths: 0,
              assists: 0,
              heads: 0,
              best: 0,
              badges: {},
              use: 0,
              offline: 0,
            };
            m.players.splice(seat, 0, {
              ...p,
              dealt: 0,
              objectives: 0,
              ...fresh,
              connection: undefined,
              ...newBot(m, p.team, p.kit),
            });
          }
        }
        pause(m, Date.now());
      }
      a.room = null;
      a.player = null;
    }
    if (remove) {
      g.members.delete(a.id);
      if (a.ws) a.ws.arena = null;
      if (!g.members.size) groups.delete(g.key);
    }
    notify(g);
  }
  function auth(ws, visit) {
    const { player: id, channel, name, connection } = ws.session;
    const venue = visit?.venue,
      key = channel + "/" + venue;
    if (ws.arena && (ws.arena.visit !== visit?.visitId || ws.arena.group.key !== key))
      leave(ws.arena, true);
    if (!id || !visit?.visitId || !["gun", "sword"].includes(venue)) return;
    if (!groups.has(key))
      groups.set(key, { key, gun: venue === "gun", members: new Map(), rooms: new Set() });
    const g = groups.get(key);
    let a = g.members.get(id);
    if (a && (a.visit !== visit.visitId || (a.player?.offline && a.player.offline <= Date.now()))) {
      leave(a, true);
      groups.set(key, g);
      a = null;
    }
    if (!a) {
      a = { id, name: name || "Explorer", group: g, visit: visit.visitId, kit: 0 };
      g.members.set(id, a);
    }
    if (a.ws && a.ws !== ws) {
      a.ws.arena = null;
      a.room?.inputs.delete(a.id);
    }
    if (a.ws !== ws) a.seq = -1;
    a.ws = ws;
    ws.arena = a;
    if (a.player) {
      if (a.player.offline) a.player.spare = a.player.offline - Date.now();
      a.player.offline = 0;
      a.player.connection = connection;
      pause(a.room.match, Date.now());
    }
    notify(g);
  }
  function disconnect(ws) {
    const a = ws.arena;
    if (!a) return;
    ws.arena = null;
    a.ws = null;
    if (!a.room || a.room.match.phase !== "play") return leave(a, true);
    a.room.inputs.delete(a.id);
    const m = a.room.match;
    a.player.offline = Date.now() + (waits(m) ? (a.player.spare ?? HOLD) : HOLD);
    pause(m, Date.now());
    notify(a.group);
  }
  function join(a, r) {
    const m = r.match;
    const count = (t) => m.players.filter((v) => v.team === t).length;
    let team = m.mode === "hunt" || count(0) <= count(1) ? 0 : 1;
    if (m.gun) {
      if (count(team) >= m.seats) {
        const bot = m.players.findLast((v) => v.bot && v.team >= 0);
        team = bot?.team ?? -1;
        if (bot) m.players.splice(m.players.indexOf(bot), 1);
      }
    }
    a.player = {
      ...fighter(a.id, a.name, team, a.kit),
      outfit: a.group.gun || m.mode === "hunt" ? (a.outfit ?? 0) : undefined,
      waiting: m.phase === "play",
      connection: a.ws.session.connection,
      ready: a.id === m.host,
    };
    a.room = r;
    r.invites.delete(a.id);
    m.players.push(a.player);
  }
  function chat(a, d) {
    const text = typeof d.text === "string" ? d.text.trim().slice(0, chatLimit) : "";
    const m = a.room?.match;
    if (!m || !text) return;
    const post = (to, line) =>
      send(to.ws, { t: "bc", event: "arena_chat", payload: { id: ++lines, room: m.id, ...line } });
    const now = Date.now();
    if ((a.talk ?? 0) > now + 3 * PACE)
      return post(a, { text: "Tunggu sebentar sebelum chat lagi." });
    a.talk = Math.max(now, a.talk ?? 0) + PACE;
    const side = a.player.team;
    // Spectators see both teams, so during a match they only reach each other.
    const team = m.phase === "play" && (d.team === true || side < 0);
    const name = RESERVED_NAME.test(a.name) ? "Pemain" : a.name;
    for (const v of a.group.members.values())
      if (v.ws && v.room === a.room && (!team || v.player.team === side))
        post(v, { from: a.id, name, text, side, team });
  }
  function command(ws, d) {
    const a = ws.arena;
    if (!a || !d || typeof d !== "object" || ws.session.exp <= Date.now() / 1000) return;
    const { group: g, room: r, player: p } = a,
      m = r?.match;
    const host = m?.host === a.id;
    if (d.action === "sync") return state(a);
    if (d.action === "input") {
      if (
        !m ||
        m.id !== d.room ||
        m.round !== d.round ||
        m.game !== d.game ||
        m.phase !== "play" ||
        m.pause ||
        p.team < 0 ||
        p.waiting ||
        p.hp <= 0 ||
        !Number.isSafeInteger(d.seq) ||
        d.seq <= a.seq
      )
        return;
      a.seq = d.seq;
      const press = r.inputs.get(a.id)?.press ?? {};
      for (const key of actions) if (d.press?.[key] === true) press[key] = true;
      r.inputs.set(a.id, {
        seq: d.seq,
        press,
        ticks: 8,
        x: number(d.x, 1),
        z: number(d.z, 1),
        yaw: number(d.yaw, 10000),
        pitch: number(d.pitch, 1.42),
        run: d.run === true,
        jump: d.jump === true,
        fire: d.fire === true,
        aim: d.aim === true,
        use: d.use === true,
        crouch: d.crouch === true,
        lean: Math.sign(number(d.lean, 1)),
        target: typeof d.target === "string" ? d.target.slice(0, 40) : "",
        // The step on screen when this was sent. combat.mjs limits how far back it may lie.
        view: Number.isFinite(d.view) ? d.view : undefined,
      });
      return;
    }
    if (d.action === "respawn") {
      if (m?.gun && m.phase === "play" && p.hp <= 0 && p.respawn > 0 && p.respawn <= 2.5)
        p.respawn = DT;
      return;
    }
    if (d.action === "chat") return chat(a, d);
    if (d.action === "leave") return leave(a);
    if (d.action === "outfit") {
      if (m && (m.phase !== "lobby" || (!g.gun && m.mode !== "hunt"))) return;
      if (d.step !== 1 && d.step !== -1) return;
      const count = g.gun ? outfits.length : dungeonOutfits.length;
      // Apply each tap in order even when the previous snapshot is still in flight.
      a.outfit = ((a.outfit ?? 0) + d.step + count) % count;
      if (p) p.outfit = a.outfit;
      return notify(g);
    }
    if (
      d.action === "kit" &&
      // A fallen gunner may pick the weapon for the next life.
      (!m ||
        m.phase === "lobby" ||
        p.waiting ||
        (m.gun && m.phase === "play" && p.team >= 0 && p.hp <= 0)) &&
      Number.isInteger(d.kit) &&
      d.kit >= 0 &&
      d.kit < (g.gun ? 4 : 5)
    ) {
      a.kit = d.kit;
      if (p) p.kit = a.kit;
      if (!g.gun && (!m || m.mode === "hunt")) {
        a.outfit = a.kit;
        if (p) p.outfit = a.outfit;
      }
    } else if (
      !m &&
      d.action === "create" &&
      (g.gun ? gunModes : [...duelModes, "hunt"]).includes(d.mode)
    ) {
      const access =
        d.mode === "hunt" && ["friends", "solo"].includes(d.access) ? d.access : "public";
      const room = {
        match: {
          id: randomUUID(),
          gun: g.gun,
          access,
          phase: "lobby",
          mode: d.mode,
          host: a.id,
          players: [],
          game: 0,
          // Bots start easy. The host can raise it.
          field: g.gun ? (playable(d.field, d.mode) ? d.field : gunMaps[0].id) : undefined,
          seats: g.gun
            ? Number.isInteger(d.seats) && d.seats >= 1 && d.seats <= gunTeamSize
              ? d.seats
              : gunTeamSize
            : undefined,
          level: d.mode === "hunt" ? ([0, 1, 2].includes(d.level) ? d.level : 1) : 0,
        },
        invites: new Set(),
        inputs: new Map(),
        brains: new Map(),
      };
      room.match.from = d.mode === "hunt" ? from(a.id, room.match.level, d.from) : 0;
      g.rooms.add(room);
      join(a, room);
    } else if (!m && d.action === "join") {
      const room = [...g.rooms].find((x) => x.match.id === d.id);
      if (!room || !allowed(room, a)) return state(a, "Ruang sudah terkunci atau penuh.");
      join(a, room);
    } else if (m?.phase === "lobby" && d.action === "ready") p.ready = !p.ready;
    else if (
      d.action === "assign" &&
      m?.gun &&
      (host || d.id === a.id) &&
      m.phase === "lobby" &&
      [-1, 0, 1].includes(d.team)
    ) {
      const v = m.players.find((v) => v.id === d.id);
      if (d.team >= 0 && v?.team !== d.team && seated(m, d.team) >= m.seats)
        return state(a, "Tim itu sudah penuh. Pindahkan satu pemain ke penonton dulu.");
      if (d.team < 0 && v?.team !== -1 && seated(m, -1) >= gunSpectators)
        return state(a, "Tempat penonton sudah penuh.");
      if (v && v.team !== d.team) {
        v.team = d.team;
        v.ready = !!v.bot || v.id === m.host;
      }
    } else if (host && d.action === "bot" && m.gun && m.phase === "lobby") {
      const team = [0, 1].includes(d.team) ? d.team : seated(m, 0) <= seated(m, 1) ? 0 : 1;
      if (seated(m, team) >= m.seats) return state(a, "Tim itu sudah penuh.");
      m.players.push(newBot(m, team, Math.floor(Math.random() * 4)));
    } else if (
      host &&
      d.action === "level" &&
      (m.gun || m.mode === "hunt") &&
      m.phase === "lobby" &&
      [0, 1, 2].includes(d.level)
    )
      Object.assign(m, { level: d.level, from: from(a.id, d.level, m.from) });
    else if (host && d.action === "from" && m.mode === "hunt" && m.phase === "lobby")
      m.from = from(a.id, m.level, d.stage);
    else if (
      host &&
      d.action === "field" &&
      m.gun &&
      m.phase === "lobby" &&
      playable(d.field, m.mode)
    )
      m.field = d.field;
    else if (
      host &&
      d.action === "mode" &&
      m.gun &&
      m.phase === "lobby" &&
      gunModes.includes(d.mode)
    ) {
      m.mode = d.mode;
      // The map may be locked in the new mode.
      if (!playable(m.field, m.mode)) m.field = gunMaps.find((v) => playable(v.id, m.mode)).id;
    } else if (host && d.action === "unbot" && m.phase === "lobby")
      m.players = m.players.filter((v) => !v.bot || v.id !== d.id);
    else if (host && d.action === "invite" && m.access === "friends" && g.members.has(d.id))
      r.invites.add(d.id);
    else if (host && d.action === "invite" && m.gun && m.phase === "lobby") {
      if (typeof d.id !== "string" || r.invites.has(d.id)) return;
      const guest = g.members.get(d.id);
      const far = guest ? null : reach?.(ws.session.channel, d.id);
      if (guest ? guest.room : !far) return state(a, "Pemain itu sedang tidak bisa diajak.");
      r.invites.add(d.id);
      if (far) send(far, { t: "bc", event: "arena_invite", payload: { name: a.name } });
    } else if (host && d.action === "start" && m.phase === "lobby") {
      if (!balanced(m)) return state(a, "Isi kedua tim sama banyak dulu.");
      if (m.players.some((v) => v.team >= 0 && !v.ready && v.id !== a.id))
        return state(a, "Tunggu semua pemain siap.");
      // The host may have changed since the boss was picked.
      m.from = from(a.id, m.level, m.from);
      m.game++;
      m.pause = 0;
      for (const v of m.players) Object.assign(v, { spare: HOLD, blade: 0 });
      start(m);
    } else if (
      host &&
      m.mode === "hunt" &&
      m.phase === "done" &&
      ((d.action === "retry" && m.winner === 1) ||
        (d.action === "challenge" && m.winner === 0 && m.stage >= 3 && m.stage + 1 < stages.length))
    ) {
      if (d.action === "challenge") m.stage++;
      for (const v of m.players) v.blade = 0;
      r.inputs.clear();
      m.game++;
      retry(m);
    } else if (host && d.action === "rematch" && m.phase === "done") {
      if (m.players.some((v) => v.offline)) return state(a, "Tunggu pemain tersambung kembali.");
      r.inputs.clear();
      m.phase = "lobby";
      m.podium = null;
      for (const v of m.players) {
        v.ready = !!v.bot || v.id === m.host;
        v.waiting = false;
      }
    } else return;
    notify(g);
  }
  let frame = 0;
  function step(now = Date.now()) {
    frame++;
    for (const g of groups.values()) {
      for (const a of g.members.values()) if (!a.ws && a.player?.offline <= now) leave(a, true);
      for (const r of g.rooms) {
        const m = r.match;
        if (m.phase !== "play") continue;
        pause(m, now);
        const stage = m.stage,
          round = m.round;
        if (!m.pause && m.intro <= 0 && m.breakTime <= 0)
          for (const p of m.players) {
            if (!p.bot || p.team < 0 || p.hp <= 0) {
              r.brains.delete(p.id);
              continue;
            }
            if (!r.brains.has(p.id)) r.brains.set(p.id, newBrain(p.yaw));
            r.inputs.set(p.id, think(m, p, r.brains.get(p.id)));
          }
        const fighting = m.mode === "hunt" && m.map.trail.phase === "fight";
        tick(m, r.inputs);
        const cleared = fighting && m.map.trail.phase === "exit";
        if (book && m.mode === "hunt" && (cleared || (m.phase === "done" && m.winner === 1))) {
          const boss = m.bots[0];
          const hp = cleared
            ? 0
            : stage >= 4
              ? Math.max(1, Math.ceil((100 * boss.hp) / boss.max))
              : -1;
          for (const player of m.players) {
            if (player.waiting || player.offline || player.team !== 0) continue;
            book.log(player, m.level, stage, m.roundTick, hp);
            // Carried along by a host who opened this boss earns no medal yet.
            if (!cleared || !opened(player.id, m.level, stage)) continue;
            if (stage >= book.tier(player.id)) player.blade = stage + 1;
            book.clear(player, m.level, stage, m.roundTick);
          }
        }
        if (m.round !== round) {
          r.inputs.clear();
          r.brains.clear();
        }
        settle(m);
        if (m.phase === "done" || stage !== m.stage) notify(g);
        else if (frame % 2 === 0) for (const p of m.players) state(g.members.get(p.id));
      }
    }
  }
  const timer = setInterval(step, DT * 1000);
  timer.unref();
  return { auth, disconnect, command, step, close: () => clearInterval(timer) };
}
