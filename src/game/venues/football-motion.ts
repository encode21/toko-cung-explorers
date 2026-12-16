import type { Match } from "./sports";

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

export function footballCamera(
  player: { x: number; z: number },
  ball: Match["ball"],
  sign: number,
  aspect: number,
) {
  const span = Math.abs(player.z - ball.z);
  // Bias the focus towards the near end to compensate for perspective on long passes.
  const x = (player.x + ball.x) / 2;
  const z = (player.z + ball.z) / 2 + sign * span * 0.16;
  const width = Math.abs(player.x - ball.x) / aspect;
  const zoom = Math.max(1, span / 25, (width + span * 0.23) / 19);
  // Keep the lens inside the roof opening on narrow screens.
  const offset = sign * Math.min(15 * zoom, 38 - sign * z);
  return { x, z, height: Math.max(16 * zoom, width), offset };
}
