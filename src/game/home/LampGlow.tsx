/** @jsxImportSource @/game/jsx */
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending,
  CylinderGeometry,
  DataTexture,
  Float32BufferAttribute,
  LinearFilter,
  SRGBColorSpace,
  type Mesh,
  type MeshBasicMaterial,
} from "three";
import { StyledGeometry } from "@/game/assets/StyledBatch";
import type { Beam, Fixture } from "./lamp-details";

// Shared fading cone and radial halo, no shadow maps or fullscreen bloom.
function beamShape() {
  const shape = new CylinderGeometry(0.055, 1, 1, 16, 8, true);
  const uv = shape.getAttribute("uv");
  const colors = [];
  for (let i = 0; i < uv.count; i++) colors.push(1, 1, 1, uv.getY(i) ** 1.18);
  shape.setAttribute("color", new Float32BufferAttribute(colors, 4));
  return shape.translate(0, -0.5, 0).rotateX(-Math.PI / 2);
}
function haloMap() {
  const data = new Uint8Array(64 * 64 * 4);
  for (let i = 0; i < 4096; i++) {
    const radius = Math.hypot((i % 64) - 31.5, Math.floor(i / 64) - 31.5) / 32;
    data.set([255, 255, 255, 255 * Math.max(0, 1 - radius) ** 2], 4 * i);
  }
  const map = new DataTexture(data, 64, 64);
  map.magFilter = map.minFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}
const halo = haloMap(),
  cone = beamShape();

// Static white spotlights use the same fading geometry without an animation loop.
export function DisplayBeams({ light }: { light: Fixture }) {
  return (
    <>
      {light.glass.map(({ p: [x, y, z] }, index) => {
        const wide = Math.abs(z) > 2;
        const length = Math.hypot(x, z) * 0.8;
        const radius = wide ? 0.55 : length * 0.22;
        return (
          <mesh
            key={index}
            name="DisplayBeam"
            geometry={cone}
            position={[x, y, z]}
            rotation={[wide ? -0.64 : -0.32, Math.atan2(-x, -z), 0, "YXZ"]}
            scale={[radius, radius, length]}
          >
            <meshBasicMaterial
              color={light.tint}
              vertexColors
              transparent
              opacity={0.23}
              blending={AdditiveBlending}
              toneMapped={false}
              depthWrite={false}
            />
          </mesh>
        );
      })}
    </>
  );
}

function StageBeam({ beam: b }: { beam: Beam }) {
  const ray = useRef<Mesh>(null);
  const color = useRef<MeshBasicMaterial>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (ray.current)
      ray.current.rotation.set(
        b.pitch + Math.sin(t * 0.73 + b.hue) * 0.065,
        b.yaw + Math.sin(t * 0.92 + b.hue * 5) * 0.21,
        0,
        "YXZ",
      );
    color.current?.color.setHSL((b.hue + t * 0.048) % 1, 0.99, 0.6, SRGBColorSpace);
  });
  return (
    <mesh
      name="HomeStageBeam"
      ref={ray}
      position={b.start}
      geometry={cone}
      scale={[b.radius, b.radius, b.length]}
    >
      <meshBasicMaterial
        ref={color}
        vertexColors
        transparent
        opacity={b.radius < 0.1 ? 0.96 : 0.54}
        toneMapped={false}
        depthWrite={false}
      />
    </mesh>
  );
}

function AnimatedGlass({ fixture }: { fixture: Fixture }) {
  const { motion, flame } = fixture.effects;
  const mesh = useRef<Mesh>(null);
  const mat = useRef<MeshBasicMaterial>(null);
  useFrame(({ clock }) => {
    if (!motion || !mesh.current || !mat.current) return;
    const t = clock.elapsedTime;
    if (motion === "disco") mesh.current.rotation.y = t * 1.08;
    if (motion === "prism" || motion === "disco")
      mat.current.color.setHSL((t * 0.09 + 0.47) % 1, 0.87, 0.74);
    if (motion === "fire") {
      mesh.current.scale.y = 1 + 0.06 * Math.sin(12 * t) + 0.04 * Math.sin(19 * t);
      mat.current.color.setRGB(1, 0.83 + 0.15 * Math.sin(t * 11), 0.72);
    }
  });
  return (
    <mesh ref={mesh} position-y={flame ?? 0}>
      <StyledGeometry items={fixture.glass} />
      <meshBasicMaterial ref={mat} vertexColors toneMapped={false} />
    </mesh>
  );
}

// One batch of small halos for a whole tree or bank of spots.
function BulbHalos({ fixture, size }: { fixture: Fixture; size: number }) {
  const points = useMemo(
    () => new Float32Array(fixture.glass.flatMap((part) => part.p)),
    [fixture],
  );
  return (
    <points>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[points, 3]} />
      </bufferGeometry>
      <pointsMaterial
        map={halo}
        color={fixture.tint}
        size={size}
        transparent
        opacity={0.54}
        blending={AdditiveBlending}
        depthWrite={false}
        toneMapped={false}
      />
    </points>
  );
}

export function LampGlow({ fixture }: { fixture: Fixture }) {
  const { source, tint, effects } = fixture;
  const size = effects.power && effects.power < 3 ? 0.57 : 1.15;
  return (
    <group name="HomeLampGlow">
      <AnimatedGlass fixture={fixture} />
      {effects.bulbGlow ? (
        <BulbHalos fixture={fixture} size={effects.bulbGlow} />
      ) : (
        <sprite position={source} scale={[size, size, 1]}>
          <spriteMaterial
            map={halo}
            color={tint}
            transparent
            opacity={0.64}
            blending={AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </sprite>
      )}
      {effects.beams?.map((beam, i) => (
        <StageBeam key={i} beam={beam} />
      ))}
    </group>
  );
}
