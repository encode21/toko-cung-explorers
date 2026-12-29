/** @jsxImportSource @/game/jsx */
import { lazy, useMemo } from "react";
import { MeshBasicMaterial } from "three";
import { OutdoorBatch } from "../world/OutdoorBatch";
import { Plang } from "../world/Plang";
import { HallDoor } from "./HallDoor";
import { HallColliders } from "./HallColliders";
import { playFloor } from "./interiors";
import type { Hall } from "./layout";
import type { PlayHall } from "./fronts";

const Cinema = lazy(() => import("./Cinema"));
const BowlingLanes = lazy(() => import("./BowlingLane").then((m) => ({ default: m.BowlingLanes })));
const glow = new MeshBasicMaterial({ toneMapped: false });
const signs = {
  arcade: ["BINTANG KILAT", "Berdiri di alas warna di depan mesin"],
  bowling: ["STRIKE!", "Pilih lintasan di atas alas biru"],
} as const;

function PlayRoom({ hall }: { hall: PlayHall }) {
  const { solid, trim, cushions, round, lights, wall, accent } = useMemo(
    () => playFloor(hall),
    [hall],
  );
  const { kind, block: b, facing } = hall;
  const [game, hint] = signs[kind];
  return (
    <>
      <HallColliders hall={hall} items={solid} />
      <group
        key={kind}
        name={hall.label}
        position={[b.x, 0, b.z]}
        rotation-y={facing === 1 ? 0 : Math.PI}
      >
        <OutdoorBatch items={solid} shadows={false} castShadow />

        <OutdoorBatch items={trim} shadows={false} />
        <OutdoorBatch items={lights} material={glow} shadows={false} />
        {!!cushions.length && <OutdoorBatch items={cushions} shape="bevel" shadows={false} />}
        {!!round.length && <OutdoorBatch items={round} shape="round" shadows={false} />}
        <Plang
          text="KELUAR"
          position={[0, 4.86, b.d / 2 - 0.36]}
          rotationY={Math.PI}
          size={0.48}
          width={3.5}
          board="#157361"
          neon
        />
        <Plang
          text={game}
          sub={hint}
          position={[0, 5.15, -b.d / 2 + 0.33]}
          size={0.96}
          width={14}
          board={wall}
          frameColor={accent}
          neon
        />
        {kind === "bowling" && <BowlingLanes />}
      </group>
    </>
  );
}

export default function HallInterior({ hall }: { hall: Hall }) {
  return (
    <>
      {hall.kind === "cinema" ? <Cinema /> : <PlayRoom hall={hall} />}
      <HallDoor exit hall={hall} />
    </>
  );
}
