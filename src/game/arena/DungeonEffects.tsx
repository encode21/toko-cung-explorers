/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  LatheGeometry,
  NormalBlending,
  Object3D,
  Vector2,
  Vector3,
  type InstancedMesh,
} from "three";
import { blends, rescue, swords } from "../../../relay/arena-world.mjs";
import { CONSTRAINED } from "../engine/quality";
import { useRenderBudget } from "../engine/AdaptiveQuality";
import { glareGain } from "./glare";
import { impact, isCalderaImpact, type Effect, type Fighter, type Match, type Mob } from "./store";
import { useDungeonAudio } from "./dungeon-audio";
import { ground, plume, vertex } from "./dungeon-shaders";
import { guardianRise, guardianScale, palmDelay, palmWidth } from "./dungeon-motion";

const TAU = Math.PI * 2;
const FIRE = "#ff7019",
  JADE = "#adff41",
  GOLD = "#ffdd72";
// Healing reads green. The pale sword colour looks too much like lightning.
const LIFE = "#5dffb0";
const tone = (kit: number) => (kit === 4 ? LIFE : swords[kit]!.color);
const guardianColors = [FIRE, JADE, "#ff9f26", "#46dcff", "#bc69ff", "#ff7a30", "#4dffa1"];
const budget = { ground: 80, plume: 96, sparks: CONSTRAINED ? 280 : 600, shards: 128, ice: 48 };
type Layer = keyof typeof budget;
type Burst = {
  e: Effect;
  hero: Fighter | undefined;
  mob: Mob | undefined;
  target: Mob | undefined;
  age: number;
  from: Effect | undefined;
};
// Lasting marks on the floor, in seconds.
type Scar = { x: number; z: number; r: number; kit: number; age: number };
const SCAR = 2.6;
// A six-sided crystal, deep blue at the root and white at the tip.
function crystal() {
  const g = new LatheGeometry([new Vector2(0.72, -1), new Vector2(1, 0.3), new Vector2(0, 1)], 6);
  const y = g.getAttribute("position");
  const shade = Array.from({ length: y.count }, (_, i) => {
    const h = (y.getY(i) + 1) / 2;
    return [0.02 + 0.8 * h ** 3, 0.13 + 0.8 * h ** 2, 0.42 + 0.58 * h];
  });
  return g.setAttribute("color", new Float32BufferAttribute(shade.flat(), 3));
}
const seed = (i: number) => (((Math.sin(i * 121.4) * 4147.71) % 1) + 1) % 1;
const unit = (t: number) => Math.min(1, Math.max(0, t));
const up = new Vector3(0, 1, 0);

