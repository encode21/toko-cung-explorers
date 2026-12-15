/** @jsxImportSource @/game/jsx */
import { useMemo, useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { Text } from "@react-three/drei";
import type { Group } from "three";
import { BaseAvatarV2 } from "@/game/avatar/BaseAvatarV2";
import { avatarFromSeed } from "@/identity/avatar";
import { Landmarks, type Placement } from "./Landmarks";
import { OutdoorBatch, type OutdoorPart } from "@/game/world/OutdoorBatch";
import { LOW_QUALITY } from "@/game/engine/quality";
import { slab, bench } from "./parts";

import { animalRig } from "./animals";
import { HABITATS, boardX } from "./layout";

function Animal({ kind, n }: { kind: number; n: number }) {
  const rig = useMemo(() => animalRig(kind, LOW_QUALITY), [kind]);
  useEffect(() => () => rig.dispose(), [rig]);
  useFrame(({ clock, camera }) => {
    const h = HABITATS[kind]!;
    const distance = Math.hypot(camera.position.x + 3000 - h.x, camera.position.z - h.z);
    rig.root.visible = distance < (LOW_QUALITY ? 48 : 80);
    if (rig.root.visible) rig.animate(clock.elapsedTime + n * 7.7 + kind * 4);
  });
  return <primitive object={rig.root} />;
}
function Visitor({ index }: { index: number }) {
  const g = useRef<Group>(null);
  const avatar = useMemo(() => avatarFromSeed("ragunan" + index), [index]);
  const speed = useRef(0);
  useFrame(({ clock }) => {
    if (!g.current) return;
    const t = clock.elapsedTime * 0.024 + index * 1.08;
    g.current.position.set(index % 2 ? 4 : -4, 0.03, 59 * Math.sin(t));
    g.current.rotation.y = Math.cos(t) < 0 ? Math.PI : 0;
    speed.current = 1.42 * Math.abs(Math.cos(t));
  });
  return (
    <group ref={g}>
      <BaseAvatarV2 avatar={avatar} speed={speed} />
    </group>
  );
}
function landscaping() {
  const leaves: OutdoorPart[] = [],
    logs: OutdoorPart[] = [],
    rocks: OutdoorPart[] = [],
    paths: OutdoorPart[] = [],
    fences: OutdoorPart[] = [];
  const groves: Placement[] = [];
  for (const side of [-1, 1]) {
    for (const z of [-59, -34, -10, 6, 31, 45]) groves.push([side * 7.35, z, side * z]);
    for (const h of HABITATS) groves.push([h.x + side * 10, h.z - 10, h.x + side]);
  }
  const green = ["#39774c", "#275843", "#619256", "#578543", "#4b794b"];
  const wood = "#855335";
  function tree(x: number, z: number, i: number) {
    const h = 4 + Math.sin(i * 4) + (i % 4);
    logs.push(slab([x, h / 2, z], [0.48, h, 0.48], wood));
    for (let j = 0; j < (LOW_QUALITY ? 3 : 6); j++)
      leaves.push(
        slab(
          [x + Math.cos(j * 2) * 1.6, h + 1 + Math.sin(i + j * 3), z + Math.sin(j * 2) * 1.65],
          [4.3, 4, 4.3],
          green[(i + j) % 5]!,
        ),
      );
  }
  for (let i = 0; i < 26; i++)
    for (const s of [-1, 1]) {
      tree(s * (62 + Math.sin(i)), i * 5.4 - 67, i);
      tree(i * 5 - 62, s * 70, i + 2);
    }
  paths.push(slab([0, 0.009, 0], [18, 0.03, 146], "#d9c499"));
  for (let i = -72; i <= 72; i += 2) {
    paths.push(slab([0, 0.036, i], [11, 0.004, 0.022], "#b4a281"));
    for (const s of [-1, 1]) {
      paths.push(slab([s * 5.55, 0.037, i], [0.26, 0.01, 1.97], i % 4 ? "#977450" : "#876448"));
      paths.push(slab([s * 7.35, 0.037, i], [3.28, 0.01, 1.97], i % 4 ? "#a3b468" : "#9aae64"));
    }
  }
  for (const s of [-1, 1]) {
    paths.push(slab([s * 56, 0.012, 0], [9, 0.035, 133], "#d9c499"));
    for (const z of [-63, -21, 21, 63])
      paths.push(slab([s * 32, 0.014, z], [48, 0.038, 7], "#dec99e"));
    for (const z of [-52, -27, 13, 49]) {
      tree(7.7 * s, z, z + 54);
      fences.push(...bench(6.9 * s, z + 3, s < 0 ? Math.PI / 2 : -Math.PI / 2));
    }
  }
  for (let i = 0; i < 6; i++) {
    const { x, z } = HABITATS[i]!;
    const bx = boardX(x),
      side = Math.sign(x);
    fences.push(slab([bx, 1, z], [0.18, 1.45, 2.9], "#225c48"));
    for (const k of [-1, 1]) {
      fences.push(slab([bx, 0.74, z + k * 1.3], [0.15, 1.48, 0.14], wood));
      for (let y = 0.5; y <= 1.4; y += 0.45) {
        fences.push(
          slab([x + k * 20, y, z], [0.09, 0.09, 32], wood),
          slab([x, y, z + k * 16], [40, 0.09, 0.09], wood),
        );
      }
      for (let j = -16; j <= 16; j += 4)
        fences.push(slab([x + k * 20, 0.8, z + j], [0.2, 1.6, 0.2], wood));
      for (let j = -16; j <= 16; j += 4)
        fences.push(slab([x + j, 0.8, z + k * 16], [0.2, 1.6, 0.2], wood));
    }
    for (let j = 0; j < 10; j++)
      tree(
        x + side * (j < 5 ? 15 : Math.sin(j * 4) * 14),
        z + (j < 5 ? j * 6 - 12 : 12 * Math.sign(Math.cos(j))),
        i * 10 + j,
      );
    for (let j = 0; j < 35; j++) {
      const px = x + Math.cos(j * 2.4) * (12 + (j % 6)),
        pz = z + Math.sin(j * 2.4) * (9 + (j % 6));
      rocks.push(
        slab(
          [px, 0.4, pz],
          [2.3, 0.82 + (j % 5) * 0.26, 1.56],
          j % 3 === 0 ? "#837965" : "#9b957e",
          j,
        ),
      );
      leaves.push(slab([px + 0.7, 0.72, pz + 0.6], [1, 1.8, 1.1], green[j % 5]!));
    }
    if (i === 3) {
      for (const k of [-1, 1]) logs.push(slab([x + k * 6, 2.45, z], [0.58, 4.9, 0.57], wood));
      fences.push(slab([x, 4.42, z], [13, 0.2, 0.21], wood));
    }
    if (i === 1 || i === 5)
      for (let j = 0; j < 8; j++)
        leaves.push(
          slab([x + Math.cos(j) * 7, 0.21, z + Math.sin(j) * 4], [1.5, 0.6, 1.1], "#aeb54c"),
        );
  }
  for (const s of [-1, 1]) {
    fences.push(
      slab([s * 65, 1, 0], [0.4, 2, 144], wood),
      slab([0, 1, s * 72], [132, 2, 0.4], wood),
    );
  }
  return { leaves, logs, rocks, paths, fences, groves };
}
export function Zoo() {
  const a = useMemo(landscaping, []);
  return (
    <>
      <OutdoorBatch items={a.paths} shadows={false} />
      <OutdoorBatch items={a.fences} shadows={false} />
      <OutdoorBatch items={a.logs} shape="round" />
      <OutdoorBatch items={a.leaves} shape="foliage" shadows={!LOW_QUALITY} />
      <OutdoorBatch items={a.rocks} shape="foliage" shadows={false} />
      {HABITATS.map(({ name, x, z }, i) => (
        <group key={name} position={[x, 0, z]}>
          <RigidBody type="fixed" colliders={false}>
            <CuboidCollider position={[0, 1.85, 0]} args={[20, 1.85, 16]} />
          </RigidBody>
          <mesh rotation-x={-Math.PI / 2} position-y={0.025} scale={[18, 14, 1]}>
            <circleGeometry args={[1, 48]} />
            <meshStandardMaterial
              color={["#51acc1", "#b2a36a", "#649450", "#578f56", "#cbaa71", "#759b51"][i]!}
              roughness={i ? 0.91 : 0.22}
            />
          </mesh>
          <Text
            position={[boardX(x) - x - Math.sign(x) * 0.11, 1.17, 0]}
            rotation-y={(-Math.sign(x) * Math.PI) / 2}
            fontSize={0.228}
            maxWidth={2.7}
            textAlign="center"
            color="#fffade"
          >
            {i + 1} · {name}
          </Text>
          <Text
            position={[boardX(x) - x - Math.sign(x) * 0.11, 0.65, 0]}
            rotation-y={(-Math.sign(x) * Math.PI) / 2}
            fontSize={0.15}
            color="#f8cf80"
          >
            Titik foto
          </Text>
          {Array.from({ length: i === 0 ? 5 : i === 1 ? 2 : 1 }, (_, n) => (
            <Animal key={n} kind={i} n={n} />
          ))}
        </group>
      ))}
      <group position-z={57.5}>
        <Landmarks name="zoo-portal" />
      </group>
      <Landmarks name="grove" placements={a.groves} />
      <RigidBody type="fixed" colliders={false}>
        {[-1, 1].map((s) => (
          <CuboidCollider key={s} args={[2.67, 1.73, 1.34]} position={[s * 7.53, 1.73, 57.8]} />
        ))}
      </RigidBody>
      {Array.from({ length: LOW_QUALITY ? 3 : 6 }, (_, i) => (
        <Visitor key={i} index={i} />
      ))}
    </>
  );
}
