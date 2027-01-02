import { curve, FALL_MS } from "../vehicles/fall-motion.ts";
import type { RiderAction } from "../avatar/body-pose";

/* Choreography as in fall-motion: ms, back curl, twist, side bend, head nod, head turn, then
   [swing forward, out, bend] for the left leg, right leg, left arm and right arm. The left foot
   leads, and both feet keep their angles through a punch so that they never slide. */
const GUARD = [
  0.16, -0.35, 0, -0.08, 0.3, 0.42, 0.14, 0.5, -0.12, 0.2, 0.3, 0.8, 0.12, 1.5, 0.55, 0.1, 1.9,
];
const STANCE = GUARD.slice(5, 11);
const JAB = [
  [0, ...GUARD],
  [85, 0.18, -0.15, 0, -0.05, 0.15, ...STANCE, 0.5, 0.14, 2.05, 0.8, 0.1, 1.85],
  [140, 0.24, -0.85, 0, 0, 0.75, ...STANCE, 1.6, 0, 0.04, 0.8, 0.1, 1.9],
  [200, 0.24, -0.82, 0, 0, 0.72, ...STANCE, 1.58, 0, 0.08, 0.8, 0.1, 1.9],
  [420, ...GUARD],
];
const CROSS = [
  [0, ...GUARD],
  [110, 0.13, -0.62, 0, -0.05, 0.55, ...STANCE, 1, 0.12, 1.5, 0.15, 0.3, 2.25],
  [180, 0.28, 0.6, 0, 0, -0.5, ...STANCE, 0.85, 0.16, 1.8, 1.6, 0, 0.04],
  [255, 0.27, 0.56, 0, 0, -0.47, ...STANCE, 0.85, 0.16, 1.8, 1.57, 0, 0.1],
  [520, ...GUARD],
];
const KICK = [
  [0, ...GUARD],
  [160, 0.3, -0.25, 0, -0.05, 0.2, 0.12, 0.1, 0.22, 1.45, 0.1, 2, 0.9, 0.25, 1.5, 0.6, 0.4, 1.5],
  [
    260, -0.28, 0.2, 0, 0.2, -0.1, -0.08, 0.08, 0.06, 1.5, 0.04, 0.05, 0.5, 0.6, 1.2, -0.2, 0.6,
    0.9,
  ],
  [
    350, -0.26, 0.18, 0, 0.2, -0.1, -0.08, 0.08, 0.06, 1.47, 0.04, 0.12, 0.5, 0.6, 1.2, -0.1, 0.6,
    1,
  ],
  [520, 0.2, -0.2, 0, 0, 0.15, 0.25, 0.12, 0.36, 0.75, 0.12, 1.5, 1, 0.2, 1.45, 0.7, 0.2, 1.6],
  [760, ...GUARD],
];
/** From the air: the right fist cocks back, then comes down with the legs trailing. */
const FLYING = [
  [0, ...GUARD],
  [90, 0, -0.75, 0, -0.1, 0.65, 0.95, 0.12, 1.5, -0.1, 0.12, 1.1, 1.3, 0.1, 0.9, -0.35, 0.5, 2.1],
  [170, 0.42, 0.65, 0, -0.1, -0.55, 0.5, 0.1, 1.3, -0.45, 0.14, 1, 0.5, 0.3, 1.9, 1.35, 0, 0.04],
  [260, 0.42, 0.6, 0, -0.1, -0.5, 0.4, 0.1, 0.9, -0.3, 0.14, 0.8, 0.6, 0.25, 1.9, 1.3, 0, 0.1],
  [480, ...GUARD],
];
export type Blow = {
  keys: number[][];
  /** ms from the start until it lands, and until the next one may start. */
  contact: number;
  end: number;
  /** Hit stop: both bodies hold for this long. Time itself never slows down. */
  stop: number;
  /** Metres per second that the other one is pushed back. */
  push: number;
  /** Distance to step up to, and height of the blow above the ground. */
  near: number;
  height: number;
  fist?: 0 | 1;
};
/** Jab, cross, and a kick that throws the other one to the ground. */
export const BLOWS: Blow[] = [
  { keys: JAB, contact: 140, end: 420, stop: 60, push: 1.3, near: 0.95, height: 1.28, fist: 0 },
  { keys: CROSS, contact: 180, end: 520, stop: 85, push: 2, near: 0.95, height: 1.22, fist: 1 },
  { keys: KICK, contact: 260, end: 760, stop: 115, push: 3.4, near: 1.05, height: 0.95 },
  { keys: FLYING, contact: 170, end: 480, stop: 95, push: 2.8, near: 0.95, height: 1.3, fist: 1 },
];
/** The blow that only a jump gives. It counts as the first of a combo. */
const AIR = 3;
const COMBO_MS = 900;
const STAGGER_MS = 460;
export const REACH = 1.75;
/** How long a fighter keeps the guard up after the last blow. */
const GUARD_MS = 2600;

