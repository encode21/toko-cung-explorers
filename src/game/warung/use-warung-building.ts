import { useMemo } from "react";
import { useGang } from "@/game/gang/store";
import { WARUNG_LOTS } from "./lots";
import type { MyWarung } from "./model";
import { useWarung } from "./store";
import { lotFit, lotHouse } from "./storefront";

/** Resolve the same house kit and plot dimensions used in the player's street scene. */
export function useWarungBuilding(w: MyWarung | null | undefined) {
  const home = useGang((s) => s.data?.houses.find((h) => h.mine) ?? s.ownHouse);
  const lotIndex =
    useWarung(
      (s) =>
        s.data?.lotMarket?.find((lot) => lot.mine)?.lot ??
        s.lots.find((lot) => lot.id === w?.id)?.lot,
    ) ?? home?.warung?.lot;
  const lot = lotIndex == null ? undefined : WARUNG_LOTS[lotIndex];
  return useMemo(() => {
    if (!w) return null;
    const house = lotHouse(w, lotIndex == null ? home?.number : lotIndex + 1);
    if (!lot && home) {
      return {
        house: {
          ...home,
          ownerId: home.ownerId ?? house.ownerId,
          warung: {
            ...home.warung,
            ...house.warung!,
            open: w.isOpen,
          },
        },
        fit: undefined,
      };
    }
    return { house, fit: lot ? lotFit(lot.width, lot.depth) : undefined };
  }, [w, lotIndex, lot, home]);
}
