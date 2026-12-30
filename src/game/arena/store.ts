import { create } from "zustand";
import {
  breached,
  DT,
  fields,
  swords,
  type ArenaMap,
  type Point,
} from "../../../relay/arena-world.mjs";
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
  /** -1 to 1, how far the body peeks to its right. */
  lean: number;
  fired: number;
  attack: number;
  ready: boolean;
  waiting: boolean;
  offline: number;
  kills: number;
  dealt: number;
  healed: number;
  hp: number;
  fellAt?: number;
  /** Tier of the World sword earned in this run, 0 for none. */
  blade?: number;
  max: number;
  yaw: number;
  pitch: number;
  speed: number;
  ack: number;
  /** Relay steps driven by that input. */
  held: number;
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
  /** Where the body points during a dungeon swing, which may differ from the camera. */
  face?: number | null;
  /** 0 to 1, how far a mate has come in lifting this fallen player. */
  rescue?: number;
  /** Gun match totals. Missing before the first match of a room. */
  deaths?: number;
  assists?: number;
  heads?: number;
  badges?: Record<string, number>;
  nadeCD: number;
  smokeCD: number;
  /** 1 holds a grenade, 2 a smoke, 3 a knife. Then seconds until it is ready, and of the throw left. */
  hold: number;
  draw: number;
  throw: number;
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
  /** Seconds left locked in ice. */
  frozen: number;
  /** Seconds of a boss roar left, when nothing hurts it. */
  immune: number;
  enraged: boolean;
  taunt?: { id: string; until: number };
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
  /** Outward direction of an explosion that actually struck this actor. */
  yaw?: number;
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
  /** The weapon behind an "out" in a gun match, and the badges it earned. */
  kit?: number;
  badges?: string[];
  /** Where each bullet stopped, then 1 when it stopped in a fighter. */
  ends?: [x: number, y: number, z: number, body: number][];
};
// The relay also calls spins, claws and thrown rocks "slam".
export function isCalderaImpact(e: Effect, mob: Mob) {
  return e.kind === "slam" && mob.type === 2 && (mob.pose === "slam" || mob.pose === "fissure");
}
// Your own landed blow briefly holds the swing and shakes the camera. A deflect also punches in.
export const impact = { until: 0, power: 0, zoom: 0 };
export type Winner = Pick<
  Fighter,
  "id" | "connection" | "name" | "kit" | "outfit" | "kills" | "bot"
