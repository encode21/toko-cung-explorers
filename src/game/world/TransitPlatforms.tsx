/** @jsxImportSource @/game/jsx */
import { RigidBody, CuboidCollider } from "@react-three/rapier";
import { BRT_LEGS, BRT_STOPS } from "./transjakarta";
import { OutdoorBatch, type OutdoorPart } from "./OutdoorBatch";
import { RangeCull } from "./RangeCull";
import { Plang } from "./Plang";
import { ASPHALT_Y } from "./semanggi-mesh";

const red: OutdoorPart[] = [],
  rails: OutdoorPart[] = [],
  platform: OutdoorPart[] = [];
for (const { path } of BRT_LEGS) {
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!,
      b = path[i]!,
      dx = b.x - a.x,
      dz = b.z - a.z;
    const length = Math.hypot(dx, dz);
    red.push({
      p: [a.x + dx / 2, ASPHALT_Y + 0.004 + (i % 2) * 0.0005, a.z + dz / 2],
      s: [3.68, 0.006, length + (length < 2 ? 0.36 : 0.01)],
      ry: Math.atan2(dx, dz),
      color: "#973d38",
    });
  }
}
for (const stop of BRT_STOPS) {
  const [x, , z] = stop.board;
  const cos = Math.round(Math.cos(stop.yaw)),
    sin = Math.round(Math.sin(stop.yaw));
  const part = (
    side: number,
    y: number,
    along: number,
    w: number,
    h: number,
    d: number,
    color: string,
  ) => {
    platform.push({
      p: [x + cos * side + sin * along, y, z - sin * side + cos * along],
      s: [w, h, d],
      ry: stop.yaw,
      color,
    });
  };
  part(0, 0.14, 0, 1.62, 0.23, 13, "#a6acb2");
  part(-0.63, 0.26, 0, 0.21, 0.015, 13, "#ffc450");
  part(0, 3, 0, 1.82, 0.14, 12, "#f1f6fc");
  part(-0.89, 2.84, 0, 0.08, 0.27, 12, "#1a598f");
  for (const t of [-5.6, -2, 2, 5.6]) part(0.66, 1.55, t, 0.1, 2.85, 0.1, "#526378");
  part(0.43, 0.67, -0.3, 0.4, 0.13, 3, "#336486");
  for (const t of [-4, 4]) part(0.66, 1.26, t, 0.055, 1.85, 3.1, "#7ca0ac");
  for (const side of [-1, 1])
    rails.push({
      p: [x + sin * side * 6.1, 0.68, z + cos * side * 6.1],
      s: [0.09, 0.9, 0.09],
      color: "#fbb83e",
    });
}

export function TransJakarta() {
  return (
    <group name="TransJakarta">
      <OutdoorBatch items={red} shadows={false} />
      <OutdoorBatch items={platform} />
      <OutdoorBatch items={rails} shape="round" />
      <RigidBody type="fixed" colliders={false}>
        {BRT_STOPS.map(({ id, board: [x, , z], yaw }) => (
          <CuboidCollider
            key={id}
            args={[0.81, 0.115, 6.5]}
            position={[x, 0.14, z]}
            rotation={[0, yaw, 0]}
          />
        ))}
      </RigidBody>
      {BRT_STOPS.map(({ id, name, line, board: [x, , z], yaw }) => (
        <RangeCull key={id} x={x} z={z} range={110}>
          <Plang
            text={line + "  ·  " + name}
            sub="TransJakarta"
            mode="wall"
            size={0.32}
            board="#0a3669"
            position={[x, 3.44, z]}
            rotationY={yaw + Math.PI / 2}
            twoSided
          />
        </RangeCull>
      ))}
    </group>
  );
}
