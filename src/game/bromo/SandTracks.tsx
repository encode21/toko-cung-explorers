/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as T from "three";
import { useOwnedInstancedMesh } from "../engine/use-owned-instanced-mesh";
import { useMobility } from "../mobility/store";
import { VEHICLE_DEFINITIONS } from "../vehicles/definitions";
import { ownVehicle, renderedVehicles } from "../vehicles/runtime";
import { reducedMotion } from "../vehicles/visual";
import { canExploreBromo, onSand, terrain } from "./model";
import { bump } from "./track";
import { sandMoisture } from "./sand-material";
import { createTireTracks, touchingSand, TRACK_LIFETIME } from "./tire-tracks";

// Multiply the actual ground beneath the tyres. The pressed tread darkens it while
// displaced grains form a narrow raised light edge, including in shade and at night.
const vertex = `
  attribute vec4 imprint;
  uniform float now;
  varying vec3 rut;
  void main(){
    vec4 view = modelViewMatrix * vec4(position, 1.);
    float fade = 1.-smoothstep(12., ${TRACK_LIFETIME.toFixed(1)}, now-imprint.z);
    rut = vec3(imprint.xy, imprint.w * fade * (1.-smoothstep(42.,85.,length(view.xyz))));
    gl_Position = projectionMatrix * view;
  }`;
const fragment = `
  uniform float wet;
  varying vec3 rut;
  void main(){
    float x = rut.x, y = rut.y;
    float edge = abs(x + .035*sin(18.*y) + .025*sin(47.*y+x));
    float lane = 1.-smoothstep(.82,1.12,edge);
    // Staggered shoulder blocks and central chevrons, filtered before they shimmer.
    float v = y*5.2 - abs(x)*.54 + step(.48,abs(x))*.35 + step(0.,x)*.13;
    float detail = 1.-smoothstep(.18,.66,fwidth(y)*5.2);
    float block = 1.-smoothstep(.25,.37,abs(fract(v)-.5));
    float groove = smoothstep(.025,.105,abs(abs(x)-.48));
    float lug = mix(.54,block*groove,detail);
    float bank = 1.-smoothstep(.02,.27,abs(edge-1.18));
    float shadow = lane * (.12 + .22*lug + .12*wet) + .06*(1.-smoothstep(.02,.16,abs(edge-.96)));
    gl_FragColor = vec4(vec3(1.,.92,.78) * bank * (.105+.045*wet), shadow) * rut.z;
  }`;

export function SandTracks() {
  const tracks = useMemo(() => createTireTracks(), []);
  const uniforms = useMemo(() => ({ now: { value: 0 }, wet: sandMoisture }), []);
  useEffect(() => () => tracks.geometry.dispose(), [tracks]);
  useFrame(({ clock, camera }) => {
    const time = clock.elapsedTime;
    uniforms.now.value = time;
    for (const car of useMobility.getState().vehicles ?? []) {
      if (!car.occupants.length || !canExploreBromo(car)) continue;
      const p = renderedVehicles.get(car.id);
      if (p && Math.hypot(p.x - camera.position.x, p.z - camera.position.z) < 65)
        tracks.follow(car, p, time);
    }
    tracks.finish(time);
  });
  return (
    <>
      <mesh
        name="BromoTireTracks"
        geometry={tracks.geometry}
        renderOrder={2}
        frustumCulled={false}
        userData={{ ignoreCameraCollision: true }}
      >
        <shaderMaterial
          uniforms={uniforms}
          vertexShader={vertex}
          fragmentShader={fragment}
          transparent
          depthWrite={false}
          side={T.DoubleSide}
          forceSinglePass
          blending={T.CustomBlending}
          blendSrc={T.DstColorFactor}
          blendDst={T.OneMinusSrcAlphaFactor}
          blendSrcAlpha={T.ZeroFactor}
          blendDstAlpha={T.OneFactor}
        />
      </mesh>
      <MudSpray />
    </>
  );
}

const drops = 96;

/** A short fan of wet sand from the trailing pair. Once airborne the clumps stay
 * in world space, even when the jeep turns or comes to a stop. */
function MudSpray() {
  const [mesh, attach] = useOwnedInstancedMesh();
  const state = useMemo(
    () => ({
      cursor: 0,
      carry: 0,
      particle: new T.Object3D(),
      pool: Array.from({ length: drops }, () => ({
        p: new T.Vector3(),
        v: new T.Vector3(),
        size: 0,
      })),
    }),
    [],
  );
  useFrame((_, delta) => {
    const batch = mesh.current;
    if (!batch) return;
    batch.visible = false;
    const wet = sandMoisture.value;
    const { pool, particle } = state;
    if (wet < 0.15 || reducedMotion()) {
      if (batch.count) for (const d of pool) d.size = 0;
      batch.count = 0;
      return;
    }
    const dt = Math.min(delta, 0.08);
    const car = ownVehicle();
    const p = car && canExploreBromo(car) && renderedVehicles.get(car.id);
    if (p && Math.abs(p.speed) > 1 && touchingSand(p)) {
      const s = Math.sin(p.yaw),
        c = Math.cos(p.yaw);
      const force = Math.min(1, Math.abs(p.speed) / 14);
      state.carry += wet * (16 + force * 73) * dt;
      while (state.carry >= 1) {
        state.carry--;
        for (const [side, , axle] of VEHICLE_DEFINITIONS[car.model].wheels) {
          if (axle * p.speed > 0) continue;
          const x = p.x + side * c + axle * s,
            z = p.z - side * s + axle * c;
          if (!onSand(x, z)) continue;
          const d = pool[state.cursor++ % drops]!;
          const lateral = Math.sign(side) * (0.4 + Math.random() * 3.2) * force;
          const along = p.speed * (0.12 + Math.random() * 0.46);
          d.p.set(x, terrain(x, z) + bump(x, z) + 0.12, z);
          d.v.set(
            lateral * c + along * s,
            (0.6 + Math.random() * 3.1) * force,
            along * c - lateral * s,
          );
          d.size = (0.015 + Math.random() ** 2 * 0.055) * (0.6 + force * 0.4);
        }
      }
    }
    let count = 0;
    for (const d of pool) {
      if (!d.size) continue;
      d.v.y -= 12 * dt;
      d.p.addScaledVector(d.v, dt);
      if (d.p.y < terrain(d.p.x, d.p.z) + bump(d.p.x, d.p.z) || delta > 0.5) {
        d.size = 0;
        continue;
      }
      particle.position.copy(d.p);
      particle.scale.set(d.size, d.size * 1.55, d.size);
      particle.rotation.set(d.v.z * 0.2, 0, -d.v.x * 0.2);
      particle.updateMatrix();
      batch.setMatrixAt(count++, particle.matrix);
    }
    batch.count = count;
    batch.visible = count > 0;
    if (count) batch.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh
      ref={attach}
      name="BromoMudSpray"
      args={[undefined, undefined, drops]}
      frustumCulled={false}
      userData={{ ignoreCameraCollision: true }}
    >
      <icosahedronGeometry args={[1, 0]} />
      <meshStandardMaterial color="#68513e" roughness={0.43} />
    </instancedMesh>
  );
}
