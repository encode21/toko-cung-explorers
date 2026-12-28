/** @jsxImportSource @/game/jsx */
import { Suspense } from "react";
import { MeshBasicMaterial } from "three";
import { ScreenPicture } from "../home/HomeScreen";
import { useGame } from "@/state/game-store";
import { BuildingDetail } from "../world/BuildingDetail";
import { OutdoorBatch } from "../world/OutdoorBatch";
import { Plang } from "../world/Plang";
import { BowlingLanes } from "./BowlingLane";
import { FLOORS } from "./interiors";
import { CINEMA, SCREEN, hallAt } from "./layout";

const glow = new MeshBasicMaterial({ toneMapped: false });
const signs = {
  arcade: ["CUNG ARCADE", "BINTANG KILAT", "Berdiri di alas warna di depan mesin"],
  cinema: ["BIOSKOP CUNG", "OYEN DAN LAYANG-LAYANG", "Duduk untuk menonton"],
  bowling: ["CUNG BOWLING", "STRIKE!", "Pilih lintasan di atas alas biru"],
} as const;

function Movie() {
  const inside = useGame((s) => hallAt(...s.playerPos) === CINEMA);
  return inside ? (
    <Suspense fallback={null}>
      <ScreenPicture display="tv" face={SCREEN} />
    </Suspense>
  ) : null;
}

export function EntertainmentBuildings() {
  return FLOORS.map(({ hall, solid, trim, cushions, round, lights, wall, accent }) => {
    const { kind, block: b, facing } = hall;
    const [title, game, hint] = signs[kind];
    return (
      <group
        key={kind}
        name={hall.label}
        position={[b.x, 0, b.z]}
        rotation-y={facing === 1 ? 0 : Math.PI}
      >
        <OutdoorBatch items={solid} shadows={false} castShadow />
        <BuildingDetail x={b.x} z={b.z} radius={28}>
          <OutdoorBatch items={trim} shadows={false} />
          <OutdoorBatch items={lights} material={glow} shadows={false} />
          {!!cushions.length && <OutdoorBatch items={cushions} shape="bevel" shadows={false} />}
          {!!round.length && <OutdoorBatch items={round} shape="round" shadows={false} />}
          <Plang
            text={title}
            sub={game}
            position={[0, 5.72, b.d / 2 + 0.09]}
            size={1.06}
            width={14}
            board={wall}
            frameColor={accent}
            subColor={accent}
            neon
          />
          <Plang
            text="KELUAR"
            position={[0, 4.86, b.d / 2 - 0.36]}
            rotationY={Math.PI}
            size={0.48}
            width={3.5}
            board="#157361"
            neon
          />
          {kind === "cinema" ? (
            <Movie />
          ) : (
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
          )}
          {kind === "bowling" && <BowlingLanes />}
        </BuildingDetail>
      </group>
    );
  });
}
