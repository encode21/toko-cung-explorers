import { MathUtils, Vector3 } from "three";
import { celestial, limits, palette as p, type Tier } from "./celestial-config";
import { envelope as band, type CelestialIdle } from "./celestial-idle";
import type { createCelestialBatch } from "./celestial-batch";
import type { sockets } from "./celestial-sockets";
import type { CelestialSample } from "./celestial-world";

type Batch = ReturnType<typeof createCelestialBatch>;
type Bones = NonNullable<ReturnType<typeof sockets>>;
export type Light = { night: number; warm: number; dusk: number; rain: number; outdoors: boolean };
const { smoothstep, lerp } = MathUtils;
const white = 0xffffff;
const tau = Math.PI * 2;
const up = new Vector3(0, 1, 0);

class Trail {
  points = Array.from({ length: 8 }, () => new Vector3());
  count = 0;
  draw(b: Batch, pos: Vector3, amount: number, width: number, step: boolean) {
    const n = Math.ceil(amount * 7);
    if (n <= 0) {
      this.count = 0;
      return;
    }
    if (step) {
      this.count = Math.min(this.count + 1, n + 1);
      for (let i = this.count - 1; i > 0; i--) this.points[i]!.copy(this.points[i - 1]!);
      this.points[0]!.copy(pos);
    }
    for (let i = 1; i < Math.min(this.count, n + 1); i++) {
      const u = (i - 1) / n;
      b.ribbon(
        i === 1 ? pos : this.points[i - 1]!,
        this.points[i]!,
        width * (1 - 0.72 * u),
        u > 0.45 ? p.violet : p.sky,
        amount * 0.58 * (1 - u),
      );
    }
  }
}

