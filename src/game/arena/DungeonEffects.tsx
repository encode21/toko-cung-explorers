/** @jsxImportSource @/game/jsx */
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending,
  Color,
  DoubleSide,
  NormalBlending,
  Object3D,
  Vector3,
  type InstancedMesh,
} from "three";
import { swords } from "../../../relay/arena-world.mjs";
import { CONSTRAINED } from "../engine/quality";
import { impact, isCalderaImpact, type Effect, type Fighter, type Match, type Mob } from "./store";
import { useDungeonAudio } from "./dungeon-audio";
import { ground, plume, vertex } from "./dungeon-shaders";

const TAU = Math.PI * 2;
const FIRE = "#ff7019",
  JADE = "#adff41",
  GOLD = "#ffdd72";
const budget = { ground: 80, plume: 96, sparks: CONSTRAINED ? 280 : 600, shards: 128 };
type Layer = keyof typeof budget;
type Burst = {
  e: Effect;
  hero: Fighter | undefined;
  mob: Mob | undefined;
  target: Mob | undefined;
  age: number;
  from: Effect | undefined;
};
const seed = (i: number) => (((Math.sin(i * 121.4) * 4147.71) % 1) + 1) % 1;
const unit = (t: number) => Math.min(1, Math.max(0, t));
const up = new Vector3(0, 1, 0);

