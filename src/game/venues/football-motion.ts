import type { Athlete, Match } from "./sports";

// The relay simulates 30 ticks/s and normally sends every second tick.
const TICK_MS = 1000 / 30;

/** When the relay reached tick 0 on our clock. An early packet corrects it at once, late ones
 * only slowly, so network jitter does not speed up or stop the match. */
export function matchClock(previous: number | undefined, tick: number, at: number) {
  const start = at - tick * TICK_MS;
  return previous === undefined || start < previous ? start : previous + (start - previous) * 0.1;
}

/** Plays `last` → `next` on the relay's clock, starting from the pose already on screen. */
export function footballTransition(
  last: Match | undefined,
  next: Match,
  at: number,
  clock = at - next.tick * TICK_MS,
  shown = last,
) {
  if (
    !last ||
    !shown ||
    last.phase !== "playing" ||
    last.host !== next.host ||
    last.court !== next.court ||
    last.tick >= next.tick ||
    next.tick - last.tick > 6 ||
    (last.pause && !next.pause)
  )
    return;
  const start = clock + next.tick * TICK_MS;
  const duration = (next.tick - last.tick) * TICK_MS;
  type Point = { x: number; z: number };
  const track = (a: Point, b: Point, from: Point) => {
    const jump = Math.hypot(b.x - a.x, b.z - a.z) > 3;
    const point = (now: number) => {
      // Keep running for up to 100 ms when the next packet is late, except after a reset.
      const t = Math.max(0, Math.min((now - start) / duration, jump ? 1 : 1 + 100 / duration));
      return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
    };
    const first = point(at);
    const dx = from.x - first.x,
      dz = from.z - first.z;
    // Fade out the difference from the old prediction instead of jumping.
    return (now: number) => {
      const p = point(now),
        fade = Math.exp(-Math.max(0, now - at) / 70);
      return { x: p.x + dx * fade, z: p.z + dz * fade };
    };
  };
  const players = next.players.map((p, i) => track(last.players[i]!, p, shown.players[i]!));
  const ball = track(last.ball, next.ball, shown.ball);
  const height = shown.ball.y;
  const frame = { ...next, players: next.players.map((p) => ({ ...p })), ball: { ...next.ball } };
  return (now: number) => {
    players.forEach((sample, i) => Object.assign(frame.players[i]!, sample(now)));
    Object.assign(frame.ball, ball(now));
    const t = Math.max(0, Math.min(1, (now - at) / duration));
    frame.ball.y = height + (next.ball.y - height) * t;
    return frame;
  };
}

const attack = { KeyQ: "cut", KeyR: "sprint", KeyE: "pass", Space: "power" } as const;
const support = { KeyR: "sprint", KeyE: "call", Space: "through" } as const;
const defend = { KeyQ: "guard", KeyR: "sprint", KeyE: "tackle", Space: "press" } as const;

export function footballKeys(match: Match, me: Athlete) {
  const index = match.carrier ?? match.passTo;
  const player = index == null ? undefined : match.players[index];
  if (player === me) return attack;
  return player?.team === me.team ? support : defend;
}

// Basketball-style view from behind your own goal: up attacks, right is right.
// Red is mirrored so both teams attack up the screen.
export function footballInput(right: number, down: number, sign: number) {
  return { x: sign * right, z: sign * down };
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export function footballCamera(
  player: { x: number; z: number },
  ball: Match["ball"],
  sign: number,
  aspect: number,
) {
  // Sit behind whichever of player/ball is nearer our own goal, looking up the
  // pitch at the midpoint; climb with the spread so both stay in frame.
  const near = sign > 0 ? Math.max(player.z, ball.z) : Math.min(player.z, ball.z);
  const spanZ = Math.abs(ball.z - player.z);
  const spanX = Math.abs(ball.x - player.x) / Math.min(1, aspect);
  const height = 5.5 + spanZ * 0.3 + spanX * 0.65;
  const focusX = clamp((player.x + ball.x) / 2, -15, 15);
  const x = clamp(focusX, -14, 14);
  // Stay inside the oval roof opening; climb instead when the end wall stops us.
  const ideal = near + sign * (height * 0.85 + 2);
  const z = clamp(ideal, -36, 36);
  const blocked = Math.abs(ideal - z);
  const focusZ = (player.z + ball.z) / 2 - sign * 3 + sign * blocked * 0.8;
  return { x, z, height: height + blocked, focusX, focusZ };
}
