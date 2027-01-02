/** @jsxImportSource @/game/jsx */
import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as T from "three";
import { LOW_QUALITY } from "@/game/engine/quality";
import { onPakisShift, shiftNearby } from "../touring/pakis-world";
import {
  crashTimeScale,
  damageStage,
  DENT_IMPACT,
  HARD_IMPACT,
  type Dent,
} from "../vehicles/collision";
import { VEHICLE_DEFINITIONS } from "../vehicles/definitions";
import { crashSpots } from "../vehicles/runtime";
import { trafficVehicles } from "./traffic-runtime";

/** One shared pool of crash sparks and debris; a new burst recycles the oldest particles. */
const COUNT = LOW_QUALITY ? 56 : 128;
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
  elapsed: Infinity,
  spark: true,
  size: 0.04,
  /** Glass is flat and bright. Parts are long strips of bumper that stay on the road for a while. */
  kind: "chip" as "chip" | "glass" | "part",
  life: LIFE,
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
  slow = false,
) {
  const n = scrape ? 5 : Math.round((LOW_QUALITY ? 24 : 48) * (0.35 + 0.4 * Math.min(1, power)));
  for (let i = 0; i < n; i++) {
    const p = particles[cursor]!;
    cursor = (cursor + 1) % COUNT;
    const spark = scrape || i % 3 !== 0;
    const spread = (Math.random() - 0.5) * (slow ? 4.4 : 2.4);
    const speed = (spark ? 3 : 1.6) + Math.random() * 3 * power;
    // Bounce back off the obstacle with a sideways fan.
    const bounce = slow ? 0.75 - Math.random() : 1;
    p.vx = (-dx * bounce - dz * spread) * speed;
    p.vz = (-dz * bounce + dx * spread) * speed;
    p.vy = scrape ? Math.random() * 1.2 : 1.2 + Math.random() * (spark ? 3.2 : 2.2);
    const across = slow ? Math.random() - 0.5 : 0;
    Object.assign(p, {
      x: x + dz * across,
      y: y + (slow ? Math.random() * 0.38 - 0.19 : 0),
      z: z - dx * across,
      floor: ground + 0.02,
      age: 0,
      elapsed: slow ? 0 : Infinity,
      spark,
      kind: "chip",
      life: LIFE,
      size: spark ? 0.006 + Math.random() * 0.008 : 0.027 + Math.random() * 0.045,
    });
  }
  dirty = true;
}

/** Glass from the windows, and bumper parts after a hard crash, thrown along (dx, dz). */
export function spawnCrashParts(
  x: number,
  y: number,
  z: number,
  dx: number,
  dz: number,
  force: number,
  ground: number,
) {
  const hard = force >= HARD_IMPACT;
  const parts = hard ? (LOW_QUALITY ? 2 : 4) : 0;
  const n = parts + Math.round((LOW_QUALITY ? 8 : 20) * Math.min(1, force / HARD_IMPACT));
  for (let i = 0; i < n; i++) {
    const p = particles[cursor]!;
    cursor = (cursor + 1) % COUNT;
    const part = i < parts;
    const fan = (Math.random() - 0.5) * 2.2;
    const speed = (1 + Math.random() * 3.2) * (0.6 + Math.min(1, force / HARD_IMPACT) * 0.6);
    Object.assign(p, {
      x: x + dz * fan * 0.3,
      y: y + Math.random() * 0.4,
      z: z - dx * fan * 0.3,
      vx: (dx + dz * fan) * speed,
      vz: (dz - dx * fan) * speed,
      vy: 1.4 + Math.random() * (part ? 2.4 : 3),
      floor: ground + 0.03,
      age: 0,
      elapsed: Infinity,
      spark: false,
      kind: part ? "part" : "glass",
      life: part ? 5 : 1.6 + Math.random() * 1.4,
      size: part ? 0.24 + Math.random() * 0.16 : 0.022 + Math.random() * 0.03,
    });
  }
  dirty = true;
}

