/** @jsxImportSource @/game/jsx */
import { useGLTF } from "@react-three/drei";
import { Mesh, type MeshStandardMaterial } from "three";
import type { MotorcycleModel } from "../vehicles/motorcycles";
import { VehiclePaint } from "./StyledBatch";

/** Each Blender shell has one mesh per finish, plus independent front and rear lenses. */
export function MotorcycleBody({
  model,
  color,
  glossy = false,
  lights,
}: {
  model: MotorcycleModel | "viar";
  color: string;
  glossy?: boolean;
  lights?: { front: MeshStandardMaterial; rear: MeshStandardMaterial };
}) {
  const { scene } = useGLTF(`/assets/vehicles/motorcycles/${model}.glb`);

  return (
    <group name={`body-${model}`} dispose={null}>
      {scene.children.map((part) => {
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
            {source.name.startsWith("Paint.") && <VehiclePaint color={color} glossy={glossy} />}
          </mesh>
        );
      })}
    </group>
  );
}
