import type { Athlete, Match } from "./sports";

// The relay simulates 30 ticks/s and normally sends every second tick.
export function footballTransition(previous: Match | undefined, next: Match, at: number) {
  if (
    !previous ||
    previous.phase !== "playing" ||
    previous.host !== next.host ||
    previous.court !== next.court ||
    previous.tick >= next.tick ||
    next.tick - previous.tick > 6 ||
    (previous.pause && !next.pause)
  )
    return;
  const duration = (next.tick - previous.tick) * (1000 / 30);
  const frame = { ...next, players: next.players.map((p) => ({ ...p })), ball: { ...next.ball } };
  return (now: number) => {
    const t = Math.max(0, (now - at) / duration);
    if (t >= 1) return next;
    for (let i = 0; i < frame.players.length; i++) {
      const a = previous.players[i]!,
        b = next.players[i]!,
        p = frame.players[i]!;
      p.x = a.x + (b.x - a.x) * t;
      p.z = a.z + (b.z - a.z) * t;
    }
    const a = previous.ball,
      b = next.ball;
    frame.ball.x = a.x + (b.x - a.x) * t;
    frame.ball.y = a.y + (b.y - a.y) * t;
    frame.ball.z = a.z + (b.z - a.z) * t;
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
