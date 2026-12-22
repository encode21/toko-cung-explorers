/** @jsxImportSource @/game/jsx */
import { useRef } from "react";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import type { AvatarAnimation } from "@/game/avatar/avatar-source";
import { LodAvatar } from "@/game/npc/LodAvatar";
import { OutdoorBatch, type OutdoorPart } from "@/game/world/OutdoorBatch";
import { Plang } from "@/game/world/Plang";
import { TACKLE_COUNTER, TACKLE_VENDOR, rodFinish } from "./model";

const teak = "#7b4029",
  honey = "#d69153",
  cream = "#fff2cf",
  sea = "#0c887f",
  ink = "#123f4b";
const timber: OutdoorPart[] = [],
  round: OutdoorPart[] = [],
  balls: OutdoorPart[] = [];
function board(
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color: string,
  rx = 0,
  rz = 0,
) {
  timber.push({ p: [x, y, z], s: [w, h, d], color, rx, rz });
}
// Back wall, twin gables and striped canvas over the service counter.
for (let i = 0; i < 14; i++) {
  const x = (i - 6.5) * 0.46;
  board(x, 1.57, -1.52, 0.455, 3.14, 0.15, i % 2 ? "#af633d" : "#b96e46");
  board(x, 3.44, 1.12, 0.461, 0.09, 1.91, i % 2 ? sea : cream, 0.27);
  board(x, 3.06, 2.02, 0.46, 0.29, 0.065, i % 2 ? sea : cream);
}
for (const side of [-1, 1]) {
  for (const z of [-1.54, 1.31]) {
    board(side * 3.11, 1.78, z, 0.22, 3.56, 0.22, teak);
    board(side * 3.11, 0.36, z, 0.29, 0.72, 0.29, ink);
    board(side * 3.11, 0.73, z, 0.31, 0.07, 0.31, honey);
  }
  board(side * 3.12, 1.55, -0.1, 0.12, 3.1, 2.75, honey);
  board(side * 1.67, 4.43, -0.21, 3.57, 0.18, 3.62, ink, 0, -side * 0.32);
  board(side * 1.67, 4.34, 1.61, 3.57, 0.14, 0.12, cream, 0, -side * 0.32);
}
for (let i = 0; i < 7; i++) board(0, 3.26 + 0.25 * i, 1.26, 6.4 - i * 0.91, 0.253, 0.16, honey);
board(0, 3.21, -0.14, 6.18, 0.24, 2.86, teak);
board(0, 3.4, 0, 6.3, 0.15, 3.1, teak);
board(0, 0.52, 1.23, 6.08, 1.04, 0.76, sea);
board(0, 0.14, 1.23, 6.1, 0.19, 0.81, ink);
board(0, 1.03, 1.23, 6.16, 0.13, 0.94, cream);
for (let i = -12; i <= 12; i++) board(i * 0.233, 0.58, 1.62, 0.028, 0.68, 0.05, "#086963");
// Wall rack and tray with reels, luminous floats and a scale.
board(1.56, 1.84, -1.39, 2.66, 1.95, 0.14, teak);
for (const x of [0.59, 2.5]) board(x, 1.84, -1.28, 0.083, 1.75, 0.12, honey);
for (const [i, id] of ["duck", "lagoon", "sun", "aurora"].entries()) {
  const [shaft, lure] = rodFinish(id),
    y = 1.23 + i * 0.4;
  board(1.5, y, -1.14, 2.32, 0.047, 0.046, shaft);
  for (const x of [0.36, 0.76, 1.16, 1.58, 2.14]) board(x, y, -1.13, 0.038, 0.082, 0.075, cream);
  round.push({ p: [0.87, y - 0.09, -1.03], s: [0.09, 0.065, 0.09], color: ink, rx: Math.PI / 2 });
  board(0.58, y, -1.14, 0.52, 0.092, 0.09, ink);
  round.push({ p: [0.87, y - 0.09, -1.12], s: [0.19, 0.14, 0.19], color: lure, rx: Math.PI / 2 });
}
board(-1.84, 2.05, -1.36, 2, 1.24, 0.17, ink);
board(-1.84, 2.05, -1.25, 1.86, 1.1, 0.06, "#216775");
balls.push(
  { p: [-1.72, 2.04, -1.16], s: [1.22, 0.64, 0.24], color: "#ffb32f" },
  { p: [-1.36, 2.1, -1.056], s: [0.093, 0.093, 0.06], color: ink },
);
for (const side of [-1, 1]) {
  board(-2.36, 2.04 + side * 0.09, -1.16, 0.32, 0.24, 0.06, "#ff8837", 0, -side * 0.45);
  board(-1.85, 2.04 + side * 0.275, -1.16, 0.36, 0.22, 0.06, "#ff8837", 0, -side * 0.3);
}
board(-1.82, 1.15, 1.24, 0.85, 0.1, 0.5, ink);
board(-1.82, 1.38, 1.24, 0.11, 0.44, 0.11, teak);
board(-1.82, 1.54, 1.24, 0.68, 0.4, 0.09, ink);
board(-1.82, 1.54, 1.3, 0.57, 0.28, 0.05, "#52d6e9");
for (const x of [-0.88, 1.43]) {
  board(x, 1.119, 1.25, 1.03, 0.05, 0.57, teak);
  for (let i = 0; i < 4; i++) {
    const cx = x - 0.36 + i * 0.24;
    balls.push({
      p: [cx, 1.22, 1.25],
      s: [0.175, 0.205, 0.175],
      color: ["#f94d25", "#ffce39", "#4cbef2", cream][i]!,
    });
    board(cx, 1.34, 1.25, 0.023, 0.14, 0.023, ink);
  }
}

export function TackleStall() {
  const idle = useRef<AvatarAnimation | undefined>("Idle");
  return (
    <group name="Toko Pancing Bayu">
      <group position={[-559, 0.2, -42]} rotation-y={TACKLE_VENDOR.yaw}>
        <OutdoorBatch items={timber} shadows={false} castShadow />
        <OutdoorBatch items={round} shape="round" />
        <OutdoorBatch items={balls} shape="foliage" />
        <Plang
          text="PANCING BAYU"
          sub="Alat pancing  •  Jual ikan"
          board={ink}
          frameColor={cream}
          textColor={cream}
          subColor="#ffc453"
          size={0.37}
          width={3.6}
          position={[0, 4.02, 1.67]}
        />
        {[-1, 1].map((side) => (
          <group key={side} position={[side * 2.4, 3.86, 1.79]}>
            <mesh>
              <torusGeometry args={[0.31, 0.093, 8, 24]} />
              <meshStandardMaterial color="#fe5224" />
            </mesh>
            {[0, 1, 2, 3].map((i) => (
              <mesh key={i} rotation-z={(i * Math.PI) / 2 + 0.59}>
                <torusGeometry args={[0.31, 0.098, 8, 4, 0.39]} />
                <meshStandardMaterial color={cream} />
              </mesh>
            ))}
          </group>
        ))}
        <group position={[0, 0.44, 0.57]}>
          <LodAvatar avatarId="npc-bang-bayu" lodId="tackle-bayu" animation={idle} />
        </group>
        <RigidBody type="fixed" colliders={false}>
          <CuboidCollider args={[3.2, 1.7, 1.7]} position={[0, 1.7, 0]} />
        </RigidBody>
      </group>
      <mesh position={[TACKLE_COUNTER[0], 0.216, TACKLE_COUNTER[2]]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.76, 0.87, 40]} />
        <meshBasicMaterial color="#ffdb50" />
      </mesh>
    </group>
  );
}
