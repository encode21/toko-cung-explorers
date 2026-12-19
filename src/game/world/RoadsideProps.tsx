/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { mobilityNow } from "../mobility/store";
import { registerFixtures, useFalls, type Fall, type Fixture, type Lamp } from "./roadside";
import { CulledOutdoorBatch, OutdoorBatch } from "./OutdoorBatch";

export function Falling({
  base,
  fall,
  children,
}: {
  base: Fixture;
  fall: Fall;
  children: ReactNode;
}) {
  const root = useRef<Group>(null);
  useFrame(() => {
    if (!root.current) return;
    const age = Math.max(0, (mobilityNow() - fall.at) / 1000);
    const u = Math.min(1, age / (base.kind === "lamp" ? 0.96 : 1.24));
    const rebound = Math.max(0, age - (base.kind === "lamp" ? 0.96 : 1.24));
    root.current.rotation.x =
      (base.kind === "tree" ? 1.33 : 1.555) * (0.23 * u + 0.77 * u * u) -
      0.09 * Math.abs(Math.sin(rebound * 13)) * Math.exp(-rebound * 6);
  });
  return (
    <group position={[base.x, base.y + 0.09, base.z]} rotation={[0, fall.yaw, 0]}>
      <group ref={root}>
        <group rotation={[0, -fall.yaw, 0]}>
          <group position={[-base.x, -base.y, -base.z]}>{children}</group>
        </group>
      </group>
    </group>
  );
}

export function StreetLamps({ lamps }: { lamps: Lamp[] }) {
  const byId = useFalls((s) => s.byId);
  useEffect(() => registerFixtures(lamps.map((l) => l.base)), [lamps]);
  const parts = useMemo(
    () => lamps.flatMap((l) => (byId.has(l.base.id) ? [] : l.parts)),
    [lamps, byId],
  );
  return (
    <>
      <CulledOutdoorBatch items={parts} />
      {lamps
        .filter((l) => byId.has(l.base.id))
        .map(({ base, parts }) => (
          <Falling key={base.id} base={base} fall={byId.get(base.id)!}>
            <OutdoorBatch items={parts} />
          </Falling>
        ))}
    </>
  );
}
