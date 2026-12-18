/** @jsxImportSource @/game/jsx */
import { StyledBatch } from "@/game/assets/StyledBatch";
import type { AssetPart } from "@/game/assets/parts";
import { decorParts } from "./decor-parts";

// Keep the silhouette and palette at distance, dropping tiny trim and rounded boxes.
const simplified: Record<string, AssetPart[]> = Object.fromEntries(
  Object.entries(decorParts).map(([id, parts]) => [
    id,
    parts
      .filter((part) => Math.max(...part.s) > 0.1)
      .map((part) =>
        part.shape === "coach" || part.shape === "bevel" ? { ...part, shape: "box" } : part,
      ),
  ]),
);

export function DecorModel({ itemId, lowDetail = false }: { itemId: string; lowDetail?: boolean }) {
  const parts = (lowDetail ? simplified : decorParts)[itemId];
  return parts ? <StyledBatch items={parts} /> : null;
}
