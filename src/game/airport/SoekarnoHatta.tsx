/** @jsxImportSource @/game/jsx */
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, CylinderCollider, RigidBody } from "@react-three/rapier";
import { useMemo } from "react";
import { Mesh, MeshStandardMaterial } from "three";
import { LOW_QUALITY } from "../engine/quality";
import { sceneLighting } from "../time/lighting";
import { CGK } from "./model";

export function SoekarnoHatta() {
  const { scene, materials } = useGLTF(
    LOW_QUALITY ? "/assets/airport/cgk-low.glb" : "/assets/airport/cgk.glb",
  );
  const terminal = useMemo(() => {
    const root = scene.clone();
    root.traverse((o) => {
      if (o instanceof Mesh) o.castShadow = o.receiveShadow = true;
    });
    return root;
  }, [scene]);
  useFrame(() => {
    const glass = materials["Glass"];
    if (glass instanceof MeshStandardMaterial) {
      glass.emissive.set("#ffd49b");
      glass.emissiveIntensity = 0.52 * sceneLighting.street;
    }
  });
  return (
    <group position={[CGK.x, 0, CGK.z]} rotation-y={-Math.PI / 2}>
      <primitive object={terminal} />
      <RigidBody type="fixed" colliders={false}>
        <CylinderCollider position={[149, 2, -22]} args={[2, 10]} />
        <CylinderCollider position={[149, 22, -22]} args={[18, 5.8]} />
        <CuboidCollider position={[320, 10, 35]} args={[65, 10, 45]} />
        <CuboidCollider position={[0, 7.36, -18]} args={[6, 0.21, 20]} />
        {[-1, 1].map((s) => (
          <group key={s}>
            <CuboidCollider position={[s * 18, 6.8, -18.4]} args={[12.3, 6.8, 19.8]} />
            <CuboidCollider position={[s * 57.25, 4, -22]} args={[51.25, 4, 7]} />
            <CuboidCollider position={[s * 3.35, 0.55, -9]} args={[2.07, 0.55, 0.64]} />
            <CuboidCollider position={[s * 4.4, 3.65, -26.5]} args={[1.6, 3.65, 11.5]} />
            <CuboidCollider position={[s * 56, 5, -19.5]} args={[21, 5, 15.9]} />
            <CuboidCollider position={[s * 105, 5.6, -17]} args={[21.5, 5.6, 19.4]} />
            {[34, 57, 81, 105].map((a) => (
              <CuboidCollider key={a} position={[s * a, 0.48, 7.9]} args={[5.3, 0.48, 1.95]} />
            ))}
            {[12, 16, 20, 24, 28].map((a) => (
              <CuboidCollider key={a} position={[s * a, 2.55, 4.5]} args={[0.4, 2.55, 0.71]} />
            ))}
          </group>
        ))}
      </RigidBody>
    </group>
  );
}
