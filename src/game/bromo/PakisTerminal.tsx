/** @jsxImportSource @/game/jsx */
import { PlaneGeometry } from "three";
import { useGame } from "@/state/game-store";
import { ArrivalHall } from "./ArrivalHall";
import { MALANG_ARRIVAL } from "../airport/model";
import { LampGlow } from "../world/RoadsideProps";
import { Plang } from "../world/Plang";
import { slabMaterial } from "../world/slab-material";
import type { OutdoorPart } from "../world/OutdoorBatch";
import { terrain } from "./model";
import { useMemo } from "react";

const z = MALANG_ARRIVAL[2];
const x = -8510;
const tile = slabMaterial("#bcae99", 0.8);
const heads: OutdoorPart[] = [],
  pools: OutdoorPart[] = [];
for (const offset of [-10, 0, 10]) {
  heads.push({ p: [x - 4, 381.2, z + offset], s: [0.24, 0.12, 2.8], color: "#ffe7a3" });
  pools.push({
    p: [x - 3, 374.85 - 0.11 * offset, z + offset],
    s: [12, 1, 13],
    rx: 0.11,
    color: "#e7bd8b",
  });
}

export function PakisTerminal() {
  const near = useGame((s) => Math.hypot(s.playerPos[0] - x, s.playerPos[2] - z) < 500);
  // Follow the hillside so the walk from the doors to the road needs no extra physics surface.
  const walk = useMemo(() => {
    if (!near) return;
    const geometry = new PlaneGeometry(14, 32, 14, 32).rotateX(-Math.PI / 2).translate(x - 2, 0, z);
    const v = geometry.getAttribute("position");
    for (let i = 0; i < v.count; i++) v.setY(i, terrain(v.getX(i), v.getZ(i)) + 0.04);
    geometry.computeVertexNormals();
    return geometry;
  }, [near]);
  if (!walk) return null;
  return (
    <>
      <ArrivalHall />
      <mesh geometry={walk} material={tile} receiveShadow />
      <LampGlow heads={heads} pools={pools} />
      <Plang
        text="Tumpang  /  Bromo"
        sub="Lewat Ngadas    •    Pos Jemplang"
        mode="post"
        position={[x + 2, terrain(x + 2, z - 8), z - 8]}
        rotationY={-0.45}
        size={0.35}
        board="#225749"
        neon
        twoSided
      />
    </>
  );
}
