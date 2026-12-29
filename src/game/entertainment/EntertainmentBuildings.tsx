/** @jsxImportSource @/game/jsx */
import { useMemo } from "react";
import { MeshBasicMaterial } from "three";
import { CinemaFacade } from "./CinemaFacade";
import { HallDoor } from "./HallDoor";
import { HALLS } from "./layout";
import { playFront, type PlayHall } from "./fronts";
import { BuildingDetail } from "../world/BuildingDetail";
import { OutdoorBatch } from "../world/OutdoorBatch";
import { Plang } from "../world/Plang";

const glow = new MeshBasicMaterial({ toneMapped: false });
function PlayFront({ hall }: { hall: PlayHall }) {
  const { trim, lights, wall, accent } = useMemo(() => playFront(hall), [hall]);
  const b = hall.block;
  return (
    <>
      <OutdoorBatch items={trim} shadows={false} />
      <OutdoorBatch items={lights} material={glow} shadows={false} />
      <Plang
        text={hall.label.toUpperCase()}
        sub={hall.kind === "arcade" ? "BINTANG KILAT" : "STRIKE!"}
        position={[0, 5.72, b.d / 2 + 0.09]}
        size={1.06}
        width={14}
        board={wall}
        frameColor={accent}
        subColor={accent}
        neon
      />
    </>
  );
}

export function EntertainmentBuildings() {
  return HALLS.map((hall) => {
    const { block: b, kind, facing } = hall;
    return (
      <BuildingDetail key={kind} x={b.x} z={b.z} radius={29}>
        <group name={hall.label} position={[b.x, 0, b.z]} rotation-y={facing === 1 ? 0 : Math.PI}>
          {hall.kind === "cinema" ? <CinemaFacade /> : <PlayFront hall={hall} />}
        </group>
        <HallDoor hall={hall} />
      </BuildingDetail>
    );
  });
}
