import { useEffect, useMemo } from "react";
import { DEFAULT_AVATAR, OUTFIT_UNIFORM } from "@/identity/avatar";
import { resolveAppearance } from "@/identity/cosmetics";
import { useProfile } from "@/identity/profile-store";
import { createDriverHands } from "./driver-hands";

export function useDriverHands(radius: number, jacket?: string) {
  const config = useProfile((s) => s.appearanceDraft ?? s.profile?.avatar ?? DEFAULT_AVATAR);
  const avatar = useMemo(() => resolveAppearance(config), [config]);
  const skin = avatar.explorer?.colors.skin ?? avatar.skin;
  const sleeve =
    avatar.explorer?.colors.jacket ?? OUTFIT_UNIFORM[avatar.outfit] ?? avatar.outfitColor;
  const color = jacket ?? sleeve;
  const hands = useMemo(() => createDriverHands(radius, skin, color), [radius, skin, color]);
  useEffect(() => () => hands.dispose(), [hands]);
  return hands;
}
