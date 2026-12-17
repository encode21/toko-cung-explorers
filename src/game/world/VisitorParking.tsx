/** @jsxImportSource @/game/jsx */
import { OptionalAsset } from "@/game/engine/OptionalAsset";
import { useGLTF } from "@react-three/drei";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { type Mesh, MeshStandardMaterial } from "three";
import { VISITOR_PARKING } from "./jakarta";
import { OutdoorBatch, type OutdoorPart } from "./OutdoorBatch";
import { BAY_DEPTH, BAY_WIDTH } from "./visitor-parking";
import { pavingMaterial } from "./PavingMaterial";

const asphalt = pavingMaterial("#ffffff", false, true);
const painted = new MeshStandardMaterial({ vertexColors: true, roughness: 0.76 });
const pads: OutdoorPart[] = [],
  lines: OutdoorPart[] = [],
  stops: OutdoorPart[] = [],
  signs: OutdoorPart[] = [],
  edges: OutdoorPart[] = [];
const top = 0.05;
for (const { x, z, yaw, width, count } of VISITOR_PARKING) {
  // The local +Z edge meets the pavement. Leave the entire front open for turning.
  const part = (
    across: number,
    y: number,
    along: number,
    s: OutdoorPart["s"] = [1, 1, 1],
    color = "#ffffff",
  ): OutdoorPart => ({
    p: [
      x + across * Math.cos(yaw) + along * Math.sin(yaw),
      top + y,
      z - across * Math.sin(yaw) + along * Math.cos(yaw),
    ],
    s,
    ry: yaw,
    color,
  });
  pads.push(part(0, -0.05, 0, [width, 0.1, BAY_DEPTH], "#545859"));
  const rear = -BAY_DEPTH / 2;
  edges.push(part(0, 0.095, rear + 0.095, [width, 0.19, 0.19], "#b1ada2"));
  for (const side of [-1, 1])
    edges.push(
      part(side * (width / 2 - 0.095), 0.075, 0.095, [0.19, 0.15, BAY_DEPTH - 0.19], "#b1ada2"),
    );
  signs.push(part(-width / 2 + 0.47, 0, rear + 0.42));
  lines.push(part(0, 0.008, rear + 0.42, [count * BAY_WIDTH, 0.016, 0.1], "#f6f3de"));
  for (let i = 0; i <= count; i++) {
    const start = (i - count / 2) * BAY_WIDTH;
    lines.push(part(start, 0.008, 0.16, [0.1, 0.016, BAY_DEPTH - 0.6], "#f6f3de"));
    if (i < count) stops.push(part(start + BAY_WIDTH / 2, 0, rear + 1.08));
  }
}
// The eastern market apron is occupied by the bus shelter.
signs.push({ p: [79, top, 5.5], s: [1, 1, 1], color: "#fff" });
stops.push({ p: [81, top, 6], s: [1, 1, 1], color: "#fff" });
for (const side of [-1, 1])
  lines.push({ p: [81 + side * 1.75, 0.058, 8], s: [0.1, 0.016, 5.6], color: "#f6f3de" });
signs.push({ p: [-13.6, top, 5.1], s: [1, 1, 1], color: "#fff" });
function ParkingHardware() {
  const { nodes } = useGLTF("/assets/world/parking.glb");
  return (
    <>
      <OutdoorBatch
        items={signs}
        geometry={(nodes["ParkingSign"] as Mesh).geometry}
        material={painted}
        shadows={false}
      />
      <OutdoorBatch
        items={stops}
        geometry={(nodes["WheelStop"] as Mesh).geometry}
        material={painted}
        shadows={false}
      />
    </>
  );
}
export function VisitorParking() {
  return (
    <group name="VisitorParking">
      <OutdoorBatch items={pads} material={asphalt} shadows={false} />
      <OutdoorBatch items={lines} shadows={false} />
      <OutdoorBatch items={edges} shadows={false} />
      <OptionalAsset>
        <ParkingHardware />
      </OptionalAsset>
      <RigidBody type="fixed" colliders={false}>
        {pads.map(({ p, s, ry }, i) => (
          <CuboidCollider
            key={i}
            args={[s[0] / 2, s[1] / 2, s[2] / 2]}
            position={p}
            rotation={[0, ry!, 0]}
          />
        ))}
        {signs.map(({ p }, i) => (
          <CuboidCollider
            key={"post-" + i}
            args={[0.08, 1.1, 0.08]}
            position={[p[0], top + 1.1, p[2]]}
          />
        ))}
      </RigidBody>
    </group>
  );
}
