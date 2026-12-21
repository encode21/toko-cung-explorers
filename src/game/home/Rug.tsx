/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo } from "react";
import { CanvasTexture, ExtrudeGeometry, Path, Shape, SRGBColorSpace } from "three";
import { homeItem } from "./design";
import type { RugPattern } from "./rug-art";

function makeRug(itemId: string, draw: RugPattern) {
  const [w, d, h] = homeItem(itemId)!.size! as [number, number, number];
  const cloth = document.createElement("canvas");
  cloth.width = Math.min(512, Math.round(w * 160));
  cloth.height = Math.min(512, Math.round(d * 160));
  const ctx = cloth.getContext("2d")!;
  ctx.scale(cloth.width / 400, cloth.height / 400);
  const edge = draw(ctx) ?? new Path().moveTo(0, 0).lineTo(400, 0).lineTo(400, 400).lineTo(0, 400);
  // A faint weave stays visible up close. Mipmaps soften it at a distance.
  ctx.resetTransform();
  ctx.fillStyle = "#4421190b";
  for (let x = 0; x < cloth.width; x += 4) ctx.fillRect(x, 0, 1, cloth.height);
  ctx.fillStyle = "#ffffff18";
  for (let y = 0; y < cloth.height; y += 3) ctx.fillRect(0, y, cloth.width, 1);
  const map = new CanvasTexture(cloth);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;

  // Project straight down over the face and sides so the binding follows the cut.
  const points = edge.getPoints(12).map((p) => p.set((p.x / 400 - 0.5) * w, (0.5 - p.y / 400) * d));
  const geometry = new ExtrudeGeometry(new Shape(points), { depth: h, bevelEnabled: false });
  const pos = geometry.getAttribute("position"),
    uv = geometry.getAttribute("uv");
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / d + 0.5);
  geometry.rotateX(-Math.PI / 2);
  return { geometry, map };
}

export function Rug({ itemId, pattern }: { itemId: string; pattern: RugPattern }) {
  const { geometry, map } = useMemo(() => makeRug(itemId, pattern), [itemId, pattern]);
  useEffect(
    () => () => {
      map.dispose();
      geometry.dispose();
    },
    [map, geometry],
  );
  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial map={map} roughness={0.97} />
    </mesh>
  );
}
