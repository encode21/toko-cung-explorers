/** @jsxImportSource @/game/jsx */
import { useMemo } from "react";
import { BedMesh, type BedBuilder } from "./bed-mesh";
import { bakeFurniture } from "./furniture-mesh";
import { FurnitureSurfaces } from "./FurnitureModel";

export function Bed({ model, top }: { model: BedBuilder; top: number }) {
  const geometry = useMemo(() => bakeFurniture(new BedMesh(top), model), [model, top]);
  return <FurnitureSurfaces {...geometry} />;
}
