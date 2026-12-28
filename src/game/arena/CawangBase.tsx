/** @jsxImportSource @/game/jsx */
import { Suspense, useMemo } from "react";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { EntryRing } from "../home/EntryRing";
import { LOW_QUALITY } from "../engine/quality";
import { useSceneryModel } from "../engine/model-memory";
import { IndonesianFlagCloth } from "../world/IndonesianFlagCloth";
import { NaturalTrees } from "../world/NaturalTrees";
import { OutdoorBatch, type OutdoorPart } from "../world/OutdoorBatch";
import { pavingMaterial } from "../world/PavingMaterial";
import { RangeCull } from "../world/RangeCull";
import { ASPHALT_Y } from "../world/semanggi-mesh";
import type { TreeSpot } from "../world/vegetation";
import { CAWANG_BASE as BASE, gates } from "./gates";

const asphalt = pavingMaterial("#ffffff", false, true);
const slab = (x: number, z: number, w: number, d: number, top: number): OutdoorPart => ({
  p: [BASE.x + x, top / 2, z],
  s: [w, top, d],
  color: "#41454b",
});
// The drive crosses the raised footpath of Jl. MT Haryono.
const floor = [slab(0, -44.3, 29.6, 107.6, ASPHALT_Y), slab(0, 11.5, 19, 4.2, 0.095)];
// Shade trees between the footpath and the wall, as on the real avenue.
const trees: TreeSpot[] = [-6, -14, -22, -30].flatMap((z, i) =>
  [-1, 1].map((s) => ({
    x: BASE.x + s * 12.4,
    z: z - (s > 0 ? 3 : 0),
    scale: 1.25 + 0.12 * (i % 2),
    // Multiples of five plus four would be pines.
    seed: i * 10 + (s > 0 ? 1 : 2),
  })),
);
/** Half extents and centre, in metres from the median line; z is world z. */
const solids: [w: number, h: number, d: number, x: number, z: number][] = [
  [1.55, 4, 1.3, 0, 0],
  [1.9, 0.1, 22.2, 0, -16.8],
  [1.55, 3.2, 1.35, 0, BASE.gateZ],
  [1.8, 0.4, 0.6, 0, BASE.gateZ + 2],
  [4.5, 1.5, 0.12, -5.9, BASE.gateZ],
  [1.5, 0.45, 1.5, 0, -68],
  [8.5, 3, 3.5, 0, -94.2],
  [14.9, 1.2, 0.2, 0, BASE.minZ],
  ...[-1, 1].flatMap((s): [number, number, number, number, number][] => [
    [2.25, 2.2, 1.45, s * 12.6, 0],
    [1.85, 3.5, 1.35, s * 12.2, BASE.gateZ],
    [1.8, 0.4, 0.6, s * 12.2, BASE.gateZ + 2],
    [1.25, 1.4, 1.25, s * 12.5, -41.2],
    [2.85, 2.2, 17.25, s * 11.6, -73],
    [0.2, 1.2, 49, s * 14.75, -49],
  ]),
];

function Buildings() {
  const { scene } = useSceneryModel("/assets/arena/markas-cawang.glb");
  useMemo(
    () =>
      scene.traverse((o) => {
        o.castShadow = !LOW_QUALITY;
        o.receiveShadow = true;
      }),
    [scene],
  );
  return <primitive object={scene} position={[BASE.x, ASPHALT_Y - 0.004, 0]} />;
}
export function CawangBase() {
  const gate = gates[0];
  return (
    <>
      <EntryRing
        position={gate.position}
        groundY={ASPHALT_Y}
        label={gate.label + " · Gratis"}
        hasAction
      />
      <RangeCull x={BASE.x} z={-42} range={210}>
        <OutdoorBatch items={floor} material={asphalt} shadows={false} />
        <Suspense fallback={null}>
          <Buildings />
        </Suspense>
        <IndonesianFlagCloth position={[BASE.x, 8.9, -68]} name="CawangFlag" />
      </RangeCull>
      <NaturalTrees spots={trees} />
      <RigidBody type="fixed" colliders={false} name="CawangBase">
        {floor.map(({ p, s }, i) => (
          <CuboidCollider key={"floor" + i} args={[s[0] / 2, s[1] / 2, s[2] / 2]} position={p} />
        ))}
        {solids.map(([w, h, d, x, z], i) => (
          <CuboidCollider key={i} args={[w, h, d]} position={[BASE.x + x, h, z]} />
        ))}
        {/* The open leaves of the inner gate. */}
        {[-1, 1].map((s) => (
          <CuboidCollider
            key={s}
            args={[2.2, 1.5, 0.1]}
            position={[BASE.x + 5.95 + s * 3.68, 1.5, BASE.gateZ - 2.04]}
            rotation={[0, (-s * 68 * Math.PI) / 180, 0]}
          />
        ))}
        {trees.map((t) => (
          <CuboidCollider key={t.x + "," + t.z} args={[0.4, 2, 0.4]} position={[t.x, 2, t.z]} />
        ))}
      </RigidBody>
    </>
  );
}
