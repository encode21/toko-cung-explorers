import type { Athlete, Match } from "./sports";

export const RESULT_DELAY = 4600;
export const FINAL_PLAY = 600;

export function resultStart(now: number) {
  return globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ? now - RESULT_DELAY
    : now;
}

export function winningTeam(score: Match["score"]) {
  return score[0] === score[1] ? null : score[0] > score[1] ? 0 : 1;
}

function ease(t: number) {
  const f = Math.min(1, Math.max(0, t));
  return f * f * (3 - 2 * f);
}

// The cut only affects local visuals. The last server pose remains unchanged.
export function lineupZ(m: Match) {
  return m.basket ? -6 : m.football ? 0 : 2.4;
}

export function celebrationCamera(m: Match, seconds: number, aspect: number) {
  const winner = winningTeam(m.score);
  const side = winner === null ? 0 : winner === 0 ? -1 : 1;
  const pull = ease((seconds - 0.95) / 1.95);
  const half = m.size * 1.24 + 0.52;
  const distance = Math.max(3.25, (half * (0.63 + 0.37 * pull)) / (0.5 * aspect));
  const focusX = side * (1 - pull) * half * 0.39;
  return {
    x: focusX + side * (1 - pull) * 1.25,
    y: 1.35 + pull * 0.5 + distance * 0.09,
    z: lineupZ(m) + distance,
    focusX,
    focusZ: lineupZ(m) - 0.36,
  };
}

// Stagger the cheer, then turn both sides towards one another for a shared bow.
export function celebrationPose(m: Match, p: Athlete, seconds: number) {
  const side = p.team === 0 ? -1 : 1;
  const t = seconds - p.slot * 0.07;
  const won = winningTeam(m.score) === p.team;
  const greet = ease((seconds - 1.82) / 0.63) - ease((seconds - 3.34) / 0.62);
  const bow = ease((seconds - 2.46) / 0.4) - ease((seconds - 2.98) / 0.48);
  const cheer = ease(t / 0.32) * (1 - ease((t - 1.18) / 0.6));
  const jump = Math.min(1, Math.max(0, (t - 0.24) / 0.63));
  return {
    x: side * (0.84 + 1.23 * p.slot),
    z: lineupZ(m) - p.slot * 0.21,
    yaw: -side * (0.23 + greet * 1.04),
    lift: won ? 1.4 * jump * (1 - jump) : 0,
    raise: won ? cheer * (2.26 + 0.18 * Math.sin(t * 10)) : 0,
    clap: won ? 0 : cheer,
    hands: 0.5 + 0.5 * Math.cos(t * 17),
    greet,
    bow,
  };
}