/** `busy`: riding, seated, swimming or with full hands, so out of the fight. */
export type Feet = { x: number; y: number; z: number; ry: number; busy?: boolean };
export type Swing = {
  step: number;
  /** Start of the blow itself. The step up to the other one comes before it. */
  at: number;
  wait: number;
  to?: string | undefined;
  judged?: boolean;
  landed?: boolean;
  vx: number;
  vz: number;
  /** Heading towards the other one. */
  ry?: number | undefined;
};
export type Struck = { step: number; at: number; dx: number; dz: number; back: boolean };
const swings = new Map<string, Swing>();
const struck = new Map<string, Struck>();

const clamp = (n: number, low = 0, high = 1) => Math.min(high, Math.max(low, n));
const smooth = (n: number) => clamp(n) ** 2 * (3 - 2 * clamp(n));
const since = (at: number | undefined, now: number) => (at === undefined ? Infinity : now - at);

export function resetFights() {
  swings.clear();
  struck.clear();
}
/** Somebody lying on the ground, or still reeling, cannot hit back. */
export function helpless(id: string, now: number) {
  const hit = struck.get(id);
  return since(hit?.at, now) < (hit?.step === 2 ? FALL_MS + 250 : STAGGER_MS * 0.6);
}
/** The next blow of the combo, or undefined while the last one is still under way. */
export function nextBlow(id: string, now: number, air = false) {
  const last = swings.get(id);
  const age = since(last?.at, now);
  if (!last || age > BLOWS[last.step]!.end + COMBO_MS) return air ? AIR : 0;
  if (age < BLOWS[last.step]!.end - 60) return undefined;
  if (air) return AIR;
  // A kick only follows two blows that landed.
  return last.landed ? (last.step + 1) % 3 : 0;
}
/** Seconds are ms everywhere here: performance.now() on each client. */
export function startSwing(
  id: string,
  step: number,
  now: number,
  from: { x: number; z: number },
  target?: { x: number; z: number; id: string },
  wait?: number,
) {
  const blow = BLOWS[step]!;
  const dx = target ? target.x - from.x : 0,
    dz = target ? target.z - from.z : 0;
  const far = Math.hypot(dx, dz) || 1;
  const travel = target ? Math.max(0, far - blow.near) : 0;
  wait ??= clamp((far - 1.5) / 4, 0, step === AIR ? 0.08 : 0.3) * 1000;
  const speed = Math.min(5, (travel / (wait + blow.contact * 0.8)) * 1000);
  const swing: Swing = {
    step,
    at: now + wait,
    wait,
    to: target?.id,
    vx: (dx / far) * speed,
    vz: (dz / far) * speed,
    ry: target && Math.atan2(dx, dz),
  };
  swings.set(id, swing);
  return swing;
}

export type Landed = { from: string; to: string; step: number; x: number; y: number; z: number } & {
  dx: number;
  dz: number;
  back: boolean;
};
/** Blows that reach their moment of contact now. Every client judges them from what it sees; the one
 *  who is hit decides about their own fall. */
