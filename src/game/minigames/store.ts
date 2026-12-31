import { mobilityCommand } from "@/game/mobility/store";
import { create } from "zustand";
import { connectionId, useChannels } from "@/net/channel-store";
import { useNet } from "@/net/net-store";
import { worldRequest } from "@/services/world/client";
import { useGame } from "@/state/game-store";
import { useClub } from "@/game/club/store";
import { useDungeon } from "@/game/dungeon/store";
import { useWorldEditor } from "@/game/editor/store";
import { resultStart } from "@/game/venues/celebration";
import { MINI_NAMES, type MiniSnapshot } from "./model";

const empty = { resultAt: undefined, serverNow: 0, schedule: null, round: null, badges: [] };
export const useMinigames = create<
  MiniSnapshot & { receivedAt: number; busy: boolean; resultAt: number | undefined }
>(() => ({
  ...empty,
  receivedAt: 0,
  busy: false,
}));
let generation = 0;
let pending: Promise<void> | null = null;
export function miniNow() {
  const s = useMinigames.getState();
  return s.serverNow + performance.now() - s.receivedAt;
}
export function miniParticipant(id = connectionId) {
  const s = useMinigames.getState();
  if (
    performance.now() - s.receivedAt > 5000 ||
    !["lobby", "countdown", "running"].includes(s.round?.phase ?? "")
  )
    return undefined;
  return s.round?.players.find((p) => p.connectionId === id && !p.left);
}
export function miniRacePose(id = connectionId) {
  const s = useMinigames.getState(),
    r = s.round,
    p = miniParticipant(id);
  if (!r || !p || r.game !== "SACK" || r.phase === "lobby") return null;
  const now = performance.now();
  // Own hop shows on press; the server score takes over once it confirms (or the guess expires).
  const guess = id === connectionId && hopGuess?.round === r.id && now - hopGuess.at < 1500;
  const target = 88 + 2 * Math.max(p.score, guess ? hopGuess!.score : 0);
  const shown = raceShown.get(id);
  // Server scores arrive ~1 Hz: play every missed hop in sequence instead of jumping ahead.
  let x = shown?.round === r.id ? shown.x + ((now - shown.at) / HOP_MS) * 2 : target;
  if (x > target || target - x > 8) x = target;
  raceShown.set(id, { round: r.id, x, at: now });
  const t = (x - 88) / 2 - Math.floor((x - 88) / 2);
  return {
    x,
    y: 0.9 + Math.sin(t * Math.PI) * 0.65,
    z: 29.5 + r.players.findIndex((v) => v.connectionId === id) * 1.6,
    ry: Math.PI / 2,
    hopping: x < target,
  };
}
const HOP_MS = 600;
const raceShown = new Map<string, { round: string; x: number; at: number }>();
let hopGuess: { round: string; score: number; at: number } | null = null;
export function nearestChicken() {
  const r = useMinigames.getState().round,
    p = useGame.getState().playerPos;
  if (!miniParticipant() || r?.game !== "CHICKEN" || r.phase !== "running") return undefined;
  return r.chickens
    .filter((c) => c.available)
    .sort((a, b) => Math.hypot(a.x - p[0], a.z - p[2]) - Math.hypot(b.x - p[0], b.z - p[2]))
    .find((c) => Math.hypot(c.x - p[0], c.z - p[2]) < 2);
}
export async function miniCommand(
  action: "read" | "join" | "leave" | "jump" | "catch",
  extra: Record<string, unknown> = {},
) {
  const ticket = generation;
  const participant = miniParticipant();
  if (
    (action === "jump" || action === "catch") &&
    participant &&
    miniNow() - participant.actedAt < 700
  )
    return;
  if (action === "read" && (pending || useMinigames.getState().busy)) return;
  if (action !== "read") {
    if (useMinigames.getState().busy) return;
    const round = useMinigames.getState().round;
    if (action === "jump" && participant && round) {
      if (hopGuess?.round === round.id && performance.now() - hopGuess.at < 700) return;
      hopGuess = { round: round.id, score: participant.score + 1, at: performance.now() };
    }
    useMinigames.setState({ busy: true });
    await pending;
    if (action === "join") await mobilityCommand("read");
  }
  if (ticket !== generation) return;
  const lease = useChannels.getState().lease,
    old = useMinigames.getState();
  if (!lease || !useNet.getState().connected) {
    useMinigames.setState({ busy: false });
    return;
  }
  const task = (async () => {
    try {
      const s = await worldRequest<MiniSnapshot>("minigames", {
        action,
        room: lease.channel,
        connectionId,
        position: useGame.getState().playerPos,
        roundId: old.round?.id,
        ...extra,
      });
      if (ticket !== generation || lease.channel !== useChannels.getState().lease?.channel) return;
      const receivedAt = performance.now();
      const resultAt =
        s.round?.phase === "finished" &&
        s.round.players.some((p) => p.connectionId === connectionId && !p.left)
          ? old.round?.id === s.round.id && old.round.phase === "finished"
            ? old.resultAt
            : resultStart(receivedAt)
          : undefined;
      useMinigames.setState({ ...s, receivedAt, resultAt });
      if (
        s.schedule &&
        s.schedule.id !== old.schedule?.id &&
        !useNet.getState().chat.some((m) => m.id === `mini-${s.schedule!.id}`)
      ) {
        const time = new Date(s.schedule.startsAt).toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
          timeZone: "Asia/Jakarta",
        });
        useNet.getState().pushChat({
          id: `mini-${s.schedule.id}`,
          from: "world-event",
          name: "Alun-alun",
          at: Date.now(),
          text: `${MINI_NAMES[s.schedule.game]} · ${s.serverNow < s.schedule.startsAt ? `${time} WIB` : "sedang dibuka"}. Datang ke panggung, bisa main sendiri. Hadiah badge!`,
        });
      }
    } catch (e) {
      if (ticket === generation && action !== "read")
        useGame.getState().setToast(e instanceof Error ? e.message : "Ronde belum tersambung.");
    } finally {
      if (ticket === generation) useMinigames.setState({ busy: false });
    }
  })();
  pending = task;
  await task;
  if (pending === task) pending = null;
}
export function startMinigames() {
  generation++;
  pending = null;
  useMinigames.setState({ ...empty, receivedAt: 0, busy: false });
  let ticks = 0;
  const tick = () => {
    const s = useMinigames.getState(),
      g = useGame.getState(),
      p = g.playerPos;
    const own = miniParticipant();
    const unavailable =
      !useChannels.getState().playing ||
      useDungeon.getState().transition ||
      g.inside ||
      (useClub.getState().inside && !useClub.getState().outdoor) ||
      useWorldEditor.getState().mode !== "PLAYER" ||
      Math.hypot(p[0] - 104, p[2] - 35) > 35;
    if (own && unavailable) void miniCommand("leave");
    else if (performance.now() - s.receivedAt < 850) return;
    else if (own || Math.hypot(p[0] - 104, p[2] - 35) < 40 || ticks++ % 5 === 0)
      void miniCommand("read");
    if (!useNet.getState().connected || (s.receivedAt && performance.now() - s.receivedAt > 5000))
      useMinigames.setState({ round: null, resultAt: undefined });
  };
  tick();
  const timer = window.setInterval(tick, 1000);
  return () => {
    clearInterval(timer);
    const r = useMinigames.getState().round,
      lease = useChannels.getState().lease;
    if (r && lease && miniParticipant())
      void worldRequest("minigames", {
        action: "leave",
        room: lease.channel,
        connectionId,
        position: useGame.getState().playerPos,
        roundId: r.id,
      }).catch(() => {});
    generation++;
    pending = null;
    useMinigames.setState({ ...empty, receivedAt: 0, busy: false });
  };
}
