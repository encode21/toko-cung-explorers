/** @jsxImportSource @/game/jsx */
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { EntryRing } from "../home/EntryRing";
import { bench, slab } from "../venues/parts";
import { BuildingDetail } from "./BuildingDetail";
import { BoulevardTrees } from "./BoulevardTrees";
import { GBK, GBK_ARENAS, GBK_FIELDS, GBK_FLAGPOLES } from "./gbk-layout";
import { GBK_LAMPS, GBK_TREES } from "./gbk-trees";
import { IndonesianFlagCloth } from "./IndonesianFlagCloth";
import { Model, OptionalModel } from "./Model";
import { OutdoorBatch, type OutdoorPart } from "./OutdoorBatch";
import { Plang } from "./Plang";
import { RangeCull } from "./RangeCull";
import { LampGlow } from "./RoadsideProps";

const furniture: OutdoorPart[] = [],
  lights: OutdoorPart[] = [],
  pools: OutdoorPart[] = [];
const rails: OutdoorPart[] = [];
for (const { x, z, a } of GBK_LAMPS) {
  furniture.push(
    slab([x, 2.32, z], [0.11, 4.65, 0.11], "#344444"),
    slab([x, 4.75, z], [0.74, 0.12, 0.74], "#344444"),
  );
  lights.push(slab([x, 4.55, z], [0.49, 0.28, 0.49], "#fff0cf"));
  pools.push({ p: [x, 0.1, z], s: [13, 1, 13], color: "#b4b4b4" });
  furniture.push(...bench(x + 1.7 * Math.cos(a), z - 1.7 * Math.sin(a), a + Math.PI));
}
// Floodlit forecourt, from the south gate to the doors.
// Pale paving needs far less light than asphalt.
for (const z of [-286, -298, -310])
  pools.push({ p: [GBK.x, 0.1, z], s: [19, 1, 19], color: "#a0a0a0" });
for (const [, x, z, w, d] of GBK_FIELDS)
  for (const side of [-1, 1])
    rails.push(slab([x + (side * w) / 2, 1.1, z], [0.09, 2.2, d], "#41545b"));

function Landmark({
  name,
  x,
  z,
  yaw = 0,
  radius,
}: {
  name: string;
  x: number;
  z: number;
  yaw?: number;
  radius: number;
}) {
  const url = "/assets/world/gbk-" + name;
  return (
    <group position={[x, 0, z]} rotation-y={yaw}>
      <BuildingDetail
        x={x}
        z={z}
        radius={radius}
        fallback={<Model url={url + "-lite.glb"} groundAlign={false} />}
      >
        <Model url={url + ".glb"} groundAlign={false} />
      </BuildingDetail>
    </group>
  );
}

export function GbkPark() {
  return (
    <group name="Gelora Bung Karno">
      <RangeCull {...GBK} range={350}>
        <OptionalModel url="/assets/world/gbk.glb" scale={GBK.scale} position={[GBK.x, 0, GBK.z]} />
        <Landmark name="park" x={GBK.x} z={GBK.z} radius={108} />
        {GBK_ARENAS.map((a) => (
          <Landmark
            key={a.key}
            name={a.key}
            x={a.marker[0]}
            z={a.marker[1]}
            yaw={a.yaw}
            radius={29}
          />
        ))}
        <BoulevardTrees items={GBK_TREES} roadside={false} snow />
      </RangeCull>
      <BuildingDetail x={GBK.x} z={GBK.z} radius={78}>
        {GBK_FLAGPOLES.map(([x, z], i) => (
          <IndonesianFlagCloth key={i} position={[x + 0.04, 6.35, z]} phase={i * 0.37} />
        ))}
        <OutdoorBatch items={furniture} shadows={false} />
        <OutdoorBatch items={rails} shadows={false} />
        <LampGlow heads={lights} pools={pools} />
        {GBK_ARENAS.map((a) => (
          <RangeCull key={a.key} x={a.position[0]} z={a.position[2]} range={45}>
            <EntryRing
              position={[...a.position]}
              label={a.label + " · Gratis"}
              labelMinCameraDistance={9}
            />
          </RangeCull>
        ))}
        <RangeCull x={-368} z={-300} range={50}>
          <Plang
            mode="post"
            position={[-377, 0, -302]}
            text="← Tenis · Stadion Madya"
            sub="Hall Basket · Lapangan ABC"
            width={5.5}
          />
          <Plang
            mode="post"
            position={[-359, 0, -302]}
            text="Istora · Akuatik →"
            sub="Plaza Timur · Parkir"
            width={5.5}
          />
        </RangeCull>
        <RangeCull x={-250} z={-322} range={55}>
          <Plang
            mode="post"
            position={[-250, 0, -322]}
            rotationY={Math.PI / 2}
            text="PINTU 5 · GBK"
            sub="Istora · Stadion Utama"
            width={5.5}
          />
        </RangeCull>
      </BuildingDetail>
      <RigidBody type="fixed" colliders={false}>
        {GBK_ARENAS.map((a) => (
          <CuboidCollider
            key={a.key}
            position={[a.marker[0], 4, a.marker[1]]}
            args={[a.size[0] / 2, 4, a.size[1] / 2]}
          />
        ))}
        {rails.map(({ p, s }, i) => (
          <CuboidCollider key={i} position={p} args={[0.06, 1.1, s[2] / 2]} />
        ))}
      </RigidBody>
    </group>
  );
}
