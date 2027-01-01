/** @jsxImportSource @/game/jsx */
import { CuboidCollider } from "@react-three/rapier";
import { DelayedBody } from "./DelayedBody";
import { CylinderGeometry } from "three";
import { ArchitectureBatch } from "../world/ArchitectureBatch";
import { OutdoorBatch, type OutdoorPart } from "../world/OutdoorBatch";
import { Plang } from "../world/Plang";

// Square hip roofs in two tiers, over a shaded brick arcade.
const hip = new CylinderGeometry(0.14, Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4);
const masonry: OutdoorPart[] = [{ p: [0, 2, -6], s: [30, 10, 12], color: "#774633", brick: true }];
const frame: OutdoorPart[] = [
  { p: [0, 6.96, 1], s: [31, 0.42, 7], color: "#603932" },
  { p: [0, 6.68, 1], s: [30.8, 0.15, 6.8], color: "#f2ca85" },
  { p: [0, 4, 0.33], s: [30, 0.22, 1], color: "#edce99" },
  { p: [0, 9.21, -3.5], s: [16, 0.65, 9.2], color: "#573f35" },
];
const glass: OutdoorPart[] = [];
const roof: OutdoorPart[] = [
  { p: [0, 8.5, -3.5], s: [31.2, 2.8, 16.8], color: "#b14e31" },
  { p: [0, 10.82, -3.5], s: [19, 2.7, 11], color: "#c65f38" },
];
for (let x = -15; x <= 15; x += 5) {
  masonry.push({ p: [x, 1.86, 2.9], s: [0.74, 9.7, 0.74], color: "#b55e40", brick: true });
  frame.push({ p: [x, 6.3, 2.9], s: [1.06, 0.54, 1.06], color: "#ebbd83" });
}
for (let x = -13.75; x < 15; x += 2.5) {
  glass.push(
    { p: [x, 1.66, 0.06], s: [2.37, 4.3, 0.1], color: "#47727a" },
    { p: [x, 5.35, 0.06], s: [2.37, 2.3, 0.1], color: "#80a5ac" },
  );
}

export function ArrivalHall() {
  return (
    <group position={[-8518, 374.7, 2260]} rotation-y={Math.PI / 2}>
      <ArchitectureBatch items={masonry} surface="masonry" />
      <ArchitectureBatch items={glass} surface="glazing" />
      <OutdoorBatch items={frame} shadows={false} />
      <OutdoorBatch items={roof} geometry={hip} />
      <DelayedBody type="fixed" colliders={false}>
        <CuboidCollider args={[15, 5, 6]} position={[0, 2, -6]} />
        {Array.from({ length: 7 }, (_, k) => (
          <CuboidCollider key={k} args={[0.37, 4.85, 0.37]} position={[-15 + 5 * k, 1.86, 2.9]} />
        ))}
      </DelayedBody>
      <Plang
        text="ABDULRACHMAN SALEH"
        sub="MLG   •   MALANG    /    KEDATANGAN"
        size={0.94}
        width={20}
        board="#153748"
        position={[0, 5.25, 4.97]}
        neon
      />
    </group>
  );
}
