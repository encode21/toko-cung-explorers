import { BufferAttribute, BufferGeometry, DynamicDrawUsage } from "three";
import { SERIBU_SEA } from "./model.ts";
import { JET_SKI_MAX_SPEED, type JetSkiPose } from "./jet-ski-motion.ts";

export type WakePose = Pick<JetSkiPose, "x" | "z" | "yaw" | "speed">;
const INTERVAL = 1 / 30;
const LIFETIME = 1.1;
const SAMPLES = Math.ceil(LIFETIME / INTERVAL) + 1;

// One continuous trail per rider. Leave old crests in world space when turning or stopping.
export function createJetSkiWake() {
  const history = Array.from({ length: SAMPLES }, () => ({
    age: LIFETIME,
    x: 0,
    z: 0,
    sin: 0,
    cos: 1,
    power: 0,
    variation: 0,
  }));
  // One wash under the jet, two spreading bow waves and two small airborne sprays.
  const quads = SAMPLES * 5;
  const geometry = new BufferGeometry();
  const position = new BufferAttribute(new Float32Array(quads * 12), 3).setUsage(DynamicDrawUsage);
  const color = new BufferAttribute(new Uint8Array(quads * 16).fill(255), 4, true).setUsage(
    DynamicDrawUsage,
  );
  const uv = new BufferAttribute(new Float32Array(quads * 8), 2);
  const indices = [];
  for (let i = 0; i < quads; i++) {
    const v = i * 4;
    indices.push(v, v + 1, v + 2, v, v + 2, v + 3);
    uv.setXY(v, 0, 0)
      .setXY(v + 1, 1, 0)
      .setXY(v + 2, 1, 1)
      .setXY(v + 3, 0, 1);
  }
  geometry.setAttribute("position", position);
  geometry.setAttribute("color", color);
  geometry.setAttribute("uv", uv);
  geometry.setIndex(indices);
  geometry.setDrawRange(0, 0);

  let count = 0;
  function puff(
    x: number,
    z: number,
    y: number,
    angle: number,
    radius: number,
    opacity: number,
    tilt = 0,
  ) {
    const u = Math.cos(angle) * radius,
      v = Math.sin(angle) * radius;
    const i = count++ * 4;
    position.setXYZ(i, x - u - v, y - tilt, z + v - u);
    position.setXYZ(i + 1, x + u - v, y - tilt, z - v - u);
    position.setXYZ(i + 2, x + u + v, y + tilt, z - v + u);
    position.setXYZ(i + 3, x - u + v, y + tilt, z + v + u);
    for (let j = i; j < i + 4; j++) color.setW(j, opacity);
  }

  let cursor = 0,
    elapsed = 0;
  let last: WakePose | undefined;
  function update(pose: WakePose, dt: number, reduced = false) {
    // Don't connect the old and new positions across teleports or a backgrounded tab.
    if (!last || dt > 0.25 || Math.hypot(last.x - pose.x, last.z - pose.z) > 6) {
      for (const p of history) p.age = LIFETIME;
      last = { ...pose };
      elapsed = 0;
      dt = 0;
    }
    for (const p of history) p.age += dt;
    elapsed += dt;
    // Emit in fixed time steps even when the render rate changes.
    const deltaYaw = Math.atan2(Math.sin(pose.yaw - last.yaw), Math.cos(pose.yaw - last.yaw));
    while (elapsed >= INTERVAL) {
      elapsed -= INTERVAL;
      const t = 1 - elapsed / dt;
      const speed = last.speed + (pose.speed - last.speed) * t;
      if (Math.abs(speed) < 0.65) continue;
      const p = history[cursor++ % SAMPLES]!;
      const yaw = last.yaw + deltaYaw * t + (speed < 0 ? Math.PI : 0);
      p.age = elapsed;
      p.x = last.x + (pose.x - last.x) * t;
      p.z = last.z + (pose.z - last.z) * t;
      p.sin = Math.sin(yaw);
      p.cos = Math.cos(yaw);
      p.power = Math.min(1, Math.abs(speed) / JET_SKI_MAX_SPEED);
      p.variation = Math.sin(cursor * 2.4);
    }
    last.x = pose.x;
    last.z = pose.z;
    last.yaw = pose.yaw;
    last.speed = pose.speed;
    count = 0;
    const sea = SERIBU_SEA + 0.025;
    for (const p of history) {
      if (p.age >= LIFETIME) continue;
      const { age, sin, cos, power, variation } = p;
      const remaining = 1 - age / LIFETIME;
      const alpha = power * remaining * remaining;
      const jet = 1.57 + age * (2.4 + 0.5 * variation);
      puff(
        p.x - jet * sin,
        p.z - jet * cos,
        sea,
        variation * 3,
        0.41 + 0.9 * age + 0.08 * variation,
        0.8 * alpha,
      );
      for (let side = -1; side <= 1; side += 2) {
        const spread = side * (0.54 + age * (1.1 + 1.7 * power)) + 0.1 * variation;
        const x = p.x + spread * cos,
          z = p.z - spread * sin;
        puff(x, z, sea, variation * 4, 0.36 + 0.6 * age + 0.07 * variation * side, 0.7 * alpha);
        // Short ballistic arc beside the hull, independent of the foam on the surface.
        const rise = age * (power * (2.65 + side * 0.98 * variation) - 4.9 * age);
        if (!reduced && rise > 0) {
          const back = 0.52 + age * 1.75;
          puff(
            x - back * sin,
            z - back * cos,
            sea + rise,
            variation * 2,
            0.16 + 0.085 * side * variation,
            0.84 * alpha,
            0.17 * power,
          );
        }
      }
    }
    geometry.setDrawRange(0, count * 6);
    if (count > 0) position.needsUpdate = color.needsUpdate = true;
  }
  return { geometry, update };
}
