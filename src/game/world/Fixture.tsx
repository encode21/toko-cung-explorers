/** @jsxImportSource @/game/jsx */
import type { ReactNode } from "react";
import { OptionalAsset } from "@/game/engine/OptionalAsset";
import { Model } from "./Model";

/** Asset replacement only affects visuals: fixture collider and gameplay stay outside. */
export function Fixture({
  assetUrl,
  height,
  children,
}: {
  assetUrl?: string;
  height: number;
  children: ReactNode;
}) {
  if (!assetUrl) return <>{children}</>;
  return (
    <OptionalAsset key={assetUrl} fallback={children}>
      <Model url={assetUrl} height={height} />
    </OptionalAsset>
  );
}
