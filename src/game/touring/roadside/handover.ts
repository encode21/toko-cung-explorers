import type { RiderAction } from "@/game/avatar/body-pose";

type Point = readonly [number, number, number];
/** One box that changes hands. `player` and `keeper` are where they stand on the ground. */
type Handover = { stall: string; give: boolean; player: Point; keeper: Point; at: number };
let current: Handover | null = null;

// Seconds: lift the box out, throw it, and the moment that both are done.
const HOLD = 0.9,
  FLIGHT = 0.55,
  END = 2.9;
export const CAUGHT_MS = (HOLD + FLIGHT) * 1000;

export const startHandover = (next: Omit<Handover, "at">) => {
  current = { ...next, at: performance.now() };
};
/** The handover in progress and its age in seconds. */
export function handover() {
  if (!current) return;
  const age = (performance.now() - current.at) / 1000;
  if (age < END) return { ...current, age };
  current = null;
  return;
}
type Running = NonNullable<ReturnType<typeof handover>>;
const ease = (from: number, to: number, n: number) => {
  const t = Math.min(1, Math.max(0, (n - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** Where someone holds the box: in front of the chest, pushed forward for the throw or catch. */
function held(h: Running, who: "player" | "keeper") {
  const me = h[who],
    other = h[who === "player" ? "keeper" : "player"];
  const d = Math.hypot(other[0] - me[0], other[2] - me[2]) || 1;
  const x = (other[0] - me[0]) / d,
    z = (other[2] - me[2]) / d;
  const reach =
    ease(HOLD - 0.2, HOLD, h.age) * (1 - ease(HOLD + FLIGHT, HOLD + FLIGHT + 0.35, h.age));
  const ahead = (who === "player" ? 0.42 : 0.32) + 0.14 * reach;
  const height = (who === "player" ? 0.92 : 0.68) + 0.08 * reach;
  return { x, z, at: [me[0] + x * ahead, me[1] + height, me[2] + z * ahead] as const };
}

/** The box itself: it grows out of the giver's bag, flies over and disappears into the other one. */
export function boxAt(h: Running) {
  const from = held(h, h.give ? "player" : "keeper").at,
    to = held(h, h.give ? "keeper" : "player").at;
  const t = Math.min(1, Math.max(0, (h.age - HOLD) / FLIGHT));
  const size = ease(0.05, 0.35, h.age) * (1 - ease(END - 0.6, END - 0.25, h.age));
  return {
    at: [
      from[0] + (to[0] - from[0]) * t,
      from[1] + (to[1] - from[1]) * t + 1.5 * t * (1 - t),
      from[2] + (to[2] - from[2]) * t,
    ] as const,
    turn: t * Math.PI * 2,
    size,
  };
}

/** Both hands on the box while holding it, open while waiting for it. */
export function handoverPose(h: Running, who: "player" | "keeper"): RiderAction | undefined {
  const gives = h.give === (who === "player");
  const weight = gives
    ? ease(0, 0.25, h.age) * (1 - ease(HOLD + 0.2, HOLD + 0.55, h.age))
    : ease(HOLD - 0.35, HOLD, h.age) * (1 - ease(END - 0.35, END, h.age));
  if (!weight) return;
  const { x, z, at } = held(h, who);
  // The points are for the wrists. Longer arms put the fingers further past them.
  const back = who === "player" ? 0.13 : 0.05;
  const hand = (side: number): [number, number, number] => [
    at[0] - x * back + z * side * 0.17,
    at[1] - back * 0.5,
    at[2] - z * back - x * side * 0.17,
  ];
  return {
    curl: 0.05,
    twist: 0,
    bend: 0.05,
    // A short nod as thanks once the box is in hand.
    nod: 0.08 + (gives ? 0 : 0.3 * Math.sin(Math.PI * ease(1.8, 2.5, h.age))),
    look: 0,
    legs: [
      [0, 0.06, 0],
      [0, 0.06, 0],
    ],
    arms: [
      [0.6, 0.1, 0.9],
      [0.6, 0.1, 0.9],
    ],
    hands: [hand(1), hand(-1)],
    grip: 0.4,
    weight,
    ground: h[who][1],
    contact: 1,
    planted: true,
  };
}

/** The local player's part. Walking off ends it. */
export function playerHandover([x, y, z]: Point) {
  const h = handover();
  if (!h) return;
  if (
    Math.hypot(h.player[0] - x, h.player[2] - z) > 0.5 ||
    Math.abs(h.player[1] + 0.83 - y) > 0.5
  ) {
    current = null;
    return;
  }
  return h;
}
