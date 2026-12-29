/** @jsxImportSource @/game/jsx */
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useRenderBudget, selectBudgetLow } from "@/game/engine/AdaptiveQuality";
import { reducedMotion } from "../vehicles/visual";
import { SNOW_ENABLED } from "../world/snow";
import { currentWeather } from "./store";
import { weatherSheltered } from "./exposure";

const SPAN = 34,
  HEIGHT = 14,
  MAX = 520;
const wrap = (v: number, centre: number) =>
  centre + ((((v - centre) % SPAN) + SPAN * 1.5) % SPAN) - SPAN / 2;

export function Snowfall() {
  return SNOW_ENABLED ? <Flakes /> : null;
}

/** Slow flakes in a box that follows the camera. Rain washes them out of the air. */
function Flakes() {
  const low = useRenderBudget(selectBudgetLow);
  const mesh = useRef<THREE.InstancedMesh>(null);
  const flakes = useMemo(
    () =>
      Array.from({ length: MAX }, () => ({
        x: Math.random() * SPAN,
        y: Math.random() * HEIGHT,
        z: Math.random() * SPAN,
        size: 0.6 + Math.random() * 0.8,
        phase: Math.random() * 6.3,
      })),
    [],
  );
  const m = useMemo(() => new THREE.Matrix4(), []);
  useFrame(({ camera, clock }) => {
    const r = mesh.current!;
    r.visible = !weatherSheltered() && currentWeather().rain < 0.05;
    if (!r.visible) return;
    r.count = low ? 180 : MAX;
    const t = reducedMotion() ? 0 : clock.elapsedTime;
    const { x, y, z } = camera.position;
    for (let i = 0; i < r.count; i++) {
      const f = flakes[i]!;
      const fall = (((f.y - t * (0.7 + 0.5 * f.size)) % HEIGHT) + HEIGHT) % HEIGHT;
      m.makeScale(f.size, f.size, f.size).setPosition(
        wrap(f.x + t * 0.35 + 0.5 * Math.sin(t * 0.8 + f.phase), x),
        y - HEIGHT / 2 + fall,
        wrap(f.z + 0.5 * Math.cos(t * 0.6 + f.phase), z),
      );
      r.setMatrixAt(i, m);
    }
    r.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh
      name="WeatherSnow"
      ref={mesh}
      args={[undefined, undefined, MAX]}
      frustumCulled={false}
      userData={{ ignoreCameraCollision: true }}
    >
      <icosahedronGeometry args={[0.034, 0]} />
      <meshBasicMaterial color="#f6faff" transparent opacity={0.85} depthWrite={false} />
    </instancedMesh>
  );
}
