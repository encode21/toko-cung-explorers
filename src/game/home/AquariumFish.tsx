/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { Matrix4, type Group, type InstancedMesh } from "three";
import { OptionalAsset } from "../engine/OptionalAsset";
import { reducedMotion } from "../vehicles/visual";
import { FishModel } from "../fishing/FishModel";
import { aquariums } from "./aquarium-models";
import { swimLane, swimPose } from "./aquarium-swim";
import type { HomeItem } from "./design";
import { useHomeDesign } from "./design-store";

function Swimmer({
  id,
  tankId,
  index,
  count,
}: {
  id: string;
  tankId: string;
  index: number;
  count: number;
}) {
  const fish = useHomeDesign((s) => s.displayFish?.[id]);
  const pivot = useRef<Group>(null);
  const time = useRef(0);
  const tank = aquariums[tankId]!;
  const lane = swimLane(tank, fish?.sizeCm ?? 0, index, count);
  const animated = !tank.frozen && !reducedMotion();
  useFrame((_, dt) => {
    if (!pivot.current || !animated) return;
    time.current += Math.min(dt, 0.12);
    const p = swimPose(lane, time.current);
    pivot.current.position.set(p.x, p.y, p.z);
    pivot.current.rotation.y = p.yaw;
  });
  if (!fish) return null;
  const start = swimPose(lane, 0);
  return (
    <group
      ref={pivot}
      name={"AquariumFish-" + id}
      position={[start.x, start.y, start.z]}
      rotation-y={start.yaw}
    >
      <OptionalAsset>
        <FishModel
          fishId={fish.fishId}
          sizeCm={fish.sizeCm}
          scale={lane.scale}
          animated={animated}
        />
      </OptionalAsset>
    </group>
  );
}

function Bubbles({ tankId }: { tankId: string }) {
  const ref = useRef<InstancedMesh>(null);
  const matrix = useMemo(() => new Matrix4(), []);
  const { width, height, base, depth, z } = aquariums[tankId]!.space;
  useFrame(({ clock }) => {
    const bubbles = ref.current;
    if (!bubbles) return;
    for (let i = 0; i < bubbles.count; i++) {
      const t = (clock.elapsedTime * (0.23 + (i % 3) * 0.031) + i * 0.37) % 1;
      const radius = Math.min(width, height) * (0.011 + 0.005 * (i % 3)) * Math.sin(t * Math.PI);
      matrix
        .makeScale(radius, radius, radius)
        .setPosition(
          width * (0.38 + Math.sin(t * 9 + i) * 0.033),
          base + t * height,
          z - depth * 0.23,
        );
      bubbles.setMatrixAt(i, matrix);
    }
    bubbles.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, 9]}>
      <sphereGeometry args={[1, 6, 4]} />
      <meshBasicMaterial color="#d6fcff" transparent opacity={0.73} depthWrite={false} />
    </instancedMesh>
  );
}

export function AquariumFish({ item, ids }: { item: HomeItem; ids: string[] }) {
  const occupants = ids.slice(0, item.aquarium);
  return (
    <>
      {occupants.map((id, index) => (
        <Swimmer key={id} id={id} tankId={item.id} index={index} count={occupants.length} />
      ))}
      {!aquariums[item.id]!.frozen && !reducedMotion() && <Bubbles tankId={item.id} />}
    </>
  );
}
