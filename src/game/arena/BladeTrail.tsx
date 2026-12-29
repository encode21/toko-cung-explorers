/** @jsxImportSource @/game/jsx */
import { useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, DoubleSide, Vector3, type Group, type Mesh } from "three";

// Sample the blade after the avatar has placed the hilt in the palm.
const samples = 20;
const lifetime = 0.19;
const indices = new Uint16Array(
  Array.from({ length: samples - 1 }, (_, i) => {
    const j = i * 2;
    return [j, j + 1, j + 2, j + 2, j + 1, j + 3];
  }).flat(),
);

export function BladeTrail({
  weapon,
  color,
  active,
  dagger,
}: {
  weapon: RefObject<Group | null>;
  color: string;
  active: boolean;
  dagger: boolean;
}) {
  const mesh = useRef<Mesh>(null);
  const history = useMemo(
    () =>
      Array.from({ length: samples }, () => ({
        tip: new Vector3(),
        inner: new Vector3(),
        age: 1,
      })),
    [],
  );
  const positions = useMemo(() => new Float32Array(samples * 6), []);
  const edge = useMemo(() => new Vector3(), []);
  const colors = useMemo(() => new Float32Array(samples * 8).fill(1), []);
  useFrame((_, dt) => {
    const blade = weapon.current,
      strip = mesh.current!;
    strip.visible = false;
    if (!blade || (!active && history[0]!.age > lifetime)) return;
    for (const sample of history) sample.age += dt;
    if (active) {
      const latest = history.pop()!;
      blade.localToWorld(latest.tip.set(dagger ? -0.117 : 0, dagger ? 0.85 : 1.76, 0));
      blade.localToWorld(latest.inner.set(0, dagger ? 0.28 : 0.53, 0));
      latest.age = 0;
      history.unshift(latest);
    }
    let count = 0;
    for (const { inner, tip, age } of history) {
      if (age > lifetime) break;
      const fade = 1 - age / lifetime;
      edge.lerpVectors(tip, inner, 0.68 * fade).toArray(positions, count * 6);
      tip.toArray(positions, count * 6 + 3);
      colors[count * 8 + 3] = 0;
      colors[count * 8 + 7] = fade;
      count++;
    }
    if (count < 2) return;
    strip.visible = true;
    strip.geometry.setDrawRange(0, (count - 1) * 6);
    strip.geometry.getAttribute("position").needsUpdate = true;
    strip.geometry.getAttribute("color").needsUpdate = true;
  });
  return (
    <mesh ref={mesh} frustumCulled={false} matrixWorldAutoUpdate={false}>
      <bufferGeometry>
        <bufferAttribute attach="index" args={[indices, 1]} />
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[colors, 4]} />
      </bufferGeometry>
      <meshBasicMaterial
        color={color}
        vertexColors
        transparent
        toneMapped={false}
        blending={AdditiveBlending}
        side={DoubleSide}
        depthWrite={false}
        forceSinglePass
      />
    </mesh>
  );
}
