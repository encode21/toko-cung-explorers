/** @jsxImportSource @/game/jsx */
import { Billboard, Text } from "@react-three/drei";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { Suspense, useEffect, useState } from "react";
import { useChannels } from "@/net/channel-store";
import { worldRequest } from "@/services/world/client";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { useWheelSetup } from "../assets/cars/use-wheel-setup";
import { DisplayVehicle } from "../garasi/DisplayVehicle";
import { mobilityNow } from "../mobility/store";
import { VEHICLE_DEFINITIONS } from "../vehicles/definitions";
import { MX, MZ } from "./model";
import { checkedRaceBoard, meetBays, meetParking, type RaceBoard } from "./racing";

type Entry = RaceBoard["entries"][number];
const width = meetBays.count * meetBays.pitch;

function Exhibit({ entry, near }: { entry: Entry; near: boolean }) {
  const setup = useWheelSetup(entry.model, near ? (entry.tuning ?? undefined) : undefined);
  return (
    <group name={"meet-" + entry.id}>
      <group rotation-y={meetBays.yaw} position-y={setup?.lift ?? 0}>
        <DisplayVehicle
          model={entry.model}
          color={entry.color}
          setup={setup}
          tuning={entry.tuning}
          fallback={!near}
        />
        <mesh
          rotation-x={-Math.PI / 2}
          position-y={0.01 - (setup?.lift ?? 0)}
          scale={[1.3, 2.9, 1]}
        >
          <circleGeometry args={[1, 32]} />
          <meshBasicMaterial color="#101624" transparent opacity={0.46} depthWrite={false} />
        </mesh>
      </group>
      {near && (
        <Billboard position={[0, 2.45, 0]}>
          <Text
            fontSize={0.51}
            anchorY="bottom"
            color={entry.mine ? "#ffd35c" : "#ffffff"}
            outlineColor="#133246"
            outlineWidth={0.065}
            maxWidth={4.8}
            textAlign="center"
          >
            {entry.name + "\n" + entry.votes + " suara"}
          </Text>
        </Billboard>
      )}
    </group>
  );
}

/** These are weekly snapshots, separate from the player's drivable vehicle and its seats. */
export function CarMeet() {
  const room = useChannels((s) => s.lease?.channel);
  const panel = useHud((s) => s.sheet === "racing");
  const [parked, setParked] = useState<ReturnType<typeof meetParking>>([]);
  const x = useGame((s) => {
    const [px, , pz] = s.playerPos;
    return Math.abs(pz - MZ) < 85
      ? Math.round((px - MX) / meetBays.pitch) * meetBays.pitch
      : Infinity;
  });
  const nearby = Math.abs(x) < 290;
  const inPit = useGame((s) => s.playerPos[2] - MZ < -10 && s.playerPos[2] - MZ > -48);
  useEffect(() => {
    if (!room || panel || !nearby) return;
    let live = true;
    async function refresh() {
      try {
        const board = await worldRequest<RaceBoard>("adventure", {
          action: "board",
          room,
          class: "Sport",
          mode: "lap",
        });
        if (live) setParked(meetParking(checkedRaceBoard(board).entries, mobilityNow()));
      } catch {
        // A failed refresh leaves the last display in place and never blocks the track.
      }
    }
    void refresh();
    const timer = setInterval(refresh, meetBays.refreshMs);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [room, panel, nearby]);
  return (
    <group position={[0, 0, meetBays.z]}>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[width / 2, 0.08, 2.95]} position={[0, 0.08, 0]} />
        {parked.map(({ entry, x: spot }) => {
          const { half, centerY } = VEHICLE_DEFINITIONS[entry.model].collision;
          return (
            <CuboidCollider
              key={entry.id}
              args={[...half]}
              position={[spot, 0.17 + centerY, 0]}
              rotation={[0, meetBays.yaw, 0]}
            />
          );
        })}
      </RigidBody>
      <mesh position-y={0.08} receiveShadow>
        <boxGeometry args={[width, 0.16, 5.9]} />
        <meshStandardMaterial color="#414954" />
      </mesh>
      <mesh position={[0, 0.16, 2.94]}>
        <boxGeometry args={[width, 0.09, 0.13]} />
        <meshStandardMaterial color="#ffd351" />
      </mesh>
      {parked.map(({ entry, x: spot }) => {
        const distance = Math.abs(spot - x);
        if (distance > 77) return null;
        return (
          <group key={entry.id} position={[spot, 0.17, 0]}>
            <Suspense fallback={null}>
              <Exhibit entry={entry} near={inPit && distance < 23} />
            </Suspense>
          </group>
        );
      })}
    </group>
  );
}
