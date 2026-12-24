/** @jsxImportSource @/game/jsx */
import { MeshBasicMaterial } from "three";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { EntryRing } from "../home/EntryRing";
import { bench, slab } from "../venues/parts";
import { BuildingDetail } from "./BuildingDetail";
import { BoulevardTrees } from "./BoulevardTrees";
import { GBK, GBK_ARENAS, GBK_FIELDS, GBK_FLAGPOLES, GBK_WALKS } from "./gbk-layout";
import { IndonesianFlagCloth } from "./IndonesianFlagCloth";
import { Model, OptionalModel } from "./Model";
import { OutdoorBatch, type OutdoorPart } from "./OutdoorBatch";
import { Plang } from "./Plang";
import { RangeCull } from "./RangeCull";

const bulb = new MeshBasicMaterial({ color: "#fff2c0", toneMapped: false });
const trees: OutdoorPart[] = [],
  furniture: OutdoorPart[] = [],
  lights: OutdoorPart[] = [];
const rails: OutdoorPart[] = [];
const obstructs = (x: number, z: number) =>
  GBK_WALKS.some(([u, v, w, d]) => Math.abs(x - u) < w / 2 + 1 && Math.abs(z - v) < d / 2 + 1) ||
  GBK_FIELDS.some(([, u, v, w, d]) => Math.abs(x - u) < w / 2 + 1 && Math.abs(z - v) < d / 2 + 1) ||
  GBK_ARENAS.some(
    ({ marker: [u, v], size: [w, d] }) =>
      Math.abs(x - u) < w / 2 + 1 && Math.abs(z - v) < d / 2 + 1,
  );

for (const [x, z, count, dx, dz] of [
  [-474, -411, 10, 0, 5],
  [-474, -333, 10, 0, 5],
  [-427, -413, 8, 0, 6],
  [-412, -412, 5, 5, 0],
  [-401, -325, 4, 0, 6],
  [-399, -295, 4, 6, 0],
  [-351, -295, 6, 6, 0],
  [-317, -413, 4, 0, 6],
  [-259, -416, 4, 5, 0],
  [-253, -358, 9, 0, 5],
  [-445, -415, 3, 5, 0],
  [-460, -321, 6, 6, 0],
  [-307, -282, 11, 6, 0],
  [-470, -455, 7, 6, 0],
  [-269, -413, 2, 5, 0],
] as const) {
  for (let i = 0; i < count; i++) {
    if (obstructs(x + dx * i, z + dz * i)) continue;
    const size = 1.05 + 0.19 * Math.sin(i * 53 + x);
    trees.push({
      p: [x + dx * i, -0.04, z + dz * i],
      s: [size, 1.4 * size, size],
      ry: i * 2.4,
      color: "#99b779",
    });
  }
}
for (let i = 0; i < 32; i++) {
  const a = (i * Math.PI) / 16,
    sx = Math.sin(a),
    sz = Math.cos(a);
  if (i % 8 === 0 || i === 2 || i === 30) continue;
  const x = GBK.x + 56 * sx,
    z = GBK.z + 60 * sz;
  if (obstructs(x, z)) continue;
  furniture.push(
    slab([x, 2.32, z], [0.11, 4.65, 0.11], "#344444"),
    slab([x, 4.75, z], [0.74, 0.12, 0.74], "#344444"),
  );
  lights.push(slab([x, 4.55, z], [0.49, 0.28, 0.49], "#ffe8ae"));
  furniture.push(...bench(x + 1.7 * sz, z - 1.7 * sx, a + Math.PI));
  if (i % 2 && !obstructs(x + 3 * sx, z + 3 * sz))
    trees.push({ p: [x + 3 * sx, 0, z + 3 * sz], s: [1.2, 1.7, 1.2], ry: a, color: "#9abb80" });
}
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
        <BoulevardTrees items={trees} roadside={false} snow />
      </RangeCull>
      <BuildingDetail x={GBK.x} z={GBK.z} radius={78}>
        {GBK_FLAGPOLES.map(([x, z], i) => (
          <IndonesianFlagCloth key={i} position={[x + 0.04, 6.35, z]} phase={i * 0.37} />
        ))}
        <OutdoorBatch items={furniture} shadows={false} />
        <OutdoorBatch items={rails} shadows={false} />
        <OutdoorBatch items={lights} material={bulb} shadows={false} />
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
