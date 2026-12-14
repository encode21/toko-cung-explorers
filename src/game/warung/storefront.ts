import type { HouseFit } from "@/game/gang/architecture";
import type { GangHouse } from "@/game/gang/model";
import type { LotCard } from "./model";

const LOT_STYLE: GangHouse["style"] = {
  paint: { id: "cream", name: "Cat krem", color: "#e7d1aa" },
  roof: { id: "clay", name: "Genteng merah", color: "#a6533f" },
  fence: { id: "none", name: "", color: "" },
  plants: { id: "none", name: "", color: "" },
  lamp: { id: "none", name: "", color: "" },
};
/** A city-lot warung is the same kampung house + per-level warung kit as in the gang, fitted to the lot. */
export function lotHouse(
  card: Pick<LotCard, "id" | "name" | "level" | "levelName" | "style">,
  number = 1,
): GangHouse {
  return {
    number,
    ownerId: "lot",
    ownerName: null,
    mine: false,
    inactive: false,
    style: LOT_STYLE,
    warung: {
      id: card.id,
      name: card.name,
      level: card.level,
      levelName: card.levelName,
      lot: null,
      open: true,
      ...(card.style ? { style: card.style } : {}),
    },
  };
}

export const WARUNG_DOOR = {
  width: 2.2,
  height: 3.15,
  base: 0.08,
  front: 6.3,
  approach: 4.5,
} as const;

export const lotFit = (width: number, depth: number): HouseFit => ({
  width: width - 0.6,
  depth: depth - 0.6,
  teras: 0.45,
});

/** The same door plane drives geometry, proximity and the player's entrance walk. */
export function warungDoorFront(fit?: HouseFit) {
  return fit ? fit.depth / 2 - 0.3 + (WARUNG_DOOR.front - 2.5) * fit.teras : WARUNG_DOOR.front;
}

const BUILDING_HEIGHT = [3.4, 4.5, 4.5, 6.2, 6.3, 6.6] as const;
export function warungBuildingHeight(level: number) {
  return BUILDING_HEIGHT[Math.min(5, Math.max(0, level))] ?? BUILDING_HEIGHT[0];
}
export const WARUNG_AGEN_ANNEX = { width: 11, height: 5, depth: 5, z: -9 } as const;

export const WARUNG_SIGN = { titleY: 4.84, detailY: 4.39, centerY: 4.65, front: 7.42 } as const;

export function warungSignFront(fit?: HouseFit) {
  return fit ? fit.depth / 2 - 0.3 + (WARUNG_SIGN.front - 2.5) * fit.teras : WARUNG_SIGN.front;
}

/** A single central doorway, with solid display walls on both sides. */
export function warungFacadePanels(width: number) {
  const half = Math.min(width / 2 - 0.25, 4.3);
  return [-1, 1].map((side) => ({ x: (side * (1.25 + half)) / 2, width: half - 1.25 }));
}

/** Shared enclosure dimensions keep the rendered walls/roof and physics joined to the house. */
export function warungEnvelope(width: number, level: number, fit?: HouseFit) {
  const front = warungDoorFront(fit);
  const bodyFront = fit ? fit.depth / 2 - 0.3 : level === 5 ? 3.5 : 2.5;
  const back = bodyFront - 0.12;
  const roofBack = bodyFront - 0.28;
  const roofEdge = front + 1.5 * (fit?.teras ?? 1);
  const backY = Math.min(warungBuildingHeight(level) - 0.08, 4.45);
  const edgeY = 3.72;
  const slope = Math.atan2(backY - edgeY, roofEdge - roofBack);
  return {
    front,
    back,
    half: Math.min(width / 2 - 0.25, 4.3),
    roofBack,
    roofEdge,
    backY,
    edgeY,
    slope,
    roofLength: Math.hypot(roofEdge - roofBack, backY - edgeY),
    roofY: (backY + edgeY) / 2,
    roofZ: (roofBack + roofEdge) / 2,
  };
}
