/** @jsxImportSource @/game/jsx */
import { MOBILE_TABLET } from "../engine/quality";
import { tabletGlbUrl } from "../vehicles/glb-url";
import { useGLTF } from "@react-three/drei";
import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending,
  DoubleSide,
  Mesh,
  type Group,
  type MeshStandardMaterial,
  type Sprite,
} from "three";
import { sceneLighting } from "../time/lighting";
import { RoadBeams, VehicleLights } from "../traffic/VehicleLights";
import { puff } from "./puff";
import { usePaintable } from "./asset";
import { rental, type JeepTop } from "./places";
import { CabinSteering } from "../assets/cars/CabinSteering";
import { bindCabin, clearCabinGlass } from "../player/cabin-camera";
import { renderedVehicles, renderedVehicleMotion } from "../vehicles/runtime";
import { VEHICLE_DEFINITIONS } from "../vehicles/definitions";
import { EXHAUST_TIPS } from "../vehicles/exhaust-tips";
import { ShiftFlame } from "../vehicles/ShiftFlame";

export const RUBICON_MODELS = ["rubicon", "rubicon-wheel"].map((name) => {
  const url = `/assets/bromo/${name}.glb`;
  return MOBILE_TABLET ? tabletGlbUrl(url) : url;
});

// Paint a private copy of the bodywork without changing the shared GLTF cache.
function useRubicon(url: string, paint?: string) {
  const { scene } = useGLTF(url);
  const { copy, finishes } = useMemo(() => {
    const copy = scene.clone();
    const finishes: MeshStandardMaterial[] = [];
    copy.traverse((child) => {
      if (!(child instanceof Mesh)) return;
      child.castShadow = child.receiveShadow = true;
      const skin = child.material as MeshStandardMaterial;
      if (!paint || skin.name !== "paint") return;
      const finish = skin.clone();
      finish.color.set(paint);
      child.material = finish;
      finishes.push(finish);
    });
    return { copy, finishes };
  }, [scene, paint]);
  useLayoutEffect(() => () => finishes.forEach((m) => m.dispose()), [finishes]);
  return copy;
}

/** The Rubicon's paint and roof follow the choice made at the counter. */
function Body({ color, cabin }: { color?: string | undefined; cabin: boolean }) {
  const { paint, top } = rental(color);
  const body = useRubicon(RUBICON_MODELS[0]!, paint);
  useLayoutEffect(() => (cabin ? clearCabinGlass(body) : undefined), [body, cabin]);
  return (
    <>
      <primitive object={body} dispose={null} />
      {cabin && <CabinSteering model="bromo-jeep" body={body} />}
      {top !== "open" && <Roof top={top} paint={paint} />}
    </>
  );
}
function Roof({ top, paint }: { top: JeepTop; paint: string }) {
  const geometry = usePaintable(`jeep-${top}`, paint);
  return (
    <mesh geometry={geometry} castShadow receiveShadow>
      <meshStandardMaterial vertexColors roughness={0.6} side={DoubleSide} />
    </mesh>
  );
}

/** Halo round both headlamps after dark. */
function Glow() {
  const { x, y, z } = VEHICLE_DEFINITIONS["bromo-jeep"].headlights;
  const root = useRef<Group>(null);
  useFrame(() => {
    if (!root.current) return;
    root.current.visible = sceneLighting.street > 0.01;
    for (const halo of root.current.children)
      (halo as Sprite).material.opacity = 0.85 * sceneLighting.street;
  });
  return (
    <group ref={root} visible={false}>
      {[-x, x].map((side) => (
        <sprite key={side} position={[side, y, z + 0.14]} scale={0.8}>
          <spriteMaterial
            map={puff}
            transparent
            depthWrite={false}
            blending={AdditiveBlending}
            color="#ffe9b0"
          />
        </sprite>
      ))}
    </group>
  );
}

export function Hardtop({
  id,
  color,
  cabin = false,
  lightsEnabled = true,
}: {
  id: string;
  color?: string | undefined;
  cabin?: boolean;
  lightsEnabled?: boolean;
}) {
  const shell = useRef<Group>(null);
  useLayoutEffect(
    () => (cabin && shell.current ? bindCabin(id, shell.current) : undefined),
    [id, cabin],
  );
  const wheels = useRef<Group>(null);
  const tips = EXHAUST_TIPS["bromo-jeep"];
  const { wheels: hubs, wheelRadius } = VEHICLE_DEFINITIONS["bromo-jeep"];
  const wheel = useRubicon(RUBICON_MODELS[1]!);
  const tires = useMemo(() => hubs.map(() => wheel.clone()), [wheel, hubs]);
  useFrame((_, dt) => {
    const p = renderedVehicles.get(id);
    if (!wheels.current || !p) return;
    const motion = renderedVehicleMotion.get(id);
    for (const [i, tire] of wheels.current.children.entries()) {
      tire.position.y = hubs[i]![1] + (motion?.wheelOffsets?.[i] ?? 0);
      if (tire.position.z > 0) tire.rotation.y = -(motion?.steer ?? 0);
      tire.children[0]!.rotation.x += (p.speed * dt) / wheelRadius;
    }
  });
  return (
    <group ref={shell}>
      <Body color={color} cabin={cabin} />
      {lightsEnabled && <RoadBeams kind="bromo-jeep" />}
      <VehicleLights
        kind="bromo-jeep"
        color=""
        glossy={false}
        rideId={id}
        enabled={lightsEnabled}
      />
      {lightsEnabled && <Glow />}
      {tips && <ShiftFlame id={id} tips={tips} />}
      <group ref={wheels}>
        {hubs.map((hub, i) => (
          <group key={i} position={hub}>
            <group rotation-y={hub[0] < 0 ? Math.PI : 0}>
              <primitive object={tires[i]!} dispose={null} />
            </group>
          </group>
        ))}
      </group>
    </group>
  );
}