/** Five shared batches. Only the event origin is frozen; the effects run at render speed. */
export function DungeonEffects({ m, id, still }: { m: Match; id: string; still: boolean }) {
  const audio = useDungeonAudio();
  const layers = useRef<Record<Layer, InstancedMesh>>({} as Record<Layer, InstancedMesh>);
  const fx = useMemo(
    () => ({
      ground: new Float32Array(budget.ground * 4),
      plume: new Float32Array(budget.plume * 4),
    }),
    [],
  );
  const state = useRef({
    seen: 0,
    round: 0,
    time: 0,
    sample: m,
    age: 0,
    gain: 1,
    bursts: [] as Burst[],
    scars: [] as Scar[],
  });
  const ice = useMemo(crystal, []);
  useEffect(() => () => ice.dispose(), [ice]);
  const [obj, tint, dir] = useMemo(() => [new Object3D(), new Color(), new Vector3()] as const, []);
  useFrame(({ camera }, delta) => {
    const s = state.current;
    if (s.round !== m.round) {
      s.round = m.round;
      s.bursts.length = s.scars.length = 0;
    }
    const dt = m.pause ? 0 : Math.min(delta, 0.1);
    // Hold the sparks with the swing. Warnings keep real time.
    const hold = performance.now() < impact.until ? 0.2 : 1;
    s.time += dt;
    s.age = s.sample === m ? Math.min(s.age + dt, 1 / 15) : 0;
    s.sample = m;
    const meshes = layers.current;
    for (const mesh of Object.values(meshes)) mesh.count = 0;
    let glare = 0;
    for (const e of m.effects) {
      if (e.id <= s.seen) continue;
      s.seen = e.id;
      const hero = m.players.find((v) => v.id === e.actor),
        mob = m.bots.find((v) => v.id === e.actor);
      audio.current?.cue(e, hero, mob, camera, e.actor === id);
      if (e.kind === "wind" || e.kind === "emerge" || (e.kind === "wound" && hero && hero.hp <= 0))
        continue;
      if (!still && ((e.kind === "out" && mob?.boss) || e.kind === "roar"))
        impact.power = Math.max(impact.power, 0.054);
      if (e.actor === id && !still && e.kind.startsWith("skill")) {
        const ultimate = e.kind === "skill3";
        impact.power = Math.max(impact.power, ultimate ? 0.046 : 0.016);
        impact.zoom = Math.max(impact.zoom, ultimate ? 0.62 : 0.19);
      }
      if (e.actor === id && e.kind === "wound" && !still)
        impact.power = Math.max(impact.power, e.big ? 0.044 : 0.024);
      if (e.actor === id && e.kind === "deflect" && !still) {
        impact.until = performance.now() + 130;
        impact.power = 0.05;
        impact.zoom = 1;
      }
      if (hero && (e.kind.startsWith("skill") || e.kind === "bolt" || e.kind === "rift")) {
        // Forward strikes mark the ground ahead, the rest where they were cast.
        const ahead = e.kind === "skill1" && hero.kit !== 1 ? 2.4 : 0;
        // Light leaves no burn.
        if (hero.kit !== 4)
          s.scars.push({
            x: e.x + Math.sin(hero.face ?? hero.yaw) * ahead,
            z: e.z - Math.cos(hero.face ?? hero.yaw) * ahead,
            r: e.kind === "bolt" || e.kind === "rift" ? 1.5 : 3.1,
            kit: hero.kit,
            age: 0,
          });
        if (s.scars.length > 8) s.scars.shift();
      }
      if (e.kind === "blend" && !still)
        impact.power = Math.max(
          impact.power,
          0.05 / (1 + camera.position.distanceTo(obj.position.set(e.x, e.y, e.z)) / 11),
        );
      if (mob?.boss && e.kind === "slam" && !still)
        impact.power = Math.max(
          impact.power,
          (isCalderaImpact(e, mob) ? 0.063 : 0.037) /
            (1 + camera.position.distanceTo(obj.position.set(e.x, e.y, e.z)) / 11),
        );
      // All hops of a chain arrive in order, interleaved with their damage numbers.
      let from: Effect | undefined;
      if (e.kind === "bolt") {
        for (let i = s.bursts.length - 1; i >= 0; i--) {
          const last = s.bursts[i]!.e;
          if (last.actor !== e.actor) continue;
          // Only a chain jumps from one foe to the next. The other casts strike from above.
          if (last.kind === "skill2" || last.kind === "bolt") from = last;
          if (last.kind === "skill1" || last.kind === "skill3") from = undefined;
          if (last.kind.startsWith("skill") || (last.kind === "bolt" && s.bursts[i]!.from)) break;
        }
      }
      const target = e.to ? m.bots.find((v) => v.id === e.to) : undefined;
      s.bursts.push({ e, hero, mob, target, age: 0, from });
      if (s.bursts.length > 24) s.bursts.shift();
    }

    function draw(layer: Layer, color: string, strength = 1, t = 0, mode = 0) {
      const mesh = meshes[layer];
      if (mesh.count >= budget[layer] || strength <= 0) return;
      if (layer !== "shards" && layer !== "ice") {
        const away = camera.position.distanceTo(obj.position);
        // A streak right at the lens would cover the screen as a flat white shape.
        if (layer === "sparks") strength *= unit((away - 1.6) / 2.6);
        if (strength <= 0) return;
        // The floor is seen at a slant. Warnings stay out of the count.
        const slant = layer === "ground" ? (mode === 2 ? 0 : 0.3) : 1;
        glare += (strength * slant * obj.scale.x * obj.scale.y) / (away * away + 1);
      }
      const i = mesh.count++;
      obj.updateMatrix();
      mesh.setMatrixAt(i, obj.matrix);
      tint.set(color);
      const attr = mesh.geometry.getAttribute("fx");
      if (attr) {
        attr.setXYZW(i, t, mode, obj.position.x * 3 + obj.position.z, strength);
        tint.convertLinearToSRGB();
        if (color === FIRE) {
          tint.g *= 0.66;
          tint.b *= 0.38;
        }
      } else tint.multiplyScalar(strength);
      mesh.setColorAt(i, tint);
    }
    function floor(
      x: number,
      z: number,
      r: number,
      c: string,
      t: number,
      strength: number,
      mode = 0,
    ) {
      obj.position.set(x, 0.086, z);
      obj.rotation.set(-Math.PI / 2, 0, 0);
      obj.scale.set(r * 2, r * 2, 1);
      draw("ground", c, strength, t, mode);
    }
    function glow(
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      c: string,
      level: number,
      mode = 2,
    ) {
      obj.position.set(x, y, z);
      obj.rotation.set(0, Math.atan2(camera.position.x - x, camera.position.z - z), 0);
      obj.scale.set(w, h, 1);
      draw("plume", c, level, still ? 0 : s.time, mode);
    }
    function pillar(
      x: number,
      z: number,
      w: number,
      h: number,
      c: string,
      level: number,
      flame = false,
    ) {
      glow(x, h * 0.5, z, w, h, c, level, flame ? 0 : 1);
    }
    function bolt(
      x: number,
      y: number,
      z: number,
      ex: number,
      ey: number,
      ez: number,
      t: number,
      c: string,
    ) {
      let ax = x,
        ay = y,
        az = z;
      for (let j = 1; j <= 10; j++) {
        const i = j + Math.floor(t * 7) * 17,
          d = j === 10 || still ? 0 : 0.68;
        const bx = x + ((ex - x) * j) / 10 + (seed(i) - 0.5) * d,
          by = y + ((ey - y) * j) / 10 + (seed(i + 1) - 0.5) * d,
          bz = z + ((ez - z) * j) / 10 + (seed(i + 2) - 0.5) * d;
        dir.set(bx - ax, by - ay, bz - az);
        obj.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
        obj.scale.set(0.086, dir.length() * 0.76, 0.086);
        obj.quaternion.setFromUnitVectors(up, dir.normalize());
        draw("sparks", "#fffae4", 1.9 * (1 - t));
        obj.scale.x = obj.scale.z = 0.21;
        draw("sparks", c, 0.31 * (1 - t));
        ax = bx;
        ay = by;
        az = bz;
      }
    }
    function shatter(x: number, z: number, t: number, key: number, large: boolean) {
      const size = large ? 1 : 0.8;
      floor(x, z, 2.42 * size, JADE, still ? 0.28 : t, still ? 0.54 * (1 - t) : 1, 6);
      if (still) return;
      const flash = 1 - unit(t * 4.5);
      glow(x, 0.42, z, 4 * size, 3, JADE, 1.32 * flash);
      const count = CONSTRAINED ? 12 : 24;
      for (let j = 0; j < count; j++) {
        const i = key * 31 + j,
          angle = i * 2.4;
        const dx = Math.cos(angle),
          dz = Math.sin(angle);
        if (j < 5 && t < 0.58) {
          const d = (0.38 + 2.65 * t) * size;
          glow(
            x + dx * d,
            0.31 + t,
            z + dz * d,
            1.49 + 3 * t,
            1.21 + t,
            "#d2c48b",
            (0.58 - t) * 0.95,
            10,
          );
        }
        // Big fragments tumble near the landing. The lighter chips scatter farther.
        const chip = Math.sqrt(seed(i));
        const flight = 0.38 + seed(i + 1) * 0.33;
        const u = t / flight;
        if (u > 1.32) continue;
        const bounce = unit((u - 1) / 0.32);
        const r = (0.13 + (1.2 + 2.45 * chip) * (Math.min(u, 1) + bounce * 0.19)) * size;
        const h = 19 * flight ** 2 * (Math.max(0, u * (1 - u)) + 0.1 * bounce * (1 - bounce));
        const w = (0.31 - chip * 0.25) * size * (1 - bounce ** 4);
        obj.position.set(x + dx * r, 0.08 + w * 0.57 + h * size, z + dz * r);
        obj.rotation.set(angle + 9 * u, i + 4 * u, u * 7);
        obj.scale.set(w * 1.28, w * (0.3 + seed(i + 3) * 0.48), w * (0.48 + seed(i + 2) * 0.46));
        draw("shards", j % 2 ? "#597349" : "#35352f");
        if (u < 0.7) {
          const distance = r * 1.46;
          obj.position.set(x + dx * distance, 0.14 + h * 0.55, z + dz * distance);
          obj.scale.set(0.024, 0.054 + chip * 0.074, 0.024);
          draw("sparks", JADE, 2.4 * (0.7 - u));
        }
      }
    }
    function erupt(x: number, z: number, age: number, key: number, force: number) {
      if (age < 0 || age > 1.5) return;
      const flash = 1 - unit(age * 3.6);
      glow(x, 0.27, z, 5 * force, 2.7, FIRE, 1.4 * flash);
      pillar(
        x,
        z,
        2.85 * force,
        (1 + 4 * Math.sin(unit(age * 2) * Math.PI)) * force,
        FIRE,
        1.19 * (1 - unit(age * 2)),
        true,
      );
      const count = Math.ceil((CONSTRAINED ? 16 : 30) * force);
      for (let j = 0; j < count; j++) {
        const i = key * 59 + j,
          a = i * 2.4;
        const rock = j % 3 === 0;
        const life = (rock ? 0.82 : 0.5) + 0.39 * seed(i);
        const u = (age - 0.135 * seed(i + 4)) / life;
        if (u < 0 || u >= (rock ? 1.23 : 1)) continue;
        const range = (1.4 + seed(i + 1) * 3.65) * force;
        const peak = life * life * (rock ? 3.1 : 5.3) * force;
        const dx = Math.cos(a),
          dz = Math.sin(a);
        const d = 0.19 + range * Math.min(u, 1);
        const h = 4 * peak * u * (1 - u);
        if (rock) {
          // Tumble at full size, then skip once and sink into the rubble.
          const skip = unit((u - 1) / 0.23);
          const r = d + skip * range * 0.13;
          const size = (0.085 + 0.238 * seed(i + 2)) * force * (1 - skip ** 3);
          obj.position.set(
            x + dx * r,
            size * 0.55 + Math.max(0, h) + skip * (1 - skip) * 0.9,
            z + dz * r,
          );
          obj.rotation.set(a + 8 * u, 5 * u, i - 7 * u);
          obj.scale.set(size, size * (0.42 + seed(i + 3)), size * 0.79);
          draw("shards", j % 2 ? "#764237" : "#493035");
        } else {
          // Project velocity into camera space to keep the molten tail behind the droplet.
          const size = (0.116 + 0.293 * seed(i + 2)) * force * (1 - u ** 3);
          const axes = camera.matrixWorld.elements;
          dir.set(dx * range, 4 * peak * (1 - 2 * u), dz * range);
          const vx = axes[0]! * dir.x + axes[2]! * dir.z;
          const vy = axes[4]! * dir.x + axes[5]! * dir.y + axes[6]! * dir.z;
          obj.position.set(x + dx * d, h + 0.07, z + dz * d);
          obj.scale.set(size * 2, size * (2 + Math.hypot(vx, vy) * (0.26 + 0.38 * seed(i + 6))), 1);
          obj.quaternion.copy(camera.quaternion);
          obj.rotateZ(-Math.atan2(vx, vy));
          draw("plume", FIRE, 1.14 - 0.55 * u, u, 9);
          if (CONSTRAINED) continue;
          // Flecks break off behind the stream, following the same arc.
          for (let k = 1; k <= 3; k++) {
            const v = u - k * 0.048;
            if (v < 0) break;
            const offset = 0.19 + range * v;
            const drop = size * (0.28 - k * 0.055);
            obj.position.set(x + dx * offset, 4 * peak * v * (1 - v) + 0.07, z + dz * offset);
            obj.scale.setScalar(drop);
            draw("sparks", k === 1 ? "#ffb425" : "#ff5207", 1.42);
          }
        }
      }
    }
    // Marks go in first, so every warning draws over them.
    s.scars = s.scars.filter((v) => (v.age += dt) < SCAR);
    // A low wave spreads first. Taller spires break through it in a second ring.
    function spires(
      x: number,
      z: number,
      r: number,
      t: number,
      c: string,
      count: number,
      rear = false,
    ) {
      if (still) return;
      for (let i = 0; i < count; i++) {
        const a = (i * TAU) / count;
        if (rear && (Math.cos(a) > 0.1 || Math.abs(Math.sin(a)) < 0.6)) continue;
        const low = i % 2 === 0;
        const d = r * (rear ? 0.84 : low ? 0.66 : 0.49);
        const u = unit((t - (low ? 0.04 : 0.19) - 0.12 * seed(i)) * 5);
        const h =
          r *
          (low ? 0.26 : 0.54) *
          (rear ? 0.55 : 1) *
          (0.6 + seed(i + 4) * 0.65) *
          (1 - (1 - u) ** 3) *
          unit((1 - t) * 3.3);
        if (!h) continue;
        obj.position.set(x + d * Math.sin(a), h * (low ? 0.38 : 0.68), z + d * Math.cos(a));
        obj.rotation.set(low ? 0.94 : 0.46, a, 0, "YXZ");
        obj.scale.set(h * 0.24, h, h * 0.25);
        draw(c === guardianColors[3] ? "ice" : "sparks", c, 1.4);
      }
    }
    function fracture(mob: Mob, x: number, y: number, z: number, t: number, destroyed: boolean) {
      const c = guardianColors[mob.type]!;
      if (!destroyed && !still) {
        // The guardian always faces +Z until both palms release the ground.
        const scale = guardianScale(mob);
        for (const side of [-1, 1]) {
          const age = t - palmDelay(side);
          if (age <= 0.05 || age >= 0.58) continue;
          const px = x + side * palmWidth(mob.type) * scale,
            pz = z + 0.88 * scale;
          floor(px, pz, scale * 0.94, c, (age - 0.05) / 0.53, 0.47, 11);
          const v = unit((age - 0.11) / 0.3);
          if (!v || v >= 1) continue;
          for (let i = 0; i < (CONSTRAINED ? 4 : 8); i++) {
            const a = i * 2.4,
              d = (0.22 + v * (0.44 + seed(i))) * scale;
            obj.position.set(
              px + d * Math.sin(a),
              scale * (0.26 + seed(i + 3) * 0.45) * 4 * v * (1 - v),
              pz + d * Math.cos(a),
            );
            obj.rotation.set(a, v * 6, v * 8);
            obj.scale.set(0.09, 0.15, 0.1).multiplyScalar(scale * (1 - v * v));
            draw("shards", "#73514a");
          }
        }
        t = (t - 0.4) / 0.6;
        if (t <= 0) return;
      }
      const size = mob.boss ? 1.55 : 0.92;
      const r = size * (destroyed ? 3.4 : 2.35);
      const u = unit((t - (destroyed ? 0.06 : 0.14)) * 1.35);
      const flash = still ? 0 : unit(u * 12) * (1 - u) ** 4 * (destroyed ? 1 : 0.25);
      const cy = y + size * (destroyed ? 1.5 : 0.35);
      floor(x, z, r, c, t, destroyed ? 1 : 0.62, destroyed ? 8 : 11);
      if (still) return;
      floor(x, z, r * 1.35, c, u, flash * 1.35);
      glow(x, cy, z, r * 2.7, size * 0.44, c, 2.8 * flash);
      glow(x, cy, z, r * 1.6, r * 1.5, c, 1.5 * flash);
      // Dust vents mark the opening. At defeat the core collapses into a column of embers.
      for (let j = 0; j < 8; j++) {
        const a = (j * TAU) / 8 + u * 0.72;
        const d = r * (destroyed ? 0.6 * (1 - u) : 0.48 + 0.12 * u);
        const h = size * (1.1 + seed(j) * 1.2) * Math.sin(Math.PI * u);
        if (h <= 0) continue;
        const px = x + d * Math.cos(a),
          pz = z + d * Math.sin(a);
        if (destroyed) pillar(px, pz, size * 0.82, h * 2.3, c, (1 - u) * 0.74);
        else glow(px, h * 0.35, pz, size * 2.2, h, c, (1 - u) * 0.6, 10);
      }
      if (!destroyed && mob.boss && mob.type >= 3) spires(x, z, r, t, c, 18, true);
      const count = (mob.boss ? 40 : 22) * (CONSTRAINED ? 0.5 : 1);
      for (let j = 0; j < count; j++) {
        const a = j * 2.4;
        const rock = j % 3 === 0;
        if (!destroyed && Math.cos(a) > 0.75) continue;
        const v = (t - seed(j + 7) * 0.17 - (destroyed ? 0.03 : 0.1)) / (0.46 + seed(j + 3) * 0.27);
        if (v <= 0 || v >= 1) continue;
        const d = (destroyed ? 0.08 : 0.39) * r + r * v * (0.4 + seed(j) * 0.53);
        const h = cy * (1 - v) + size * (0.6 + seed(j + 1) * 1.85) * 4 * v * (1 - v);
        const dx = Math.sin(a),
          dz = Math.cos(a);
        obj.position.set(x + d * dx, h, z + d * dz);
        const w =
          size *
          (1 - v * v) *
          (0.6 + seed(j + 5)) *
          unit((camera.position.distanceTo(obj.position) - 1) / 2);
        if (rock) {
          obj.rotation.set(v * 9, a, v * 6);
          obj.scale.set(0.2, 0.31, 0.19).multiplyScalar(w);
          draw("shards", j % 2 ? c : "#5e4749");
        } else {
          dir.set(dx, 2.7 * (1 - 2 * v), dz).normalize();
          obj.quaternion.setFromUnitVectors(up, dir);
          obj.scale.set(0.036, 0.28, 0.036).multiplyScalar(w);
          draw("sparks", j % 4 ? c : "#fffbea", 2.4);
        }
      }
    }
    for (const v of s.scars)
      floor(v.x, v.z, v.r, tone(v.kit), v.age / SCAR, 1, v.kit === 2 ? 9 : 8);
    const { trail, depth } = m.map;
    if (trail) {
      const t = still ? 0 : s.time;
      for (const { x, z } of m.pickups ?? []) {
        floor(x, z, 0.85, "#40ff9e", t, 0.64, 1);
        glow(x, 1 + 0.11 * Math.sin(t * 3), z, 1.95, 1.95, "#0aff90", 1, 3);
      }
      const exit = trail.phase === "exit";
      const locked = trail.phase === "guards";
      if (exit || locked || trail.phase === "open") {
        const z = exit ? -depth + 0.56 : depth;
        obj.position.set(0, locked ? 2 : 1.95, z);
        obj.rotation.set(0, 0, 0);
        obj.scale.set(locked ? 2 * trail.width : 5, locked ? 4 : 5, 1);
        draw("plume", locked ? "#ff4725" : GOLD, 1, t, locked ? 4 : 5);
        if (!locked) floor(0, z, 2.25, GOLD, t, 0.72, 1);
      }
    }
    // Elements waiting for a partner circle the guardian they landed on.
    if (m.players.length > 1)
      for (const b of m.bots) {
        if (b.hp <= 0) continue;
        b.brand?.forEach((until, kit) => {
          if (until <= (m.roundTick ?? 0)) return;
          // A pair on opposite sides, so the body never hides both.
          for (const half of [0, Math.PI]) {
            const a = (still ? 0 : s.time * 2.4) + (kit * TAU) / 5 + half;
            const d = b.radius + (b.boss ? 1.1 : 0.55);
            const size = b.boss ? 1.7 : 1.15;
            glow(
              b.x + d * Math.cos(a),
              b.boss ? 2.5 : 1.5,
              b.z + d * Math.sin(a),
              size,
              size,
              tone(kit),
              1.7,
            );
          }
        });
      }
    // Keep the magenta danger disc visible. The pale inner rim closes at the time of impact.
    for (const b of m.bots) {
      if (b.hp <= 0) continue;
      const c = guardianColors[b.type]!;
      if (b.rise > 0) {
        const t = guardianRise(b, s.age);
        if (t > 0) fracture(b, b.x, 0, b.z, t, false);
        continue;
      }
      if (b.frozen > 0) {
        // Ice grips the legs and falls away as it thaws.
        const hold = unit((b.frozen - s.age) * 5);
        floor(b.x, b.z, 1.7, swords[2]!.color, 0.3, hold, 9);
        for (let j = 0; j < 7; j++) {
          const a = j * 2.4;
          const h = hold * (0.62 + 0.62 * seed(j + b.x));
          if (h <= 0) continue;
          obj.position.set(b.x + 0.95 * Math.sin(a), h * 0.7, b.z + 0.95 * Math.cos(a));
          obj.rotation.set(-0.24, a, 0, "YXZ");
          obj.scale.set(0.3 * h, h, 0.3 * h);
          draw("ice", "#ffffff");
        }
      }
      if (b.taunt && b.taunt.until > (m.roundTick ?? 0)) {
        // Whoever the tanker holds wears a frost ring and a mark overhead.
        floor(b.x, b.z, b.radius + 0.75, swords[2]!.color, still ? 0 : s.time, 0.9, 1);
        glow(b.x, b.boss ? 5.4 : 3.5, b.z, 0.62, 0.8, swords[2]!.color, 1.3);
      }
      if (b.boss && b.down <= 0) {
        const power = b.hp < b.max / 2 ? 1 : 0.55;
        floor(b.x, b.z, 2.3, c, s.time, power * 0.45, 3);
        if (!still)
          for (let j = 0; j < 6; j++) {
            const a = (j * TAU) / 6 + s.time * 0.45;
            const x = b.x + 1.46 * Math.cos(a),
              z = b.z + 1.46 * Math.sin(a);
            pillar(x, z, 0.82, (0.84 + 0.28 * Math.sin(j + s.time * 3)) * power, c, 0.58, true);
          }
      }
      if (b.wind <= 0) continue;
      const t = 1 - Math.max(0, b.wind - s.age) / b.windMax;
      if (b.pose === "mend") {
        // The circle fills as the chant nears its end.
        floor(b.x, b.z, 2.6, JADE, still ? 0 : s.time, 0.4 + 0.6 * t, 1);
        floor(b.x, b.z, 2.6 * t, JADE, t, 0.8);
        glow(b.x, 2.9, b.z, 1.2 + 1.7 * t, 1.2 + 1.7 * t, JADE, 0.5 + t);
        pillar(b.x, b.z, 2.2, 4, JADE, 0.6 * t);
        continue;
      }
      if (b.pose === "shoot") {
        // The arrow leaves on the last beat and runs the whole marked lane.
        const f = unit((t - 0.84) / 0.16);
        const dx = Math.sin(b.yaw),
          dz = -Math.cos(b.yaw);
        for (let j = 0; j < (still ? 1 : 4); j++) {
          const far = 0.9 + 10.6 * f - j * 0.7 * f;
          const size = (0.5 + 0.9 * t) * (1 - j * 0.2);
          glow(b.x + dx * far, 1.35, b.z + dz * far, size, size, FIRE, 1.5 - j * 0.3);
        }
      }
      for (const { x, z } of [b.aim, ...(b.marks ?? [])]) {
        floor(x, z, b.area, "#ffe3f5", still ? 0 : t, 0.95, 2);
        if (b.pose === "fissure" && !still) floor(x, z, b.area * 0.82, c, s.time, t * 0.72, 3);
        if (b.type === 3) {
          glow(x, 0.24, z, 2.7, 1 + t, c, t * 0.55);
          continue;
        }
        if (b.pose !== "throw") continue;
        // The rock follows the raised throwing arm before it leaves the hand.
        const size = b.boss ? 1.29 : 0.86;
        const lift = unit(t / 0.47);
        const side = (1.22 - 0.24 * lift) * size;
        const handX = b.x - Math.cos(b.yaw) * side + Math.sin(b.yaw) * 0.47 * size;
        const handZ = b.z - Math.sin(b.yaw) * side - Math.cos(b.yaw) * 0.47 * size;
        for (let j = 0; j < (still || t < 0.47 ? 1 : 5); j++) {
          const f = unit((t - 0.47) / 0.53 - j * 0.05);
          const h = (1 - f) * (1.22 + 1.94 * lift) * size + Math.sin(f * Math.PI) * 1.98 + 0.33 * f;
          const px = handX + (x - handX) * f,
            pz = handZ + (z - handZ) * f;
          if (j === 0) {
            obj.position.set(px, h + 0.1, pz);
            obj.rotation.set(t * 7, t * 5, 0);
            obj.scale.set(0.48, 0.51, 0.43).multiplyScalar(b.boss ? 1 : 0.8);
            draw("shards", "#37692e");
          }
          if (!still)
            glow(px, h + 0.1, pz, 1.76 - j * 0.23, 1.7 - j * 0.21, c, 0.77 - j * 0.13, 10);
        }
      }
      if (!still && b.boss && !b.marks?.length)
        for (let j = 0; j < 8; j++) {
          const a = (j * TAU) / 8;
          pillar(
            b.aim.x + Math.cos(a) * b.area,
            b.aim.z + Math.sin(a) * b.area,
            0.5,
            0.25 + t * 1.3,
            c,
            0.29 + t * 0.22,
            true,
          );
        }
    }
    for (const p of m.players) {
      if (p.hp > 0 || p.waiting || p.offline || p.team !== 0) continue;
      // Stand in the ring to lift a fallen mate. The lights count up to the rescue.
      const done = p.rescue ?? 0;
      floor(p.x, p.z, rescue.range, LIFE, still ? 0 : s.time * 0.5, 0.5 + 0.5 * done, 1);
      for (let j = 0; j < Math.round(done * 12); j++) {
        const a = (j * TAU) / 12;
        glow(p.x + 1.7 * Math.sin(a), 0.4, p.z - 1.7 * Math.cos(a), 0.6, 0.8, LIFE, 1.3);
      }
    }
    // Holding still deposits several identical trail patches. Light each spot only once.
    for (let i = 0; i < m.zones.length; i++) {
      const z = m.zones[i]!;
      if (z.r) {
        // A sanctuary stays for everyone to stand in, with crosses drifting up through it.
        const life = unit(z.ttl * 1.4);
        floor(z.x, z.z, z.r, LIFE, still ? 0 : s.time * 0.4, life * 0.85, 1);
        floor(z.x, z.z, z.r, GOLD, 0, life * 0.12, 3);
        if (still) continue;
        for (let j = 0; j < (CONSTRAINED ? 7 : 12); j++) {
          const a = j * 2.4,
            d = z.r * Math.sqrt(seed(j + 2)) * 0.9;
          const h = (s.time * 0.34 + seed(j)) % 1;
          const size = 0.8 * Math.sin(Math.PI * h) * life;
          glow(z.x + d * Math.cos(a), 0.2 + 2.6 * h, z.z + d * Math.sin(a), size, size, LIFE, 1, 3);
        }
        for (let j = 0; j < 8; j++) {
          const a = (j * TAU) / 8 + s.time * 0.16;
          pillar(z.x + z.r * Math.cos(a), z.z + z.r * Math.sin(a), 0.8, 2.6, LIFE, 0.5 * life);
        }
        continue;
      }
      if (m.zones.some((v, j) => !v.r && j > i && Math.hypot(v.x - z.x, v.z - z.z) < 0.72))
        continue;
      const level = unit(z.ttl * 1.6);
      floor(z.x, z.z, 1.55, tone(0), s.time, level * 0.23, 3);
      if (!still) pillar(z.x, z.z, 1.75, 1.28, tone(0), level * 0.38, true);
    }
    for (let n = s.bursts.length - 1; n >= 0; n--) {
      const b = s.bursts[n]!,
        { e, hero, mob, from, target } = b;
      const { kind, x, z } = e;
      const ultimate = kind === "skill3";
      const skill = kind.startsWith("skill"),
        second = kind === "skill2";
      const kit = hero?.kit ?? 0;
      const c = hero ? tone(kit) : guardianColors[mob?.type ?? 0]!;
      const slam = kind === "slam",
        large = !!mob?.boss;
      const defended = kind === "block" || kind === "deflect";
      const contact = kind === "damage" || kind === "wound" || defended;
      const pound = mob && isCalderaImpact(e, mob);
      const claw = slam && mob?.pose === "claw";
      const thrown = slam && mob?.pose === "throw";
      const deflect = kind === "deflect";
      const blend = kind === "blend" ? blends[e.blend ?? 0] : undefined;
      let duration = ultimate
        ? 1.55
        : blend
          ? 1.25
          : skill
            ? second
              ? 1.08
              : 0.78
            : deflect
              ? 0.62
              : contact
                ? 0.32
                : 0.57;
      if (kind === "out") duration = large ? 1.42 : 1.08;
      else if (kind === "shot") duration = 0.3;
      else if (kind === "roar" || kind === "revive") duration = 1.3;
      else if (claw) duration = 2.1;
      else if (pound) duration = 1.7;
      else if (thrown || (slam && large)) duration = 1.32;
      b.age += dt * hold;
      if (b.age >= duration) {
        s.bursts.splice(n, 1);
        continue;
      }
      const t = b.age / duration,
        fade = 1 - t,
        pulse = Math.sin(t * Math.PI),
        expand = 1 - fade ** 3;
      const yaw = hero?.face ?? hero?.yaw ?? 0;
      const sin = Math.sin(yaw),
        cos = Math.cos(yaw);
      if (kind === "out" && mob) {
        fracture(mob, x, e.y, z, t, true);
        continue;
      }
      if (kind === "out" && hero) {
        // A short puff of ash where the shoulders hit the ground.
        const land = unit((b.age - 0.46) / 0.62);
        if (still || !land) continue;
        for (let j = 0; j < 6; j++) {
          const a = j * 2.4 + e.id;
          const r = 0.22 + Math.sqrt(land) * (0.35 + seed(j) * 0.55);
          glow(
            x - Math.sin(yaw) + Math.cos(a) * r,
            0.12 + land * 0.24,
            z + Math.cos(yaw) + Math.sin(a) * r,
            0.7 + land,
            0.42 + land * 0.6,
            "#bdac98",
            0.45 * (1 - land),
            10,
          );
        }
        continue;
      }
      if (slam && mob?.boss && mob.type >= 3) {
        for (const v of [e, ...(mob.marks ?? [])]) {
          floor(v.x, v.z, mob.area, c, t, 1, mob.type === 3 ? 9 : 11);
          spires(v.x, v.z, mob.area, t, c, mob.type === 3 ? 6 : 10);
          if (!still) pillar(v.x, v.z, mob.area, 4.2, c, fade ** 3);
        }
        continue;
      }
      if (contact) {
        const color = defended ? "#63eaff" : kind === "wound" ? "#ff3222" : c;
        const size = kind === "wound" ? 0.74 : deflect ? 1.9 : e.big ? 1.24 : 1;
        const cy = target ? target.y + (target.boss ? 2.25 : 1.42) : (hero?.y ?? 0) + 1.05;
        const cx = target?.x ?? x,
          cz = target?.z ?? z;
        // Keep the burst outside the opaque torso, including when a boss fills the frame.
        const offset = (target?.radius ?? 0.47) + 0.15;
        dir.set(camera.position.x - cx, 0, camera.position.z - cz).normalize();
        const px = cx + dir.x * offset,
          pz = cz + dir.z * offset;
        obj.position.set(px, cy, pz);
        obj.quaternion.copy(camera.quaternion);
        obj.rotateZ(hero?.pose === "cut2" ? -0.64 : e.big ? 1.24 : 0.56);
        obj.scale.setScalar((still ? 1.52 : 2.14 + 1.15 * expand) * size);
        draw(
          "plume",
          color,
          fade * (still ? 0.5 : deflect ? 0.7 : 1.18),
          still ? 0.35 : t,
          defended ? 7 : 6,
        );
        if (still) continue;
        if (deflect) {
          // A white-gold flash, then the shock runs out along the floor.
          glow(px, cy, pz, 5.2, 4.2, "#ffc766", 0.6 * unit(1 - t * 3.2));
          floor(cx, cz, 5.4, GOLD, t, 1.5);
          floor(cx, cz, 3.4, color, t, 1.1);
        }
        for (let j = 0; j < (CONSTRAINED ? 9 : 17) * (deflect ? 2 : 1); j++) {
          const a = j * 2.4 + e.id;
          const r = (0.34 + seed(j + e.id) * 1.17) * size * expand;
          const dx = Math.cos(a) * r,
            dy = Math.sin(a) * r;
          obj.position.set(
            px + camera.matrixWorld.elements[0]! * dx,
            cy + dy - t * t * 0.61,
            pz + camera.matrixWorld.elements[2]! * dx,
          );
          obj.quaternion.copy(camera.quaternion);
          obj.rotateZ(a);
          obj.scale.set((0.11 + r * (deflect ? 0.3 : 0.13)) * fade, 0.032 * fade, 0.026 * fade);
          draw("sparks", j % 3 ? color : "#fffadd", 1.8 * fade);
        }
        continue;
      }
      if (claw) {
        const lead = mob.turn % 2 ? 1 : -1;
        // Keep the grooves at the locked strike point as the monster turns away.
        obj.position.set(x, 0.086, z);
        obj.rotation.set(-Math.PI / 2, -mob.yaw, lead * 0.54 + (lead < 0 ? Math.PI : 0), "YXZ");
        obj.scale.setScalar(2.36 * mob.area);
        draw("ground", FIRE, still ? 0.72 * fade : 1, still ? 0.33 : t, 5);
        const swipe = unit(b.age / 0.32);
        if (still || swipe >= 1) continue;
        for (let j = -1; j <= 1; j++) {
          obj.position.set(x, 1.15 + j * 0.24 - swipe * 0.69, z);
          obj.rotation.set(0, -mob.yaw, lead * 0.64, "YXZ");
          obj.scale.set(3.8 * (1 - (1 - swipe) ** 4), 0.92, 1);
          draw("plume", "#ff431b", 1.43 * (1 - swipe), swipe, 8);
        }
        continue;
      }
      if (thrown) {
        shatter(x, z, t, e.id, large);
        for (const [j, mark] of (mob.marks ?? []).entries())
          shatter(mark.x, mark.z, t, e.id + j + 1, large);
        continue;
      }
      if (pound) {
        const line = mob.pose === "fissure";
        const radius = mob.area * (line ? 1.76 : 2.24);
        floor(x, z, radius, FIRE, still ? 0.39 : t, still ? 0.48 * fade : 1, 4);
        if (still) continue;
        floor(x, z, radius, FIRE, unit(b.age * 1.85), 0.74 * fade ** 3);
        // The fist lands in front of the shoulders. The locked target can be far beyond it.
        const fx = Math.sin(mob.yaw),
          fz = -Math.cos(mob.yaw);
        for (let side = -1; side <= 1; side += 2) {
          if (line && side < 0) continue;
          const px = mob.x + fx * 1.9 + fz * side * 1.45;
          const pz = mob.z + fz * 1.9 - fx * side * 1.45;
          if (line) floor(px, pz, 3.6, FIRE, t, 1, 4);
          erupt(px, pz, b.age, e.id + side, 1);
        }
        if (line) {
          erupt(x, z, b.age, e.id, 0.85);
          for (const v of mob.marks ?? []) {
            const age = b.age - Math.hypot(v.x - mob.x, v.z - mob.z) * 0.012;
            if (age < 0) continue;
            floor(v.x, v.z, radius, FIRE, age / 1.5, 0.86, 4);
            erupt(v.x, v.z, age, e.id + v.x + v.z, 0.62);
          }
        }
        continue;
      }
      if (blend) {
        const [c1, c2] = blend.kits.map((k) => swords[k]!.color) as [string, string];
        floor(x, z, 4.2, c1, still ? 0.4 : t, still ? 0.5 * fade : 1.3);
        floor(x, z, 3, c2, still ? 0.4 : t, still ? 0.4 * fade : 1.1, still ? 0 : 1);
        if (still) continue;
        glow(x, 1.2, z, 6.5, 5, c2, 1.2 * unit(1 - t * 3));
        if (e.blend === 0) {
          // Steam boils out along the floor, then climbs.
          for (let j = 0; j < (CONSTRAINED ? 6 : 12); j++) {
            const a = j * 2.4,
              d = (0.5 + 2.7 * seed(j)) * expand;
            const w = 1.6 + 2.6 * expand;
            glow(
              x + d * Math.cos(a),
              0.7 + t * (1.4 + 2.2 * seed(j + 3)),
              z + d * Math.sin(a),
              w,
              w,
              j % 3 ? "#cfe6f2" : "#ffb08a",
              0.62 * fade,
              10,
            );
          }
        } else if (e.blend === 1) {
          for (let j = 0; j < 10; j++) {
            const a = (TAU * j) / 10,
              d = 1.7 + 0.8 * seed(j);
            const h = unit(t * 7 - 0.5 * seed(j)) * unit(fade * 4) * (0.7 + 0.8 * seed(j + 3));
            if (h <= 0) continue;
            obj.position.set(x + d * Math.sin(a), h * 0.8, z - d * Math.cos(a));
            obj.rotation.set(-0.35, -a, 0, "YXZ");
            obj.scale.set(0.22 * h, h, 0.22 * h);
            draw("ice", "#ffffff");
          }
          for (let j = 0; j < (CONSTRAINED ? 2 : 3); j++) {
            const a = (TAU * j) / 3 + e.id;
            const ex = x + 1.9 * Math.cos(a),
              ez = z + 1.9 * Math.sin(a);
            bolt(ex + 1, 8, ez, ex, 0.2, ez, unit(t * 1.5), c1);
          }
        } else {
          // A black sun in front of the guardian, with shafts of light falling around it.
          const size = 3.4 * unit(t * 5) * (1 - unit((t - 0.75) / 0.25) ** 2);
          dir.set(camera.position.x - x, 0, camera.position.z - z).normalize();
          obj.position.set(x + dir.x * 2, 2.7, z + dir.z * 2);
          obj.quaternion.copy(camera.quaternion);
          obj.scale.set(size, size, 1);
          draw("ground", "#ffd27a", 1.2, t, 7);
          for (let j = 0; j < 7; j++) {
            const a = (TAU * j) / 7;
            pillar(x + 2.7 * Math.cos(a), z + 2.7 * Math.sin(a), 0.7, 5, j % 2 ? c1 : c2, fade);
          }
        }
        continue;
      }
      if (ultimate) {
        const radius = swords[kit]!.radius;
        floor(x, z, radius, c, still ? 0.4 : t, fade, 1);
        if (still) continue;
        if (kit === 0) {
          obj.position.set(x, 0.09, z);
          obj.rotation.set(-Math.PI / 2, -yaw, 0, "YXZ");
          obj.scale.set(radius * 2, radius * 2, 1);
          draw("ground", GOLD, fade, t, 12);
          // The four ends erupt in sequence with the expanding fissures.
          for (let j = 0; j < (CONSTRAINED ? 8 : 16); j++) {
            const a = yaw + (j + 0.5) * (Math.PI / 2);
            const reach = j < 4 ? 0.85 : 0.24 + 0.54 * seed(j);
            const u = unit((t - 0.11 * reach) * 1.9);
            if (!u || u === 1) continue;
            const r = radius * (reach + 0.14 * u);
            const px = x + r * Math.cos(a),
              pz = z + r * Math.sin(a);
            const lift = 4 * u * (1 - u);
            if (j < 4) pillar(px, pz, 1.6, lift * 2.8, c, 1 - u, true);
            obj.position.set(px, lift * (0.62 + 1.27 * seed(j + 27)), pz);
            obj.rotation.set(7 * u, a + 4 * u, a);
            obj.scale.setScalar((0.1 + 0.19 * seed(j + 13)) * (1 - u));
            draw("shards", "#705150");
          }
          continue;
        }
        floor(x, z, radius * expand, c, t, 1.25 * fade);
        const n = CONSTRAINED ? 10 : 16;
        for (let j = 0; j < n; j++) {
          const a = (TAU * j) / n + (kit === 3 ? 5 * t : 0);
          const r = radius * (kit === 3 ? fade : 0.72 + 0.23 * seed(j));
          const px = x + r * Math.cos(a),
            pz = z + r * Math.sin(a);
          const height = (2.5 + seed(j + 11) * 3.4) * pulse;
          if (kit === 1 && j % 2 === 0) {
            bolt(px, 8 + height, pz, px, 0.1, pz, t, c);
            glow(px, 0.55, pz, 3, 2, c, fade);
          } else if (kit === 2) {
            obj.position.set(px, height * 0.31, pz);
            obj.rotation.set(0, -a, -0.38);
            obj.scale.set(0.63 * pulse, height * 0.6, 0.6 * pulse);
            draw("ice", "#b5ffff");
            glow(px, 0.38, pz, 2.1, 2.4, c, fade);
          } else if (kit === 3) {
            glow(px, 0.35 + 2.5 * t, pz, 2.8, 3, c, 0.85 * fade);
          } else if (kit === 4) {
            pillar(px, pz, 0.9, height * 2, j % 2 ? c : GOLD, fade);
            glow(px, 1 + 3 * t, pz, 1.1, 1.1, c, pulse, 3);
          }
        }
        if (kit === 3) {
          obj.position.set(x, 0.12, z);
          obj.rotation.set(-Math.PI / 2, 0, t * 5);
          obj.scale.setScalar(radius * 1.7 * pulse);
          draw("ground", c, 1, t, 7);
        } else if (kit === 4) pillar(x, z, 4, 13, GOLD, 0.63 * fade);
        continue;
      }
      if (still) {
        if (skill || slam) floor(x, z, slam ? (mob?.area ?? 2) : 2, c, 0, 0.32 * fade, 1);
        continue;
      }
      if (kind === "whirl" || kind === "skycut") {
        // Two crossing ribbons at the actual strike height, including the aerial hit.
        const aerial = kind === "skycut";
        for (let side = -1; side <= 1; side += 2) {
          const r = (aerial ? 4.35 : 5.2) * (0.4 + 0.6 * expand);
          obj.position.set(x, e.y + 1, z);
          obj.rotation.set(-Math.PI / 2, -yaw, side * (aerial ? 0.44 : 0.14), "YZX");
          obj.scale.set(side * r * 2, r * 2, 1);
          draw("ground", c, 1.9 * fade, t, 10);
        }
        continue;
      }
      if (kind === "vault" || kind === "rush" || kind === "plunge") {
        floor(x, z, 1.8 * (kind === "plunge" ? fade : expand), c, t, fade * 0.68);
        // A mage becomes the lightning. A fighter drags fire along.
        if (kind === "rush" && kit === 1)
          for (let j = 0; j < 2; j++)
            bolt(x, 0.7 + j * 0.6, z, x + 4.6 * sin * expand, 1, z - 4.6 * cos * expand, t + j, c);
        if (kind === "rush" && kit === 0)
          for (let j = 0; j < 5; j++) {
            const d = j * 1.1;
            if (d > 7 * expand) break;
            pillar(x + d * sin, z - d * cos, 1.7, 1.5 + seed(j + e.id), c, fade, true);
          }
        continue;
      }
      if (kind === "chant") {
        // The element gathers around the caster until the release.
        const cx = hero?.x ?? x,
          cz = hero?.z ?? z;
        floor(cx, cz, 1.9, c, t, 1.3 * pulse, 1);
        const n = CONSTRAINED ? 5 : 9;
        for (let j = 0; j < n; j++) {
          const a = j * 2.4 + (kit === 3 ? 8 : 3) * t;
          const h = (t * 1.6 + seed(j)) % 1;
          if (kit === 4) {
            const size = 0.55 * Math.sin(Math.PI * h);
            glow(
              cx + 1.1 * Math.cos(a),
              0.3 + 2.4 * h,
              cz + 1.1 * Math.sin(a),
              size,
              size,
              c,
              1,
              3,
            );
          } else if (kit === 3) {
            const d = 3.4 * fade;
            glow(cx + d * Math.cos(a), 0.7, cz + d * Math.sin(a), 1.9, 1.7, c, 0.7 * pulse, 10);
          }
        }
        // Lightning answers the raised staff.
        if (kit === 1) bolt(cx + 1.2, 8, cz - 1, cx, 2.7, cz, t, c);
        if (kit !== 3) glow(cx, 2.3, cz, 2.6 * expand, 2.6 * expand, c, 1.5 * pulse);
        continue;
      }
      if (kind === "brace") {
        // A wall of light where the shield is planted.
        floor(x, z, 2.4 * expand, c, t, fade, 1);
        glow(x + 0.95 * sin, 1.05, z - 0.95 * cos, 2.9, 2.9, c, 1.2 * fade, 5);
        continue;
      }
      if (kind === "vanish") {
        for (let j = 0; j < 8; j++) {
          const a = j * 2.4,
            d = 0.75 * expand * seed(j + 3);
          const w = 1.3 + 1.6 * expand;
          const y = 0.4 + 1.5 * seed(j) + 0.5 * t;
          glow(x + d * Math.cos(a), y, z + d * Math.sin(a), w, w, "#6f2bd6", 0.95 * fade, 10);
        }
        floor(x, z, 1.7, c, t, 0.8 * fade, 9);
        continue;
      }
      if (kind.startsWith("cut")) {
        const mirror = kind === "cut2" ? -1 : 1;
        const overhead = kind === "cut3";
        for (let j = 0; j < 16; j++) {
          const u = j / 15;
          const a = yaw + (overhead ? 0 : mirror * (u - 0.5) * 2.5);
          const r = (overhead ? 1 + u * 2.1 : 2.25) * expand;
          obj.position.set(
            x + Math.sin(a) * r,
            overhead ? 2.6 * (1 - u) : 0.63 + 0.7 * u,
            z - Math.cos(a) * r,
          );
          obj.rotation.set(0, -a, overhead ? 1.57 : 0.15);
          obj.scale.set(0.32, 0.041, 0.06).multiplyScalar(Math.sin(Math.PI * u) * fade);
          draw("sparks", j % 4 ? c : "#fff4cf", 2.5 * fade);
        }
        continue;
      }
      const rift = kind === "rift" || kind === "launch";
      if (kind === "rift" && kit === 2) {
        // Ice breaks through the floor, one row further each time.
        floor(x, z, 2.05 * expand, c, t, fade, 1);
        for (let j = 0; j < 8; j++) {
          const side = (j - 3.5) * 0.42;
          const h = unit((t - 0.08 * seed(j)) * 8) * unit(fade * 4) * (0.65 + 0.8 * seed(j + e.id));
          if (h <= 0) continue;
          const d = (seed(j + 9) - 0.5) * 0.9;
          obj.position.set(x + side * cos + d * sin, h * 0.8, z + side * sin - d * cos);
          obj.rotation.set(-0.42, -yaw, side * -0.16, "YXZ");
          obj.scale.set(0.23 * h, h, 0.23 * h);
          draw("ice", "#ffffff");
        }
        glow(x, 0.5, z, 4, 2, c, 0.5 * fade);
      } else if (kind === "rift" && kit === 4) {
        // A curved wall of light rolling forward.
        for (let j = -4; j <= 4; j++) {
          const a = yaw + j * 0.24;
          const d = 2.6 + 0.9 * expand;
          const px = x - 2 * sin + d * Math.sin(a),
            pz = z + 2 * cos - d * Math.cos(a);
          pillar(px, pz, 1, (2.7 - Math.abs(j) * 0.38) * pulse, j % 2 ? c : GOLD, 1.2 * fade);
        }
        floor(x, z, 2.4 * expand, GOLD, t, 0.8 * fade);
      } else if (rift) {
        const r = kind === "launch" ? 4 : 2.05;
        floor(x, z, r * expand, c, t, fade, 1);
        for (let i = 0; i < 6; i++) {
          const a = (i * TAU) / 6;
          pillar(
            x + Math.sin(a) * r * 0.55,
            z + Math.cos(a) * r * 0.55,
            0.65,
            (2.8 + seed(i) * 2.9) * pulse,
            c,
            fade,
          );
        }
      } else if (kind === "heal") {
        // The slow drip of a sanctuary shows a single cross.
        const drip = (e.amount ?? 0) <= 3;
        for (let j = 0; j < (drip ? 1 : 5); j++) {
          const a = j * 2.4 + e.id;
          const d = drip ? 0.3 : 0.75;
          const size = (drip ? 0.5 : 0.7) * pulse;
          glow(
            x + d * Math.cos(a),
            0.7 + 1.7 * t + 0.4 * seed(j),
            z + d * Math.sin(a),
            size,
            size,
            LIFE,
            1,
            3,
          );
        }
        if (drip) continue;
        floor(x, z, 1.95 * expand, LIFE, t, fade, 1);
        glow(x, 0.68 + t, z, 2.4, 3.5, "#38ffb5", fade, 1);
      } else if (kind === "shot" && hero) {
        const run = unit(t * 3);
        if (kit === 1) bolt(hero.x + sin * 0.6, 1.3, hero.z - cos * 0.6, x, e.y, z, t, c);
        else
          for (let j = 0; j < (still ? 1 : 4); j++) {
            const u = Math.max(0, run - j * 0.09);
            const size = (0.95 - j * 0.17) * fade;
            const from = [hero.x + sin * 0.6, hero.z - cos * 0.6] as const;
            glow(from[0] + (x - from[0]) * u, 1.3, from[1] + (z - from[1]) * u, size, size, c, 1.8);
          }
        if (run === 1) glow(x, e.y, z, 2.2 * fade, 2.2 * fade, c, 1.3 * fade);
      } else if (kind === "mend") {
        floor(x, z, 1.9 * expand, JADE, t, fade, 1);
        glow(x, 0.9 + t, z, 2.6, 3.4, JADE, fade, 1);
      } else if (kind === "revive") {
        floor(x, z, 3.4 * expand, LIFE, t, fade, 1);
        pillar(x, z, 2.4, 7, LIFE, 1.2 * fade);
      } else if (kind === "roar") {
        floor(x, z, 7 * expand, c, t, 1.5 * fade);
        floor(x, z, 4.6 * expand, c, t, 1.2 * fade, 2);
        glow(x, 2.6, z, 8 * expand, 6 * expand, c, 1.2 * fade ** 2);
        for (let j = 0; j < 10; j++) {
          const a = (j * TAU) / 10;
          pillar(
            x + 5 * expand * Math.cos(a),
            z + 5 * expand * Math.sin(a),
            1.5,
            4.5 * pulse,
            c,
            fade,
            true,
          );
        }
      } else if (kind === "bolt") {
        if (from) bolt(from.x, from.y || 1.3, from.z, x, e.y, z, t, c);
        bolt(x + 1, 8, z - 0.5, x, 0.7, z, t, c);
        if (!CONSTRAINED) bolt(x - 3, 6, z + 0.7, x, 0.7, z, t, c);
        glow(x, 1, z, 3, 3, c, fade);
      } else if (slam) {
        const radius = mob?.area ?? 1.85;
        floor(x, z, radius * (large ? 2.7 : 1.9), c, t, large ? 1.35 : 0.87);
        glow(x, 0.48, z, radius * 4, 2, c, fade ** 3);
        if (large) {
          const fire = mob.type === 2;
          pillar(x, z, 3.1, fire ? 9 : 6, c, 0.55 * fade ** 2, fire);
          for (let j = 0; j < 9; j++) {
            const a = (j * TAU) / 9,
              r = radius * (0.68 + 0.44 * seed(j));
            const u = unit((t - seed(j) * 0.12) * 1.42);
            const h =
              Math.sin(Math.PI * u) * (mob.pose === "spin" ? 2.8 : 5.9) * (0.5 + seed(j + 11));
            if (h > 0.01)
              pillar(x + r * Math.cos(a), z + r * Math.sin(a), 1.65, h, c, (1 - u) * 0.77, fire);
          }
        }
      } else if (skill) {
        // Flat ribbons at blade height, for the roles that cut.
        const ribbon = (r: number, tilt: number, side: number) => {
          obj.position.set(x, e.y + 1, z);
          obj.rotation.set(-Math.PI / 2 + tilt, -yaw, side * 0.3, "YZX");
          obj.scale.set(side * r * 2, r * 2, 1);
          draw("ground", c, 2 * fade, t, 10);
        };
        if (kit === 0) {
          // Fire follows the cut in front, or bursts all around after the charge.
          floor(x, z, 5.2 * expand, c, t, fade * 0.87);
          ribbon((second ? 4.6 : 4.2) * (0.5 + 0.5 * expand), 0, 1);
          if (second) ribbon(3.4 * expand, 0.2, -1);
          for (let j = -5; j <= 5; j++) {
            const a = yaw + j * (second ? 0.57 : 0.24),
              d = (second ? 2.05 : 3.75) * expand;
            const h = (1 + seed(j + 5) * 3) * pulse;
            pillar(x + d * Math.sin(a), z - d * Math.cos(a), 1.9, h, c, fade, true);
          }
        } else if (kit === 1) {
          if (second) {
            // The staff discharges. The hops to each foe draw themselves.
            floor(x, z, 2.4 * expand, c, t, fade, 1);
            glow(x, 2.4, z, 4.4 * fade, 4.4 * fade, c, 1.6);
          } else {
            // The path just travelled stays charged, then the sky answers along it.
            const bx = x - 4.6 * sin,
              bz = z + 4.6 * cos;
            bolt(bx, 0.85, bz, x, 1, z, t, "#fffdea");
            for (let j = 0; j < 3; j++) {
              const u = (j + 0.5) / 3;
              const ex = bx + (x - bx) * u,
                ez = bz + (z - bz) * u;
              floor(ex, ez, 1.9 * expand, c, t, fade);
              if (j !== 1 || !CONSTRAINED)
                bolt(ex + 1, 8, ez, ex, 0.2, ez, unit(t * 1.4 - u * 0.2), c);
            }
          }
        } else if (kit === 2) {
          floor(x, z, (second ? 9 : 3) * expand, c, t, fade, second ? 0 : 1);
          if (second) {
            // A crown of ice closes around the tanker while the call spreads.
            floor(x, z, 5, c, t, 0.7 * fade, 1);
            for (let j = 0; j < 18; j++) {
              const small = j >= 9;
              const i = j % 9;
              const a = (TAU * i) / 9 + (small ? 0.13 : 0);
              const d = small ? 1.75 : 1.45;
              const h =
                unit((t - 0.1 * seed(i)) * 7) *
                unit(fade * 4) *
                (0.6 + 0.75 * seed(i + 3)) *
                (small ? 0.45 : 0.85);
              if (h <= 0) continue;
              obj.position.set(x + d * Math.sin(a), h * 0.8, z - d * Math.cos(a));
              obj.rotation.set(-0.2 - 0.3 * seed(i + 5) - (small ? 0.35 : 0), -a, 0, "YXZ");
              obj.scale.set(0.2 * h, h, 0.2 * h);
              draw("ice", "#ffffff");
            }
            glow(x, 1.2, z, 5, 5, c, 0.8 * fade, 5);
          }
        } else if (kit === 3) {
          // Thin claw marks crossing in the air. The backstab adds the smoke it steps out of.
          for (let j = 0; j < (second ? 2 : 3); j++) {
            const u = unit(t * 2.6 - j * 0.22);
            if (u <= 0 || u >= 1) continue;
            const reach = second ? 0.7 : 1.5;
            obj.position.set(x + reach * sin, 1.15 + (j - 1) * 0.16, z - reach * cos);
            obj.quaternion.copy(camera.quaternion);
            obj.rotateZ((j % 2 ? -1 : 1) * 0.72);
            obj.scale.set(4.6 * (1 - (1 - u) ** 4), 1.1, 1);
            draw("plume", c, 1.9 * (1 - u), u, 8);
          }
          for (let j = 0; j < (second ? 7 : 3); j++) {
            const a = j * 2.4,
              d = 1.2 * expand * seed(j + 1);
            glow(
              x + d * Math.cos(a),
              0.6 + t,
              z + d * Math.sin(a),
              2,
              2,
              "#6f2bd6",
              0.8 * fade,
              10,
            );
          }
          floor(x, z, 2 * expand, c, t, 0.7 * fade);
        } else if (second) {
          floor(x, z, 2.2 * expand, GOLD, t, fade, 1);
          glow(x + sin, 1.3, z - cos, 4, 4, GOLD, 1.3 * fade ** 2);
        } else {
          // The circle reaches exactly as far as the healing.
          const r = swords[4]!.mend![0]!.radius;
          floor(x, z, r * expand, c, t, 1.2 * fade, 1);
          pillar(x, z, 2.6, 7, c, 0.8 * fade);
          for (let j = 0; j < (CONSTRAINED ? 7 : 12); j++) {
            const a = j * 2.4,
              d = r * 0.85 * Math.sqrt(seed(j + 1)) * expand;
            const size = 0.9 * pulse;
            glow(x + d * Math.cos(a), 0.4 + 2.2 * t, z + d * Math.sin(a), size, size, c, 1, 3);
          }
        }
        // Healing has no debris.
        if (kit === 4) continue;
      } else {
        floor(x, z, kind.startsWith("heavy") ? 4.3 : 2.6, c, t, 0.87);
        glow(x, 1, z, 3.3, 2, c, fade * 0.66);
      }
      const strong = rift || skill || slam || kind.startsWith("heavy") || kind === "stagger";
      const count = (strong ? (large ? 68 : 36) : 12) / (CONSTRAINED ? 2 : 1);
      for (let j = 0; j < count; j++) {
        const i = e.id * 17 + j,
          a = j * 2.4 + e.id;
        const u = unit(t * (1 + seed(i) * 0.55));
        if (u >= 1) continue;
        const rock = (slam || rift) && j % 3 === 0;
        const d = (0.24 + seed(i + 2) * 0.76) * (strong ? (large ? 7.5 : 4.6) : 1.44) * u;
        const h = 4 * u * (1 - u) * (strong ? (large ? 4.8 : 2.9) : 0.95) * (0.2 + seed(i + 3));
        obj.position.set(x + Math.cos(a) * d, 0.14 + h, z + Math.sin(a) * d);
        // Chips right at the lens would fill the screen as flat diamonds.
        const near = unit((camera.position.distanceTo(obj.position) - 1.6) / 2.6);
        const size = near * (1 - u) * (0.03 + seed(i + 4) * 0.068) * (rock ? 3 : 1);
        if (rock) {
          obj.scale.set(size, size * 1.24, size);
          obj.rotation.set(a + t * 7, a, u * 8);
        } else {
          // Thin streaks along the flight path.
          obj.scale.set(size * 0.4, size * 3.4, size * 0.4);
          dir.set(Math.cos(a), 2.2 * (1 - 2 * u), Math.sin(a)).normalize();
          obj.quaternion.setFromUnitVectors(up, dir);
        }
        draw(rock ? "shards" : "sparks", rock ? "#5c372c" : j % 4 ? c : "#fffde1", rock ? 1 : 1.7);
      }
    }
    s.gain = glareGain(s.gain, glare, dt, still ? "LOW" : useRenderBudget.getState().tier);
    if (s.gain < 1) {
      for (const k of ["ground", "plume"] as const)
        for (let i = 0; i < meshes[k].count; i++)
          if (k === "plume" || fx[k][i * 4 + 1] !== 2) fx[k][i * 4 + 3]! *= s.gain;
      const sparks = meshes.sparks.instanceColor?.array;
      if (sparks) for (let i = 0; i < meshes.sparks.count * 3; i++) sparks[i]! *= s.gain;
    }
    for (const mesh of Object.values(meshes)) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      const attr = mesh.geometry.getAttribute("fx");
      if (attr) attr.needsUpdate = true;
    }
  });
  return (
    <>
      {(["ground", "plume", "sparks", "shards", "ice"] as const).map((k) => (
        <instancedMesh
          key={k}
          args={[undefined, undefined, budget[k]]}
          frustumCulled={false}
          ref={(v) => {
            if (v) {
              layers.current[k] = v;
              if (!v.instanceColor) v.setColorAt(0, tint);
            }
          }}
        >
          {k === "ground" || k === "plume" ? (
            <>
              <planeGeometry>
                <instancedBufferAttribute attach="attributes-fx" args={[fx[k], 4]} />
              </planeGeometry>
              <shaderMaterial
                vertexShader={vertex}
                fragmentShader={k === "ground" ? ground : plume}
                transparent
                depthWrite={false}
                blending={k === "ground" ? NormalBlending : AdditiveBlending}
                premultipliedAlpha={k === "ground"}
                side={DoubleSide}
                forceSinglePass
              />
            </>
          ) : k === "ice" ? (
            <>
              <primitive object={ice} attach="geometry" />
              <meshStandardMaterial
                vertexColors
                flatShading
                roughness={0.18}
                emissive="#0b5fae"
                emissiveIntensity={0.35}
              />
            </>
          ) : (
            <>
              {k === "shards" ? <icosahedronGeometry /> : <octahedronGeometry />}
              {k === "shards" ? (
                <meshStandardMaterial flatShading transparent opacity={0.82} depthWrite={false} />
              ) : (
                <meshBasicMaterial
                  transparent
                  depthWrite={false}
                  blending={AdditiveBlending}
                  toneMapped={false}
                />
              )}
            </>
          )}
        </instancedMesh>
      ))}
    </>
  );
}
