/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { Billboard, Text } from "@react-three/drei";
import { useMemo, useRef } from "react";
import type { Group } from "three";
import { GhostBody } from "../assets/StyledBatch";
import { vehicleParts } from "../assets/vehicles";
import { mobilityNow, useMobility } from "../mobility/store";
import type { RideModel } from "../vehicles/model";
import { useHud } from "@/state/hud-store";
import { Plang } from "../world/Plang";
import { MX, MZ } from "./model";
import { racePins, replay, watching, type RacePin, type Sample } from "./racing";
import { circuit, rejoinPoint } from "./track";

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

function Destination({ target }: { target: (typeof racePins)[RacePin] }) {
  const { x, z, name, color } = target;
  const marker = useRef<Group>(null);
  useFrame(({ camera }) => {
    if (!marker.current) return;
    const d = Math.hypot(camera.position.x - MX - x, camera.position.z - MZ - z);
    marker.current.scale.setScalar(Math.max(0.6, d / 32));
  });
  return (
    <group position={[x, 0.1, z]} ref={marker}>
      <Billboard>
        <Text
          position-y={5}
          fontSize={1.1}
          color="white"
          outlineColor={color}
          outlineWidth={0.14}
          renderOrder={12}
          material-depthTest={false}
          material-depthWrite={false}
        >
          {name}
        </Text>
        <mesh position-y={3.6} rotation-z={Math.PI} renderOrder={11}>
          <coneGeometry args={[0.73, 1.1, 4]} />
          <meshBasicMaterial color="#ffbf25" depthTest={false} depthWrite={false} />
        </mesh>
      </Billboard>
    </group>
  );
}

export function RaceMarkers() {
  const race = useMobility((s) => s.race);
  const pin = useHud((s) => s.racePin);
  const drag = race?.mode === "drag";
  return (
    <>
      <Plang
        mode="post"
        text="START"
        sub="TIME TRIAL"
        position={[racePins.lap.x, 0, -9.6]}
        board={racePins.lap.color}
        rotationY={-Math.PI / 2}
        width={3.6}
        size={0.8}
        twoSided
      />
      <Plang
        mode="post"
        text="DRAG"
        sub="1v1  ·  400 m"
        position={[racePins.drag.x, 0, 9.6]}
        board={racePins.drag.color}
        rotationY={-Math.PI / 2}
        width={3.6}
        size={0.8}
        twoSided
      />
      <Plang
        mode="post"
        text="PIT"
        sub="CAR MEET"
        position={[-213, 0, -11]}
        board={racePins.meet.color}
        rotationY={-Math.PI / 2}
        width={4}
        size={0.85}
        twoSided
      />
      {pin && !watching(race) && <Destination target={racePins[pin]} />}
      {[-1, 1].map((side) => (
        <group key={side} position={[racePins.drag.x, 0.06, 3.5 * side]}>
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
          {race.recovering ? (
            <Destination target={rejoinPoint(race.position)} />
          ) : (
            <Gate number={race.start ? race.gate + 1 : 0} drag={drag} />
          )}
          {!drag && race.ghost && race.ghostModel && (
            <Ghost model={race.ghostModel} trace={race.ghost} start={race.start} />
          )}
        </>
      )}
    </>
  );
}
