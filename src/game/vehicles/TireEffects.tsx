/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo, useRef } from "react";
import { onPakisShift, shiftNearby } from "../touring/pakis-world";
import { useFrame } from "@react-three/fiber";
import * as T from "three";
import { LOW_QUALITY } from "../engine/quality";
import { contains, ROADS, PARKING, DRIVEWAYS } from "../world/outdoor-layout";
import { JAKARTA_GROUND_ROADS, VISITOR_PARKING, rampHeightAt } from "../world/jakarta";
import { ASPHALT_Y } from "../world/semanggi-mesh";
import { impactCamera, renderedVehicleMotion, renderedVehicles } from "./runtime";
import { visualDefinition } from "./definitions";
import { CRUSH_POWER } from "./collision";
import { useDents } from "./damage";
import { exhaustTipsFor } from "./exhaust-tips";
import { reducedMotion } from "./visual";
import { bikeModel, type RidePose, type RideVehicle } from "./model";
import { wetness } from "../time/atmosphere";
import { onTour } from "../touring/model";
import { roadWet } from "../touring/puddles";
import { inPool, standing } from "../weather/standing-water";
import { inBromo } from "../bromo/model";
import { touchingSand } from "../bromo/tire-tracks";

const countryRoad = (x: number, z: number) => inBromo(x, z) || onTour(x, z);

const paved = [
  ...ROADS,
  ...PARKING,
  ...VISITOR_PARKING.map((l) => l.bounds),
  ...DRIVEWAYS,
  ...JAKARTA_GROUND_ROADS.map((r) => r.bounds),
];

const onStreet = (p: RidePose) =>
  rampHeightAt(p.x, p.z, p.y) !== null ||
  (Math.abs(p.y) < 0.3 && paved.some((b) => contains(b, p)));

function contactTexture(smoke: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  if (smoke) {
    for (let i = 0; i < 23; i++) {
      const x = 34 + Math.random() * 60,
        y = 34 + Math.random() * 60;
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, 33);
      gradient.addColorStop(0, "rgba(255,255,255,.46)");
      gradient.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 128, 128);
    }
  } else {
    for (let x = 0; x < 128; x++) {
      ctx.globalAlpha =
        Math.min(1, x / 12, (127 - x) / 12) * (x % 31 < 4 ? 0.26 : 0.65 + Math.random() * 0.35);
      ctx.fillRect(x, 0, 1, 128);
    }
  }
  return new T.CanvasTexture(canvas);
}

type Shade = readonly [number, number, number];
const white: Shade = [1, 1, 1];
const roadDust: Shade = [0.98, 0.9, 0.78];
const sandDust: Shade = [0.86, 0.72, 0.55];
const soot: Shade = [0.42, 0.42, 0.44];
const engineSmoke: Shade = [0.3, 0.3, 0.32];
const spray: Shade = [0.93, 1, 1.06];
/** Metres between the puffs that a rolling tyre lifts from a country road. */
const DUST_STEP = LOW_QUALITY ? 3.6 : 2;

