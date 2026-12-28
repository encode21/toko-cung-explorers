/** @jsxImportSource @/game/jsx */
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { ConvexHullCollider, CuboidCollider, RigidBody } from "@react-three/rapier";
import { DoubleSide, MeshStandardMaterial, Vector3, type Mesh } from "three";
import { LOW_QUALITY } from "../engine/quality";
import { SUITE_POOL } from "./model";
import { streetLevel } from "../time/lighting";
import { TimedEmission } from "../time/TimedFixtures";
import { resortModel, type ResortKind } from "./resort-model";

const timber = new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: 0.83 });
// Warm indirect light for the two floors without a dynamic light per fixture.
// Keep the outside walls and thatch in moonlight, even on low-power phones.
const suiteTimber = timber.clone();
suiteTimber.onBeforeCompile = (shader) => {
  shader.uniforms["suiteNight"] = streetLevel;
  shader.vertexShader =
    "varying vec3 vRoom;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nvRoom = position;",
    );
  shader.fragmentShader =
    "uniform float suiteNight;\nvarying vec3 vRoom;\n" +
    shader.fragmentShader.replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>
    float room = (1. - smoothstep(9.7, 9.92, abs(vRoom.x)))
               * (1. - smoothstep(8.62, 8.81, abs(vRoom.z - 0.885)))
               * (1. - smoothstep(8.1, 10.5, vRoom.y));
    vec3 toFire = vRoom - vec3(${SUITE_POOL.x}, 1.0, ${SUITE_POOL.start + 0.56});
    float fire = 1.0 / (1.0 + 2.5 * dot(toFire, toFire));
    totalEmissiveRadiance += diffuseColor.rgb * (vec3(.57,.37,.19) * room * suiteNight
                            + vec3(1.6,.45,.065) * fire * (.28 + suiteNight));`,
    );
};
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
  const material = kind === "deluxe" ? suiteTimber : timber;
  useFrame(({ camera }) => {
    const mesh = detail.current;
    if (!mesh) return;
    mesh.visible =
      mesh.getWorldPosition(position).distanceToSquared(camera.position) < detailRange ** 2;
  });
  return (
    <group name={`Seribu-${kind}`}>
      <group dispose={null}>
        <mesh geometry={model.shell} material={material} castShadow receiveShadow />
        <mesh ref={detail} geometry={model.details} material={material} castShadow receiveShadow />
        {model.window && <mesh geometry={model.window} material={glass} />}
      </group>
      <mesh geometry={model.lights}>
        <TimedEmission circuit={kind === "deluxe" ? "street" : "store"} />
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
