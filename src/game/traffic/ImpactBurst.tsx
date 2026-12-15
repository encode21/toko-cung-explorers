/** @jsxImportSource @/game/jsx */
import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as T from "three";
import { LOW_QUALITY } from "@/game/engine/quality";

/** One shared pool of crash sparks and debris; a new burst recycles the oldest particles. */
const COUNT = LOW_QUALITY ? 24 : 48;
const LIFE = 0.9;
const particles = Array.from({ length: COUNT }, () => ({
  x: 0,
  y: 0,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  floor: 0,
  age: LIFE,
  spark: true,
  size: 0.04,
}));
let cursor = 0;
let dirty = false;

/** Burst at a contact point, sprayed back against the travel direction (dx, dz) and upward. */
export function spawnImpactBurst(
  x: number,
  y: number,
  z: number,
  dx: number,
  dz: number,
  power: number,
  ground: number,
  scrape = false,
) {
  const n = scrape ? 5 : Math.round(COUNT * (0.35 + 0.4 * Math.min(1, power)));
  for (let i = 0; i < n; i++) {
    const p = particles[cursor]!;
    cursor = (cursor + 1) % COUNT;
    const spark = scrape || i % 3 !== 0;
    const spread = (Math.random() - 0.5) * 2.4;
    const speed = (spark ? 3 : 1.6) + Math.random() * 3 * power;
    // Bounce back off the obstacle with a sideways fan.
    p.vx = (-dx + -dz * spread) * speed;
    p.vz = (-dz + dx * spread) * speed;
    p.vy = scrape ? Math.random() * 1.2 : 1.2 + Math.random() * (spark ? 3.2 : 2.2);
    Object.assign(p, {
      x,
      y,
      z,
      floor: ground + 0.02,
      age: 0,
      spark,
      size: spark ? 0.035 : 0.05 + Math.random() * 0.05,
    });
  }
  dirty = true;
}

const SPARK = new T.Color("#ffc361");
const DEBRIS = [new T.Color("#3a3f45"), new T.Color("#9fb6c2"), new T.Color("#5a5f66")];

export function ImpactBurst() {
  const mesh = useRef<T.InstancedMesh>(null);
  const o = useMemo(() => new T.Object3D(), []);
  useLayoutEffect(() => {
    const m = mesh.current!;
    o.scale.setScalar(0);
    o.updateMatrix();
    for (let i = 0; i < COUNT; i++) m.setMatrixAt(i, o.matrix);
    m.instanceMatrix.needsUpdate = true;
  }, [o]);
  useFrame((_, raw) => {
    const m = mesh.current;
    if (!m || !dirty) return;
    const dt = Math.min(raw, 0.05);
    let alive = false;
    const color = new T.Color();
    particles.forEach((p, i) => {
      if (p.age >= LIFE) return;
      p.age += dt;
      p.vy -= 9.8 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < p.floor) {
        // Debris skids and settles; sparks die on the asphalt.
        p.y = p.floor;
        p.vy *= -0.3;
        p.vx *= 0.5;
        p.vz *= 0.5;
        if (p.spark) p.age = Math.max(p.age, LIFE - 0.08);
      }
      const fade = p.age >= LIFE ? 0 : Math.min(1, (LIFE - p.age) / 0.25);
      o.position.set(p.x, p.y, p.z);
      // Sparks stretch along their motion; debris tumbles.
      if (p.spark) {
        o.lookAt(p.x + p.vx, p.y + p.vy, p.z + p.vz);
        o.scale.set(p.size * fade, p.size * fade, p.size * 4 * fade);
      } else {
        o.rotation.set(p.age * 9, p.age * 7, 0);
        o.scale.setScalar(p.size * fade);
      }
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, p.spark ? SPARK : color.copy(DEBRIS[i % DEBRIS.length]!));
      alive ||= p.age < LIFE;
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    dirty = alive;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, COUNT]} frustumCulled={false}>
      <boxGeometry args={[1, 1, 1]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}