// Two fixed batches for the whole street, including remote cars. No per-frame React updates.
function contactBatch(smoke: boolean, capacity: number) {
  const geometry = new T.PlaneGeometry();
  const tint = new T.InstancedBufferAttribute(new Float32Array(capacity * 4).fill(1), 4);
  geometry.setAttribute("color", tint);
  const map = contactTexture(smoke);
  const material = new T.MeshBasicMaterial({
    map,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    color: smoke ? "#c3c8cb" : "#ffffff",
  });
  const mesh = new T.InstancedMesh(geometry, material, capacity);
  mesh.frustumCulled = false;
  mesh.name = smoke ? "TireSmoke" : "TireTracks";
  mesh.count = 0;
  const slots = Array.from({ length: capacity }, () => ({
    age: Infinity,
    strength: 0,
    shade: white,
    object: new T.Object3D(),
  }));
  let cursor = 0;
  return {
    mesh,
    emit(strength: number, shade = white) {
      const item = slots[cursor++ % capacity]!;
      item.age = 0;
      item.strength = strength;
      item.shade = shade;
      return item.object;
    },
    shift(delta: { x: number; z: number }) {
      for (const item of slots) if (item.age < 9) shiftNearby(item.object.position, delta);
    },
    draw(dt: number, camera: T.Camera) {
      let count = 0;
      for (const item of slots) {
        const life = (item.age += dt) / (smoke ? 1.12 : 9);
        if (life >= 1) continue;
        const o = item.object;
        if (smoke) {
          o.quaternion.copy(camera.quaternion);
          o.rotateZ(item.strength * 4 + life * 0.55);
          o.position.y += dt * 0.68;
          o.position.x += dt * 0.24;
          o.scale.setScalar(0.78 + life * 2.35);
        }
        o.updateMatrix();
        mesh.setMatrixAt(count, o.matrix);
        tint.setXYZ(count, ...item.shade);
        tint.setW(
          count++,
          item.strength * (smoke ? 0.37 * (1 - life) ** 2 : 0.69 * Math.min(1, (1 - life) * 3)),
        );
      }
      mesh.count = count;
      if (count) mesh.instanceMatrix.needsUpdate = tint.needsUpdate = true;
    },
    dispose() {
      mesh.dispose();
      material.dispose();
      geometry.dispose();
      map.dispose();
    },
  };
}

