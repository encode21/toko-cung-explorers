/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import type { Group } from "three";
import { GhostBody } from "../assets/StyledBatch";
import { vehicleParts } from "../assets/vehicles";
import { mobilityNow, useMobility } from "../mobility/store";
import type { RideModel } from "../vehicles/model";
import { replay, type Sample } from "./racing";
import { circuit } from "./track";

function Ghost({
  trace,
  model,
  start,
}: {
  trace: Sample[];
  model: RideModel;
  start: number | null;
}) {
  const mesh = useRef<Group>(null);
  const body = useMemo(() => vehicleParts(model, "#39bedc", true), [model]);
  useFrame(() => {
    if (!mesh.current) return;
    const p = start && replay(trace, mobilityNow() - start);
    mesh.current.visible = !!p;
    if (!p) return;
    mesh.current.position.set(p.x, 0.06, p.z);
    mesh.current.rotation.y = p.yaw;
  });
  return (
    <group ref={mesh} visible={false}>
      <GhostBody items={body} />
    </group>
  );
}

function Gate({ number, drag }: { number: number; drag: boolean }) {
  const i = (111 + Math.round((1075 * number) / 16)) % 1075;
  const at = circuit[i]!,
    next = circuit[i + 1]!;
  const x = drag ? -110 + 100 * number : number === 16 ? 90.5 : at.x;
  const yaw = drag ? Math.PI / 2 : Math.atan2(next.x - at.x, next.z - at.z);
  const color = number === (drag ? 4 : 16) ? "#ffb124" : "#29edff";
  return (
    <group position={[x, 0.08, drag ? 0 : at.z]} rotation-y={yaw}>
      {[-1, 1].map((sign) => (
        <mesh key={sign} position={[sign * 8.2, 2.8, 0]}>
          <boxGeometry args={[0.34, 5.6, 0.34]} />
          <meshBasicMaterial color={color} />
        </mesh>
      ))}
      <mesh position-y={5.55}>
        <boxGeometry args={[16.7, 0.36, 0.36]} />
        <meshBasicMaterial color={color} />
      </mesh>
      <mesh>
        <boxGeometry args={[16, 0.04, 0.6]} />
        <meshBasicMaterial color={color} transparent opacity={0.7} />
      </mesh>
    </group>
  );
}

export function RaceMarkers() {
  const race = useMobility((s) => s.race);
  const drag = race?.mode === "drag";
  return (
    <>
      {[-1, 1].map((side) => (
        <group key={side} position={[-110, 0.06, 3.5 * side]}>
          {[-1, 1].map((edge) => (
            <group key={edge}>
              <mesh position-z={edge * 1.65}>
                <boxGeometry args={[5, 0.02, 0.18]} />
                <meshBasicMaterial color="#ffca43" />
              </mesh>
              <mesh position-x={edge * 2.5}>
                <boxGeometry args={[0.18, 0.02, 3.5]} />
                <meshBasicMaterial color="#ffca43" />
              </mesh>
            </group>
          ))}
        </group>
      ))}
      {race?.status === "running" && (
        <>
          <Gate number={race.start ? race.gate + 1 : 0} drag={drag} />
          {!drag && race.ghost && race.ghostModel && (
            <Ghost model={race.ghostModel} trace={race.ghost} start={race.start} />
          )}
        </>
      )}
    </>
  );
}