/** Four shared batches. Only the event origin is frozen; the effects run at render speed. */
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
  const state = useRef({ seen: 0, round: 0, time: 0, sample: m, age: 0, bursts: [] as Burst[] });
  const [obj, tint, dir] = useMemo(() => [new Object3D(), new Color(), new Vector3()] as const, []);
  useFrame(({ camera }, delta) => {
    const s = state.current;
    if (s.round !== m.round) {
      s.round = m.round;
      s.bursts.length = 0;
    }
    const dt = m.pause ? 0 : Math.min(delta, 0.1);
    s.time += dt;
    s.age = s.sample === m ? Math.min(s.age + dt, 1 / 15) : 0;
    s.sample = m;
    const meshes = layers.current;
    for (const mesh of Object.values(meshes)) mesh.count = 0;
    for (const e of m.effects) {
      if (e.id <= s.seen) continue;
      s.seen = e.id;
      const hero = m.players.find((v) => v.id === e.actor),
        mob = m.bots.find((v) => v.id === e.actor);
      audio.current?.cue(e, hero, mob, camera, e.actor === id);
      if (e.kind === "wind" || e.kind.startsWith("cut")) continue;
      if (e.actor === id && e.kind === "wound" && !still)
        impact.power = Math.max(impact.power, e.big ? 0.044 : 0.024);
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
          if (last.actor === e.actor && (last.kind === "skill2" || last.kind === "bolt")) {
            from = last;
            break;
          }
        }
      }
      const target = e.to ? m.bots.find((v) => v.id === e.to) : undefined;
      s.bursts.push({ e, hero, mob, target, age: 0, from });
      if (s.bursts.length > 24) s.bursts.shift();
    }

    function draw(layer: Layer, color: string, strength = 1, t = 0, mode = 0) {
      const mesh = meshes[layer];
      if (mesh.count >= budget[layer] || strength <= 0) return;
      const i = mesh.count++;
      obj.updateMatrix();
      mesh.setMatrixAt(i, obj.matrix);
      tint.set(color);
      const attr = mesh.geometry.getAttribute("fx");
      if (attr) {
        attr.setXYZW(i, t, mode, obj.position.x * 3 + obj.position.z, strength);
        tint.convertLinearToSRGB();
        if (color === FIRE || color === "#ff6833") {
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
    // Keep the red danger disc visible. The orange inner rim closes at the time of impact.
    for (const b of m.bots) {
      if (b.hp <= 0) continue;
      const c = b.type === 1 ? JADE : FIRE;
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
      for (const { x, z } of [b.aim, ...(b.marks ?? [])]) {
        floor(x, z, b.area, "#ffad47", still ? 0 : t, 0.95, 2);
        if (b.pose === "fissure" && !still) floor(x, z, b.area * 0.82, FIRE, s.time, t * 0.72, 3);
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
    // Holding still deposits several identical trail patches. Light each spot only once.
    for (let i = 0; i < m.zones.length; i++) {
      const z = m.zones[i]!;
      if (m.zones.some((v, j) => j > i && Math.hypot(v.x - z.x, v.z - z.z) < 0.72)) continue;
      const level = unit(z.ttl * 1.6);
      floor(z.x, z.z, 1.55, FIRE, s.time, level * 0.23, 3);
      if (!still) pillar(z.x, z.z, 1.75, 1.28, FIRE, level * 0.38, true);
    }
    for (let n = s.bursts.length - 1; n >= 0; n--) {
      const b = s.bursts[n]!,
        { e, hero, mob, from, target } = b;
      const { kind, x, z } = e;
      const skill = kind === "skill1" || kind === "skill2",
        second = kind === "skill2";
      const kit = hero?.kit ?? 0;
      const c = hero ? swords[kit]!.color : mob?.type === 1 ? JADE : FIRE;
      const slam = kind === "slam",
        large = !!mob?.boss;
      const defended = kind === "block" || kind === "deflect";
      const contact = kind === "damage" || kind === "wound" || defended;
      const pound = mob && isCalderaImpact(e, mob);
      const claw = slam && mob?.pose === "claw";
      const thrown = slam && mob?.pose === "throw";
      let duration = skill ? 0.93 : contact ? 0.32 : 0.57;
      if (claw) duration = 2.1;
      else if (pound) duration = 1.7;
      else if (thrown || (slam && large)) duration = 1.32;
      b.age += dt;
      if (b.age >= duration) {
        s.bursts.splice(n, 1);
        continue;
      }
      const t = b.age / duration,
        fade = 1 - t,
        pulse = Math.sin(t * Math.PI),
        expand = 1 - fade ** 3;
      const yaw = hero?.yaw ?? 0;
      if (contact) {
        const color = defended ? "#63eaff" : kind === "wound" ? "#ff3222" : c;
        const size = kind === "wound" ? 0.74 : e.big || kind === "deflect" ? 1.24 : 1;
        const cy = target ? (target.boss ? 2.25 : 1.42) : (hero?.y ?? 0) + 1.05;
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
        draw("plume", color, fade * (still ? 0.5 : 1.18), still ? 0.35 : t, defended ? 7 : 6);
        if (still) continue;
        for (let j = 0; j < (CONSTRAINED ? 9 : 17); j++) {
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
          obj.scale.set((0.11 + r * 0.13) * fade, 0.032 * fade, 0.026 * fade);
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
      if (still) {
        if (skill || slam) floor(x, z, slam ? (mob?.area ?? 2) : 2, c, 0, 0.32 * fade, 1);
        continue;
      }
      if (kind === "heal") {
        floor(x, z, 1.95 * expand, "#49ffa3", t, fade, 1);
        glow(x, 0.68 + t, z, 2.4, 3.5, "#38ffb5", fade, 1);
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
        const r = [5.2, 4.8, 4.6, 4.1, second ? 5.5 : 3.1][kit]!;
        floor(x, z, r * expand, c, t, fade * 0.87, kit === 4 || kit === 3 || second ? 1 : 0);
        if (kit === 0) {
          for (let j = -5; j <= 5; j++) {
            const a = yaw + j * (second ? 0.57 : 0.36),
              d = (second ? 2.05 : 3.75) * expand;
            pillar(
              x + d * Math.sin(a),
              z - d * Math.cos(a),
              1.9,
              (1 + seed(j + 5) * 3) * pulse,
              c,
              fade,
              true,
            );
          }
        } else if (kit === 1) {
          const end = second ? 0 : 4;
          const ex = x + Math.sin(yaw) * end,
            ez = z - Math.cos(yaw) * end;
          bolt(ex + 1.7, 9, ez, ex, 0.2, ez, t, c);
          if (!second) bolt(x, 0.85, z, ex, 0.85, ez, t, "#fffdea");
          pillar(ex, ez, 3, 9, c, fade ** 2);
        } else if (kit === 2) {
          for (let j = 0; j < 15; j++) {
            const a = second ? (TAU * j) / 15 : yaw + (j - 7) * 0.19;
            const d = second ? 1.3 : 2.2 + 1.6 * seed(j + 7);
            const height =
              unit((t - 0.08 * seed(j)) * 6) *
              unit(fade * 2.5) *
              (0.65 + seed(j)) *
              (second ? 1 : 1.45);
            obj.position.set(x + d * Math.sin(a), 0.24 * height, z - d * Math.cos(a));
            obj.rotation.set(-0.44, a, 0, "YXZ");
            obj.scale.set(0.205 * height, height * 0.96, 0.22 * height);
            draw("shards", j % 2 ? "#67ccfc" : "#1263b5", 1.16);
            obj.scale.multiplyScalar(1.05);
            draw("sparks", c, 0.12);
          }
        } else if (kit === 3) {
          for (let j = 0; j < 7; j++) {
            const a = (j * TAU) / 7 + t * 4,
              d = second ? j * 0.83 : 3.5 * fade;
            glow(
              x + Math.sin(second ? yaw : a) * d,
              1 + t,
              z - Math.cos(second ? yaw : a) * d,
              2.2,
              4,
              "#8535ff",
              fade * 0.6,
            );
          }
        } else {
          pillar(x, z, 3.8, 10, GOLD, fade);
          for (let j = 0; j < 8; j++) {
            const a = (TAU * j) / 8,
              d = second ? r * expand : 1.36;
            pillar(x + d * Math.sin(a), z + d * Math.cos(a), 0.74, 2 + seed(j) * 5, c, fade * 0.77);
          }
        }
      } else {
        floor(x, z, kind.startsWith("heavy") ? 4.3 : 2.6, c, t, 0.87);
        glow(x, 1, z, 3.3, 2, c, fade * 0.66);
      }
      const strong = skill || slam || kind.startsWith("heavy") || kind === "stagger";
      const count = (strong ? (large ? 68 : 36) : 12) / (CONSTRAINED ? 2 : 1);
      for (let j = 0; j < count; j++) {
        const i = e.id * 17 + j,
          a = j * 2.4 + e.id;
        const u = unit(t * (1 + seed(i) * 0.55));
        if (u >= 1) continue;
        const rock = slam && j % 3 === 0;
        const inward = skill && kit === 3 && !second;
        const d =
          (0.24 + seed(i + 2) * 0.76) *
          (strong ? (large ? 7.5 : 4.6) : 1.44) *
          (inward ? 1 - u : u);
        const h = 4 * u * (1 - u) * (strong ? (large ? 4.8 : 2.9) : 0.95) * (0.2 + seed(i + 3));
        const angle = inward ? a + t * 3 : a;
        obj.position.set(x + Math.cos(angle) * d, 0.14 + h, z + Math.sin(angle) * d);
        const size = (1 - u) * (0.03 + seed(i + 4) * 0.068) * (rock ? 3 : 1);
        obj.scale.set(size, rock ? size * 1.24 : size * 2.4, size);
        obj.rotation.set(a + t * 7, a, rock ? u * 8 : 0.5 - u);
        draw(rock ? "shards" : "sparks", rock ? "#5c372c" : j % 4 ? c : "#fffde1", rock ? 1 : 1.7);
      }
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
      {(["ground", "plume", "sparks", "shards"] as const).map((k) => (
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
