export const DT: number;
export const gunTeamSize: number;
export const gunSpectators: number;
export function riseTicks(boss: boolean): number;
export const guardians: string[];
export const weapons: {
  name: string;
  ammo: number;
  range: number;
  tint: string;
  delay: number;
  reload: number;
  damage: number;
  pellets?: number;
  spread: number;
  head: number;
  kick: number;
  pace: number;
}[];
export const dungeonOutfits: string[];
export const outfits: string[];
type Stance = Point & { yaw: number; crouch: number; lean: number };
export function eyeHeight(p: { crouch: number; lean: number }): number;
export function leanOf(p: Stance, map: ArenaMap): number;
export function loud(p: { speed: number; vy: number; slide: number }): boolean;
export function spreadOf(
  w: { spread: number; pellets?: number },
  p: { bloom: number; slide: number; speed: number; vy: number; crouch: number },
  aim: boolean,
  map: ArenaMap,
): number;
export const grenade: { fuse: number; radius: number; damage: number; cooldown: number };
export const smoke: { fuse: number; radius: number; last: number; grow: number; cooldown: number };
export const knife: { draw: number; reach: number; damage: number; back: number; pace: number };
export const toss: { draw: number; swing: number; release: number; full: number };
type Spot = { x: number; y: number; z: number };
export function smoked(clouds: (Spot & { ttl: number })[], from: Spot, to: Spot): boolean;
export const chatLimit: number;
export const botLevels: string[];
export const ZONE: number;
export const timeLimits: Record<string, number>;
export const eliminationRounds: number;
export const bombTimes: {
  round: number;
  plant: number;
  defuse: number;
  fuse: number;
  reach: number;
};
export function usable(
  m: {
    mode: string;
    attack: number;
    bomb: Point | null;
    pack?: { by: string } | null;
    points: { x: number; z: number }[];
  },
  p: Point & { id: string; hp: number; team: number },
): "plant" | "defuse" | null;
export const huntLevels: {
  name: string;
  health: number;
  damage: number;
  /** Speeds up wind-ups and shortens the rest between attacks. */
  tempo: number;
  /** How much harder each blow lands per extra hero: stages 1 to 4, then the two optional bosses. */
  crowd: [number, number];
  /** The share of each blow that a Tanker takes. */
  armor: number;
  extra: number;
}[];
export const rescue: { range: number; time: number; hp: number };
export const swordCooldown: [number, number, number];
export const kalderaAwards: string[];
export const swords: {
  name: string;
  role: string;
  color: string;
  skills: [string, string, string];
  /** What each skill does in the dungeon. */
  guide: [string, string, string];
  /** How the role fights between skills in the dungeon. */
  style: string;
  mend?: ({ radius: number; heal: number; shield?: number; ttl?: number } | null)[];
  damage: [number, number, number];
  /** Damage of the three skills in the dungeon. */
  raid: number[];
  radius: number;
  detail: string;
  ultimate: string;
}[];
export const blends: { name: string; kits: number[]; detail: string }[];
export const modes: Record<string, string>,
  goal: Record<string, number>,
  badges: Record<string, { name: string; detail: string }>,
  gunModes: string[],
  duelModes: string[],
  stages: string[];
export type ArenaMap = {
  /** Under a roof: no weeds, puddles or street lamps. */
  indoor?: boolean;
  /** Maps built from rooms: where the defenders and the attackers start. */
  spawns?: { x: number; z: number; yaw: number }[];
  trail?: {
    length: number;
    width: number;
    x: number[];
    phase: "guards" | "open" | "fight" | "exit";
  };
  /** Jet, grapple and wall jumps work here. Otherwise the map is fought on foot. */
  air?: boolean;
  wall: number;
  depth: number;
  /** `from` is the underside of a box that hangs in the air. */
  boxes: { x: number; z: number; w: number; d: number; h: number; kind: string; from?: number }[];
  points: { id: string; x: number; z: number }[];
};
export function bounds(
  gun: boolean,
  size: number,
  stage: number,
  dungeon?: boolean,
  field?: string,
): ArenaMap;
export const fields: Record<string, ArenaMap>;
export const gunMaps: {
  id: string;
  name: string;
  detail: string;
  air?: boolean;
  modes?: string[];
}[];
export function playable(id: string, mode: string): boolean;
export function trailX(map: ArenaMap, z: number): number;
export type Point = { x: number; y: number; z: number };
export function beginMove(
  p: Point,
  i: { x: number; z: number },
  press: Record<string, boolean>,
  map: ArenaMap,
  gun: boolean,
): void;
export function motion(
  p: Point,
  i: { x: number; z: number },
  map: ArenaMap,
  gun: boolean,
  dt: number,
): void;
export function wallNear(a: Point, map: ArenaMap): { x: number; z: number } | null;
export function ground(a: { x: number; z: number }, map: ArenaMap): number;
export function rayMap(
  map: ArenaMap,
  origin: Point,
  dir: Point,
  contact?: { box?: ArenaMap["boxes"][number] },
): number;
export function breached(broken: number[]): ArenaMap;
export function clamp(v: number, lo: number, hi: number): number;
export function goalOf(m: { mode: string; size?: number }): number;