// Cached world-space histories never follow the owner after emission.
export class CelestialEffects {
  private readonly trail = [new Trail(), new Trail(), new Trail()];
  private readonly prints = Array.from({ length: 4 }, () => ({
    at: new Vector3(),
    normal: new Vector3(),
    age: 1,
  }));
  private readonly dust = Array.from({ length: 4 }, () => ({ at: new Vector3(), age: 2 }));
  private readonly a = new Vector3();
  private readonly b = new Vector3();
  private readonly origin = new Vector3();
  private readonly ground = new Vector3();
  private readonly ripple = new Vector3();
  private readonly impact = new Vector3();
  private readonly normal = new Vector3();
  private readonly feet = [false, false, false, false];
  private index = 0;
  private nextDust = 0;
  private mote = 0;
  private waveAge = 2;
  private waterAge = 2;
  private jumping = false;
  private flying = false;
  private pendingLand = false;
  private stride = 0;
  private previousStep = 0;
  private lastLevel = -10;
  reset() {
    for (const t of this.trail) t.count = 0;
    for (const d of this.dust) d.age = 2;
    for (const f of this.prints) f.age = 1;
    this.feet.fill(false);
    this.flying = this.jumping = this.pendingLand = false;
    this.lastLevel = -10;
    this.waveAge = this.waterAge = 2;
    this.stride = this.previousStep = this.nextDust = 0;
  }
  draw(
    batch: Batch,
    s: Bones,
    idle: CelestialIdle,
    stage: number,
    sample: CelestialSample,
    light: Light,
    tier: Tier,
    dt: number,
    speed: number,
    flying: boolean,
    jump: boolean,
    trigger: string | null,
    level: boolean,
    youngSleep: boolean,
    opacity: number,
  ) {
    const f = idle.frame,
      t = f.elapsed,
      clock = f.time,
      action = f.action;
    const k = celestial.scale[stage]!,
      young = stage < 2,
      near = f.detail === 2;
    const focus = near && !f.reduced,
      full = focus && tier > 0;
    const a = this.a,
      b = this.b;
    const ground = this.ground.copy(sample.ground).addScaledVector(sample.normal, 0.016);
    this.origin.setFromMatrixPosition(s.root.matrixWorld);
    const x = this.origin.x,
      y = this.origin.y,
      z = this.origin.z;
    const brow = s.brow.read(),
      heart = s.heart.read();
    const wingL = s.wings[0]!.read(),
      wingR = s.wings[1]!.read();
    const asleep = action === "sleep" || youngSleep;
    const sleep = youngSleep
      ? 1
      : asleep
        ? band(t, 0, 0.6, f.duration - 0.6, f.duration) * f.weight
        : 0;
    const phase = (clock * Math.PI) / 2 + f.phase;
    const pulse = Math.sin(phase),
      awakening = action === "awakening";
    const charge =
      f.weight *
      (awakening
        ? band(t, 1, 2.1, 6.1, 7.9)
        : action === "feed"
          ? band(t, 0, 0.7, 1, 1.72)
          : action === "stars"
            ? band(t, 0, 0.75, 2.5, 3)
            : 0);
    const alpha = opacity * (0.76 + light.night * 0.24) * (1 - 0.74 * sleep);
    const accent = light.warm > 0.38 ? p.gold : light.dusk > 0.4 ? p.violet : p.sky;
    this.stride += dt;
    const step = this.stride >= 1 / limits[tier].hz || !this.previousStep;
    if (step) {
      this.stride %= 1 / limits[tier].hz;
      this.previousStep = clock;
      s.light(
        1 - smoothstep(s.eye.scale.z, 0.04, 1),
        sleep,
        pulse,
        light.night,
        charge,
        light.rain,
      );
    }
    if (this.flying && !flying) this.pendingLand = true;
    if (near && sample.rune && !flying) {
      if ((jump && !this.jumping) || trigger === "jump" || trigger === "land" || this.pendingLand) {
        this.waveAge = 0;
        this.impact.copy(ground);
        this.normal.copy(sample.normal);
        this.pendingLand = false;
      }
    }
    this.jumping = jump;
    if (flying) this.pendingLand = false;
    this.flying = flying;
    this.waveAge += dt;
    this.waterAge += dt;
    const activeWater = sample.water || trigger === "swim";
    if (activeWater && this.waterAge >= 0.86 && (sample.surface !== null || trigger === "swim")) {
      this.waterAge = 0;
      this.ripple.set(x, (sample.surface ?? y) + 0.02, z);
    }
    if (level || trigger === "level") this.lastLevel = clock;
    // Soften the depth cue as the visual pivot rises, without touching shadow maps.
    if (tier && near && sample.rune && !flying && !jump && speed < 1) {
      const lift = smoothstep(f.lift, 0, 0.3);
      const span = k * (1 + lift * 0.12);
      batch.sprite(
        "contact",
        ground,
        1.57 * span,
        2.34 * span,
        0x090722,
        opacity * (0.31 - lift * 0.21) * (1 - smoothstep(speed, 0.12, 1)),
        s.root.rotation.y,
        sample.normal,
      );
    }
    if (action === "summon" && sample.rune) {
      const size = 2.3 * k * (0.38 + 0.62 * band(t, 0, 0.26, 0.7, 1.05));
      batch.sprite(
        "portal",
        ground,
        size,
        size * 0.84,
        white,
        alpha * f.weight * band(t, 0, 0.14, 0.62, 1.05),
        0,
        sample.normal,
      );
    }
    if (awakening || action === "levitate") {
      const u = awakening ? t : (t * 8) / f.duration;
      const radius = k * (f.compact ? 1.48 : 2.73);
      if (sample.rune) {
        const wave = smoothstep(u, 6, 7.7);
        const d = radius * (0.84 + 0.16 * smoothstep(u, 2, 3.45) + (tier ? 0 : 0.13 * wave));
        batch.sprite(
          "rune",
          ground,
          d,
          d,
          white,
          band(u, 2, 3.15, 6.83, 7.91) * opacity * f.weight,
          0.05 * u,
          sample.normal,
        );
        if (full && awakening && u > 6) {
          const size = radius * (0.5 + 0.64 * wave);
          batch.sprite(
            "wave",
            ground,
            size,
            size,
            white,
            opacity * band(u, 6, 6.25, 6.29, 7.67) * f.weight,
            0,
            sample.normal,
          );
        }
      }
      if (awakening && u >= 5 && u < 7.6) {
        const reach = 2.94 * k;
        a.set(x, Math.max(brow.y + 0.94 * k, wingL.y + 0.36 * k, wingR.y + 0.36 * k), z);
        batch.sprite(
          "arc",
          a,
          reach,
          reach * 0.25,
          white,
          opacity * band(t, 5, 5.95, 6.84, 7.6) * f.weight,
        );
      }
    }
    if (action === "blessing" && sample.clear) {
      const end = sample.crown;
      const amount = opacity * band(t, 2.78, 3.16, 4, 4.94) * f.weight;
      batch.sprite(
        full ? "crown" : "blessing",
        end,
        full ? 0.46 : 0.81,
        full ? 0.32 : 0.506,
        white,
        amount,
      );
      if (full)
        batch.sprite("arc", a.copy(end).addScaledVector(up, 0.234), 0.97, 0.242, white, amount);
      if (t >= 2 && t < 3.39)
        for (let i = 0; i < (full ? 5 : 3); i++) {
          const u = (t - 2 - 0.078 * i) / 1.02;
          if (u <= 0 || u >= 1) continue;
          a.lerpVectors(brow, end, u);
          a.y += Math.sin(Math.PI * u) * (0.16 + 0.018 * i);
          batch.sprite(
            i % 2 ? "dust" : "star",
            a,
            0.093,
            0.093,
            i % 2 ? p.sky : p.gold,
            opacity * band(u, 0, 0.14, 0.84, 1) * f.weight,
          );
        }
    }
    if (action === "stars" && focus) {
      const u = t / f.duration;
      for (let i = 0; i < (full ? 3 : 1); i++) {
        const angle = t * 2.8 + (i * tau) / 3,
          r = 0.47 * k * band(u, 0, 0.38, 0.58, 1);
        a.copy(heart);
        a.x += r * Math.cos(angle);
        a.y += r * (1 + 0.6 * Math.sin(angle));
        a.z += r * Math.sin(angle);
        batch.sprite(
          "star",
          a,
          0.18 * k,
          0.18 * k,
          i === 1 ? p.sky : p.gold,
          alpha * f.weight * band(u, 0, 0.16, 0.83, 1),
          angle * 0.2,
        );
      }
    }
    if (action === "pet" || asleep) {
      a.copy(brow);
      a.y += k * (0.61 + (action === "pet" ? t * 0.23 : 0.04));
      a.x += 0.26 * k;
      const d = asleep ? 0.39 * k : 0.31 * k;
      batch.sprite(
        asleep ? "moon" : "heart",
        a,
        d,
        d,
        white,
        youngSleep ? opacity : opacity * band(t, 0, 0.31, f.duration - 0.49, f.duration) * f.weight,
      );
    }
    const age = clock - this.lastLevel;
    if (age < 1.5) {
      const fade = opacity * band(age, 0, 0.28, 0.65, 1.5);
      a.set(x, y + k * (2.3 + 0.96 * age), z);
      batch.sprite("arc", a, k * 1.8, k * 0.45, white, fade);
      if (full)
        batch.sprite("pillar", b.set(x, y + 1.45 * k, z), 0.98 * k, 3.3 * k, p.gold, fade * 0.45);
    }
    if (this.waveAge < 0.73 && sample.rune) {
      const d = k * (0.64 + this.waveAge * 2.5);
      batch.sprite(
        "wave",
        this.impact,
        d,
        d,
        white,
        opacity * (1 - this.waveAge / 0.73),
        0,
        this.normal,
      );
    }
    if (this.waterAge < 0.8) {
      const d = (0.64 + this.waterAge * 1.85) * k;
      batch.sprite("ripple", this.ripple, d, d, white, opacity * (1 - this.waterAge / 0.8), 0, up);
      if (full)
        batch.sprite(
          "star",
          a.copy(this.ripple).addScaledVector(up, 0.19),
          0.16,
          0.16,
          p.sky,
          alpha,
        );
    }
    const flash = 0.48 * charge;
    if (!young) {
      const d = k * (0.43 + flash * 0.62);
      batch.sprite("glow", heart, d, d, p.sky, alpha * (0.48 + 0.06 * pulse + flash));
      if (charge > 0.05) batch.sprite("star", heart, d * 0.48, d * 0.48, p.star, alpha * charge);
    }
    const r = (young ? 0.43 : 0.28) * k * (1 + flash);
    batch.sprite(
      "glow",
      brow,
      r,
      r,
      accent,
      alpha * (0.49 + 0.061 * Math.sin(phase - 0.38) + flash),
    );
    if (!near) {
      for (const d of this.dust) d.age = 2;
      for (const trail of this.trail) trail.count = 0;
      for (const imprint of this.prints) imprint.age = 1;
      return;
    }
    const rest = !action && !flying && !jump && !speed;
    if (!young && focus && !asleep) {
      const halo = s.halo.read(),
        angle = (clock * tau) / 30 + f.phase + (awakening ? tau * smoothstep(t, 3.4, 7.3) : 0);
      a.set(0.596 * Math.sin(angle), 2.36, -0.128 + 0.22 * Math.cos(angle));
      // Project a moving highlight on the existing ring. The top star stays upright.
      s.halo.project(a);
      batch.sprite("star", a, 0.117 * k, 0.117 * k, p.gold, alpha * (0.77 + 0.2 * charge), angle);
      if (idle.shimmer && !action && full) {
        const u = idle.shimmer;
        b.lerpVectors(heart, halo, u);
        b.x += Math.sin(Math.PI * u) * 0.21 * k;
        batch.sprite("star", b, 0.22 * k, 0.22 * k, p.pearl, alpha * Math.sin(Math.PI * u));
      }
      if (rest && light.outdoors && light.night > 0.62 && light.rain < 0.09 && full) {
        const u = (clock + f.phase * 7) % 29;
        if (u < 3.8)
          batch.sprite(
            "arc",
            s.horns.read(),
            0.68 * k,
            0.17 * k,
            white,
            alpha * band(u, 0, 0.92, 2.71, 3.8),
          );
      }
    }
    const running = !flying && speed > 2.36;
    const stride =
      !running && !jump && !flying && speed > 0.11 && sample.rune && !activeWater && focus;
    if (step && stride)
      for (let i = 0; i < s.feet.length; i++) {
        const paw = s.feet[i]!.read();
        const plant = paw.y - ground.y < (young ? 0.087 : 0.18) * s.root.scale.x;
        if (plant && !this.feet[i]) {
          const print = this.prints[this.index++ % (full ? 4 : 2)]!;
          print.age = 0;
          print.at.copy(paw);
          print.normal.copy(sample.normal);
          print.at.addScaledVector(print.normal, a.subVectors(ground, paw).dot(print.normal));
        }
        this.feet[i] = plant;
      }
    if (!stride) this.feet.fill(false);
    for (const print of this.prints) {
      print.age += dt;
      if (!sample.rune || running || flying || !focus) print.age = 1;
      if (print.age < 0.6)
        batch.sprite(
          "spark",
          print.at,
          k * 0.25,
          k * 0.25,
          white,
          alpha * (1 - print.age / 0.6),
          0.24,
          print.normal,
        );
    }
    const soar = focus && flying ? smoothstep(speed, 0.55, 9) : 0;
    const chase = full && running ? smoothstep(speed, 2.36, 7) : 0;
    this.trail[0]!.draw(batch, s.tail.read(), chase, k * 0.112, step);
    for (let i = 0; i < 2; i++) {
      const tip = i ? wingR : wingL;
      this.trail[i + 1]!.draw(batch, tip, full ? soar : 0, k * 0.145, step);
      if (soar) batch.sprite("star", tip, 0.23 * k, 0.23 * k, p.sky, alpha * soar);
      if (full && !young)
        for (let j = 0; j < (tier === 2 ? 2 : 1); j++) {
          const u = 0.42 + 0.27 * j + 0.042 * Math.sin(clock * 0.42 + f.phase + j);
          a.lerpVectors(b.setFromMatrixPosition(s.wings[i]!.bone.matrixWorld), tip, u);
          const size = k * (0.086 + 0.042 * charge);
          batch.sprite(
            "star",
            a,
            size,
            size,
            j ? p.gold : p.star,
            alpha * (0.46 + 0.24 * Math.sin(clock * 1.31 + f.phase + i + j * 2) + flash),
          );
        }
    }
    if (!full) {
      for (const d of this.dust) d.age = 2;
      return;
    }
    if (
      step &&
      clock >= this.nextDust &&
      (flying || charge > 0.2 || action === "stretch" || running)
    ) {
      const particle = this.dust[this.mote++ % this.dust.length]!;
      particle.age = 0;
      particle.at.copy(this.mote % 2 ? wingL : wingR);
      this.nextDust = clock + 0.245;
    }
    for (let i = 0; i < this.dust.length; i++) {
      const particle = this.dust[i]!,
        u = (particle.age += dt) / (0.64 + i * 0.11);
      if (u >= 1) continue;
      a.copy(particle.at);
      a.x += 0.12 * k * Math.sin(i * 7 + u * 2);
      a.y += 0.38 * k * u;
      batch.sprite(
        "dust",
        a,
        k * 0.09,
        k * 0.09,
        i % 2 ? p.gold : p.sky,
        alpha * band(u, 0, 0.18, 0.49, 1),
      );
    }
  }
}