export function TireEffects({ vehicles }: { vehicles: RideVehicle[] }) {
  const tracks = useMemo(() => contactBatch(false, LOW_QUALITY ? 112 : 240), []);
  const smoke = useMemo(() => contactBatch(true, LOW_QUALITY ? 30 : 84), []);
  const previous = useMemo(() => new Map<string, T.Vector3>(), []);
  /** Water still on each tyre (0 to 1), and where it last touched the road. */
  const soaked = useMemo(() => new Map<string, { wet: number; at: T.Vector3 }>(), []);
  /** Time since the last upshift and until the next puff from a wrecked engine bay. */
  const engines = useMemo(() => new Map<string, { shifted: number; puff: number }>(), []);
  const rolled = useMemo(() => new Map<string, number>(), []);
  const lastImpact = useRef(-Infinity);
  useEffect(
    () =>
      onPakisShift((delta) => {
        tracks.shift(delta);
        smoke.shift(delta);
        for (const point of previous.values()) shiftNearby(point, delta);
        for (const { at } of soaked.values()) shiftNearby(at, delta);
      }),
    [tracks, smoke, previous, soaked],
  );
  useEffect(
    () => () => {
      tracks.dispose();
      smoke.dispose();
    },
    [tracks, smoke],
  );
  useEffect(() => {
    previous.clear();
  }, [previous, vehicles.length]);
  /** Dust on dry country roads, more on loose shoulders, and spray once the asphalt is wet. */
  function lift(v: RideVehicle, p: RidePose, dt: number, camera: T.Camera) {
    const speed = Math.abs(p.speed);
    if (
      speed < 6 ||
      reducedMotion() ||
      Math.hypot(p.x - camera.position.x, p.z - camera.position.z) > 42 ||
      // Dry city asphalt is clean. In the rain it throws the same spray as a country road.
      !(countryRoad(p.x, p.z) ? !touchingSand(p) : wetness.value > 0.25 && onStreet(p))
    ) {
      rolled.delete(v.id);
      return;
    }
    const travel = (rolled.get(v.id) ?? 0) + speed * Math.min(dt, 0.1);
    rolled.set(v.id, travel % DUST_STEP);
    if (travel < DUST_STEP) return;
    const motion = renderedVehicleMotion.get(v.id);
    const loose = motion?.gravel?.strength ?? 0;
    const damp = onTour(p.x, p.z) ? Math.max(wetness.value, roadWet.value) : wetness.value;
    const wet = damp > 0.25;
    const force = Math.min(1, (speed - 6) / 22);
    const sin = Math.sin(p.yaw),
      cos = Math.cos(p.yaw);
    for (const [x, , z] of visualDefinition(v.model, v.tuning?.bodyKit).wheels) {
      if (z * p.speed >= 0) continue;
      smoke
        .emit(
          wet ? 0.3 + 0.45 * force * damp : 0.16 + 0.3 * force + 0.6 * loose,
          wet ? spray : loose ? sandDust : roadDust,
        )
        .position.set(
          p.x + x * cos + z * sin,
          p.y - z * Math.tan((motion?.pitch ?? 0) - (motion?.dive ?? 0)) + 0.2,
          p.z + z * cos - x * sin,
        );
    }
  }
  /** A puff from the exhaust on each upshift, and smoke from a body that took a fatal crash. */
  function engine(v: RideVehicle, p: RidePose, dt: number, camera: T.Camera) {
    const state = engines.get(v.id) ?? { shifted: Infinity, puff: 0 };
    engines.set(v.id, state);
    const box = renderedVehicleMotion.get(v.id)?.gearbox;
    const age = box?.upshiftAge ?? Infinity;
    const shifted = age < state.shifted && age < 0.3;
    state.shifted = age;
    state.puff -= dt;
    if (reducedMotion() || Math.hypot(p.x - camera.position.x, p.z - camera.position.z) > 48)
      return;
    const bike = bikeModel(v.model);
    const { half } = visualDefinition(v.model, v.tuning?.bodyKit).collision;
    const put = (strength: number, shade: Shade, x: number, y: number, z: number) =>
      smoke
        .emit(strength, shade)
        .position.set(
          p.x + x * Math.cos(p.yaw) + z * Math.sin(p.yaw),
          p.y + y,
          p.z + z * Math.cos(p.yaw) - x * Math.sin(p.yaw),
        );
    if (shifted && box!.kind !== "electric") {
      const tips = exhaustTipsFor(v.model, v.tuning?.bodyKit) ?? [
        { x: bike ? 0.16 : -0.45, y: 0.34, z: -half[2] },
      ];
      for (const tip of tips.slice(0, 2)) put(0.7, soot, tip.x, tip.y, tip.z - 0.15);
    }
    const dent = bike ? undefined : useDents.getState()[`ride-${v.id}`];
    if (!dent || dent.power < CRUSH_POWER || state.puff > 0) return;
    state.puff = LOW_QUALITY ? 0.34 : 0.19;
    put(0.8 + 0.3 * Math.random(), engineSmoke, dent.x * half[0] * 0.5, 1, dent.z * half[2] * 0.75);
  }
  /** Tyres splash through a pool, then print a wet trail that runs dry over some 25 metres. */
  function soak(v: RideVehicle, p: RidePose, camera: T.Camera) {
    const close = Math.hypot(p.x - camera.position.x, p.z - camera.position.z) < 48;
    const motion = renderedVehicleMotion.get(v.id);
    const slope = Math.tan((motion?.pitch ?? 0) - (motion?.dive ?? 0));
    const sin = Math.sin(p.yaw),
      cos = Math.cos(p.yaw);
    const { wheels, wheelRadius } = visualDefinition(v.model, v.tuning?.bodyKit);
    wheels.forEach(([x, , z], i) => {
      const key = v.id + ":" + i;
      const tyre = soaked.get(key);
      const a = p.x + x * cos + z * sin,
        b = p.y - z * slope,
        c = p.z + z * cos - x * sin;
      const water = close && inPool(a, b, c);
      if (!water && !tyre) return;
      const step = tyre ? Math.hypot(a - tyre.at.x, c - tyre.at.z) : 0;
      if (tyre && step < 0.8) return;
      const fast = Math.min(1, Math.abs(p.speed) / 16);
      if (water && !reducedMotion())
        for (const side of LOW_QUALITY ? [Math.sign(x) || 1] : [-1, 1])
          smoke
            .emit(0.35 + 0.75 * fast, spray)
            .position.set(a + side * 0.3 * cos, b + 0.12 + 0.3 * fast, c - side * 0.3 * sin);
      const wet = water ? 1 : tyre!.wet - step / 26;
      const point = new T.Vector3(a, b + 0.034, c);
      // The rear tyre rolls in the track of the front one. At 20 fps a fast car skips metres.
      if (tyre && !water && z < 0 && step < 7) {
        const mark = tracks.emit(0.62 * Math.max(0, wet));
        mark.position.lerpVectors(tyre.at, point, 0.5);
        mark.rotation.set(
          -Math.PI / 2 - Math.atan2(point.y - tyre.at.y, step),
          Math.atan2(a - tyre.at.x, c - tyre.at.z),
          0,
          "YXZ",
        );
        mark.scale.set(wheelRadius * 0.6, step + 0.03, 1);
      }
      if (wet <= 0 || !close || step >= 7) soaked.delete(key);
      else soaked.set(key, { wet, at: point });
    });
  }
  useFrame(({ camera }, dt) => {
    // Reuse the smoke batch for a single puff of dust along the buckling panel.
    if (impactCamera.at !== lastImpact.current) {
      lastImpact.current = impactCamera.at;
      const p = renderedVehicles.get(impactCamera.id);
      if (
        p &&
        impactCamera.solid &&
        performance.now() - impactCamera.at < 350 &&
        !reducedMotion()
      ) {
        const sin = Math.sin(p.yaw),
          cos = Math.cos(p.yaw);
        for (const x of [-0.8, -0.25, 0.35, 0.88]) {
          smoke
            .emit(1 + impactCamera.strength * 0.6)
            .position.set(
              p.x + sin * impactCamera.depth + cos * x,
              p.y + 0.65 + Math.random() * 0.45,
              p.z + cos * impactCamera.depth - sin * x,
            );
        }
      }
    }
    for (const v of vehicles) {
      const p = renderedVehicles.get(v.id);
      if (p) {
        lift(v, p, dt, camera);
        engine(v, p, dt, camera);
        if (standing.level > 0 || soaked.size) soak(v, p, camera);
      }
      const slip = renderedVehicleMotion.get(v.id)?.slip ?? 0;
      const active =
        p && slip > 0.14 && Math.hypot(p.x - camera.position.x, p.z - camera.position.z) < 55;
      if (!active && !previous.size) continue;
      const d = visualDefinition(v.model, v.tuning?.bodyKit);
      for (const [x, , z] of d.wheels) {
        if (z >= 0) continue;
        const key = v.id + ":" + x;
        if (!active) {
          previous.delete(key);
          continue;
        }
        const sin = Math.sin(p.yaw),
          cos = Math.cos(p.yaw);
        const point = new T.Vector3(p.x + x * cos + z * sin, p.y, p.z + z * cos - x * sin);
        const last = previous.get(key);
        if (last && Math.hypot(point.x - last.x, point.z - last.z) < 0.34) continue;
        const ramp = rampHeightAt(point.x, point.z, p.y);
        const country = ramp === null && countryRoad(point.x, point.z) && !touchingSand(p);
        if (
          ramp === null &&
          !country &&
          (Math.abs(p.y) > 0.3 || !paved.some((b) => contains(b, point)))
        ) {
          previous.delete(key);
          continue;
        }
        const motion = renderedVehicleMotion.get(v.id);
        point.y = country
          ? p.y - z * Math.tan((motion?.pitch ?? 0) - (motion?.dive ?? 0)) + 0.03
          : (ramp ?? 0) + ASPHALT_Y + 0.022;
        previous.set(key, point);
        // At 20 fps a car on NOS can travel over three metres between frames.
        const maxStep = Math.max(2.5, Math.abs(p.speed) * Math.min(dt, 0.1) * 1.2);
        if (!last || point.distanceTo(last) > maxStep) continue;
        const mark = tracks.emit(slip);
        mark.position.lerpVectors(last, point, 0.5);
        mark.rotation.set(
          -Math.PI / 2 -
            Math.atan2(point.y - last.y, Math.hypot(point.x - last.x, point.z - last.z)),
          Math.atan2(point.x - last.x, point.z - last.z),
          0,
          "YXZ",
        );
        mark.scale.set(d.wheelRadius * 0.66, point.distanceTo(last) + 0.025, 1);
        if (
          slip > 0.43 &&
          !reducedMotion() &&
          Math.random() < point.distanceTo(last) * (LOW_QUALITY ? 0.55 : 0.97)
        )
          smoke.emit(slip).position.copy(point).y += 0.15;
      }
    }
    tracks.draw(dt, camera);
    smoke.draw(dt, camera);
  });
  return (
    <>
      <primitive object={tracks.mesh} />
      <primitive object={smoke.mesh} />
    </>
  );
}
