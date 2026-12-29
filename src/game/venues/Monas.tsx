/** @jsxImportSource @/game/jsx */
import { Text, useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { MathUtils } from "three";
import { useGame } from "@/state/game-store";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { useMemo } from "react";
import { OptionalAsset } from "@/game/engine/OptionalAsset";
import { MONAS } from "@/game/world/expansion-plan";
import { RangeCull } from "@/game/world/RangeCull";
import { OutdoorBatch, type OutdoorPart } from "@/game/world/OutdoorBatch";
import { MONAS_LEVELS, useLift } from "./monas-lift";
import { slab, bench } from "./parts";

const brass = "#cd9743",
  marble = "#ebddc6",
  stone = "#57544d",
  green = "#193d38";
const sides = [-1, 1];
const exhibits = [
  ["1928", "Sumpah Pemuda", "Satu tanah air, satu bangsa, satu bahasa."],
  ["1945", "Proklamasi", "17 Agustus · Indonesia merdeka."],
  ["1961", "Monas", "Pembangunan dimulai pada 17 Agustus."],
] as const;
const decks = [
  [17, 22.5],
  [115, 9],
] as const;
function architecture() {
  const parts: OutdoorPart[] = [];
  // The gallery fits inside the tapered base of the existing city model.
  parts.push(slab([0, 3.9, 0], [21, 0.2, 21], marble), slab([0, 10.1, 0], [21, 0.2, 21], stone));
  for (const s of sides) {
    parts.push(
      slab([s * 10.5, 7, 0], [0.5, 6, 21], green),
      slab([0, 7, s * 10.5], [21, 6, 0.5], green),
      ...bench(s * 6, 2, Math.PI / 2),
      slab([s * 8.9, 6.9, 0], [0.48, 5.8, 19], marble),
    );
    for (let j = -8; j <= 8; j += 4) parts.push(slab([s * 8.5, 7, j], [0.56, 6, 0.62], brass));
  }
  for (let n = -1; n <= 1; n++) {
    const x = n * 5;
    parts.push(
      slab([x, 4.58, -6.6], [4, 1.16, 2.2], stone),
      slab([x, 5.19, -6.6], [4.1, 0.09, 2.3], brass),
      slab([x, 6.95, -8], [4.4, 4.8, 0.12], green),
    );
    if (n < 0) {
      parts.push(
        slab([x, 5.62, -6.8], [2.9, 0.78, 1.3], marble),
        slab([x, 6.08, -6.8], [3.3, 0.18, 1.55], "#993d2d"),
      );
      for (let j = -2; j <= 2; j++)
        parts.push(slab([x + j * 0.54, 5.63, -6.13], [0.32, 0.47, 0.04], green));
    } else if (n === 0) {
      parts.push(
        slab([-0.6, 6.15, -6.6], [0.04, 1.9, 0.04], brass),
        slab([0.05, 6.89, -6.6], [1.3, 0.41, 0.05], "#cf2b21"),
        slab([0.05, 6.48, -6.6], [1.3, 0.41, 0.05], "#fffaf2"),
      );
    } else {
      parts.push(
        slab([x, 5.36, -6.6], [1, 0.22, 1], marble),
        slab([x, 6.13, -6.6], [0.17, 1.5, 0.17], marble),
        slab([x, 6.8, -6.6], [0.44, 0.15, 0.44], stone),
        slab([x, 7, -6.6], [0.12, 0.3, 0.12], brass),
      );
    }
  }
  for (const [y, r] of decks) {
    parts.push(
      slab([0, y - 0.4, 0], [2 * r, 0.8, 2 * r], marble),
      slab([0, y - 0.7, 0], [2 * r + 0.4, 0.14, 2 * r + 0.4], stone),
    );
    for (const s of sides) {
      for (const h of [0.55, 1.1])
        parts.push(
          slab([s * r, y + h, 0], [0.075, 0.075, 2 * r], stone),
          slab([0, y + h, s * r], [2 * r, 0.075, 0.075], stone),
        );
      for (let i = -r; i < r; i += 1.5)
        parts.push(
          slab([s * r, y + 0.55, i], [0.07, 1.1, 0.07], stone),
          slab([i, y + 0.55, s * r], [0.07, 1.1, 0.07], stone),
        );
      if (y === 115)
        for (const j of [-4, 4]) {
          parts.push(
            slab([j, y + 0.65, s * 8.4], [0.12, 1.3, 0.12], stone),
            slab([j, y + 1.3, s * 8.4], [0.4, 0.32, 0.65], brass),
            slab([j, y + 1.3, s * 8.75], [0.3, 0.26, 0.1], green),
          );
        }
    }
  }
  return parts;
}

// Meshopt stores each leaf relative to its own centre. Keep a separate clone per floor.
function Portal({ floor }: { floor: number }) {
  const level = MONAS_LEVELS[floor]!;
  const lobby = floor === 0;
  const z = lobby ? 33.1 : 4.61;
  const { scene } = useGLTF(
    lobby ? "/assets/world/monas-entry.glb" : "/assets/world/monas-lift.glb",
  );
  const { model, leaves } = useMemo(() => {
    const model = scene.clone(true);
    const leaves = ["SlideLeft", "SlideRight"].map((name, i) => {
      const node = model.getObjectByName(name)!;
      return { node, closed: node.position.x, delta: (i ? 1 : -1) * (lobby ? 1.27 : 1.02) };
    });
    return { model, leaves };
  }, [scene, lobby]);
  useFrame(({ camera }, dt) => {
    const [x, y, pz] = useGame.getState().playerPos;
    const dx = x - MONAS.x,
      dz = pz - MONAS.z - z;
    const onFloor = Math.abs(y - 0.83 - level.y) < 1.65;
    const open =
      onFloor &&
      (lobby ? Math.abs(dx) < 2.35 && dz > -3 && dz < 4.4 : useLift.getState().level === floor);
    model.visible =
      Math.abs(camera.position.y - level.y) < (lobby ? 55 : 20) &&
      Math.hypot(camera.position.x - MONAS.x, camera.position.z - MONAS.z - z) < (lobby ? 155 : 65);
    if (model.visible)
      for (const { node, closed, delta } of leaves)
        node.position.x = MathUtils.damp(node.position.x, closed + (open ? delta : 0), 6, dt);
  });
  return (
    <group position={[0, level.y, z]}>
      <primitive object={model} dispose={null} />
      {!lobby && (
        <Text position={[1.48, 1.97, 0.096]} fontSize={0.203} color="#273431">
          {floor === 1 ? "M" : level.y}
        </Text>
      )}
    </group>
  );
}
export function Monas() {
  const parts = useMemo(architecture, []);
  return (
    <>
      <RigidBody type="fixed" colliders={false} position={[MONAS.x, 0, MONAS.z]}>
        <CuboidCollider args={[22.5, 1.42, 22.5]} position={[0, 2.58, 0]} />
        <CuboidCollider args={[22.5, 3.5, 22.5]} position={[0, 13.5, 0]} />
        <CuboidCollider args={[9, 0.4, 9]} position={[0, 114.6, 0]} />
        <CuboidCollider args={[2.2, 1.6, 0.2]} position={[0, 1.6, 30.7]} />
        {sides.map((s) => (
          <CuboidCollider key={s} args={[2.74, 1.6, 2.6]} position={[s * 5.04, 1.6, 32.98]} />
        ))}
        <CuboidCollider args={[2.3, 1.6, 0.64]} position={[0, 5.6, 4.19]} />
        {sides.map((s) => (
          <group key={s}>
            <CuboidCollider args={[6.4, 3, 22.5]} position={[s * 16.1, 7, 0]} />
            <CuboidCollider args={[10, 3, 6.4]} position={[0, 7, s * 16.1]} />
            <CuboidCollider args={[1.6, 3, 1.6]} position={[s * 6, 7, 2]} />
          </group>
        ))}
        {[-5, 0, 5].map((x) => (
          <CuboidCollider key={x} args={[2, 1.55, 1.35]} position={[x, 5.55, -6.7]} />
        ))}
        {decks.map(([y, r]) => (
          <group key={y}>
            {sides.map((s) => (
              <group key={s}>
                <CuboidCollider args={[0.15, 1.7, r]} position={[s * r, y + 1.7, 0]} />
                <CuboidCollider args={[r, 1.7, 0.15]} position={[0, y + 1.7, s * r]} />
              </group>
            ))}
            <CuboidCollider args={[2.3, 1.55, 0.64]} position={[0, y + 1.55, 4.19]} />
          </group>
        ))}
      </RigidBody>
      <RangeCull {...MONAS} range={360} stream>
        <group position={[MONAS.x, 0, MONAS.z]}>
          <OutdoorBatch items={parts} shadows={false} />
          <Text position={[0, 9.1, -7.75]} fontSize={0.52} color="#ffd083">
            RUANG KEMERDEKAAN
          </Text>
          {exhibits.map(([date, title, caption], i) => (
            <group key={date} position={[(i - 1) * 5, 8.16, -7.9]}>
              <Text fontSize={0.31} color="#fff6ce">
                {date + " · " + title}
              </Text>
              <Text position-y={-0.5} fontSize={0.17} maxWidth={4} textAlign="center">
                {caption}
              </Text>
            </group>
          ))}
          {MONAS_LEVELS.map(({ y }, i) => (
            <OptionalAsset key={y}>
              <Portal floor={i} />
            </OptionalAsset>
          ))}
        </group>
      </RangeCull>
    </>
  );
}
