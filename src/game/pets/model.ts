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
  /** Null or absent while the server cannot record walks. */
  walkedToday?: boolean | null;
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
export const kinds = [
  "oyen",
  "kucing",
  "persia",
  ...otherKinds,
  ...breeds,
  "kirana",
  "nila",
  "celestial",
] as const;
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
// Mirrored by WorldAdminPets on the server.
const BOND_PER_LEVEL = 7;
export const ADULT_BOND = 29 * BOND_PER_LEVEL;
export const levelFor = (bond: number) => Math.min(30, 1 + Math.floor(bond / BOND_PER_LEVEL));
export const stageFor = (bond: number) => {
  const lv = levelFor(bond);
  return lv >= 30 ? 3 : lv >= 16 ? 2 : lv >= 6 ? 1 : 0;
};
type DailyCare = Pick<
  PetData,
  | "bond"
  | "fedToday"
  | "strokedToday"
  | "playedToday"
  | "bathedToday"
  | "restedToday"
  | "walkedToday"
>;
/** Fewest days until adulthood with every daily care done; 0 means today. Mirrors config/world-pets.php. */
export function daysToAdult(pet: DailyCare) {
  const small = [pet.strokedToday, pet.playedToday, pet.bathedToday, pet.restedToday];
  if (pet.walkedToday != null) small.push(pet.walkedToday);
  const today = (pet.fedToday ? 0 : 10) + 5 * small.filter((done) => !done).length;
  return Math.max(0, Math.ceil((ADULT_BOND - pet.bond - today) / (10 + 5 * small.length)));
}
// Stable wire order, independent of the Pet House displays. Each row reserves
// five stages with three accessories. Dogs use 184–1083, cat coats start at 1084.
const looks = [
  ...(["oyen", "persia", ...otherKinds] as const).map((kind) => ({ kind, coat: 0 })),
  ...dogCoats.doberman.flatMap((_, coat) => breeds.map((kind) => ({ kind, coat }))),
  ...catCoats.map((_, coat) => ({ kind: "kucing" as const, coat })),
  { kind: "kirana" as const, coat: 0 },
  { kind: "nila" as const, coat: 0 },
  { kind: "celestial" as const, coat: 0 },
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
  /** Path length travelled per second over the last frame, used by the gait. */
  speed: number;
  /** Instantaneous speed at the end of the frame. */
  velocity: number;
  /** Seconds standing still. */
  idle: number;
  trail: Point[];
  /** Length between the first and last recorded points. */
  trailLength: number;
  /** Previous distance from the last recorded point to the owner. */
  unsampled: number;
};
// Adult scale multiplier, following distance and ground camera distance (metres).
// Catalog framing and the GLB bind pose use the original scale.
// Keep resting distance below the 2.6 m interaction radius, including follow slack.
export const adultSizes = {
  naga: { scale: 1.65, stop: 2.15, camera: 7.95 },
  naga_merah: { scale: 1.35, stop: 2.45, camera: 9.25 },
  naga_mecha: { scale: 1.45, stop: 2.23, camera: 7.5 },
  celestial: { scale: 1.35, stop: 2.35, camera: 7.5 },
  feniks: { scale: 1.4, stop: 2.2, camera: 7.5 },
} as const;
export function largeAdult(kind: PetKind, stage: number) {
  if (stage !== 3 || !(kind in adultSizes)) return undefined;
  return adultSizes[kind as keyof typeof adultSizes];
}

export const FOLLOW_STOP = 1.25;
// Room for the muzzle as the dragon lengthens into its travelling pose.
// Remain within the 2.6m care radius even between recorded footsteps.
export function followStop(kind: PetKind, stage: number) {
  if (stage === 4) return FOLLOW_STOP;
  const adult = largeAdult(kind, stage);
  if (adult) return adult.stop;
  if (isBreed(kind) && stage === 3) return 1.46;
  if (kind === "naga_merah") return 1.52 + 0.215 * stage;
  if (kind === "naga_mecha") return [FOLLOW_STOP, 1.38, 1.61][stage] ?? FOLLOW_STOP;
  if (kind === "gorila" && stage >= 2) return stage === 3 ? 2.19 : 1.67;
  if (kind === "celestial" && stage === 2) return 1.49;
  if (kind === "kirana" && stage === 3) return 1.75;
  if (kind === "raptor" && stage === 3) return 1.55;
  return FOLLOW_STOP;
}
const TELEPORT = 12;
const MAX_SPEED = 9;
const ACCELERATION = 19;
const TURN_RATE = 9;
const distance = (a: Point, b: Point) =>
  Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);

