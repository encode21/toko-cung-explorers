import { create } from "zustand";
import { connectionId } from "@/net/channel-store";
import { getActiveChannel } from "@/net/useWorldChannel";
import { useGame } from "@/state/game-store";
import { siteAt } from "./layout";
import { resultStart } from "./celebration";
import { footballTransition, matchClock } from "./football-motion";

export type Athlete = {
  id: string | null;
  team: number;
  slot: number;
  keeper: boolean;
  x: number;
  z: number;
  yaw: number;
  swing: number;
  cool: number;
  call?: number;
  skill?: number;
  boost?: number;
  sprint?: number;
  order?: "guard" | "press" | "through" | null;
  hand?: 1 | -1;
  stroke:
    | "layup"
    | "board"
    | "block"
    | "guard"
    | "screen"
    | "box"
    | "steal"
    | "cross"
    | "dash"
    | "call"
    | "cut"
    | "tackle"
    | "serve"
    | "smash"
    | "forehand"
    | "backhand"
    | "pass"
    | "shot"
    | "save"
    | null;
};
export type Match = {
  court: number;
  host: string;
  size: number;
  phase: "lobby" | "playing" | "finished";
  football: boolean;
  carrier: number | null;
  passTo?: number | null;
  tactics?: [number, number];
  basket?: {
    state: "live" | "gather" | "pass" | "shot" | "rebound" | "reset";
    clear: boolean;
    clock: number;
    event:
      | "clear"
      | "intercept"
      | "steal"
      | "block"
      | "board"
      | "miss"
      | "two"
      | "three"
      | "out"
      | "clock"
      | null;
  };
  score: [number, number];
  seconds: number;
  players: Athlete[];
  ball: { x: number; y: number; z: number };
  serve: number;
  tick: number;
  pause: number;
};
type Feed = {
  venue: string;
  matches: Match[];
  at: number;
  error?: string;
  resultAt?: number | undefined;
};
export const useSports = create<Feed>(() => ({ venue: "", matches: [], at: 0 }));
export const ownMatch = (s: Feed) =>
  s.matches.find((m) => m.players.some((p) => p.id === connectionId));
export function playingSport(s: Feed) {
  const phase = ownMatch(s)?.phase;
  return phase === "playing" || phase === "finished";
}
let transition: ReturnType<typeof footballTransition>;
let clock: number | undefined;
let rendered: Match | undefined;
let renderedAt = -1;
// The camera, all athletes and the ball sample the same pose once per render frame.
export function courtFrame(match: Match, elapsed: number) {
  if (!transition) return match;
  if (!rendered || renderedAt !== elapsed) {
    rendered = transition(performance.now());
    renderedAt = elapsed;
  }
  return rendered;
}
export function sportMessage(d: Feed) {
  if (d?.error) {
    useGame.getState().setToast(d.error);
    return;
  }
  if (!Array.isArray(d?.matches)) return;
  const state = useSports.getState();
  const prev = ownMatch(state);
  const at = performance.now();
  const next = d.matches.find((m) => (m.football || m.basket) && m.phase === "playing");
  const last = state.matches.find((m) => (m.football || m.basket) && m.phase === "playing");
  const continues =
    next &&
    last &&
    state.venue === d.venue &&
    next.players.length === last.players.length &&
    at - state.at < 250;
  const shown = transition?.(at) ?? last;
  clock = next && matchClock(continues && transition ? clock : undefined, next.tick, at);
  transition = continues ? footballTransition(last, next, at, clock, shown) : undefined;
  rendered = undefined;
  const current = ownMatch(d);
  // Other courts keep broadcasting after our final whistle. Keep one local clock.
  const resultAt = current?.phase === "finished" ? (state.resultAt ?? resultStart(at)) : undefined;
  useSports.setState({ venue: d.venue, matches: d.matches, at, resultAt });
  if (prev?.phase !== "playing" || current?.phase !== "playing") hit = "";
  if (playingSport(state) && !playingSport(d)) {
    const g = useGame.getState(),
      site = siteAt(g.playerPos[0], g.playerPos[2]);
    if (!g.pendingTeleport && site) g.requestTeleport(site.spawn);
  }
}
export function sendSport(action: string, params: Record<string, unknown> = {}) {
  const ch = getActiveChannel();
  if (!ch) {
    if (action !== "input") useGame.getState().setToast("Menunggu sambungan pertandingan.");
    return;
  }
  void ch.send({ type: "broadcast", event: "sports", payload: { action, ...params } });
}
let hit = "",
  moving = false,
  last = 0;
export function strike(action: string) {
  hit = action;
}
export function sportInput(x: number, z: number, locked = false) {
  if (locked) hit = "";
  const now = performance.now();
  const active = x !== 0 || z !== 0;
  if (!hit && active === moving && now - last < 53) return;
  sendSport("input", { x, z, hit });
  hit = "";
  last = now;
  moving = active;
}
