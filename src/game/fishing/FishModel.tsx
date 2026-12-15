/** @jsxImportSource @/game/jsx */
import { Suspense, useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Group } from "three";
import { fishAssetId, fishLook } from "./fish-look";

function BlenderFish({ id, sizeCm }: { id: string; sizeCm: number }) {
  const { scene } = useGLTF(`/assets/fish/${id}.glb`);
  const { model, pivot } = useMemo(() => {
    const model = scene.clone();
    // Meshopt recenters each mesh. Preserve that transform beneath the anatomical joint.
    const pivot = new Group();
    pivot.position.x = -0.5;
    model.add(pivot);
    pivot.attach(model.getObjectByName("Caudal_" + id)!);
    model.position.x = fishLook(id).tailLen * 0.44;
    return { model, pivot };
  }, [scene, id]);
  useFrame(({ clock }) => {
    const beat = Math.sin(clock.elapsedTime * 8);
    pivot.rotation.y = beat * 0.32;
    model.rotation.y = -beat * 0.045;
  });
  return (
    <group scale={0.53 + Math.min(sizeCm, 130) * 0.006} dispose={null}>
      <primitive object={model} />
    </group>
  );
}

export function FishModel({ fishId, sizeCm }: { fishId: string; sizeCm: number }) {
  return (
    <Suspense fallback={null}>
      <BlenderFish id={fishAssetId(fishId)} sizeCm={sizeCm} />
    </Suspense>
  );
}
