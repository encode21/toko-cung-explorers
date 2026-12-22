/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { floorCanvas } from "./floor-patterns";
import { floorPatches, type RoomId } from "./finishes";

export type RoomPalette = Record<RoomId, string>;
type Patch = ReturnType<typeof floorPatches>[number];

function MaterialGroup({ id, patches }: { id: string; patches: Patch[] }) {
  const texture = useMemo(() => {
    const result = new THREE.CanvasTexture(floorCanvas(id));
    result.colorSpace = THREE.SRGBColorSpace;
    result.wrapS = result.wrapT = THREE.RepeatWrapping;
    result.anisotropy = 4;
    return result;
  }, [id]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <>
      {patches.map(({ x, y, z, w, d, room }, index) => {
        const u = (x - w / 2) / 8,
          v = -(z + d / 2) / 8,
          right = u + w / 8,
          top = v + d / 8;
        return (
          <mesh
            key={index}
            name={"HomeFloor-" + room}
            position={[x, y, z]}
            rotation-x={-Math.PI / 2}
            receiveShadow
          >
            <planeGeometry args={[w, d]}>
              <float32BufferAttribute
                attach="attributes-uv"
                args={[[u, top, right, top, u, v, right, v], 2]}
              />
            </planeGeometry>
            <meshStandardMaterial
              map={texture}
              roughness={id === "chess" || id === "porcelain" ? 0.46 : 0.87}
            />
          </mesh>
        );
      })}
    </>
  );
}

export function HomeFloor({ level, flooring }: { level: number; flooring: RoomPalette }) {
  const groups = new Map<string, Patch[]>();
  for (const patch of floorPatches(level)) {
    const id = flooring[patch.room];
    const list = groups.get(id) ?? [];
    list.push(patch);
    groups.set(id, list);
  }
  return (
    <>
      {Array.from(groups, ([id, patches]) => (
        <MaterialGroup key={id} id={id} patches={patches} />
      ))}
    </>
  );
}
