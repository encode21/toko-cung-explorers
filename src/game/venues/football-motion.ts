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

// From the touchline, right is downfield and up is away from the camera.
// Mirror the entire view for red so both teams attack to screen right.
export function footballInput(right: number, down: number, sign: number) {
  return { x: sign * down, z: -sign * right };
}

export function footballCamera(
  player: { x: number; z: number },
  ball: Match["ball"],
  sign: number,
  aspect: number,
) {
  // Stay inside the oval roof. Favour the near touchline to offset perspective.
  const depth = Math.abs(player.x - ball.x);
  const focusX = Math.max(-11, Math.min(11, (player.x + ball.x) / 2 + sign * depth * 0.14));
  // Lead the play towards the ball, leaving space beyond the goal on a shot.
  const lead = Math.max(-2, Math.min(2, (ball.z - player.z) * 0.16));
  const z = Math.max(-17, Math.min(17, (player.z + ball.z) / 2 + lead));
  const width = Math.max(Math.abs(player.z - z), Math.abs(ball.z - z)) / aspect;
  const height = Math.max(9.8, 1 + depth * 0.75, 1 + width * 2.18 + depth * 0.16);
  // Pull back as well as up on long passes to retain the sideline angle.
  const x = sign * Math.min(23, height + 3.75 + sign * focusX);
  return { x, z, height, focusX };
}
