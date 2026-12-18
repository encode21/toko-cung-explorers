/** @jsxImportSource @/game/jsx */
import { Suspense } from "react";
import { Text } from "@react-three/drei";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { MeshBasicMaterial } from "three";
import { GearObject } from "@/game/garasi/GearObject";
import type { GearFinish } from "@/game/garasi/racing-livery";
import { useGarasi } from "@/game/garasi/store";
import { OutdoorBatch, type OutdoorPart } from "@/game/world/OutdoorBatch";
import type { Vec3 } from "@/game/world/layout";
import { SHOWROOM_GEAR_DISPLAY } from "./gear-display";

const { position, width, depth, height } = SHOWROOM_GEAR_DISPLAY;
const frame = "#222c38";
const interior = "#51606b";
const shelf = "#daa569";
const cream = "#fff1d9";
const center = 2.03;
const front = -depth / 2;
const displaySlots = 4;
const helmetShelves = [1.02, 1.92];

function box(p: Vec3, s: Vec3, color: string): OutdoorPart {
  return { p, s, color };
}

const frameParts = [
  box([0, 0.31, 0], [width, 0.62, depth], frame),
  box([0, 0.62, 0], [width - 0.1, 0.12, depth - 0.04], shelf),
  box([0, 1.95, 0.59], [width - 0.1, 2.68, 0.16], interior),
  box([0, height - 0.175, 0], [width, 0.35, depth], frame),
  ...[-width / 2 + 0.06, 0, width / 2 - 0.06].map((x) =>
    box([x, 1.98, 0], [0.12, 2.64, depth], frame),
  ),
  ...helmetShelves.map((y) => box([center, y - 0.05, -0.02], [3.92, 0.1, 1.18], shelf)),
  ...Array.from({ length: displaySlots }, (_, i) =>
    box([-center + (1.5 - i) * 0.935, 2.35, -0.045], [0.05, 0.28, 0.045], frame),
  ),
  box([-center, 2.49, -0.045], [3.62, 0.055, 0.055], frame),
  box([0, 0.18, front - 0.005], [width - 0.24, 0.08, 0.018], "#d1a372"),
];
const rackLight = new MeshBasicMaterial({ toneMapped: false });
const strip = [box([0, 2.96, front + 0.03], [width - 0.24, 0.038, 0.03], cream)];

// The rack stays stocked in the scene while the catalog is loading, without inventing prices.
const displayHelmets: GearFinish[] = [
  { id: "hijau-ojol", color: "#1f9d55" },
  { id: "retro-krem", color: "#e9dcc0" },
  { id: "merah-sporty", color: "#c42f2f" },
  { id: "hitam-kaca", color: "#1d2024" },
];
const displayJackets: GearFinish[] = [
  { id: "hijau-ojol", color: "#1f9d55", trim: "#0f3d24" },
  { id: "hitam-hijau", color: "#1f2326", trim: "#27b35a" },
  { id: "oranye-kilat", color: "#ef7d22", trim: "#2a2a2a" },
  { id: "biru-kurir", color: "#1f5fae", trim: "#f2c230" },
];

/** One static retail cabinet, facing the open showroom aisle. */
export function ShowroomGearDisplay() {
  const helmets = useGarasi((state) => state.data?.catalog.helmet) ?? displayHelmets;
  const jackets = useGarasi((state) => state.data?.catalog.jacket) ?? displayJackets;
  return (
    <group name="ShowroomGearDisplay" position={position}>
      <OutdoorBatch items={frameParts} shape="bevel" shadows={false} />
      <OutdoorBatch items={strip} material={rackLight} shadows={false} />
      {helmets.slice(0, displaySlots).map((item, i) => (
        <group
          key={"helmet-" + item.id}
          position={[
            center + (i % 2 === 0 ? 0.85 : -0.85),
            helmetShelves[i < 2 ? 1 : 0]! + 0.364,
            0,
          ]}
          rotation-y={Math.PI + (i % 2 === 0 ? 0.48 : -0.48)}
          scale={1.24}
        >
          <GearObject kind="helmet" item={item} />
        </group>
      ))}
      {jackets.slice(0, displaySlots).map((item, i) => (
        <group
          key={"jacket-" + item.id}
          position={[-center + (1.5 - i) * 0.935, 1.91, -0.045]}
          rotation-y={Math.PI}
          scale={[1.03, 1.48, 1.22]}
        >
          <GearObject kind="jacket" item={item} />
        </group>
      ))}
      <Suspense fallback={null}>
        <Text
          position={[center, 3.17, front - 0.013]}
          rotation-y={Math.PI}
          color={cream}
          fontSize={0.22}
          letterSpacing={0.1}
        >
          HELM
        </Text>
        <Text
          position={[-center, 3.17, front - 0.013]}
          rotation-y={Math.PI}
          color={cream}
          fontSize={0.22}
          letterSpacing={0.1}
        >
          JAKET
        </Text>
      </Suspense>
      <RigidBody type="fixed" colliders={false} name="ShowroomGearCabinet">
        <CuboidCollider args={[width / 2, height / 2, depth / 2]} position={[0, height / 2, 0]} />
      </RigidBody>
    </group>
  );
}
