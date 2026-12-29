/** @jsxImportSource @/game/jsx */
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import type { OutdoorPart } from "../world/OutdoorBatch";
import type { Hall } from "./layout";

export function HallColliders({ hall, items }: { hall: Hall; items: OutdoorPart[] }) {
  const [cx, , cz] = hall.point(0, hall.block.d / 2 - 0.16);
  return (
    <RigidBody type="fixed" colliders={false}>
      {/* Keep the exit closed until the city takes over, even when a menu blocks the ring. */}
      <CuboidCollider args={[2.45, 2.1, 0.16]} position={[cx, 2.1, cz]} />
      {items.map(({ p: [u, y, v], s: [w, h, d] }, i) => {
        const [x, , z] = hall.point(u, v);
        return <CuboidCollider key={i} args={[w / 2, h / 2, d / 2]} position={[x, y, z]} />;
      })}
    </RigidBody>
  );
}
