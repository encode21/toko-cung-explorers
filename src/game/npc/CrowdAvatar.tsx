/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import {
  AnimationMixer,
  LoopOnce,
  Group,
  SkinnedMesh,
  Sphere,
  Vector3,
  type AnimationAction,
  type Bone,
  type Mesh,
} from "three";
import type { AvatarV2Props } from "@/game/avatar/BaseAvatarV2";
import { createBodyPose } from "@/game/avatar/body-pose";
import { EXPLORER_SCALE } from "@/game/avatar/explorer-rig";
import { SoftShadow } from "../avatar/SoftShadow";
import { mascotClip } from "../avatar/mascot-details";
import { NPC_AVATARS } from "@/identity/characters";
import { streetProps } from "./street-props";
import { avatarSurfaceY } from "@/game/avatar/grounding";
import { CONSTRAINED, MOBILE_TABLET } from "@/game/engine/quality";

const URL = "/assets/characters/crowd.glb?v=seribu-crew";
useGLTF.preload(URL);

// One skinned draw per preset. Only the bones and mixer belong to this actor.
export function CrowdAvatar({
  avatarId,
  ambient = false,
  animation,
  speed,
  dance,
  groundToWorld,
  sportPose,
  bodyAction,
}: Pick<
  AvatarV2Props,
  "animation" | "speed" | "dance" | "groundToWorld" | "sportPose" | "bodyAction"
> & {
  avatarId: string;
  ambient?: boolean;
}) {
  const asset = useGLTF(URL);
  const mascot = NPC_AVATARS[avatarId]?.mascot;
  const shadow = useRef<Mesh>(null);
  const rig = useMemo(() => {
    const scene = new Group();
    const body = asset.scene.getObjectByName("Body")!.clone();
    const mesh = (asset.scene.getObjectByName(avatarId) as SkinnedMesh).clone();
    mesh.skeleton = mesh.skeleton.clone();
    mesh.skeleton.bones = mesh.skeleton.bones.map((b) => body.getObjectByName(b.name) as Bone);
    mesh.boundingSphere = new Sphere(new Vector3(0, 1.2, 0), 3);
    scene.add(body, mesh);
    const props = ambient ? streetProps(scene) : null;
    const clips = mascot ? asset.animations.map((c) => mascotClip(c, mascot)) : asset.animations;
    return { scene, mesh, mixer: new AnimationMixer(scene), world: new Vector3(), props, clips };
  }, [asset, avatarId, ambient, mascot]);
  const bodyPose = useMemo(
    () => (bodyAction ? createBodyPose(rig.scene) : null),
    [rig, bodyAction],
  );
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
    const distance = rig.world.distanceToSquared(camera.position);
    if (CONSTRAINED || MOBILE_TABLET)
      rig.scene.visible = distance <= (MOBILE_TABLET ? 55 : 90) ** 2;
    if (shadow.current) shadow.current.visible = distance < 18 ** 2;
    if (!rig.scene.visible || distance > 90 ** 2) return;
    const requested = typeof animation === "object" ? animation.current : animation;
    const pace = (typeof speed === "object" ? speed.current : speed) ?? 0;
    const gait = pace > 5 ? "Run" : pace > 0.1 ? "Walk" : "Idle";
    const name =
      requested === "CarryBox"
        ? "Carry" + gait
        : (requested ?? (dance ? "Dance_" + dance.id : gait));
    if (active.current?.getClip().name !== name) {
      const clip = rig.clips.find((c) => c.name === name) ?? rig.clips[0]!;
      const previous = active.current;
      const next = rig.mixer.clipAction(clip).reset().play();
      if (ambient && (name === "Drink" || name === "Wave")) {
        next.setLoop(LoopOnce, 1);
        next.clampWhenFinished = true;
      }
      if (previous && previous !== next) {
        if (ambient) next.crossFadeFrom(previous, 0.22, false);
        else previous.stop();
      }
      active.current = next;
    }
    active.current.timeScale = name.endsWith("Walk")
      ? Math.max(0.7, pace / 4.2)
      : ambient && name === "Run"
        ? 0.8
        : 1;
    bodyPose?.restore();
    rig.mixer.update(step);
    rig.props?.(name, active.current.time);
    sportPose?.(rig.scene);
    rig.scene.position.y =
      groundToWorld && rig.world.y > -5 && name !== "Sit"
        ? Math.max(0, avatarSurfaceY(rig.world) - rig.world.y)
        : 0;
    const action = bodyAction?.();
    if (action) bodyPose?.apply(action);
    if (shadow.current) shadow.current.position.y = rig.scene.position.y + 0.028;
  });
  return (
    <>
      <primitive object={rig.scene} scale={EXPLORER_SCALE * 0.88} dispose={null} />
      {mascot && groundToWorld && <SoftShadow ref={shadow} />}
    </>
  );
}
