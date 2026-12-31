import { worldRequest } from "@/services/world/client";
import { createId } from "./id";

export type FunnelStep =
  | "visit"
  | "guest"
  | "register"
  | "login"
  | "rotate"
  | "lobby"
  | "enter"
  | "play_1m"
  | "path"
  | "first_goal"
  | "prolog_done";

const KEY = "world-funnel";

type Saved = { visitor?: string; source?: string; sent?: string[] };

const sourceOf = (saved: Saved) => {
  const src = new URLSearchParams(location.search).get("src")?.toLowerCase();
  return saved.source ?? (src && /^[a-z0-9_-]{1,32}$/.test(src) ? src : "direct");
};

/** The link label a new account is created with. Never the visitor id: the funnel stays anonymous. */
export function funnelSource() {
  try {
    return sourceOf(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Saved);
  } catch {
    return sourceOf({});
  }
}

/** Anonymous acquisition funnel: first `?src=` wins; each step is sent once per browser. */
export function trackFunnel(step: FunnelStep) {
  if (typeof window === "undefined") return;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Saved;
    const state = {
      visitor: saved.visitor ?? createId(),
      source: sourceOf(saved),
      sent: saved.sent ?? [],
    };
    // Only browsers that came through the landing page count, so returning players don't skew it.
    if (state.sent.includes(step) || (step !== "visit" && !state.sent.includes("visit"))) return;
    state.sent.push(step);
    localStorage.setItem(KEY, JSON.stringify(state));
    worldRequest("funnel", { visitor: state.visitor, source: state.source, step }).catch(() => {});
  } catch {
    // Storage blocked (private mode): skip tracking, never block play.
  }
}
