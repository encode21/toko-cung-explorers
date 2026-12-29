import { MathUtils } from "three";
import {
  celestial as cfg,
  schedule,
  events,
  type IdleAction,
  type CelestialAction,
  type CelestialFrame,
} from "./celestial-config";

const { smoothstep } = MathUtils;
const keys = Object.keys(schedule) as IdleAction[];
export const isRare = (a: CelestialAction | null) => a === "awakening" || a === "blessing";
export const envelope = (t: number, a: number, b: number, c: number, d: number) =>
  smoothstep(t, a, b) * (1 - smoothstep(t, c, d));
export type Trigger = CelestialAction | "jump" | "land" | "swim" | "dismiss";
export type IdleInput = {
  speed: number;
  ownerSpeed: number;
  blocked: boolean;
  mounted: boolean;
  nearby: boolean;
  clear: boolean;
  special: boolean;
  young: boolean;
  delayRate: number;
  event: "pet" | "feed" | "level" | null;
};

// One seeded clock per instance. Deadlines advance only in settled idle.
// A short gesture never postpones another deadline.
export class CelestialIdle {
  private seed: number;
  readonly frame: CelestialFrame;
  private readonly due = new Float32Array(keys.length);
  private still = false;
  private settled = 0;
  private waited = 0;
  private rest = 0;
  private lastRare = -Infinity;
  private lastBlessing = -Infinity;
  private blessed = false;
  private interrupted = false;
  private nextBlink = 0;
  private nextShimmer = 0;
  private blinkLength = 0.16;
  shimmer = 0;
  constructor(id: number) {
    this.seed = id;
    this.frame = {
      time: 0,
      action: null,
      elapsed: 0,
      duration: 0,
      weight: 0,
      phase: this.range(0, Math.PI * 2),
      yaw: 0,
      lift: 0,
      blink: 0,
      detail: 2,
      compact: false,
      reduced: false,
    };
    this.nextBlink = this.range(...cfg.blink);
    this.nextShimmer = this.range(...cfg.shimmer);
    this.newSession();
  }
  private range(min: number, max: number) {
    this.seed = (Math.imul(1664525, this.seed) + 1013904223) >>> 0;
    return min + ((max - min) * this.seed) / 4294967296;
  }
  private reschedule(i: number) {
    const [lo, hi] = schedule[keys[i]!];
    this.due[i] = this.waited + this.range(lo, hi);
  }
  private newSession() {
    this.still = false;
    this.settled = this.waited = this.rest = 0;
    this.blessed = false;
    for (let i = 0; i < keys.length; i++) this.reschedule(i);
  }
  private clear() {
    const f = this.frame;
    if (isRare(f.action)) this.lastRare = f.time;
    f.action = null;
    f.elapsed = f.lift = f.weight = 0;
    this.interrupted = false;
  }
  reset() {
    this.newSession();
    this.clear();
    this.shimmer = this.frame.blink = 0;
  }
  start(action: CelestialAction) {
    const f = this.frame;
    const slot = schedule[action as IdleAction];
    f.action = action;
    f.elapsed = 0;
    f.weight = 1;
    f.lift = 0;
    f.duration = slot ? this.range(slot[2], slot[3]) : events[action as keyof typeof events];
    this.interrupted = false;
    if (action === "blessing") {
      this.blessed = true;
      this.lastBlessing = f.time;
    }
    if (isRare(action)) this.lastRare = f.time;
  }
  private poll(input: IdleInput) {
    const f = this.frame;
    let winner = -1,
      overdue = -1;
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i]!,
        late = this.waited - this.due[i]!;
      if (late < 0) continue;
      if (isRare(k)) {
        if (!input.special || f.time - this.lastRare < cfg.separation) continue;
        if (
          k === "blessing" &&
          (this.blessed ||
            !input.nearby ||
            !input.clear ||
            f.time - this.lastBlessing < cfg.cooldown)
        )
          continue;
      }
      if (
        winner < 0 ||
        (!isRare(keys[winner]!) && isRare(k)) ||
        (isRare(keys[winner]!) === isRare(k) && late > overdue)
      ) {
        winner = i;
        overdue = late;
      }
    }
    if (winner < 0) return;
    this.reschedule(winner);
    // A collision with a frequent glance must not discard a minute's
    // wait for the star arc. Reconsider deferred gestures after the break.
    for (let i = 0; i < keys.length; i++)
      if (i !== winner && !isRare(keys[i]!) && this.due[i]! <= this.waited)
        this.due[i] = this.waited + this.range(...cfg.relax);
    this.start(keys[winner]!);
  }
  update(dt: number, input: IdleInput) {
    const f = this.frame;
    dt = Math.min(0.08, Math.max(0, dt));
    f.time += dt;
    if (f.time >= this.nextBlink + this.blinkLength) {
      this.nextBlink = f.time + this.range(...cfg.blink);
      this.blinkLength = this.range(0.12, 0.2);
    }
    f.blink = envelope((f.time - this.nextBlink) / this.blinkLength, 0, 0.39, 0.57, 1);
    if (f.time >= this.nextShimmer + 0.68) this.nextShimmer = f.time + this.range(...cfg.shimmer);
    this.shimmer = f.time < this.nextShimmer ? 0 : (f.time - this.nextShimmer) / 0.68;
    const allowed =
      !input.blocked &&
      !input.mounted &&
      f.detail > 0 &&
      Math.max(input.ownerSpeed, input.speed) < (this.still ? cfg.exit : cfg.enter);
    if (!allowed && this.still) this.newSession();
    this.still = allowed;
    if (allowed) {
      this.settled += dt;
      if (this.settled >= cfg.settle) this.waited += dt * input.delayRate;
    }
    if (f.action) {
      const special = isRare(f.action);
      if (
        !allowed ||
        (special && !input.special) ||
        (f.action === "blessing" && (!input.nearby || !input.clear)) ||
        (input.event && f.action !== "summon")
      )
        this.interrupted = true;
      if (this.interrupted) {
        f.weight = Math.max(0, f.weight - dt / cfg.release);
        if (!f.weight) this.clear();
      } else {
        f.elapsed += dt;
        if (f.elapsed >= f.duration) {
          if (f.action === "sleep") {
            const once = this.blessed;
            this.newSession();
            this.blessed = once;
          }
          this.clear();
          this.rest = this.range(...cfg.relax);
        }
      }
    }
    if (input.event && allowed) {
      this.clear();
      this.start(input.event);
    }
    if (!f.action && allowed) {
      this.rest = Math.max(0, this.rest - dt);
      if (!this.rest && this.settled >= cfg.settle) {
        if (this.settled >= cfg.restAfter) this.start("sleep");
        else if (!input.young && f.detail === 2) this.poll(input);
      }
    }
    const t = f.elapsed;
    f.lift = 0;
    if (!f.reduced && !f.compact) {
      if (f.action === "awakening") f.lift = 0.3 * envelope(t, 3, 4, 7, 7.84);
      if (f.action === "levitate") f.lift = 0.24 * envelope(t / f.duration, 0.09, 0.39, 0.62, 0.93);
      if (f.action === "summon") f.lift = 0.19 * (1 - smoothstep(t, 0.04, 0.79));
      f.lift *= f.weight;
    }
    return f;
  }
}
