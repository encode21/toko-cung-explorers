/** @jsxImportSource @/game/jsx */
import { useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Group, Vector3 } from "three";
import { readParachuteGrip } from "@/game/avatar/hand-grip";
import { getLocalTrophy } from "@/net/local-pose";
import { remoteStates } from "@/net/net-store";
import { FishSparkles } from "./FishSparkles";
import { FishModel } from "./FishModel";
import type { FishTrophy } from "./model";
import { hasFishAsset } from "./fish-look";

const trophyTier = {
  koi: "Rare",
  cupang: "Rare",
  diskus: "Rare",
  lele: "Rare",
  arwana: "Epic",
  superred: "Epic",
  tuna: "Epic",
  todak: "Epic",
  naga: "Legendary",
  emas: "Legendary",
  palung: "Legendary",
} as const;
export function HeldFish({ remoteId }: { remoteId?: string }) {
  const root = useRef<Group>(null);
  const [held, setHeld] = useState<Pick<FishTrophy, "fishId" | "bestCm"> | null>(null);
  const palms = useMemo(() => ({ left: new Vector3(), right: new Vector3() }), []);
  useFrame(() => {
    const fish = remoteId ? remoteStates.get(remoteId)?.trophy : getLocalTrophy();
    const next =
      fish &&
      typeof fish.fishId === "string" &&
      hasFishAsset(fish.fishId) &&
      Number.isFinite(fish.bestCm) &&
      fish.bestCm > 0 &&
      fish.bestCm <= 130
        ? fish
        : null;
    if (next?.fishId !== held?.fishId || next?.bestCm !== held?.bestCm) setHeld(next);
    const group = root.current;
    if (!group) return;
    const parent = group.parent;
    const rig = parent?.getObjectByName("CharacterVisual");
    group.visible = !!(
      next &&
      parent &&
      rig &&
      readParachuteGrip(rig, "Left", parent, palms.left) &&
      readParachuteGrip(rig, "Right", parent, palms.right)
    );
    if (!group.visible) return;
    group.position.copy(palms.left).lerp(palms.right, 0.5);
    group.position.y += 0.06 + Math.min(held!.bestCm, 100) * 0.001;
    group.position.z += 0.05;
  });
  const tier =
    held && Object.hasOwn(trophyTier, held.fishId)
      ? trophyTier[held.fishId as keyof typeof trophyTier]
      : null;
  return held ? (
    <group ref={root} name="HeldFish" visible={false} userData={{ ignoreCameraCollision: true }}>
      <FishModel fishId={held.fishId} sizeCm={held.bestCm} />
      {tier && <FishSparkles tier={tier} held />}
    </group>
  ) : null;
}
