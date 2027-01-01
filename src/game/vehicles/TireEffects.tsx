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
import { reducedMotion } from "./visual";
import type { RideVehicle } from "./model";

const paved = [
  ...ROADS,
  ...PARKING,
  ...VISITOR_PARKING.map((l) => l.bounds),
  ...DRIVEWAYS,
  ...JAKARTA_GROUND_ROADS.map((r) => r.bounds),
];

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
    object: new T.Object3D(),
  }));
  let cursor = 0;
  return {
    mesh,
    emit(strength: number) {
      const item = slots[cursor++ % capacity]!;
      item.age = 0;
      item.strength = strength;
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
  const smoke = useMemo(() => contactBatch(true, LOW_QUALITY ? 16 : 36), []);
  const previous = useMemo(() => new Map<string, T.Vector3>(), []);
  const lastImpact = useRef(-Infinity);
  useEffect(
    () =>
      onPakisShift((delta) => {
        tracks.shift(delta);
        smoke.shift(delta);
        for (const point of previous.values()) shiftNearby(point, delta);
      }),
    [tracks, smoke, previous],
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
        if (ramp === null && (Math.abs(p.y) > 0.3 || !paved.some((b) => contains(b, point)))) {
          previous.delete(key);
          continue;
        }
        point.y = (ramp ?? 0) + ASPHALT_Y + 0.022;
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
