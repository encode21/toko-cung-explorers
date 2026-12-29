/** @jsxImportSource @/game/jsx */
import { memo, useEffect, useId, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { CrowdAvatar } from "./CrowdAvatar";
import { Vector3, type Group } from "three";
import { BaseAvatarV2, type AvatarV2Props } from "@/game/avatar/BaseAvatarV2";
import { ExplorerAvatar } from "@/game/avatar/ExplorerAvatar";
import { NPC_AVATARS, npcExplorerLook } from "@/identity/characters";
import { selectBudgetLow, useRenderBudget } from "@/game/engine/AdaptiveQuality";
import { CONSTRAINED, MOBILE_TABLET } from "@/game/engine/quality";
import { OptionalAsset } from "@/game/engine/OptionalAsset";
import { arrivalPosition, useGame } from "@/state/game-store";
import { useQuestGiverDialogue } from "@/game/daily/quest-giver-dialogue";
import { isStoreInterior } from "@/game/world/layout";
import { useNpcScript } from "./scripts";
import { ownVehicle } from "@/game/vehicles/runtime";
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
  const game = useGame.getState();
  const speaker =
    MOBILE_TABLET &&
    (game.overlay === "dialogue"
      ? game.activeNpc
      : useNpcScript.getState().id || useQuestGiverDialogue.getState().giverId);
  const { tier, sharp } = useRenderBudget.getState();
  // Do not swap clothing rigs at every crossing while the player is driving.
  if (MOBILE_TABLET && !sharp && !speaker && ownVehicle()) {
    if (near.size) near = new Set();
    return;
  }
  const candidates = [...members].map(([id, g]) => {
    g.getWorldPosition(tmp);
    return { id, x: tmp.x, z: tmp.z, speaking: id === speaker };
  });
  const cap = lodCap(tier, CONSTRAINED, MOBILE_TABLET, sharp);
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
  const prepareOutfit = useRef(false);
  useEffect(() => {
    if (!canUpgrade || !root.current) return;
    members.set(id, root.current);
    lastStep = -1;
    return () => {
      members.delete(id);
    };
  }, [id, canUpgrade]);
  useFrame(({ clock, gl, camera, scene }) => {
    if (!canUpgrade) return;
    step(clock.elapsedTime);
    const next = near.has(id);
    if (next !== isNear) {
      prepareOutfit.current = MOBILE_TABLET && next;
      setNear(next);
    } else if (prepareOutfit.current && root.current) {
      // The new rig is mounted but still hidden behind the store entrance.
      prepareOutfit.current = false;
      root.current.getWorldPosition(tmp);
      if (!useGame.getState().inside && isStoreInterior(tmp.x, tmp.y, tmp.z))
        gl.compile(root.current, camera, scene);
    }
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
