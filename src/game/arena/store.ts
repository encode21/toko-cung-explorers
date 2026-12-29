import { create } from "zustand";
import type { ArenaMap, Point } from "../../../relay/arena-world.mjs";
export type Fighter = Point & {
  id: string;
  connection: string;
  bot?: boolean;
  name: string;
  team: number;
  kit: number;
  outfit?: number;
  ads: boolean;
  crouch: number;
  fired: number;
  attack: number;
  ready: boolean;
  waiting: boolean;
  offline: number;
  kills: number;
  hp: number;
  max: number;
  yaw: number;
  pitch: number;
  speed: number;
  ack: number;
  vx: number;
  vy: number;
  vz: number;
  swing: number;
  swingMax: number;
  charge: number;
  focus: number;
  pose: string;
  flash: number;
  slot: number;
  ammo: number[];
  fuel: number;
  shield: number;
  reload: number;
  slide: number;
  dash: number;
  hook: Point | null;
  hookCD: number;
  guardCD: number;
  parry: number;
  moveCD: number;
  cd1: number;
  cd2: number;
  cd3: number;
  respawn: number;
  bloom: number;
  killer: string;
  wounds: { by: string; kit: number; hits: number; heads: number; amount: number; far: number }[];
  immune: number;
  nadeCD: number;
  /** Seconds spent planting or defusing. */
  use: number;
};
export type Mob = Pick<
  Fighter,
  | "id"
  | "name"
  | "x"
  | "y"
  | "z"
  | "hp"
  | "max"
  | "yaw"
  | "speed"
  | "vx"
  | "vz"
  | "swing"
  | "pose"
  | "flash"
  | "team"
> & {
  type: number;
  boss: boolean;
  rise: number;
  recoilYaw?: number;
  /** The round tick each element mark lasts until, in sword order. */
  brand?: number[];
  wind: number;
  windMax: number;
  stagger: number;
  poise: number;
  down: number;
  turn: number;
  aim: Pick<Point, "x" | "z">;
  marks?: Pick<Point, "x" | "z">[];
  area: number;
  radius: number;
};
export type Effect = Point & {
  id: number;
  actor: string;
  age: number;
  kind: string;
  amount?: number;
  big?: boolean;
  /** Which elemental blend went off. */
  blend?: number;
  blade?: boolean;
  /** Who scored, on an "out" effect. */
  by?: string;
  /** Who was struck. */
  to?: string | null;
  head?: boolean;
  /** Where each bullet stopped, then 1 when it stopped in a fighter. */
  ends?: [x: number, y: number, z: number, body: number][];
};
// The relay also calls spins, claws and thrown rocks "slam".
export function isCalderaImpact(e: Effect, mob: Mob) {
  return e.kind === "slam" && mob.type === 2 && (mob.pose === "slam" || mob.pose === "fissure");
}
// Your own landed blow briefly holds the swing and shakes the camera. A deflect also punches in.
export const impact = { until: 0, power: 0, zoom: 0 };
export type Match = {
  id: string;
  game: number;
  size: number;
  host: string;
  gun: boolean;
  mode: string;
  access: string;
  phase: "lobby" | "play" | "done";
  map: ArenaMap;
  pickups?: { x: number; z: number }[];
  players: Fighter[];
  bots: Mob[];
  zones: { x: number; z: number; ttl: number }[];
  effects: Effect[];
  score: number[];
  winner: number;
  reason: string;
  /** Capture zones or bomb sites. fill runs from -100 (red) to 100 (blue), on counts who stands there. */
  points: { id: string; x: number; z: number; team?: number; fill?: number; on?: number[] }[];
  nades: (Point & { id: number; vx: number; vy: number; vz: number })[];
  bomb: (Point & { ttl: number }) | null;
  attack: number;
  clock: number;
  why: string;
  level: number;
  stage: number;
  round: number;
  roundTick?: number;
  intro: number;
  pause: number;
  breakTime: number;
};
export type Snapshot = {
  kit?: number;
  outfit?: number;
  room: Match | null;
  medals?: { level: number; stage: number; ticks: number }[];
  leaders?: { name: string; points: number; count: number; ticks: number; mine: boolean }[];
  error?: string;
  available?: { id: string; name: string; invited: boolean }[];
  rooms?: {
    id: string;
    host: string;
    count: number;
    mode: string;
    stage: number | null;
    invited: boolean;
    level: number;
  }[];
};
export const useArena = create<{
  data: Snapshot | null;
  watch: number;
  locked: boolean;
  menu: boolean;
  huntPreview: boolean;
  replay: boolean;
  finale: boolean;
}>(() => ({
  data: null,
  huntPreview: true,
  watch: 0,
  locked: false,
  menu: false,
  replay: false,
  finale: false,
}));
let finaleTimer: ReturnType<typeof setTimeout> | undefined;
export function arenaMessage(data: Snapshot | null) {
  // Save the result immediately, but keep the last battlefield visible for the shatter.
  const previous = useArena.getState();
  const before = previous.data?.room;
  const room = data?.room;
  const won =
    room?.mode === "hunt" &&
    room.phase === "done" &&
    room.winner === 0 &&
    before?.id === room.id &&
    before.game === room.game;
  const start = won && before.phase === "play" && room.effects.some((e) => e.kind === "out");
  if (!won || start) clearTimeout(finaleTimer);
  if (start) finaleTimer = setTimeout(() => useArena.setState({ finale: false }), 1550);
  useArena.setState({
    data,
    finale: start || (won && previous.finale),
    ...(!data?.room || data.room.phase !== "play" ? { watch: 0, locked: false, menu: false } : {}),
  });
}
export type Command = (action: string, args?: Record<string, unknown>) => void;
export function observer(room: Match, id: string, watch: number) {
  const own = room.players.find((p) => p.id === id);
  if (own && own.team >= 0 && !own.waiting && (own.hp > 0 || own.respawn > 0)) return own;
  const alive = room.players.filter((v) => v.team >= 0 && !v.waiting && v.hp > 0);
  return alive.length ? alive[watch % alive.length] : own;
}
