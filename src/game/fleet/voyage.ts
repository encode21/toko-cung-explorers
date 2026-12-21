import type { BoatSnapshot } from "./store";

export type BoatTrip = NonNullable<BoatSnapshot["boat"]["trip"]>;

export const NET_WINDUP_MS = 180;
export const NET_FLIGHT_MS = 950;

/** Start the cue just before the bite to allow for the player's reaction time. */
export function bitePhase(biteAt: number | null, now: number) {
  if (biteAt === null || now < biteAt - 300) return "waiting";
  return now <= biteAt + 3000 ? "biting" : "missed";
}

/** The public boat shares the first hull. Contracts and rating only affect the catch. */
export function boatClass(id: string) {
  switch (id) {
    case "besar":
      return { level: 3, name: "Kapal Pukat Besar", url: "/models/boats/level-3.glb" };
    case "sedang":
      return { level: 2, name: "Kapal Motor Sedang", url: "/models/boats/level-2.glb" };
    default:
      return {
        level: 1,
        name: id === "umum" ? "Perahu umum" : "Perahu Jukung",
        url: "/models/boats/level-1.glb",
      };
  }
}

const clamp = (t: number) => Math.min(1, Math.max(0, t));
const ease = (t: number) => t * t * (3 - 2 * t);

/** Use the same server clock for crew, reconnects, the camera and the net button. */
export function voyage(returnsAt: string | null, routeSeconds: number, now: number) {
  const end = Date.parse(returnsAt ?? "");
  const remaining = Number.isFinite(end) ? Math.max(0, (end - now) / 1000) : 0;
  const leg = Math.min(12, routeSeconds / 5);
  const turn = Math.min(4, leg / 3);
  const elapsed = routeSeconds - remaining;
  const phase =
    remaining <= 0
      ? "docked"
      : remaining <= leg + turn
        ? "returning"
        : elapsed < leg
          ? "departing"
          : "fishing";
  // Leave the north end of the fishing pier, then curve west into open water.
  // Reverse the tangent on the way back so the bow leads in both directions.
  const t = Math.sin((clamp(Math.min(elapsed, remaining) / leg) * Math.PI) / 2);
  const x = -564 - 74 * t * t;
  const z = -75 - 17 * (2 - t) * t;
  const yaw =
    Math.PI +
    Math.atan2(148 * t, 34 * (1 - t)) +
    Math.PI * ease(clamp((leg + turn - remaining) / turn));
  return {
    x,
    z,
    yaw,
    phase,
    remaining,
    // Allow a full 7-second bite and time to haul before turning for home.
    canCast: phase === "fishing" && remaining > leg + turn + 9,
    travel: ease(clamp((1 - t) * 5)),
  };
}
