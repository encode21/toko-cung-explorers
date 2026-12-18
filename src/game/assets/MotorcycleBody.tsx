/** @jsxImportSource @/game/jsx */
import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { Mesh, type MeshStandardMaterial, type Object3D } from "three";
import { LOW_QUALITY } from "../engine/quality";
import type { AnimateCar } from "./cars/GlbCar";
import type { VehiclePart } from "./vehicles";
import type { MotorcycleModel } from "../vehicles/motorcycles";
import { VehiclePaint } from "./StyledBatch";

// Each vehicle needs independent pivots. The GLB cache still owns the meshes' resources.
function BikeWheel({
  source,
  wheel,
  animate,
}: {
  source: Object3D;
  wheel: number;
  animate?: AnimateCar | undefined;
}) {
  const hub = useMemo(() => {
    const copy = source.clone();
    copy.traverse((part) => {
      if (part instanceof Mesh) part.castShadow = part.receiveShadow = true;
    });
    return copy;
  }, [source]);
  const joint = useMemo<VehiclePart>(
    () => ({
      wheel,
      p: source.position.toArray(),
      s: [1, 1, 1],
      color: "",
    }),
    [source, wheel],
  );
  useFrame(() => {
    animate?.(joint, hub);
  });
  return <primitive object={hub} dispose={null} />;
}

export function MotorcycleBody({
  model,
  color,
  glossy = false,
  lights,
  animate,
}: {
  animate?: AnimateCar | undefined;
  model: MotorcycleModel | "viar";
  color: string;
  glossy?: boolean;
  lights?: { front: MeshStandardMaterial; rear: MeshStandardMaterial };
}) {
  const file = model === "cung-eclipse" ? (LOW_QUALITY ? "ducati-v4r-lite" : "ducati-v4r") : model;
  const { scene } = useGLTF(`/assets/vehicles/motorcycles/${file}.glb`, false);

  return (
    <group name={`body-${model}`} dispose={null}>
      {scene.children.map((part) => {
        if (part.name === "RearWheel" || part.name === "FrontWheel")
          return (
            <BikeWheel
              key={part.uuid}
              source={part}
              wheel={part.name === "FrontWheel" ? 1 : 0}
              animate={animate}
            />
          );
        if (!(part instanceof Mesh)) return null;
        const source = part.material as MeshStandardMaterial;
        const material =
          lights && source.name === "Headlight"
            ? lights.front
            : lights && source.name === "TailLight"
              ? lights.rear
              : source;
        return (
          <mesh
            key={part.uuid}
            geometry={part.geometry}
            material={material}
            position={part.position}
            quaternion={part.quaternion}
            scale={part.scale}
            castShadow
            receiveShadow
          >
            {source.name.startsWith("Paint.") && (
              <VehiclePaint color={color} glossy={glossy} solid={model === "cung-eclipse"} />
            )}
          </mesh>
        );
      })}
    </group>
  );
}