> & {
  dealt: number;
  healed: number;
  objectives: number;
  badges?: Record<string, number>;
};
// Horizontal fractions shared by the 3D lineup and the HUD nameplates.
export const podiumX = (rank: number) => [0, -0.19, 0.19, -0.38, 0.38][rank] ?? 0;
/** In a gun room the lineup makes way for the opponents on the left. */
export const roomX = (rank: number) => 0.09 + podiumX(rank) * 0.8;
export type Match = {
  id: string;
  game: number;
  size: number;
  /** Seats per team in a gun room. */
  seats?: number;
  host: string;
  gun: boolean;
  /** Which of gunMaps. */
  field?: string;
  mode: string;
  access: string;
  phase: "lobby" | "play" | "done";
  map: ArenaMap;
  broken?: number[];
  pickups?: { x: number; z: number }[];
  players: Fighter[];
  bots: Mob[];
  /** Fire, or a healing sanctuary when it has a radius. */
  zones: { x: number; z: number; ttl: number; r?: number }[];
  effects: Effect[];
  score: number[];
  winner: number;
  podium?: Winner[] | null;
  reason: string;
  /** Capture zones or bomb sites. fill runs from -100 (red) to 100 (blue), on counts who stands there. */
  points: { id: string; x: number; z: number; team?: number; fill?: number; on?: number[] }[];
  nades: (Point & {
    id: number;
    vx: number;
    vy: number;
    vz: number;
    ttl: number;
    by: string;
    smoke?: boolean;
  })[];
  smokes?: (Point & { id: number; ttl: number })[];
  bomb: (Point & { ttl: number }) | null;
  /** The bomb before it is planted. `by` is the attacker who carries it, empty on the ground. */
  pack?: (Point & { by: string }) | null;
  attack: number;
  clock: number;
  why: string;
  level: number;
  /** The stage a dungeon run starts at, 0 or one of the two optional bosses. */
  from?: number;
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
  career?: {
    matches: number;
    wins: number;
    kills: number;
    deaths: number;
    assists: number;
    heads: number;
    best: number;
    badges: Record<string, number>;
  };
  medals?: { level: number; stage: number; ticks: number }[];
  attempts?: { level: number; stage: number; total: number }[];
  /** Latest first. hp is 0 for victory, remaining boss HP in percent, or -1 for other losses. */
  fights?: {
    at: number;
    level: number;
    stage: number;
    kit: number;
    ticks: number;
    hp: number;
    attempt: number;
  }[];
  leaders?: { name: string; points: number; count: number; ticks: number; mine: boolean }[];
  error?: string;
  available?: { id: string; name: string; invited: boolean }[];
  /** Everyone the host invited who has not joined yet. */
  invited?: string[];
  rooms?: {
    id: string;
    host: string;
    count: number;
    seats?: number;
    mode: string;
    field?: string;
    stage: number | null;
    invited: boolean;
    level: number;
    from: number;
  }[];
};
/** Tk. 5 and Tk. 6 can be started directly once the boss before them fell. The relay checks this too. */
export function bossOpen(medals: Snapshot["medals"], level: number, stage: number) {
  return stage < 4 || !!medals?.some((v) => v.stage >= stage - 1 && v.level >= level);
}
export function dungeonRole(kit: number, dungeon: boolean) {
  return dungeon ? swords[kit]!.role : null;
}
/** Match the 3D figures to their buttons, including defeats without a victory podium. */
export function dungeonResults(room: Match, selected: string | null, id: string) {
  const team = room.podium?.length
    ? room.podium
    : room.players.filter((p) => p.team === 0 && !p.waiting);
  return { team, hero: team.find((p) => p.id === (selected ?? id)) };
}
export function lobbySquad(data: Snapshot, id: string) {
  const player = data.room?.players.find((p) => p.id === id);
  const team = player?.team ?? 0;
  const players = data.room?.players ?? [];
  const shown = team < 0 ? players.find((p) => p.team >= 0)?.team : team;
  const duel = data.room && !data.room.gun && data.room.mode !== "hunt";
  const squad = players.filter((p) => duel || p.team === shown);
  if (player && team >= 0) squad.sort((a, b) => Number(b === player) - Number(a === player));
  return { team, squad };
}
export type ChatLine = {
  id: number;
  room: string;
  /** Missing on a note from the relay itself. */
  from?: string;
  name?: string;
  text: string;
  side?: number;
  /** Only for the own team. */
  team?: boolean;
  at: number;
};
export const useArena = create<{
  data: Snapshot | null;
  watch: number;
  locked: boolean;
  menu: boolean;
  /** The mouse slipped out of a gun match and waits for a click. */
  loose: boolean;
  huntPreview: boolean;
  heroPanel: -1 | 0 | 1;
  /** null opens on your own hero, an empty string shows the team. */
  resultHero: string | null;
  replay: boolean;
  finale: boolean;
  /** The gun whose scope fills the view, or -1. */
  scope: number;
  /** The match whose field and guns are on screen, as id/game. */
  ready: string;
  chat: ChatLine[];
}>(() => ({
  data: null,
  huntPreview: true,
  heroPanel: 0,
  resultHero: null,
  watch: 0,
  locked: false,
  menu: false,
  loose: false,
  replay: false,
  finale: false,
  scope: -1,
  ready: "",
  chat: [],
}));
/** The newest snapshot, so an input can tell the relay which step was on screen. */
export const latest = { tick: 0, at: 0 };
let finaleTimer: ReturnType<typeof setTimeout> | undefined;
export function arenaMessage(data: Snapshot | null) {
  // Save the result immediately, but keep the field mounted for the final impact.
  const previous = useArena.getState();
  const before = previous.data?.room;
  const room = data?.room;
  latest.tick = room?.roundTick ?? 0;
  latest.at = performance.now();
  // The relay only names these maps, see arena.mjs.
  if (room?.field && fields[room.field]) {
    const ids = room.broken;
    room.map = fields[room.field]!;
    if (room.field === "redrock" && ids?.length) {
      const previous = before?.broken;
      room.map =
        before?.field === room.field &&
        previous?.length === ids.length &&
        ids.every((id, i) => previous[i] === id)
          ? before.map
          : breached(ids);
    }
  }
  const wipe =
    room?.mode === "hunt" && room.winner === 1 && room.players.some((p) => !p.waiting && p.hp <= 0);
  const finish =
    (room?.gun || room?.mode === "hunt") &&
    room.phase === "done" &&
    before?.id === room.id &&
    before.game === room.game;
  const start =
    finish &&
    before.phase === "play" &&
    (wipe || room.effects.some((e) => e.kind === (room.gun ? "splash" : "out")));
  if (!finish || start) clearTimeout(finaleTimer);
  if (start)
    finaleTimer = setTimeout(
      () => useArena.setState({ finale: false }),
      room.gun ? 650 : wipe ? 2100 : 1550,
    );
  useArena.setState({
    data,
    resultHero: finish ? previous.resultHero : null,
    finale: start || (finish && previous.finale),
    ...(!data?.room || data.room.phase !== "play"
      ? { watch: 0, locked: false, menu: false, loose: false }
      : {}),
  });
}
/** Stamped here, because the clocks of the relay and this device differ. */
export function arenaChat(line: Omit<ChatLine, "at">) {
  useArena.setState((s) => ({ chat: [...s.chat.slice(-39), { ...line, at: Date.now() }] }));
}
export type Command = (action: string, args?: Record<string, unknown>) => void;
export function observer(room: Match, id: string, watch: number) {
  const own = room.players.find((p) => p.id === id);
  if (own && own.team >= 0 && !own.waiting && (own.hp > 0 || own.respawn > 0)) return own;
  if (room.mode === "hunt" && room.roundTick !== undefined) {
    // Stay with the fall before switching to a surviving teammate.
    if (own?.fellAt != null && (room.roundTick - own.fellAt) * DT < 1.2) return own;
    if (room.phase === "done" && room.winner === 1)
      return room.players.find((v) => v.fellAt === room.roundTick) ?? own;
  }
  const alive = room.players.filter(
    (v) =>
      v.team >= 0 &&
      !v.waiting &&
      v.hp > 0 &&
      // Watching the other side would tell your team where they are.
      !(room.gun && own && own.team >= 0 && v.team !== own.team),
  );
  return alive.length ? alive[watch % alive.length] : own;
}
