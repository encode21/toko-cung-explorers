/** @jsxImportSource @/game/jsx */
import { useMemo } from "react";
import type { DataTexture } from "three";
import { WaterMaterial } from "./WaterMaterial";
import { OCEAN_VISUAL_EXTENT, type WaterBody } from "./model";
import { WaterEffects } from "./WaterEffects";
import { waveContacts } from "./wave-contact";
import { tideTime } from "./shoreline";
import { WaveGrid } from "./WaveGrid";

export function Ocean({
  name,
  position,
  body,
  shore,
  depthMap,
  lagoon = false,
}: {
  name: string;
  position: [number, number, number];
  body: WaterBody;
  shore?: [number, number, number, number];
  lagoon?: boolean;
  depthMap?: DataTexture;
}) {
  const horizon = lagoon
    ? 650
    : depthMap
      ? 4400
      : shore
        ? 450
        : "mountain" in body
          ? 500
          : OCEAN_VISUAL_EXTENT;
  const level = position[1];
  const waveAt = useMemo(() => waveContacts(level, tideTime), [level]);
  return (
    <>
      <WaveGrid name={name} position={position} reach={horizon}>
        <WaterMaterial body={body} shore={shore} depthMap={depthMap} lagoon={lagoon} waves />
      </WaveGrid>
      <WaterEffects waveAt={waveAt} renderOrder={shore ? 2 : 0} />
    </>
  );
}
