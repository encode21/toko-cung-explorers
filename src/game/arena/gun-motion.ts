import { MathUtils, type Object3D, Quaternion, Vector3 } from "three";
import { DT, toss, weapons } from "../../../relay/arena-world.mjs";

/** A late snapshot can speed up the arm slightly, but must not skip the wind-up. */
export function handSwing(elapsed: number, remaining: number, dt: number) {
  if (!remaining) return 0;
  const next = elapsed + dt;
  const behind = Math.max(0, toss.swing - remaining - next);
  return Math.min(toss.swing, next + Math.min(behind, dt * 0.45));
}

const FORWARD = new Vector3(0, 0, -1);
const way = new Vector3();
const inverse = new Quaternion();

// A free hand pivots about the wrist. Rolling the grip must never turn the sleeve
// away from the elbow, or leave a kink between the glove and its strap.
export function freeHand(
  hand: Object3D,
  glove: Object3D,
  sleeve: Object3D,
  wrist: Vector3,
  elbow: Vector3,
  roll: number,
  flex: number,
) {
  sleeve.position.copy(glove.position);
  sleeve.quaternion.setFromUnitVectors(FORWARD, way.subVectors(wrist, elbow).normalize());
  hand.quaternion.copy(sleeve.quaternion);
  hand.rotateX(flex);
  hand.rotateZ(roll);
  sleeve.quaternion.premultiply(inverse.copy(hand.quaternion).invert());
  hand.position.copy(wrist).sub(way.copy(glove.position).applyQuaternion(hand.quaternion));
}

/** The elbow leads. The loaded wrist passes above the eye before the fingers open. */
export function overhand(swing: number, charge: number) {
  const release = 1 - toss.release / toss.swing;
  const up = MathUtils.smoothstep(swing, 0, release * 0.58);
  const cast = MathUtils.smoothstep(swing, release * 0.43, release);
  const down = MathUtils.smoothstep(swing, release, 0.96);
  return {
    wind: MathUtils.lerp(charge, 1, up) * (1 - cast),
    crest: up * (1 - cast),
    reach: cast - down,
    down,
    open: swing >= release,
  };
}

// Both the world model and the FPS hands follow the relay's reload clock.
export function reloadPose(kit: number, remaining: number) {
  const t = 1 - Math.max(0, remaining) / weapons[kit]!.reload;
  const ramp = (a: number, b: number) => MathUtils.smoothstep(t, a, b);
  return {
    raise: ramp(0, 0.2) - ramp(0.79, 1),
    grip: ramp(0.04, 0.24) - ramp(0.76, 0.98),
    drop: ramp(0.24, 0.49) - ramp(0.55, 0.76),
  };
}

export type Spring = { x: number; v: number };
/** ratio 1 settles without overshoot. Substeps keep it equal across frame rates. */
export function spring(s: Spring, to: number, speed: number, ratio: number, dt: number) {
  const n = Math.ceil(dt * 240),
    h = dt / n;
  for (let i = 0; i < n; i++) {
    s.v += ((to - s.x) * speed * speed - 2 * ratio * speed * s.v) * h;
    s.x += s.v * h;
  }
}
/** Push a resting spring so that it peaks near `amount` before it returns. */
export const punch = (s: Spring, amount: number, speed: number) => {
  s.v += amount * speed * Math.E;
};

/** Your own trigger. `fired` counts shots already shown, `next` and `stow` are ms clocks per gun. */
export const newTrigger = (fired = 0) => ({ fired, next: 0, stow: 0, at: 0, slot: -1, until: 0 });
export type Trigger = ReturnType<typeof newTrigger>;
type Gun = { slot: number; kit: number; fired: number; ammo: number[] };

// The relay fires on whole steps, so its real delay is the listed one rounded up.
const cadence = (kit: number) => Math.ceil(weapons[kit]!.delay / DT - 1e-6) * DT * 1000;

/** The gun in hand, or the one still on its way. */
export const slotOf = (t: Trigger, now: number, slot: number) =>
  t.slot >= 0 && now < t.until ? t.slot : slot;
/** The same rule as the relay: each gun keeps its own delay. */
export function swapTrigger(t: Trigger, now: number, slot: number) {
  const from = slotOf(t, now, slot);
  [t.next, t.stow] = [Math.max(t.stow, now + 200), t.next];
  // Hold fire until the relay hands over the other gun.
  t.slot = 1 - from;
  t.until = now + 600;
}

/** Whether to show a shot this frame. Keeps the relay's rhythm between its snapshots. */
export function pullTrigger(t: Trigger, now: number, p: Gun, pulled: boolean) {
  const kit = p.slot ? 4 : p.kit,
    delay = cadence(kit);
  // Shots the relay never confirmed, such as one pressed just as you fell.
  if (t.fired > p.fired && now - t.at > 600) t.fired = p.fired;
  const missed = p.fired > t.fired;
  const waiting = t.slot >= 0 && t.slot !== p.slot && now < t.until;
  const ahead = t.fired - p.fired;
  const own =
    pulled && !waiting && now >= t.next && ahead * delay < 500 && p.ammo[p.slot]! - ahead > 0;
  if (!missed && !own) return false;
  t.fired++;
  t.at = now;
  // Carry the part of a frame that was missed, so held fire does not drift with the frame rate.
  t.next = (own && now - t.next < 40 ? t.next : now) + delay;
  return true;
}
