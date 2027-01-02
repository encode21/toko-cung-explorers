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
import { trafficVehicles } from "../traffic/traffic-runtime";
import { dustQueue } from "./dust";
import { CRUSH_POWER } from "./collision";
import { useDents } from "./damage";
import { exhaustTipsFor } from "./exhaust-tips";
import { reducedMotion } from "./visual";
import { bikeModel, type RidePose, type RideVehicle } from "./model";
import { wetness } from "../time/atmosphere";
import { onTour, tourRegion } from "../touring/model";
import { sceneLighting } from "../time/lighting";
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
    // Torn wisps that fade to nothing well inside the sprite, so no square edge ever shows.
    const grid = Array.from({ length: 17 * 17 }, Math.random);
    const noise = (x: number, y: number) => {
      const i = Math.floor(x),
        j = Math.floor(y);
      const ease = (t: number) => t * t * (3 - 2 * t);
      const u = ease(x - i),
        v = ease(y - j);
      const at = (a: number, b: number) => grid[((b & 15) * 17 + (a & 15)) % grid.length]!;
      return T.MathUtils.lerp(
        T.MathUtils.lerp(at(i, j), at(i + 1, j), u),
        T.MathUtils.lerp(at(i, j + 1), at(i + 1, j + 1), u),
        v,
      );
    };
    const image = ctx.createImageData(128, 128);
    for (let y = 0; y < 128; y++)
      for (let x = 0; x < 128; x++) {
        const n =
          0.55 * noise(x / 26, y / 26) + 0.3 * noise(x / 12, y / 12) + 0.15 * noise(x / 5, y / 5);
        const r = Math.hypot(x - 63.5, y - 63.5) / 61;
        const body = T.MathUtils.smoothstep(1 - r * (0.72 + 0.75 * (1 - n)), 0, 0.85);
        const k = (y * 128 + x) * 4;
        image.data.fill(255, k, k + 3);
        image.data[k + 3] = 255 * body * (0.5 + 0.7 * n) * T.MathUtils.smoothstep(1 - r, 0, 0.3);
      }
    ctx.putImageData(image, 0, 0);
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
/** Average metres between the puffs that a rolling tyre lifts from a country road. */
const DUST_STEP = LOW_QUALITY ? 0.9 : 0.6;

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
    span: 1,
    floor: NaN,
    size: 1,
    spin: 0,
    stretch: 1,
    drift: new T.Vector3(),
    object: new T.Object3D(),
  }));
  let cursor = 0;
  return {
    mesh,
    /** Smoke keeps some of the speed of whatever threw it up. `size` is its final width in metres. */
    emit(strength: number, shade = white, size = 2.2, vx = 0, vz = 0) {
      const item = slots[cursor++ % capacity]!;
      item.age = 0;
      item.strength = strength;
      item.shade = shade;
      if (smoke) {
        const any = () => Math.random() - 0.5;
        item.span = 0.75 + 0.35 * size + 0.5 * Math.random();
        item.size = size * (0.75 + 0.5 * Math.random());
        item.floor = NaN;
        item.spin = Math.random() * 6.28;
        item.stretch = 0.75 + 0.5 * Math.random();
        item.drift.set(vx + any() * 1.3, 0.25 + 0.5 * Math.random(), vz + any() * 1.3);
      }
      return item.object;
    },
    shift(delta: { x: number; z: number }) {
      for (const item of slots) if (item.age < 9) shiftNearby(item.object.position, delta);
    },
    draw(dt: number, camera: T.Camera) {
      let count = 0;
      for (const item of slots) {
        const life = (item.age += dt) / (smoke ? item.span : 9);
        if (life >= 1) continue;
        const o = item.object;
        if (smoke) {
          o.quaternion.copy(camera.quaternion);
          o.rotateZ(item.spin + life * 0.7 * Math.sign(item.stretch - 1));
          // Air stops the throw quickly. After that only the wind and its own heat carry it.
          const slow = Math.exp(-3 * dt);
          item.drift.x = 0.24 + (item.drift.x - 0.24) * slow;
          item.drift.z *= slow;
          o.position.addScaledVector(item.drift, dt);
          const grown = item.size * (0.18 + 0.82 * (1 - (1 - life) ** 2.2));
          o.scale.set(grown * item.stretch, grown / item.stretch, 1);
          // A cloud rolls over the road instead of sinking into it with a straight edge.
          if (Number.isNaN(item.floor)) item.floor = o.position.y - 0.14;
          o.position.y = Math.max(
            o.position.y,
            item.floor + (0.4 * grown) / Math.min(item.stretch, 1 / item.stretch) ** 0.6,
          );
        }
        o.updateMatrix();
        mesh.setMatrixAt(count, o.matrix);
        tint.setXYZ(count, ...item.shade);
        tint.setW(
          count++,
          item.strength *
            (smoke
              ? 0.42 * Math.min(1, life * 9) * (1 - life) ** 1.7
              : 0.69 * Math.min(1, (1 - life) * 3)),
        );
      }
      mesh.count = count;
      // Unlit sprites: follow the sky, so night smoke is a dim shape and not a grey glow.
      if (smoke) material.color.set("#d3d6d8").multiplyScalar(1 - 0.84 * sceneLighting.street);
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
  const smoke = useMemo(() => contactBatch(true, LOW_QUALITY ? 60 : 150), []);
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
    const soil = tourRegion(p.x, p.z) && !onTour(p.x, p.z);
    if (
      speed < (soil ? 3 : 6) ||
      reducedMotion() ||
      Math.hypot(p.x - camera.position.x, p.z - camera.position.z) > 42 ||
      // Dry city asphalt is clean. In the rain it throws the same spray as a country road.
      !(soil || countryRoad(p.x, p.z) ? !touchingSand(p) : wetness.value > 0.25 && onStreet(p)) ||
      renderedVehicleMotion.get(v.id)?.airborne
    ) {
      rolled.delete(v.id);
      return;
    }
    const travel = (rolled.get(v.id) ?? 0) + speed * Math.min(dt, 0.1);
    // Uneven gaps: dust trails as one cloud, never as a row of dots.
    const step = DUST_STEP * (1 + speed / 22);
    rolled.set(v.id, travel < step ? travel : -Math.random() * 0.5 * step);
    if (travel < step) return;
    const motion = renderedVehicleMotion.get(v.id);
    const loose = Math.max(soil ? 0.6 : 0, motion?.gravel?.strength ?? 0);
    const damp = onTour(p.x, p.z) ? Math.max(wetness.value, roadWet.value) : wetness.value;
    const wet = damp > 0.25;
    const force = Math.min(1, (speed - 6) / 22);
    const sin = Math.sin(p.yaw),
      cos = Math.cos(p.yaw);
    for (const [x, , z] of visualDefinition(v.model, v.tuning?.bodyKit).wheels) {
      if (z * p.speed >= 0) continue;
      // Clean asphalt only gives a faint haze. Soil and gravel give a real cloud.
      const amount = wet ? 0.3 + 0.45 * force * damp : 0.05 + 0.1 * force + 1.1 * loose;
      const throwback = p.speed * (wet ? 0.35 : 0.22);
      smoke
        .emit(
          amount,
          wet ? spray : loose ? sandDust : roadDust,
          wet ? 1.5 + force : 1.4 + 1.9 * loose + 0.9 * force,
          throwback * sin,
          throwback * cos,
        )
        .position.set(
          p.x + x * cos + z * sin + 0.4 * (Math.random() - 0.5),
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

    // Revving on the spot, seen by everyone because the driver's rpm is shared.
    if (bike && Math.abs(p.speed) < 0.3 && (box?.rpm ?? 0) > 0.45 && state.puff <= 0) {
      state.puff = LOW_QUALITY ? 0.3 : 0.16;
      const tip = exhaustTipsFor(v.model, v.tuning?.bodyKit)?.[0] ?? {
        x: 0.16,
        y: 0.34,
        z: -half[2],
      };
      put(0.35 + 0.4 * box!.rpm, soot, tip.x, tip.y, tip.z - 0.15);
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
    const skid = (
      id: string,
      p: RidePose | undefined,
      slip: number,
      pitch: number,
      d: ReturnType<typeof visualDefinition>,
    ) => {
      const active =
        p && slip > 0.14 && Math.hypot(p.x - camera.position.x, p.z - camera.position.z) < 55;
      if (!active && !previous.size) return;
      for (const [x, , z] of d.wheels) {
        if (z >= 0) continue;
        const key = id + ":" + x;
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
        point.y = country ? p.y - z * Math.tan(pitch) + 0.03 : (ramp ?? 0) + ASPHALT_Y + 0.022;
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
          Math.random() < point.distanceTo(last) * (LOW_QUALITY ? 0.7 : 1.6)
        ) {
          // Burning rubber: thick at the tyre, then it billows out behind the car.
          const at = smoke.emit(
            0.55 + 0.9 * slip,
            white,
            2 + 1.8 * slip,
            p.speed * 0.3 * sin,
            p.speed * 0.3 * cos,
          ).position;
          at.copy(point).lerp(last, Math.random());
          at.y += 0.12;
        }
      }
    };
    for (const v of vehicles) {
      const p = renderedVehicles.get(v.id);
      if (p) {
        lift(v, p, dt, camera);
        engine(v, p, dt, camera);
        if (standing.level > 0 || soaked.size) soak(v, p, camera);
      }
      const motion = renderedVehicleMotion.get(v.id);
      skid(
        v.id,
        p,
        motion?.slip ?? 0,
        (motion?.pitch ?? 0) - (motion?.dive ?? 0),
        visualDefinition(v.model, v.tuning?.bodyKit),
      );
    }
    for (const d of dustQueue.splice(0))
      smoke.emit(d.strength, sandDust, d.size).position.set(d.x, d.y + 0.1, d.z);
    // Ambient cars that stand on the brakes.
    for (const [id, v] of trafficVehicles)
      if (v.skid !== undefined)
        skid(
          id,
          { x: v.x, y: v.y ?? 0, z: v.z, yaw: Math.atan2(v.dx, v.dz), speed: v.speed },
          v.skid,
          v.pitch ?? 0,
          visualDefinition(v.visualKind ?? v.kind ?? "car"),
        );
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
