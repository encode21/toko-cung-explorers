/** @jsxImportSource @/game/jsx */
import { memo, useEffect, useId, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { CrowdAvatar } from "./CrowdAvatar";
import { Vector3, type Group } from "three";
import { BaseAvatarV2, type AvatarV2Props } from "@/game/avatar/BaseAvatarV2";
import { ExplorerAvatar } from "@/game/avatar/ExplorerAvatar";
import { NPC_AVATARS, npcExplorerLook } from "@/identity/characters";
import { selectBudgetLow, useRenderBudget } from "@/game/engine/AdaptiveQuality";
import { CONSTRAINED, FAST_TABLET } from "@/game/engine/quality";
import { OptionalAsset } from "@/game/engine/OptionalAsset";
import { arrivalPosition } from "@/state/game-store";
import { lodCap, selectNear } from "./lod";

// One shared selection pass (4 Hz) over every mounted LodAvatar; each reads its own verdict.
const members = new Map<string, Group>();
let near: ReadonlySet<string> = new Set();
let lastStep = -1;
const tmp = new Vector3();
function step(now: number) {
  if (now >= lastStep && now - lastStep < 0.25) return;
  lastStep = now;
  const [px, , pz] = arrivalPosition();
  const candidates = [...members].map(([id, g]) => {
    g.getWorldPosition(tmp);
    return { id, x: tmp.x, z: tmp.z };
  });
  const { tier, sharp } = useRenderBudget.getState();
  // Only the closest chibis need the full wardrobe rig in a tablet crowd.
  const cap = FAST_TABLET ? Math.min(lodCap(tier), sharp ? 6 : 4) : lodCap(tier, CONSTRAINED);
  near = selectNear({ x: px, z: pz }, candidates, near, cap);
}

type Props = Pick<
  AvatarV2Props,
  "speed" | "animation" | "groundToWorld" | "dance" | "sportPose"
> & {
  /** Unique across all LodAvatars (scene-prefix it). */
  lodId?: string;
  /** Key into NPC_AVATARS. */
  avatarId: string;
};

// A single slot replaces the lightweight mesh only once the player's rig is available.
export const LodAvatar = memo(function LodAvatar({ lodId, avatarId, ...rest }: Props) {
  const autoId = useId();
  const id = lodId ?? autoId;
  const root = useRef<Group>(null);
  const look = npcExplorerLook(avatarId) ?? NPC_AVATARS[avatarId];
  const low = useRenderBudget(selectBudgetLow);
  const canUpgrade = !!look?.explorer && !(low && look.mascot);
  const [isNear, setNear] = useState(false);
  useEffect(() => {
    if (!canUpgrade || !root.current) return;
    members.set(id, root.current);
    lastStep = -1;
    return () => {
      members.delete(id);
    };
  }, [id, canUpgrade]);
  useFrame(({ clock }) => {
    if (!canUpgrade) return;
    step(clock.elapsedTime);
    const next = near.has(id);
    if (next !== isNear) setNear(next);
  });
  if (!look?.explorer) return <BaseAvatarV2 avatar={look} {...rest} />;
  const light = (
    <OptionalAsset>
      <CrowdAvatar avatarId={avatarId} {...rest} />
    </OptionalAsset>
  );
  return (
    <group ref={root}>
      {canUpgrade && isNear ? (
        <OptionalAsset key="explorer" fallback={light}>
          <ExplorerAvatar avatar={look} {...rest} />
        </OptionalAsset>
      ) : (
        light
      )}
    </group>
  );
});