export function judgeBlows(now: number, feet: (id: string) => Feet | null | undefined) {
  const landed: Landed[] = [];
  for (const [id, s] of swings) {
    const blow = BLOWS[s.step]!;
    if (s.judged || now < s.at + blow.contact) continue;
    s.judged = true;
    const a = feet(id),
      b = s.to === undefined ? null : feet(s.to);
    if (
      !a ||
      !b ||
      a.busy ||
      b.busy ||
      !s.to ||
      helpless(id, now) ||
      since(struck.get(s.to)?.at, now) < 120
    )
      continue;
    if (struck.get(s.to)?.step === 2 && helpless(s.to, now)) continue;
    const dx = b.x - a.x,
      dz = b.z - a.z,
      far = Math.hypot(dx, dz) || 1;
    if (far > REACH || Math.abs(a.y - b.y) > 0.9) continue;
    s.landed = true;
    // Judge late frames from the real moment, so that both bodies hold together.
    const hit: Struck = {
      step: s.step,
      at: s.at + blow.contact,
      dx: dx / far,
      dz: dz / far,
      back: (dx * Math.sin(b.ry) + dz * Math.cos(b.ry)) / far < 0.2,
    };
    struck.set(s.to, hit);
    // Whoever is hit first loses the blow they were winding up.
    const own = swings.get(s.to);
    if (own && !own.judged) own.judged = true;
    landed.push({
      from: id,
      to: s.to,
      ...hit,
      x: b.x - hit.dx * 0.24,
      y: b.y + blow.height,
      z: b.z - hit.dz * 0.24,
    });
  }
  return landed;
}
/** Ground speed that the fight gives a body now, which wins over walking. */
export function fightDrift(id: string, now: number, air = false) {
  const hit = struck.get(id);
  const age = since(hit?.at, now);
  if (hit && hit.step !== 2 && age < 300) {
    const { stop, push } = BLOWS[hit.step]!;
    const k = age < stop ? 0 : push * Math.exp(-(age - stop) / 110);
    return { x: hit.dx * k, z: hit.dz * k, ry: undefined };
  }
  const s = swings.get(id);
  if (!s || now > s.at + BLOWS[s.step]!.end * 0.7) return;
  const go = now < s.at + BLOWS[s.step]!.contact * 0.8 ? 1 : 0;
  // In the air only the leap at somebody steers. Otherwise the jump keeps its own speed.
  if (air || s.step === AIR) if (s.step !== AIR || !s.to || !go) return;
  return {
    x: s.vx * go,
    z: s.vz * go,
    ry: s.ry,
  };
}
/** When somebody was last kicked to the ground, and whether they fall on their back. */
export function kickedDown(id: string, now: number) {
  const hit = struck.get(id);
  return hit?.step === 2 && now - hit.at < FALL_MS ? hit : undefined;
}

