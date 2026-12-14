/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo } from "react";
import { CanvasTexture, SRGBColorSpace } from "three";
import type { GangHouse } from "@/game/gang/model";
import type { HouseFit } from "@/game/gang/architecture";
import type { CityArchitecture } from "@/game/world/city-architecture";
import { ArchitectureBatch } from "@/game/world/ArchitectureBatch";
import { WarungClosedDoors } from "./WarungEntranceDoor";
import { warungDoorFront, warungSignFront, WARUNG_SIGN } from "./storefront";

export type WarungBuilding = { house: GangHouse; fit: HouseFit | undefined };

function ShopName({ house, fit }: WarungBuilding) {
  const shop = house.warung!;
  const name = fit ? shop.name : `${house.number} · ${shop.name}`;
  const detail = fit ? "" : shop.levelName;
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 128;
    const ctx = canvas.getContext("2d")!;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#35543e";
    ctx.font = "bold 64px sans-serif";
    ctx.fillText(name, 512, detail ? 42 : 64, 980);
    if (detail) {
      ctx.font = "32px sans-serif";
      ctx.fillStyle = "#70543d";
      ctx.fillText(detail, 512, 100, 980);
    }
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    return map;
  }, [name, detail]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh position={[0, WARUNG_SIGN.centerY, warungSignFront(fit) + 0.16]}>
      <planeGeometry args={[Math.min(8, (fit?.width ?? 10) - 0.8), 0.85]} />
      <meshBasicMaterial map={texture} transparent toneMapped={false} depthWrite={false} />
    </mesh>
  );
}

export function WarungFacadePreview({
  building,
  parts,
}: {
  building: WarungBuilding;
  parts: CityArchitecture;
}) {
  return (
    <group name="WarungExterior">
      <ArchitectureBatch items={parts.masonry} surface="masonry" />
      <ArchitectureBatch items={parts.trim} surface="trim" />
      <ArchitectureBatch items={parts.glazing} surface="glazing" />
      <WarungClosedDoors front={warungDoorFront(building.fit)} />
      <ShopName {...building} />
    </group>
  );
}
