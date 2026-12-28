/** @jsxImportSource @/game/jsx */
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { ConvexHullCollider, CuboidCollider, RigidBody } from "@react-three/rapier";
import { DoubleSide, MeshStandardMaterial, Vector3, type Mesh } from "three";
import { LOW_QUALITY } from "../engine/quality";
import { TimedEmission } from "../time/TimedFixtures";
import { resortModel, type ResortKind } from "./resort-model";

const timber = new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: 0.83 });
const glass = new MeshStandardMaterial({
  vertexColors: true,
  side: DoubleSide,
  roughness: 0.24,
  transparent: true,
  opacity: 0.25,
  depthWrite: false,
});
const position = new Vector3();
const detailRange = LOW_QUALITY ? 36 : 61;

// The island supplies the deck / sand collider at local y=0, including the approach.
function Resort({ kind }: { kind: ResortKind }) {
  const model = resortModel(kind);
  const detail = useRef<Mesh>(null);
  useFrame(({ camera }) => {
    const mesh = detail.current;
    if (!mesh) return;
    mesh.visible =
      mesh.getWorldPosition(position).distanceToSquared(camera.position) < detailRange ** 2;
  });
  return (
    <group name={`Seribu-${kind}`}>
      <group dispose={null}>
        <mesh geometry={model.shell} material={timber} castShadow receiveShadow />
        <mesh ref={detail} geometry={model.details} material={timber} castShadow receiveShadow />
        {model.window && <mesh geometry={model.window} material={glass} />}
      </group>
      <mesh geometry={model.lights}>
        <TimedEmission circuit="store" />
      </mesh>
      <RigidBody type="fixed" colliders={false}>
        {model.blocks.map((block, i) => (
          <CuboidCollider key={i} {...block} />
        ))}
      </RigidBody>
      {/* The same surface-normal stair support as the crater steps works for rotated villas. */}
      {model.ramp && (
        <RigidBody type="fixed" colliders={false} userData={{ seribuStairs: true }}>
          <ConvexHullCollider args={[model.ramp]} friction={0.95} />
          {model.landing && <CuboidCollider {...model.landing} />}
        </RigidBody>
      )}
    </group>
  );
}

export function Villa({ deluxe }: { deluxe: boolean }) {
  return <Resort kind={deluxe ? "deluxe" : "villa"} />;
}

export function BeachBar() {
  return <Resort kind="bar" />;
}

export function Lobby() {
  return <Resort kind="lobby" />;
}