/** Limbs of a fighter, for every avatar. `calm` is 1 for somebody standing still, 0 while walking. */
export function fighterPose(
  id: string,
  now: number,
  feet: Feet,
  calm: number,
  target?: Feet | null,
): RiderAction | undefined {
  const s = swings.get(id),
    hit = struck.get(id);
  const age = since(s?.at, now),
    hurt = hit && hit.step !== 2 ? since(hit.at, now) : Infinity;
  const last = Math.min(age, hurt);
  if (last > GUARD_MS + 400) return;
  const blow = s && BLOWS[s.step]!;
  // The hit stop holds the pose at the moment of contact.
  const t = !blow
    ? Infinity
    : s.landed && age > blow.contact
      ? Math.max(blow.contact, age - blow.stop)
      : age;
  const busy = blow && t < blow.end;
  const keys = busy && t > 0 ? blow.keys : undefined;
  const v = keys ? GUARD.map((_, k) => curve(keys, t, k + 1)) : [...GUARD];
  if (!busy) {
    // Breathing on the balls of the feet.
    const bob = Math.sin(now / 190);
    v[0]! += 0.025 * bob;
    v[7]! += 0.05 * bob;
    v[10]! += 0.05 * bob;
    v[11]! += 0.05 * bob;
    v[14]! -= 0.05 * bob;
  }
  let weight = calm * (1 - smooth((last - GUARD_MS) / 400));
  if (blow && t < blow.end + 160)
    weight = Math.max(weight, smooth((age + s.wait) / 80) * (1 - smooth((t - blow.end) / 160)));
  if (hit && hurt < STAGGER_MS + 120) {
    const held = Math.max(0, hurt - BLOWS[hit.step]!.stop);
    const r = (0.35 + 0.65 * smooth(held / 55)) * (1 - smooth((held - 90) / (STAGGER_MS - 90)));
    const sin = Math.sin(feet.ry),
      cos = Math.cos(feet.ry);
    const ahead = hit.dx * sin + hit.dz * cos,
      left = hit.dx * cos - hit.dz * sin;
    const force = r * (hit.step ? 1.25 : 0.9);
    v[0]! += 0.42 * ahead * force;
    v[1]! += (hit.step ? 0.45 : -0.35) * force;
    v[2]! -= 0.42 * left * force;
    v[3]! += 0.7 * ahead * force;
    v[4]! += (hit.step ? 0.55 : -0.5) * force;
    v[7]! += 0.25 * force;
    v[8]! += 0.3 * ahead * force;
    v[10]! += 0.3 * force;
    for (const arm of [11, 14]) {
      v[arm]! -= 0.35 * force;
      v[arm + 1]! += 0.5 * force;
      v[arm + 2]! -= 0.7 * force;
    }
    weight = Math.max(weight, smooth(hurt / 30) * (1 - smooth((hurt - STAGGER_MS) / 120)));
  }
  if (weight < 0.01) return;
  const limb = (k: number): [number, number, number] => [
    v[k]!,
    v[k + 1]!,
    Math.max(0.02, v[k + 2]!),
  ];
  const pose: RiderAction = {
    curl: v[0]!,
    twist: v[1]!,
    bend: v[2]!,
    nod: v[3]!,
    look: v[4]!,
    legs: [limb(5), limb(8)],
    arms: [limb(11), limb(14)],
    weight,
    ground: feet.y,
    contact: 1,
    fists: true,
  };
  if (busy && target && blow.fist !== undefined) {
    const dx = target.x - feet.x,
      dz = target.z - feet.z,
      far = Math.hypot(dx, dz);
    // The fist stops on the other body instead of passing through it.
    if (far < REACH && far > 0.3) {
      const k = (far - 0.24) / far;
      const at: [number, number, number] = [
        feet.x + dx * k,
        target.y + blow.height,
        feet.z + dz * k,
      ];
      const grip =
        smooth((t - blow.contact + 50) / 50) * (1 - smooth((t - blow.contact - 50) / 110));
      pose.hands = [at, at];
      pose.grip = blow.fist ? [0, grip] : [grip, 0];
    }
  }
  return pose;
}
/** 0..1 shake of the view for the two people in the fight only. */
export function fightShake(id: string, now: number) {
  let shake = 0;
  const feel = (at: number, step: number, share: number) => {
    const age = now - at;
    if (age >= 0 && age < 260)
      shake = Math.max(shake, share * [0.45, 0.7, 1, 0.85][step]! * (1 - age / 260));
  };
  const hit = struck.get(id),
    s = swings.get(id);
  if (hit) feel(hit.at, hit.step, 1);
  if (s?.landed) feel(s.at + BLOWS[s.step]!.contact, s.step, 0.6);
  return shake;
}
/** Fast part of every swing on screen, for the smear and the whoosh. */
export function* activeSwings(now: number) {
  for (const [id, s] of swings) {
    const age = now - s.at;
    if (age < BLOWS[s.step]!.contact + 70 && age > 0) yield { id, swing: s, age };
    else if (age > 20_000) swings.delete(id);
  }
}
export const fightTarget = (id: string) => swings.get(id)?.to;
/** Where everybody in this fight stands on screen. FightEffects fills in the lookup. */
let lookup: ((id: string) => Feet | null | undefined) | undefined;
export const setFighterLookup = (next: typeof lookup) => void (lookup = next);
export const fighterFeet = (id: string | undefined) => (id === undefined ? null : lookup?.(id));
