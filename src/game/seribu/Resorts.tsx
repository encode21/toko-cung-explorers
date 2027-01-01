/** @jsxImportSource @/game/jsx */
import { LoftFlight } from "../player/StairFlight";
import { STEPS as LOFT_STEPS } from "../home/loft";
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { ConvexHullCollider, CuboidCollider, RigidBody } from "@react-three/rapier";
import { DoubleSide, MeshStandardMaterial, Vector3, type Group } from "three";
import { LOW_QUALITY } from "../engine/quality";
import { HearthFire } from "./HearthFire";
import { HEARTH_Z } from "./seats";
import { SUITE_POOL } from "./model";
import { streetLevel } from "../time/lighting";
import { TimedEmission } from "../time/TimedFixtures";
import { resortModel, type ResortKind } from "./resort-model";

const timber = new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: 0.83 });
// Warm indirect light for the two floors without a dynamic light per fixture.
// Keep the outside walls and thatch in moonlight, even on low-power phones.
const suiteTimber = timber.clone();
// The hearth, logs, stone and seats share the same flicker.
const fireStrength = { value: 1 };
suiteTimber.onBeforeCompile = (shader) => {
  shader.uniforms["suiteNight"] = streetLevel;
  shader.uniforms["fireStrength"] = fireStrength;
  shader.vertexShader =
    "varying vec3 vRoom;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nvRoom = position;",
    );
  shader.fragmentShader =
    "uniform float suiteNight, fireStrength;\nvarying vec3 vRoom;\n" +
    shader.fragmentShader.replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>
    float room = (1. - smoothstep(9.7, 9.92, abs(vRoom.x)))
               * (1. - smoothstep(8.62, 8.81, abs(vRoom.z - 0.885)))
               * (1. - smoothstep(8.1, 10.5, vRoom.y));
    vec3 toFire = vRoom - vec3(${SUITE_POOL.x}, 1.0, ${HEARTH_Z});
    float d2 = dot(toFire, toFire);
    float fire = fireStrength / (1.0 + 2.5 * d2);
    totalEmissiveRadiance += diffuseColor.rgb * (vec3(.57,.37,.19) * room * suiteNight
                            + vec3(1.9,.48,.056) * fire * (.55 + suiteNight));
    // Heat the charcoal and the cut ends of the logs, independently of the street lamps.
    totalEmissiveRadiance += vec3(1.8,.24,.012) * fireStrength
        * (1. - smoothstep(.01,.25,d2)) * step(.63,vRoom.y);`,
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
  const detail = useRef<Group>(null);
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
        <group ref={detail}>
          <mesh geometry={model.details} material={material} castShadow receiveShadow />
          {kind === "deluxe" && <HearthFire fireStrength={fireStrength} />}
        </group>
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
      {model.ramp && <LoftFlight ramp={model.ramp} count={LOFT_STEPS} />}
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