export function createFollower(
  target: Point,
  targetYaw: number,
  ahead = 0,
  stop = FOLLOW_STOP,
): Follower {
  // A resting pet never backs away. Leave room for large pets on the very
  // first frame after a dismount, a teleport or a new player joining.
  const side = ahead ? 0 : stop > FOLLOW_STOP ? stop : 0.9;
  const front = ahead ? Math.max(ahead, stop) : 0;
  const sin = Math.sin(targetYaw),
    cos = Math.cos(targetYaw);
  return {
    position: [
      target[0] + cos * side + sin * front,
      target[1],
      target[2] - sin * side + cos * front,
    ],
    yaw: ahead ? targetYaw + Math.PI : targetYaw,
    speed: 0,
    velocity: 0,
    idle: 0,
    trail: [[...target]],
    trailLength: 0,
    unsampled: 0,
  };
}

function steer(f: Follower, start: Point, delta: number) {
  // Look a little ahead around corners, but only turn once even when a
  // sprint crosses multiple footsteps. Ignore purely vertical motion.
  let dx = f.position[0] - start[0],
    dz = f.position[2] - start[2];
  let look = f.velocity * 0.09;
  let from = f.position;
  for (const p of f.trail) {
    const d = distance(from, p);
    if (d > 0) {
      const k = Math.min(1, look / d);
      dx += (p[0] - from[0]) * k;
      dz += (p[2] - from[2]) * k;
    }
    look -= d;
    if (look <= 0) break;
    from = p;
  }
  if (dx * dx + dz * dz > 1e-12) {
    const angle = Math.atan2(dx, dz) - f.yaw;
    const turn = Math.atan2(Math.sin(angle), Math.cos(angle)) * -Math.expm1(-13 * delta);
    f.yaw += Math.max(-TURN_RATE * delta, Math.min(TURN_RATE * delta, turn));
  }
}

/** Stay on the owner's footsteps so turning does not cut through walls. */
export function follow(
  f: Follower,
  target: Point,
  targetYaw: number,
  delta: number,
  stop = FOLLOW_STOP,
) {
  const last = f.trail[f.trail.length - 1] ?? f.position;
  let tail = distance(last, target);
  if (tail > TELEPORT || distance(f.position, target) > TELEPORT * 2) {
    Object.assign(f, createFollower(target, targetYaw, 0, stop));
    return;
  }
  if (delta <= 0) return;

  // A dismount can spawn a follower while the owner's landing is still
  // interpolating. Settle the initial point with them before measuring slack.
  // A vertical jump in place must never add an airborne footstep to the trail.
  if (f.trail.length === 1 && f.position[1] === last[1] && last[1] !== target[1]) {
    const horizontal = Math.hypot(last[0] - target[0], last[2] - target[2]);
    if (horizontal < 0.25) {
      f.position[1] = last[1] = Math.min(last[1], target[1]);
      tail = horizontal;
    }
  }

  // Only the ends change each frame. Keep the distance between fixed
  // footsteps so waiting for a player costs the same on a long trail.
  let gap = f.trail.length ? distance(f.position, f.trail[0]!) : 0;
  const room = gap + f.trailLength + tail - stop;
  const ownerStep = tail - f.unsampled;
  f.unsampled = tail;
  if (tail > 0.25) {
    if (f.trail.length) f.trailLength += tail;
    else gap = tail;
    f.trail.push([...target]);
    f.unsampled = 0;
  }

  // A resting pet tolerates small owner movements. Once walking, settle to
  // within a centimetre of the leash without creeping forever.
  if (room <= (f.speed > 0 ? 0.01 : Math.min(0.75, 2.52 - stop))) {
    f.velocity = f.speed = 0;
    f.idle += delta;
    return;
  }

  // Sample the slack halfway through the frame, then integrate the average
  // speed. Cap the initial push when the player starts sprinting.
  const v = f.velocity;
  const mid = room - 0.5 * (v * delta + ownerStep);
  const wanted = Math.min(MAX_SPEED, Math.max(0, mid * 3));
  f.velocity = v + Math.min(ACCELERATION * delta, (wanted - v) * -Math.expm1(-16 * delta));
  const budget = Math.min(room, 0.5 * (v + f.velocity) * delta);
  const start = f.position;
  let remaining = budget;
  while (remaining > 0 && f.trail.length) {
    const next = f.trail[0]!;
    if (gap <= remaining) {
      f.position = next;
      f.trail.shift();
      remaining -= gap;
      gap = f.trail.length ? distance(next, f.trail[0]!) : 0;
      f.trailLength = f.trail.length > 1 ? f.trailLength - gap : 0;
    } else {
      const k = remaining / gap;
      const [x, y, z] = f.position;
      f.position = [x + (next[0] - x) * k, y + (next[1] - y) * k, z + (next[2] - z) * k];
      remaining = 0;
    }
  }
  f.speed = (budget - remaining) / delta;
  f.idle = f.speed > 0 ? 0 : f.idle + delta;
  steer(f, start, delta);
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
