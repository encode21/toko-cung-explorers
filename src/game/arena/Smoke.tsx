/** @jsxImportSource @/game/jsx */
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BackSide,
  type InstancedMesh,
  LinearFilter,
  Matrix4,
  type Mesh,
  type MeshBasicMaterial,
  Quaternion,
  Vector3,
} from "three";
import { smoke as rules } from "../../../relay/arena-world.mjs";
import { PUFF, smoke as puff } from "./Shots";
import type { Match } from "./store";

const matrix = new Matrix4(),
  at = new Vector3(),
  scale = new Vector3(),
  turn = new Quaternion(),
  Z = new Vector3(0, 0, 1);
const COUNT = 34;

/** A thick cloud. It grows, hangs and thins at the same pace as the sight rule in the relay. */
export function Smoke({ c }: { c: NonNullable<Match["smokes"]>[number] }) {
  const mesh = useRef<InstancedMesh>(null),
    veil = useRef<Mesh>(null),
    skin = useRef<MeshBasicMaterial>(null),
    mist = useRef<MeshBasicMaterial>(null);
  const age = useRef(rules.last - c.ttl);
  const balls = useMemo(
    () =>
      // An even spread through a dome, denser towards the middle.
      Array.from({ length: COUNT }, (_, i) => {
        const a = i * 2.4,
          up = ((i * 7) % COUNT) / COUNT,
          r = Math.sqrt((i + 0.5) / COUNT) * 0.72 * Math.sqrt(1 - up * up * 0.8);
        return { x: Math.sin(a) * r, y: up * 0.8, z: Math.cos(a) * r, spin: a };
      }),
    [],
  );
  useFrame(({ camera }, dt) => {
    // Follow the relay's clock, but smoothly.
    // A paused match holds its smoke too.
    const real = rules.last - c.ttl;
    age.current = Math.min(Math.max(age.current + dt, real), real + 0.2);
    const t = age.current;
    const grown = 1 - (1 - Math.min(1, t / rules.grow)) ** 2;
    const thin = Math.min(1, Math.max(0, (rules.last - t) / 1.5));
    const size = rules.radius * grown;
    balls.forEach((b, i) => {
      const drift = Math.sin(t * 0.5 + b.spin) * 0.16;
      at.set(c.x + b.x * size + drift, c.y + 0.35 + b.y * size, c.z + b.z * size - drift);
      turn.setFromAxisAngle(Z, b.spin + t * 0.09).premultiply(camera.quaternion);
      matrix.compose(at, turn, scale.setScalar(size * (1.02 + 0.12 * Math.sin(b.spin * 3))));
      mesh.current!.setMatrixAt(i, matrix);
    });
    mesh.current!.instanceMatrix.needsUpdate = true;
    skin.current!.opacity = 0.9 * thin;
    // Inside, everything beyond the gun is grey.
    const depth = at.set(c.x, c.y + 1.1, c.z).distanceTo(camera.position) / Math.max(0.1, size);
    const inside = Math.min(1, Math.max(0, (1 - depth) * 4)) * thin;
    veil.current!.visible = inside > 0.01;
    veil.current!.position.copy(camera.position);
    mist.current!.opacity = inside;
  });
  return (
    <>
      <instancedMesh ref={mesh} args={[undefined, undefined, COUNT]} frustumCulled={false}>
        <planeGeometry />
        <meshBasicMaterial ref={skin} color="#b9bec2" transparent depthWrite={false}>
          <dataTexture
            attach="map"
            args={[puff, PUFF, PUFF]}
            magFilter={LinearFilter}
            needsUpdate
          />
        </meshBasicMaterial>
      </instancedMesh>
      <mesh ref={veil} visible={false} renderOrder={4}>
        <sphereGeometry args={[1.5, 16, 10]} />
        <meshBasicMaterial
          ref={mist}
          color="#adb3b7"
          side={BackSide}
          transparent
          depthWrite={false}
        />
      </mesh>
    </>
  );
}
