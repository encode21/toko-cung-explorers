export const DT: number;
export const gunTeamSize: number;
export const gunRoomLimit: number;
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
export function eyeHeight(p: { crouch: number }): number;
export function spreadOf(
  w: { spread: number; pellets?: number },
  bloom: number,
  aim: boolean,
  slide?: number,
): number;
export const grenade: { fuse: number; radius: number; damage: number; cooldown: number };
export const botLevels: string[];
export const ZONE: number;
export const bombTimes: { round: number; plant: number; defuse: number; fuse: number };
export function usable(
  m: { mode: string; attack: number; bomb: Point | null; points: { x: number; z: number }[] },
  p: Point & { hp: number; team: number },
): "plant" | "defuse" | null;
export const huntLevels: { name: string; health: number; damage: number }[];
export const swordCooldown: [number, number, number];
export const kalderaAwards: string[];
export const swords: {
  name: string;
  role: string;
  color: string;
  skills: [string, string, string];
  damage: [number, number, number];
  radius: number;
  detail: string;
  ultimate: string;
}[];
export const blends: { name: string; kits: number[]; detail: string }[];
export const modes: Record<string, string>,
  goal: Record<string, number>,
  gunModes: string[],
  duelModes: string[],
  stages: string[];
export type ArenaMap = {
  trail?: {
    length: number;
    width: number;
    x: number[];
    phase: "guards" | "open" | "fight" | "exit";
  };
  wall: number;
  depth: number;
  boxes: { x: number; z: number; w: number; d: number; h: number; kind: string }[];
  points: { id: string; x: number; z: number }[];
};
export function bounds(gun: boolean, size: number, stage: number, dungeon?: boolean): ArenaMap;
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
export function rayMap(map: ArenaMap, origin: Point, dir: Point): number;
export function clamp(v: number, lo: number, hi: number): number;