/** Sparks and glass for a crash between other players, at the dent they reported. */
function showCrash(d: Dent, camera: T.Vector3) {
  const car = trafficVehicles.get(d.id);
  if (!car?.visualKind || Math.hypot(car.x - camera.x, car.z - camera.z) > 70) return;
  const half = VEHICLE_DEFINITIONS[car.visualKind].collision.half;
  const a = d.x * half[0],
    b = d.z * half[2];
  const x = car.x + a * car.dz + b * car.dx,
    z = car.z - a * car.dx + b * car.dz,
    y = car.y ?? 0;
  const out = Math.hypot(x - car.x, z - car.z) || 1;
  const dx = (x - car.x) / out,
    dz = (z - car.z) / out;
  const stage = damageStage(d.power);
  spawnImpactBurst(x, y + 0.6, z, -dx, -dz, Math.min(1, d.power), y, stage !== "remuk");
  if (stage !== "lecet")
    spawnCrashParts(x, y + 0.6, z, dx, dz, stage === "remuk" ? HARD_IMPACT : DENT_IMPACT, y);
}

const GLASS = new T.Color("#d8f1f6");
const PARTS = [new T.Color("#1d2126"), new T.Color("#8f979e"), new T.Color("#2c3138")];
const SPARKS = [new T.Color("#ff982e"), new T.Color("#ffdc75"), new T.Color("#fff5cf")];
const DEBRIS = [new T.Color("#3a3f45"), new T.Color("#9fb6c2"), new T.Color("#5a5f66")];

export function ImpactBurst() {
  useLayoutEffect(
    () =>
      onPakisShift((delta) => {
        for (const particle of particles)
          if (particle.age < particle.life) shiftNearby(particle, delta);
      }),
    [],
  );
  const mesh = useRef<T.InstancedMesh>(null);
  const o = useMemo(() => new T.Object3D(), []);
  useLayoutEffect(() => {
    const m = mesh.current!;
    o.scale.setScalar(0);
    o.updateMatrix();
    for (let i = 0; i < COUNT; i++) m.setMatrixAt(i, o.matrix);
    m.instanceMatrix.needsUpdate = true;
  }, [o]);
  useFrame(({ camera }, raw) => {
    const m = mesh.current;
    for (const spot of crashSpots.splice(0)) showCrash(spot, camera.position);
    if (!m || !dirty) return;
    let alive = false;
    particles.forEach((p, i) => {
      if (p.age >= p.life) return;
      const dt = Math.min(raw, 0.05) * crashTimeScale(p.elapsed);
      p.elapsed += raw;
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
      const fade = p.age >= p.life ? 0 : Math.min(1, (p.life - p.age) / 0.25);
      o.position.set(p.x, p.y, p.z);
      // Sparks stretch along their motion; debris tumbles.
      if (p.spark) {
        o.lookAt(p.x + p.vx, p.y + p.vy, p.z + p.vz);
        o.scale.set(p.size * fade, p.size * fade, p.size * (10 + Math.abs(p.vy)) * fade);
      } else if (p.kind !== "chip") {
        // Tumbles in the air and lies flat once it stops sliding.
        const moving = Math.min(1, Math.hypot(p.vx, p.vy, p.vz) / 1.5);
        o.rotation.set(p.age * 11 * moving, i * 2.4 + p.age * 5 * moving, 0);
        if (p.kind === "glass") o.scale.set(p.size, p.size * 0.12, p.size * 0.8);
        else o.scale.set(p.size * 2.1, p.size * 0.22, p.size * 0.5);
        o.scale.multiplyScalar(fade);
      } else {
        o.rotation.set(p.age * 9, p.age * 7, 0);
        o.scale.set(p.size * fade, p.size * 0.32 * fade, p.size * 1.6 * fade);
      }
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(
        i,
        p.kind === "glass"
          ? GLASS
          : p.kind === "part"
            ? PARTS[i % PARTS.length]!
            : p.spark
              ? SPARKS[(i + Math.floor(i / 3)) % SPARKS.length]!
              : DEBRIS[Math.floor(i / 3) % DEBRIS.length]!,
      );
      alive ||= p.age < p.life;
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
