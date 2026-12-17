/** @jsxImportSource @/game/jsx */
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { EntryRing } from "../home/EntryRing";
import { WaterMaterial } from "../swimming/WaterMaterial";
import { GBK_ARENAS, type GbkArena } from "../world/gbk-layout";
import { Landmarks } from "./Landmarks";

const aquatic = GBK_ARENAS[1];
const pool = {
  kind: "pond" as const,
  x: aquatic.x,
  z: aquatic.z,
  rx: 18,
  rz: 36,
  depth: 2,
  surface: 0.075,
  bounds: {
    minX: aquatic.x - 12.5,
    maxX: aquatic.x + 12.5,
    minZ: aquatic.z - 25,
    maxZ: aquatic.z + 25,
  },
};
const tint: [string, string] = ["#59cee0", "#168aba"];

export function GbkInterior({ site }: { site: GbkArena }) {
  const w = site.width / 2,
    d = site.depth / 2;
  return (
    <group name={"Visit-" + site.key} position={[site.x, 0, site.z]}>
      <Landmarks name={`gbk-${site.key}-inside`} />
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[w, 0.5, d]} position={[0, -0.5, 0]} />
        {[-1, 1].map((side) => (
          <group key={side}>
            <CuboidCollider args={[0.25, 7, d]} position={[side * w, 7, 0]} />
            <CuboidCollider args={[w, 7, 0.25]} position={[0, 7, side * d]} />
            <CuboidCollider args={[5.2, 3.2, d - 9]} position={[side * (w - 5.2), 3.2, 0]} />
          </group>
        ))}
        {site.indoor && <CuboidCollider args={[w, 0.25, d]} position={[0, 14.9, 0]} />}
        {site.key === "akuatik" && (
          <CuboidCollider args={[12.85, 1.4, 26]} position={[0, 1.4, 0]} />
        )}
      </RigidBody>
      {site.key === "akuatik" && (
        <mesh position-y={pool.surface} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[25, 50]} />
          <WaterMaterial body={pool} colors={tint} />
        </mesh>
      )}
      <hemisphereLight args={["#fff9e8", "#bdc8db", site.indoor ? 1.7 : 0.6]} />
      {site.indoor && <directionalLight position={[4, 14, 5]} intensity={1.1} />}
      <EntryRing position={[0, 0, d - 2]} label="Keluar ke GBK" labelMinCameraDistance={7} />
    </group>
  );
}
