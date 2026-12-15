/** @jsxImportSource @/game/jsx */
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { Landmarks } from "@/game/venues/Landmarks";
import { serviceProgress, useWorkshop } from "./workshop";
import { EntryRing } from "@/game/home/EntryRing";
import { WORKSHOPS } from "@/game/world/expansion-plan";
import { OutdoorBatch, type OutdoorPart } from "@/game/world/OutdoorBatch";
import { RangeCull } from "@/game/world/RangeCull";

const shutterSlats: OutdoorPart[] = Array.from({ length: 13 }, (_, i) => ({
  p: [0, -0.27 * (i + 1), 0.084],
  s: [4.42, 0.036, 0.052],
  color: "#43555f",
}));

export function WorkshopBuilding({ lotId }: { lotId: string }) {
  const shutter = useRef<Group>(null);
  useFrame(() => {
    const service = useWorkshop.getState().service;
    const open = service?.lot.id === lotId ? Math.min(1, serviceProgress(service) * 3) : 0;
    if (shutter.current) shutter.current.scale.y = 1 - 0.974 * open;
  });
  return (
    <>
      <Landmarks name="service-hall" />
      <group ref={shutter} position={[0, 3.6, 3]} name={"shutter-" + lotId}>
        <mesh position-y={-1.76}>
          <boxGeometry args={[4.47, 3.52, 0.13]} />
          <meshStandardMaterial color="#819099" roughness={0.56} metalness={0.23} />
        </mesh>
        <OutdoorBatch items={shutterSlats} shadows={false} />
      </group>
    </>
  );
}

export function ServiceBays() {
  const active = useWorkshop((s) => !!s.service);
  if (active) return null;
  return WORKSHOPS.map(({ id, position: [x, , z], label }) => (
    <RangeCull key={id} x={x} z={z} range={90}>
      <EntryRing position={[x, 0, z]} label={label + " · Servis"} />
      <group position={[x, 0.105, z]} rotation-y={id === "bengkel-jaya" ? Math.PI / 2 : 0}>
        {[-1, 1].map((s) => (
          <mesh key={s} position-x={s * 1.7}>
            <boxGeometry args={[0.13, 0.025, 5.7]} />
            <meshBasicMaterial color="#ffce55" />
          </mesh>
        ))}
      </group>
    </RangeCull>
  ));
}
