import { create } from "zustand";
import { connectionId } from "@/net/channel-store";
import { getActiveChannel } from "@/net/useWorldChannel";
import { useGame } from "@/state/game-store";
import { siteAt } from "./layout";

export type Athlete = {
  id: string | null;
  team: number;
  slot: number;
  keeper: boolean;
  x: number;
  z: number;
  yaw: number;
  swing: number;
  stroke: "serve" | "smash" | "forehand" | "backhand" | "pass" | "shot" | "save" | null;
};
export type Match = {
  court: number;
  host: string;
  size: number;
  phase: "lobby" | "playing" | "finished";
  football: boolean;
  score: [number, number];
  seconds: number;
  players: Athlete[];
  ball: { x: number; y: number; z: number };
  serve: number;
  tick: number;
  pause: number;
};
type Feed = { venue: string; matches: Match[]; at: number; error?: string };
export const useSports = create<Feed>(() => ({ venue: "", matches: [], at: 0 }));
export const ownMatch = (s: Feed) =>
  s.matches.find((m) => m.players.some((p) => p.id === connectionId));
export const playingSport = (s: Feed) => ownMatch(s)?.phase === "playing";
export function sportMessage(d: Feed) {
  if (d?.error) {
    useGame.getState().setToast(d.error);
    return;
  }
  if (!Array.isArray(d?.matches)) return;
  const prev = ownMatch(useSports.getState());
  useSports.setState({ venue: d.venue, matches: d.matches, at: performance.now() });
  if (prev?.phase === "playing" && !playingSport(d)) {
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
  last = 0;
export function strike(action: string) {
  hit = action;
}
export function sportInput(x: number, z: number) {
  const now = performance.now();
  if (!hit && now - last < 53) return;
  sendSport("input", { x, z, hit });
  hit = "";
  last = now;
}
