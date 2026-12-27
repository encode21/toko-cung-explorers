/** @jsxImportSource @/game/jsx */
import { Suspense, useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Group, type Mesh } from "three";
import { fishAssetId, fishLook, MORPH_FISH } from "./fish-look";

const fishScale = (sizeCm: number) => 0.53 + Math.min(sizeCm, 130) * 0.006;

type ModelProps = { id: string; scale: number; animated: boolean };

function MorphFish({ id, scale, animated }: ModelProps) {
  const { scene } = useGLTF(`/assets/fish/${id}.glb`);
  const { model, skins } = useMemo(() => {
    const model = scene.clone();
    const skins: Mesh[] = [];
    model.traverse((part) => {
      if ((part as Mesh).morphTargetInfluences) skins.push(part as Mesh);
    });
    return { model, skins };
  }, [scene]);
  useFrame(({ clock }) => {
    if (!animated) return;
    const beat = Math.sin(clock.elapsedTime * 8);
    for (const skin of skins) skin.morphTargetInfluences![0] = beat;
    model.rotation.y = -beat * 0.045;
  });
  return (
    <group scale={scale} dispose={null}>
      <primitive object={model} />
    </group>
  );
}

function BlenderFish({ id, scale, animated }: ModelProps) {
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
    if (!animated) return;
    const beat = Math.sin(clock.elapsedTime * 8);
    pivot.rotation.y = beat * 0.32;
    model.rotation.y = -beat * 0.045;
  });
  return (
    <group scale={scale} dispose={null}>
      <primitive object={model} />
    </group>
  );
}

export function FishModel({
  fishId,
  sizeCm,
  scale = fishScale(sizeCm),
  animated = true,
}: {
  fishId: string;
  sizeCm: number;
  scale?: number;
  animated?: boolean;
}) {
  const id = fishAssetId(fishId);
  const Model = MORPH_FISH.includes(id) ? MorphFish : BlenderFish;
  return (
    <Suspense fallback={null}>
      <Model id={id} scale={scale} animated={animated} />
    </Suspense>
  );
}
