/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { DoubleSide, type Group } from "three";
import { homeItem } from "./design";
import { PlantMesh, type PlantModel } from "./plant-geometry";

const wings: Record<string, string> = {
  kupubiru: "#83eaff",
  kupuungu: "#d5a3ff",
  kupupink: "#ffa3db",
  kupukuning: "#ffe75c",
};

function Butterfly({ color, offset }: { color: string; offset: number }) {
  const body = useRef<Group>(null);
  useFrame(({ clock }) => {
    const g = body.current;
    if (!g) return;
    const t = clock.elapsedTime * 1.27 + offset;
    g.position.set(0.368 * Math.cos(t), 0.825 + 0.069 * Math.sin(2.4 * t), 0.285 * Math.sin(t));
    g.rotation.y = -t;
    g.children.forEach((wing, i) => {
      wing.rotation.z = (i === 0 ? -1 : 1) * (0.63 + 0.49 * Math.sin(t * 14));
    });
  });
  return (
    <group ref={body} position={[0.368 * Math.cos(offset), 0.838, 0]}>
      {[-1, 1].map((s) => (
        <group key={s} rotation-z={s * 0.61}>
          <mesh position={[s * 0.065, 0, 0]} scale={[0.071, 0.013, 0.058]}>
            <icosahedronGeometry args={[1, 0]} />
            <meshStandardMaterial color={color} />
          </mesh>
          <mesh position={[s * 0.044, 0, -0.05]} scale={[0.044, 0.011, 0.038]}>
            <icosahedronGeometry args={[1, 0]} />
            <meshStandardMaterial color={color} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export function Plant({ itemId, model }: { itemId: string; model: PlantModel }) {
  const color = wings[itemId];
  const geometry = useMemo(() => {
    const item = homeItem(itemId)!;
    const [w, d, h] = item.size! as [number, number, number];
    const mesh = new PlantMesh();
    model(mesh);
    return mesh.finish([w, d, color ? h * 0.68 : h], item.mount === "wall");
  }, [itemId, model, color]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <>
      <mesh geometry={geometry} receiveShadow castShadow>
        <meshStandardMaterial flatShading vertexColors side={DoubleSide} roughness={0.86} />
      </mesh>
      {color && (
        <>
          <Butterfly color={color} offset={0} />
          <Butterfly color={color} offset={Math.PI} />
        </>
      )}
    </>
  );
}
