import { useMemo, useState } from "react";
import {
  BedDouble,
  ConciergeBell,
  Fish,
  Martini,
  Navigation,
  Palmtree,
  Ship,
  Store,
  Waves,
} from "lucide-react";
import { BAR, LAGOONS, LOBBY, SERIBU_DOCK, SX, TACKLE_HUT, VILLAS } from "@/game/seribu/model";
import { useDungeon } from "@/game/dungeon/store";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { GameButton } from "@/ui/game-ui/GamePanel";
import { RegionMap } from "./RegionMap";
import { drawSeribu } from "./seribu-layout";

const places = [
  {
    name: "Dermaga",
    detail: "Speedboat ke Jakarta",
    x: SERIBU_DOCK.boarding[0] - SX,
    z: SERIBU_DOCK.boarding[2],
    spawn: SERIBU_DOCK.spawn,
    icon: <Ship />,
  },
  { name: "Vila Laut", detail: "Empat vila di utara", x: 24, z: -83, icon: <BedDouble /> },
  {
    name: "Suite Senja",
    x: VILLAS[0]!.x,
    z: VILLAS[0]!.z,
    spawn: [SX - 93, 1.08, 24],
    icon: <BedDouble />,
  },
  {
    name: "Lobi Resor",
    ...LOBBY,
    spawn: [SX + LOBBY.x - 5, 1.08, LOBBY.z + 3],
    icon: <ConciergeBell />,
  },
  { name: "Bar Pantai", ...BAR, spawn: [SX + BAR.x, 1.08, BAR.z - 5], icon: <Martini /> },
  {
    name: "Kolam Pancing",
    detail: "Lempar kail dari tepian kolam di timur laut",
    x: LAGOONS[3]![0],
    z: LAGOONS[3]![1],
    spawn: [SX + 14, 1.08, -22],
    icon: <Fish />,
  },
  { name: "Kolam Renang", x: -31, z: 23, spawn: [SX - 31, 1.08, 35], icon: <Waves /> },
  {
    name: "Toko Pancing",
    detail: "Beli pancing atau jual ikan",
    ...TACKLE_HUT,
    spawn: [SX + TACKLE_HUT.x, 1.08, TACKLE_HUT.z + 4],
    icon: <Store />,
  },
  {
    name: "Gosong Pasir",
    detail: "Berenang untuk memancing di pulau kecil",
    x: -26,
    z: -105,
    icon: <Fish />,
  },
] as const;
const bounds = [-165, -170, 320, 320] as const;
export function SeribuMap({ current }: { current: string }) {
  const here = current === "seribu";
  const dungeon = useDungeon((s) => !!s.data?.instance);
  const [selected, select] = useState<string | null>(null);
  const chart = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1280;
    const ctx = canvas.getContext("2d")!;
    ctx.scale(4, 4);
    ctx.translate(-bounds[0], -bounds[1]);
    drawSeribu(ctx);
    return canvas.toDataURL();
  }, []);
  const [range] = useState(() => {
    const [x, , z] = useGame.getState().playerPos;
    return here && (Math.abs(x - SX) > 115 || z > 80 || z < -115) ? 1 : 0.72;
  });
  return (
    <RegionMap
      className="seribu-map"
      area={here ? "seribu" : null}
      viewBox={bounds}
      label="Peta Kepulauan Seribu"
      initialRange={range}
      project={(x, z) => [x - SX, z]}
      places={places.map((p) => ({
        ...p,
        y: p.z,
        spawn: "spawn" in p ? p.spawn : [SX + p.x, 1.08, p.z],
        active: selected === p.name,
        select: () => select(p.name),
      }))}
      title={
        <>
          <span>
            <Palmtree size={16} /> Laut Jawa
          </span>
          <h3>Kepulauan Seribu</h3>
        </>
      }
      info={
        <>
          <p className="world-map-caption">
            {here
              ? "Pancing ikan di pantai, dermaga, atau Kolam Pancing. Untuk pulang, naik speedboat di dermaga barat laut."
              : "Naik speedboat gratis dari sisi selatan Dermaga Cung di Jakarta."}
          </p>
          {current === "city" && (
            <GameButton
              disabled={dungeon}
              onClick={() => {
                useGame.getState().setGuidanceMuted(false);
                useGame.getState().setWaypoint("venue-speedboat");
                useHud.getState().setSheet(null);
              }}
            >
              <Navigation size={16} /> Arah ke speedboat
            </GameButton>
          )}
        </>
      }
    >
      <rect x="-1000" y="-1000" width="2000" height="2000" fill="#89dcd4" />
      <image x={bounds[0]} y={bounds[1]} width={320} height={320} href={chart} />
    </RegionMap>
  );
}
