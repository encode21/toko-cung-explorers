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
}[];
export function spreadOf(
  w: { spread: number; pellets?: number },
  bloom: number,
  aim: boolean,
): number;
export const swords: { name: string; color: string; skills: string[]; detail: string }[];
export const modes: Record<string, string>,
  goal: Record<string, number>,
  gunModes: string[],
  duelModes: string[],
  stages: string[];
export type ArenaMap = {
  wall: number;
  depth: number;
  boxes: { x: number; z: number; w: number; d: number; h: number; kind: string }[];
};
export function bounds(gun: boolean, size: number, stage: number): ArenaMap;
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
