/** @jsxImportSource @/game/jsx */
import { useRef } from "react";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { plantMaterial } from "./plant-geometry";
import { crateCenters, marketProduce } from "./market-produce";
import type { AvatarAnimation } from "@/game/avatar/avatar-source";
import { LodAvatar } from "@/game/npc/LodAvatar";
import { OutdoorBatch, type OutdoorPart } from "@/game/world/OutdoorBatch";
import { Plang } from "@/game/world/Plang";
import type { Vec3 } from "@/game/world/layout";

const WOOD = "#9f6239",
  TRIM = "#673b28",
  PINE = "#deaa67";
const GREEN = "#287451",
  CREAM = "#fff0ca";
const sides = [-1, 1];
const produce = marketProduce();

// Static local-space batches. The front of the counter faces +Z.
function stallParts() {
  const timber: OutdoorPart[] = [];
  const round: OutdoorPart[] = [];
  const foliage: OutdoorPart[] = [];
  const board = (p: Vec3, s: Vec3, color: string, rx = 0) => timber.push({ p, s, color, rx });
  const leaf = (p: Vec3, s: Vec3, color: string, rz = 0) => foliage.push({ p, s, color, rz });

  board([0, 0.06, -0.09], [6.7, 0.12, 3.82], WOOD);
  for (let i = 0; i < 5; i++) {
    board([0, 0.022, 2.13 + 0.68 * i], [3.5, 0.044, 0.63], i % 2 ? "#cab397" : "#d8c3a6");
  }
  board([0, 1.58, -1.89], [6.54, 3.1, 0.16], TRIM);
  for (let i = -10; i <= 10; i++) {
    board([i * 0.31, 1.58, -1.8], [0.303, 3.04, 0.06], i % 2 ? "#bb8151" : "#c18b5c");
  }
  board([0, 3.18, -0.49], [7.18, 0.18, 3.61], GREEN, 0.12);
  board([0, 3.02, 1.29], [7.21, 0.19, 0.09], TRIM);
  board([0, 1.48, -1.48], [5.92, 0.08, 0.54], PINE);
  for (const sign of sides) {
    for (const z of [-1.84, 1.23]) {
      board([sign * 3.17, 1.53, z], [0.2, 3.06, 0.2], WOOD);
      board([sign * 3.17, 0.33, z], [0.27, 0.46, 0.27], TRIM);
    }
    board([sign * 3.17, 0.57, -0.3], [0.1, 1, 3.05], PINE);
    board([sign * 3.17, 1.1, -0.3], [0.2, 0.08, 3.05], TRIM);
    board([sign * 3.17, 2.92, -0.3], [0.2, 0.16, 3.42], WOOD);
    board([sign * 2, 3.38, 1.13], [0.16, 0.8, 0.16], TRIM);
    // Double leaf stud on either side of the shop sign.
    board([sign * 2.78, 3.22, 1.38], [0.055, 0.42, 0.055], GREEN);
    for (const side of sides) {
      leaf(
        [sign * 2.78 + side * 0.14, 3.47, 1.39],
        [0.38, 0.18, 0.14],
        side === 1 ? "#91c750" : "#4a9d58",
        side * 0.61,
      );
    }
    // Hanging pots and trailing vines.
    const px = sign * 2.67;
    for (const side of sides) {
      board([px + side * 0.14, 2.55, 0.84], [0.016, 0.85, 0.016], TRIM);
    }
    round.push(
      { p: [px, 2, 0.84], s: [0.43, 0.28, 0.43], color: "#b05632" },
      { p: [px, 2.12, 0.84], s: [0.49, 0.08, 0.49], color: "#e29158" },
    );
    // Seed packets along the back shelf.
    for (let i = 0; i < 6; i++) {
      const x = sign * (0.89 + i * 0.34);
      board([x, 1.75, -1.47], [0.3, 0.46, 0.12], CREAM);
      board([x, 1.92, -1.397], [0.3, 0.1, 0.03], GREEN);
      // Seed packet illustrations use the existing foliage batch.
      const kind = i % 4;
      const color = ["#ef7321", "#eb4530", "#ffbb22", "#478741"][kind]!;
      leaf(
        [x, 1.699, -1.39],
        kind % 2 ? [0.187, 0.17, 0.04] : [0.115, 0.207, 0.04],
        color,
        kind % 2 ? 0 : -0.28,
      );
      for (const s of sides) {
        if (kind === 3)
          leaf([x + s * 0.037, 1.699, -1.374], [0.022, 0.15, 0.02], "#aac944", s * 0.09);
        else if (kind === 2)
          leaf([x + s * 0.03, 1.672, -1.37], [0.05, 0.158, 0.02], "#73a138", -s * 0.6);
        else leaf([x + s * 0.037, 1.79, -1.374], [0.097, 0.049, 0.025], "#4c983e", s * 0.54);
      }
    }
  }
  for (let i = -7; i <= 7; i++) {
    const color = i % 2 ? GREEN : CREAM;
    const x = i * 0.48;
    board([x, 2.89, 1.61], [0.48, 0.07, 1.08], color, 0.37);
    board([x, 2.61, 2.1], [0.48, 0.22, 0.05], color);
    round.push({ p: [x, 2.51, 2.1], s: [0.48, 0.05, 0.24], color, rx: Math.PI / 2 });
  }

  // Wide central counter with a sprout inlay, produce crates flanking the seller.
  board([0, 0.47, 1.32], [6.04, 0.7, 0.8], WOOD);
  board([0, 0.83, 1.32], [6.18, 0.1, 0.94], PINE);
  board([0, 0.46, 1.73], [1.55, 0.52, 0.05], GREEN);
  for (const side of sides) {
    leaf([0.125 * side, 0.52, 1.77], [0.31, 0.14, 0.04], CREAM, side * 0.55);
  }
  board([0, 0.37, 1.77], [0.045, 0.18, 0.03], CREAM);
  for (const x of crateCenters) {
    for (const side of sides) {
      board([x + side * 0.52, 0.99, 1.32], [0.045, 0.24, 0.84], PINE);
      board([x, 0.98, 1.32 + side * 0.4], [1.06, 0.19, 0.04], "#ca864c");
    }
    board([x, 0.94, 1.32], [1, 0.12, 0.8], TRIM);
  }
  return { timber, round, foliage };
}

const parts = stallParts();

export function SeedStall() {
  const animation = useRef<AvatarAnimation | undefined>("Idle");
  return (
    <group name="TokoBenihKampung">
      <OutdoorBatch items={parts.timber} shadows={false} castShadow />
      <OutdoorBatch items={parts.round} shape="round" />
      <OutdoorBatch items={parts.foliage} shape="foliage" />
      <mesh
        name="Hasil panen"
        geometry={produce}
        material={plantMaterial}
        userData={{ ignoreCameraCollision: true }}
        raycast={() => null}
        dispose={null}
        receiveShadow
      />
      <Plang
        text="TOKO BENIH & PANEN"
        sub="Beli benih · Jual hasil panen"
        position={[0, 3.49, 1.24]}
        board={CREAM}
        frameColor={GREEN}
        textColor={GREEN}
        subColor={TRIM}
        size={0.41}
        width={4.6}
      />
      <group position={[0, 0.12, 0.53]}>
        <LodAvatar lodId="kampung-benih" avatarId="npc-pak-darman" animation={animation} />
      </group>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[3.35, 1.54, 1.91]} position={[0, 1.54, -0.09]} />
      </RigidBody>
    </group>
  );
}
