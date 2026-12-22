import type { GangData } from "../gang/model";

export type PetLevel = {
  bond: number;
  reward: "trick" | "collar" | "scarf" | "badge";
  label: string;
  reached: boolean;
};
export type PetData = {
  enabled: true;
  guest: boolean;
  adopted: boolean;
  name: string;
  trust: number;
  trustDays: number;
  bond: number;
  levels: PetLevel[];
  fedToday: boolean;
  strokedToday: boolean;
  nextDayAt: string;
  foodPrice: number;
  /** Metres from the house centre toward the street, and along it. */
  spot: [number, number];
  kas: { cash: number | null; savings: number };
};
export type PetSnapshot = { enabled: false } | PetData;

/** What other players see: 1 plain, 2 collar, 3 collar and scarf. The name stays with the owner. */
export type PetLook = 1 | 2 | 3;
export const isPetLook = (value: unknown): value is PetLook =>
  value === 1 || value === 2 || value === 3;
export const hasReward = (pet: PetData, reward: PetLevel["reward"]) =>
  pet.levels.some((l) => l.reward === reward && l.reached);
export const petLook = (pet: PetData): PetLook =>
  hasReward(pet, "scarf") ? 3 : hasReward(pet, "collar") ? 2 : 1;

/** Mirrors WorldPets::feedStray: the stray only waits at the player's own house. */
export function strayPosition(
  data: Pick<GangData, "layout" | "home">,
  spot: PetData["spot"],
): [number, number, number] {
  const { origin, house_offset, house_spacing } = data.layout;
  const n = data.home.number;
  const side = n % 2 ? -1 : 1;
  return [
    origin[0] + side * (house_offset - spot[0]),
    0,
    origin[2] + 10 + Math.floor((n - 1) / 2) * house_spacing + spot[1],
  ];
}

type Point = [number, number, number];
export type Follower = {
  position: Point;
  yaw: number;
  speed: number;
  /** Seconds standing still; the cat sits down after a moment. */
  idle: number;
  trail: Point[];
};
export const FOLLOW_STOP = 1.25;
const FOLLOW_START = 2;
const TELEPORT = 12;
const MAX_SPEED = 9;
const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export function createFollower(target: Point, targetYaw: number, ahead = 0): Follower {
  // Beside the owner after a teleport, or a few steps ahead to run up and greet them.
  const [side, front] = ahead ? [0, ahead] : [0.9, 0];
  const sin = Math.sin(targetYaw),
    cos = Math.cos(targetYaw);
  return {
    position: [
      target[0] + cos * side + sin * front,
      target[1],
      target[2] - sin * side + cos * front,
    ],
    yaw: targetYaw,
    speed: 0,
    idle: 0,
    trail: [[...target]],
  };
}

/** Walk the owner's own footsteps, so the cat never needs path finding or cuts through a wall. */
export function follow(f: Follower, target: Point, targetYaw: number, delta: number) {
  const last = f.trail[f.trail.length - 1] ?? f.position;
  if (distance(last, target) > TELEPORT || distance(f.position, target) > TELEPORT * 2) {
    Object.assign(f, createFollower(target, targetYaw));
    return;
  }
  if (distance(last, target) > 0.25) f.trail.push([...target]);
  let left = distance(f.trail[f.trail.length - 1] ?? f.position, target);
  let from = f.position;
  for (const p of f.trail) {
    left += distance(from, p);
    from = p;
  }
  const moving = left > (f.speed > 0 ? FOLLOW_STOP + 0.02 : FOLLOW_START);
  f.speed = moving ? Math.min(MAX_SPEED, Math.max(0.8, (left - FOLLOW_STOP) * 3)) : 0;
  f.idle = moving ? 0 : f.idle + delta;
  let step = Math.min(f.speed * delta, Math.max(0, left - FOLLOW_STOP));
  while (step > 0 && f.trail.length) {
    const next = f.trail[0]!;
    const gap = distance(f.position, next);
    if (gap > 0.01) {
      const yaw = Math.atan2(next[0] - f.position[0], next[2] - f.position[2]);
      f.yaw += Math.atan2(Math.sin(yaw - f.yaw), Math.cos(yaw - f.yaw)) * Math.min(1, delta * 10);
    }
    if (gap <= step) {
      f.position = next;
      f.trail.shift();
      step -= gap;
    } else {
      const k = step / gap;
      f.position = [0, 1, 2].map((i) => f.position[i]! + (next[i]! - f.position[i]!) * k) as Point;
      step = 0;
    }
  }
}

/** Where the stray wants to be: shy at first, then curious, then trailing along near its corner. */
export function strayTarget(trust: number, spot: Point, player: Point): Point {
  const dx = player[0] - spot[0],
    dz = player[2] - spot[2];
  const gap = Math.hypot(dx, dz) || 1;
  if (gap > 8 || Math.abs(player[1] - spot[1]) > 1.5) return spot;
  // Every leash stays inside the server's feeding reach, so the button always works beside the cat.
  const reach = trust === 0 ? (gap < 2.2 ? -1.2 : 0) : Math.min(gap - 1.1, trust === 1 ? 1.4 : 3);
  const k = (trust === 0 ? reach : Math.max(0, reach)) / gap;
  return [spot[0] + dx * k, spot[1], spot[2] + dz * k];
}
