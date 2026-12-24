/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import {
  AnimationMixer,
  Group,
  SkinnedMesh,
  Sphere,
  Vector3,
  type AnimationAction,
  type Bone,
} from "three";
import type { AvatarV2Props } from "@/game/avatar/BaseAvatarV2";
import { EXPLORER_SCALE } from "@/game/avatar/explorer-rig";
import { avatarSurfaceY } from "@/game/avatar/grounding";

const URL = "/assets/characters/crowd.glb?v=polisi";
useGLTF.preload(URL);

// One skinned draw per preset. Only the bones and mixer belong to this actor.
export function CrowdAvatar({
  avatarId,
  animation,
  speed,
  dance,
  groundToWorld,
  sportPose,
}: Pick<AvatarV2Props, "animation" | "speed" | "dance" | "groundToWorld" | "sportPose"> & {
  avatarId: string;
}) {
  const asset = useGLTF(URL);
  const rig = useMemo(() => {
    const scene = new Group();
    const body = asset.scene.getObjectByName("Body")!.clone();
    const mesh = (asset.scene.getObjectByName(avatarId) as SkinnedMesh).clone();
    mesh.skeleton = mesh.skeleton.clone();
    mesh.skeleton.bones = mesh.skeleton.bones.map((b) => body.getObjectByName(b.name) as Bone);
    mesh.boundingSphere = new Sphere(new Vector3(0, 1.2, 0), 3);
    scene.add(body, mesh);
    return { scene, mesh, mixer: new AnimationMixer(scene), world: new Vector3() };
  }, [asset, avatarId]);
  const active = useRef<AnimationAction | null>(null);
  const elapsed = useRef(1);
  useEffect(
    () => () => {
      rig.mixer.stopAllAction();
      rig.mixer.uncacheRoot(rig.scene);
      rig.mesh.skeleton.dispose();
      active.current = null;
    },
    [rig],
  );
  useFrame(({ camera }, dt) => {
    elapsed.current += dt;
    if (elapsed.current < 1 / 15) return;
    const step = Math.min(elapsed.current, 0.15);
    elapsed.current = 0;
    rig.scene.parent?.getWorldPosition(rig.world);
    if (rig.world.distanceToSquared(camera.position) > 90 ** 2) return;
    const requested = typeof animation === "object" ? animation.current : animation;
    const pace = (typeof speed === "object" ? speed.current : speed) ?? 0;
    const gait = pace > 5 ? "Run" : pace > 0.1 ? "Walk" : "Idle";
    const name =
      requested === "CarryBox"
        ? "Carry" + gait
        : (requested ?? (dance ? "Dance_" + dance.id : gait));
    if (active.current?.getClip().name !== name) {
      const clip = asset.animations.find((c) => c.name === name) ?? asset.animations[0]!;
      active.current?.stop();
      active.current = rig.mixer.clipAction(clip).reset().play();
    }
    active.current.timeScale = name.endsWith("Walk") ? Math.max(0.7, pace / 4.2) : 1;
    rig.mixer.update(step);
    sportPose?.(rig.scene);
    rig.scene.position.y =
      groundToWorld && rig.world.y > -5 && name !== "Sit"
        ? Math.max(0, avatarSurfaceY(rig.world) - rig.world.y)
        : 0;
  });
  return <primitive object={rig.scene} scale={EXPLORER_SCALE * 0.88} dispose={null} />;
}
