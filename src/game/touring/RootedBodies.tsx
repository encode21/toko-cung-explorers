/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { CylinderCollider, RigidBody } from "@react-three/rapier";
import { useRef, useState } from "react";
import { useGame } from "@/state/game-store";
import { rootedNear, type Fixture } from "../world/roadside";

/** Walkers bump into the trunks and posts around them. Vehicles already sweep the fixtures. */
export function RootedBodies() {
  const [near, show] = useState<Fixture[]>([]);
  const scan = useRef(0);
  useFrame(({ clock }) => {
    if (clock.elapsedTime < scan.current) return;
    scan.current = clock.elapsedTime + 0.3;
    const [x, y, z] = useGame.getState().playerPos;
    const next = rootedNear(x, z, y);
    if (next.length !== near.length || next.some((f, i) => f !== near[i])) show(next);
  });
  return near.map(({ id, x, y, z, radius }) => (
    <RigidBody
      key={id}
      type="fixed"
      colliders={false}
      userData={{ roadsideTree: true, cameraPassThrough: true }}
    >
      <CylinderCollider args={[1.3, radius]} position={[x, y + 1.2, z]} />
    </RigidBody>
  ));
}
