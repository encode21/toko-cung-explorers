import { catCoats } from "./catCoats.ts";
import { breeds, dogCoats, isBreed } from "./dogCoats.ts";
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
  kind: PetKind;
  coat?: number;
  catalog: Record<PetKind, PetItem>;
  egg: boolean;
  playedToday: boolean;
  bathedToday: boolean;
  restedToday: boolean;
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
  /** Portions kept for all adopted pets. Older servers do not sell supplies. */
  foodStock?: number | null;
  /** Metres from the house centre toward the street, and along it. */
  spot: [number, number];
  kas: { cash: number | null; savings: number };
};
export type PetSnapshot = { enabled: false } | PetData;

// Keep the original 1–3 appearances for existing Oyen clients.
const otherKinds = [
  "shiba",
  "husky",
  "panda",
  "gorila",
  "naga",
  "pegasus",
  "feniks",
  "naga_merah",
  "raptor",
  "naga_mecha",
] as const;
export const kinds = ["oyen", "kucing", "persia", ...otherKinds, ...breeds] as const;
export type PetKind = (typeof kinds)[number];
export type PetItem = {
  coat?: number;
  coats?: number;
  hatches?: boolean;
  name: string;
  price: number;
  rarity: string;
  owned: boolean;
  nickname: string | null;
  bond: number;
  egg: boolean;
};
export type PetLook = number;
export const ageNames = ["Bayi", "Junior", "Remaja", "Dewasa"];
export const levelFor = (bond: number) => Math.min(30, 1 + Math.floor(bond / 15));
export const stageFor = (bond: number) => {
  const lv = levelFor(bond);
  return lv >= 30 ? 3 : lv >= 16 ? 2 : lv >= 6 ? 1 : 0;
};
// Stable wire order, independent of the Pet House displays. Each row reserves
// five stages with three accessories. Dogs use 184–1083, cat coats start at 1084.
const looks = [
  ...(["oyen", "persia", ...otherKinds] as const).map((kind) => ({ kind, coat: 0 })),
  ...dogCoats.doberman.flatMap((_, coat) => breeds.map((kind) => ({ kind, coat }))),
  ...catCoats.map((_, coat) => ({ kind: "kucing" as const, coat })),
];
const rows = new Map<PetKind, number[]>();
looks.forEach(({ kind, coat }, index) => {
  const indices = rows.get(kind) ?? [];
  indices[coat] = index;
  rows.set(kind, indices);
});
export function appearance(kind: PetKind, stage: number, accessory = 1, coat = 0) {
  if (kind === "oyen" && stage === 3) return accessory;
  const indices = rows.get(kind)!;
  const index = indices[coat] ?? indices[0]!;
  return 4 + index * 15 + stage * 3 + accessory - 1;
}
export function decodePet(look: PetLook): {
  kind: PetKind;
  stage: number;
  accessory: number;
  coat?: number;
} {
  if (look < 4) return { kind: "oyen", stage: 3, accessory: look };
  const n = look - 4;
  const { kind, coat } = looks[Math.floor(n / 15)]!;
  return {
    kind,
    stage: Math.floor((n % 15) / 3),
    accessory: (n % 3) + 1,
    ...(coat ? { coat } : {}),
  };
}
export const isPetLook = (value: unknown): value is PetLook =>
  typeof value === "number" &&
  Number.isInteger(value) &&
  value >= 1 &&
  value < 4 + looks.length * 15;
export const hasReward = (pet: PetData, reward: PetLevel["reward"]) =>
  pet.levels.some((l) => l.reward === reward && l.reached);
export const petLook = (pet: PetData): PetLook => {
  const a = hasReward(pet, "scarf") ? 3 : hasReward(pet, "collar") ? 2 : 1;
  return pet.kind
    ? appearance(
        pet.kind,
        pet.egg ? 4 : stageFor(pet.bond),
        a,
        pet.coat ?? pet.catalog?.[pet.kind]?.coat,
      )
    : a;
};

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
// Room for the muzzle as the dragon lengthens into its travelling pose.
// Remain within the 2.6m care radius even between recorded footsteps.
export function followStop(kind: PetKind, stage: number) {
  if (stage === 4) return FOLLOW_STOP;
  if (isBreed(kind) && stage === 3) return 1.46;
  if (kind === "naga_merah") return 1.52 + 0.215 * stage;
  if (kind === "naga_mecha") return [FOLLOW_STOP, 1.38, 1.61, 1.86][stage] ?? FOLLOW_STOP;
  if (kind === "raptor" && stage === 3) return 1.55;
  return FOLLOW_STOP;
}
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
export function follow(
  f: Follower,
  target: Point,
  targetYaw: number,
  delta: number,
  stop = FOLLOW_STOP,
) {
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
  const moving = left > stop + (f.speed > 0 ? 0.02 : Math.min(0.75, 2.52 - stop));
  f.speed = moving ? Math.min(MAX_SPEED, Math.max(0.8, (left - stop) * 3)) : 0;
  f.idle = moving ? 0 : f.idle + delta;
  let step = Math.min(f.speed * delta, Math.max(0, left - stop));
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
