/** @jsxImportSource @/game/jsx */
import { useChannels } from "@/net/channel-store";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as T from "three";
import { takeSplashes, clearSplashes } from "./splash-pool";
import { playCue, preloadWaterSounds } from "../audio/sound-palette";
import { reducedMotion } from "../vehicles/visual";
import { useRenderBudget } from "../engine/AdaptiveQuality";
const MAX_DROPS = 64,
  MAX_RINGS = 12;
export function WaterEffects({ renderOrder = 0 }: { renderOrder?: number }) {
  const room = useChannels((s) => s.lease?.channel);
  const drops = useRef<T.InstancedMesh>(null),
    rings = useRef<T.InstancedMesh>(null);
  const state = useMemo(
    () => ({
      drops: Array.from({ length: MAX_DROPS }, () => ({
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 2,
        strength: 1,
      })),
      rings: Array.from({ length: MAX_RINGS }, () => ({
        x: 0,
        y: 0,
        z: 0,
        age: 2,
        strength: 1,
        crown: false,
      })),
      drop: 0,
      ring: 0,
      soundAt: 0,
      o: new T.Object3D(),
      up: new T.Vector3(0, 1, 0),
      velocity: new T.Vector3(),
      color: new T.Color(),
      foam: new T.Color("#d8f5e8"),
      water: new T.Color("#78bfc2"),
    }),
    [],
  );
  const ringVisual = useMemo(() => {
    const geometry = new T.RingGeometry(0.9, 1, 128, 2);
    const fade = new T.InstancedBufferAttribute(new Float32Array(MAX_RINGS), 1);
    const crest = new T.InstancedBufferAttribute(new Float32Array(MAX_RINGS), 1);
    fade.setUsage(T.DynamicDrawUsage);
    crest.setUsage(T.DynamicDrawUsage);
    geometry.setAttribute("splashOpacity", fade);
    geometry.setAttribute("crestHeight", crest);
    const material = new T.MeshBasicMaterial({
      color: "#d8f5e8",
      transparent: true,
      opacity: 0.86,
      side: T.DoubleSide,
      forceSinglePass: true,
      depthWrite: false,
    });
    material.onBeforeCompile = (shader) => {
      shader.vertexShader =
        "attribute float splashOpacity, crestHeight; varying float splashFade;\n" +
        shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        splashFade = splashOpacity;
        // Lift the outer edge into a broken sheet of foam. Local Z points up after rotation.
        if (crestHeight > 0.) {
          float a = atan(position.y, position.x);
          float rim = clamp(10.*(length(position.xy)-.9), 0., 1.);
          float peak = .5 + .5 * sin(8.*a + 1.1*sin(3.*a));
          transformed.xy *= mix(.48, 1. + .07*sin(7.*a) + .045*cos(13.*a), rim*rim);
          transformed.z = rim*(2.-rim) * crestHeight * (.21 + .28*peak + .09*cos(13.*a) + .09*sin(5.*a));
          splashFade *= .18 + .82*rim*rim*rim;
        }`,
      );
      shader.fragmentShader = "varying float splashFade;\n" + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <color_fragment>",
        "#include <color_fragment>\ndiffuseColor.a*=splashFade;",
      );
    };
    return { geometry, material, fade, crest };
  }, []);
  useEffect(() => {
    preloadWaterSounds();
    return () => {
      ringVisual.geometry.dispose();
      ringVisual.material.dispose();
    };
  }, [ringVisual]);
  useEffect(() => {
    clearSplashes();
    for (const p of [...state.drops, ...state.rings]) p.age = 2;
    return clearSplashes;
  }, [room, state]);
  useFrame(({ camera, clock }, dt) => {
    if (!drops.current || !rings.current) return;
    // Analytic trajectories use elapsed seconds even at low frame rates.
    const low = useRenderBudget.getState().tier === "LOW",
      reduced = reducedMotion();
    for (const e of takeSplashes()) {
      const distance = Math.hypot(
        camera.position.x - e.x,
        camera.position.y - e.y,
        camera.position.z - e.z,
      );
      if (distance > 32) continue;
      Object.assign(state.rings[state.ring++ % MAX_RINGS]!, e, { age: 0, crown: false });
      const plunge = e.kind === "plunge";
      if (plunge) {
        Object.assign(state.rings[state.ring++ % MAX_RINGS]!, e, {
          age: -0.14,
          strength: e.strength * 0.75,
          crown: false,
        });
        if (!reduced)
          Object.assign(state.rings[state.ring++ % MAX_RINGS]!, e, { age: 0, crown: true });
      }
      const startAngle = state.drop * 0.7;
      if (!reduced)
        for (let i = 0; i < (plunge ? (low ? 14 : 26) : low ? 3 : 5); i++) {
          const angle = i * 2.4 + startAngle;
          const speed = e.strength * (1.2 + 0.58 * Math.sin(i * 1.7));
          Object.assign(state.drops[state.drop++ % (low ? 32 : MAX_DROPS)]!, e, {
            age: 0,
            x: e.x + (plunge ? Math.cos(angle) * 0.26 : 0),
            z: e.z + (plunge ? Math.sin(angle) * 0.26 : 0),
            vx: Math.cos(angle) * speed,
            vy: (2.55 + Math.cos(i * 1.13) * 0.85) * e.strength,
            vz: Math.sin(angle) * speed,
          });
        }
      if (e.kind === "entry" || e.kind === "plunge" || clock.elapsedTime > state.soundAt) {
        playCue(
          e.kind === "plunge" ? "water-plunge" : e.kind === "ripple" ? "splash" : "water-entry",
          (1 - distance / 32) * Math.min(1, plunge ? e.strength / 1.5 : e.strength),
        );
        state.soundAt = clock.elapsedTime + 0.22;
      }
    }
    let liveDrops = 0,
      liveRings = 0;
    for (const p of state.drops) {
      p.age += dt;
      const rise = p.age * p.vy - 4.9 * p.age * p.age;
      if (rise <= 0 || reduced) continue;
      const t = (p.age * 4.9) / p.vy;
      state.o.position.set(p.x + p.vx * p.age, p.y + rise, p.z + p.vz * p.age);
      state.velocity.set(p.vx, p.vy - 9.8 * p.age, p.vz).normalize();
      state.o.quaternion.setFromUnitVectors(state.up, state.velocity);
      const size = 0.045 * p.strength * Math.max(0, 1 - t);
      state.o.scale.set(size, size * (1 + Math.abs(1 - 2 * t) * 1.8), size);
      state.o.updateMatrix();
      drops.current.setMatrixAt(liveDrops++, state.o.matrix);
    }
    for (const p of state.rings) {
      p.age += dt;
      const t = p.age / (p.crown ? 0.54 : 1.2);
      if (t < 0 || t >= 1 || (p.crown && reduced)) continue;
      state.o.position.set(p.x, p.y, p.z);
      state.o.rotation.set(-Math.PI / 2, 0, 0);
      const radius = p.crown ? 0.32 + t * p.strength : 0.18 + t * 1.35 * p.strength;
      state.o.scale.set(radius, radius, 1);
      state.o.updateMatrix();
      rings.current.setMatrixAt(liveRings, state.o.matrix);
      ringVisual.crest.setX(liveRings, p.crown ? Math.sin(Math.PI * Math.sqrt(t)) * p.strength : 0);
      ringVisual.fade.setX(liveRings, p.crown ? 1 - t * t : 0.75 * (1 - t) * (1 - t));
      rings.current.setColorAt(liveRings++, state.color.copy(state.foam).lerp(state.water, t));
    }
    drops.current.count = liveDrops;
    rings.current.count = liveRings;
    drops.current.instanceMatrix.needsUpdate = rings.current.instanceMatrix.needsUpdate = true;
    if (rings.current.instanceColor) rings.current.instanceColor.needsUpdate = true;
    ringVisual.fade.needsUpdate = ringVisual.crest.needsUpdate = true;
  });
  return (
    <group name="WaterContactPool">
      <instancedMesh
        ref={drops}
        args={[undefined, undefined, MAX_DROPS]}
        frustumCulled={false}
        renderOrder={renderOrder}
        raycast={() => {}}
      >
        <sphereGeometry args={[1, 5, 4]} />
        <meshBasicMaterial color="#dbf8ed" transparent opacity={0.8} depthWrite={false} />
      </instancedMesh>
      <instancedMesh
        ref={rings}
        args={[ringVisual.geometry, ringVisual.material, MAX_RINGS]}
        frustumCulled={false}
        renderOrder={renderOrder}
        raycast={() => {}}
      />
    </group>
  );
}
