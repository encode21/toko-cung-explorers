/** @jsxImportSource @/game/jsx */
import { createContext, useContext, useEffect, useMemo, type ReactNode } from "react";
import { BoxGeometry, CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";
import type { RoomPalette } from "./HomeFloor";
import { wallCanvas } from "./wall-patterns";

const Papers = createContext(new Map<string, CanvasTexture>());

// Solid paint is a hex colour. All sections with the same paper share one GPU texture.
export function Wallpaper({ colors, children }: { colors: RoomPalette; children: ReactNode }) {
  const maps = useMemo(() => {
    const result = new Map<string, CanvasTexture>();
    for (const id of new Set(Object.values(colors))) {
      if (id.startsWith("#")) continue;
      const texture = new CanvasTexture(wallCanvas(id));
      texture.colorSpace = SRGBColorSpace;
      texture.wrapS = texture.wrapT = RepeatWrapping;
      texture.anisotropy = 4;
      result.set(id, texture);
    }
    return result;
  }, [colors]);
  useEffect(
    () => () => {
      for (const map of maps.values()) map.dispose();
    },
    [maps],
  );
  return <Papers.Provider value={maps}>{children}</Papers.Provider>;
}

type Vec3 = [number, number, number];
export function WallBlock({
  p: [x, y, z],
  s: [w, h, d],
  color,
  offset = 0,
}: {
  p: Vec3;
  s: Vec3;
  color: string;
  offset?: number;
}) {
  const texture = useContext(Papers).get(color);
  const geometry = useMemo(() => {
    const box = new BoxGeometry(w, h, d);
    const pos = box.getAttribute("position"),
      uv = box.getAttribute("uv"),
      normal = box.getAttribute("normal");
    // Room-local UVs keep the print continuous over lintels and around windows.
    for (let i = 0; i < pos.count; i++) {
      const side = normal.getX(i);
      const along = side ? -side * (z + pos.getZ(i)) : (normal.getZ(i) || 1) * (x + pos.getX(i));
      uv.setXY(i, (along + offset) / 2.4, (y + pos.getY(i)) / 2.4);
    }
    return box;
  }, [w, h, d, x, y, z, offset]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} position={[x, y, z]} receiveShadow>
      <meshStandardMaterial
        key={texture ? "print" : "paint"}
        color={texture ? "#fff" : color}
        map={texture ?? null}
        roughness={0.85}
      />
    </mesh>
  );
}
