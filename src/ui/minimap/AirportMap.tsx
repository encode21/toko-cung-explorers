import { useState } from "react";
import { RegionMap } from "./RegionMap";
import { MapPoiIcon } from "./MapPoiIcon";
import { BOOTHS } from "@/game/bromo/toll";
import { Navigation, Plane, Ticket, ParkingSquare, TowerControl } from "lucide-react";
import { useTollRoute, CHECK_IN, CGK, PARKING, GATE } from "@/game/airport/model";
import { useDungeon } from "@/game/dungeon/store";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { GameButton } from "@/ui/game-ui/GamePanel";
import { airportBlocks, airportPaths } from "./airport-layout";
import { MAP_PALETTE } from "./map-palette";

export function AirportMap({ current }: { current: string }) {
  const dungeon = useDungeon((s) => !!s.data?.instance);
  const [selected, select] = useState("");
  const [range] = useState(() => {
    const [x, , z] = useGame.getState().playerPos;
    return current === "bandara" && (Math.abs(x - 3155) > 290 || Math.abs(z + 3000) > 175)
      ? 1
      : 0.25;
  });
  const places = [
    {
      name: "Gerbang tol",
      x: BOOTHS.airport.x,
      y: BOOTHS.airport.z,
      spawn: [BOOTHS.airport.x, 0.83, BOOTHS.airport.z + 10],
      icon: <MapPoiIcon kind="gate" />,
    },
    { name: "Parkir", x: PARKING[0], y: PARKING[1], icon: <ParkingSquare /> },
    { name: "Check-in", x: CHECK_IN[0], y: CHECK_IN[2], icon: <Ticket /> },
    { name: "Garbarata A1", x: GATE[0], y: GATE[2], spawn: GATE, icon: <Plane /> },
    {
      name: "Menara kontrol",
      x: CGK.x + 22,
      y: CGK.z + 149,
      spawn: [CGK.x + 35, 0.83, CGK.z + 149],
      icon: <TowerControl />,
    },
    {
      name: "Hanggar",
      x: 3120,
      y: -2670,
      spawn: [3168, 0.83, -2670],
      icon: <MapPoiIcon kind="warehouse" />,
    },
  ] as const;
  return (
    <RegionMap
      className="airport-map"
      label="Denah Bandara Soekarno-Hatta"
      area={current === "bandara" ? "bandara" : null}
      viewBox={[2300, -3750, 1710, 1500]}
      initialRange={range}
      project={(x, z) => [x, z]}
      places={places.map((p) => ({
        ...p,
        spawn: "spawn" in p ? p.spawn : [p.x, 0.83, p.y],
        active: p.name === selected,
        select: () => select(p.name),
      }))}
      title={
        <>
          <span>
            <Plane size={16} /> Tangerang
          </span>
          <h3>Bandara Soekarno-Hatta</h3>
          <p>CGK → Malang (MLG) · Rp500.000</p>
        </>
      }
      info={
        <div className="airport-info">
          <p>
            Pilih Bandara di Tol Cawang. Parkir di depan terminal, lalu ikuti garis jingga ke konter
            check-in.
          </p>
          <p>
            Pilih Malang atau lanjut ke Pos Jemplang. Setelah bayar, ikuti garis hijau ke garbarata
            A1. Pintu pesawat ada di kiri.
          </p>
          <p>
            Jalur putus-putus mengitari terminal menuju apron dan landasan. Kamu bisa berjalan kaki
            di sana.
          </p>
          {current === "bandara" && (
            <p>Untuk pulang, keluar lewat gerbang di sisi barat bandara dengan mobil pribadi.</p>
          )}
          {current === "city" && (
            <GameButton
              disabled={dungeon}
              onClick={() => {
                if (dungeon) return;
                useGame.getState().setGuidanceMuted(false);
                useGame.getState().setWaypoint("venue-airport");
                useTollRoute.setState({ airport: true });
                useHud.getState().setSheet(null);
              }}
            >
              <Navigation size={16} /> Arah ke bandara
            </GameButton>
          )}
        </div>
      }
    >
      <rect x="2300" y="-3750" width="1710" height="1500" fill={MAP_PALETTE.ground} />
      {airportBlocks.map(([x, z, w, h, fill], i) => (
        <rect key={i} x={x} y={z} width={w} height={h} fill={fill} />
      ))}
      {airportPaths.map(([d, color, width, dash]) => (
        <path
          key={d}
          d={d}
          stroke={color}
          strokeWidth={width}
          strokeDasharray={dash || undefined}
          fill="none"
        />
      ))}
      <text
        x={3430}
        y={-3040}
        transform="rotate(-90 3430 -3040)"
        textAnchor="middle"
        fill="white"
        stroke="#465564"
        strokeWidth={6}
        paintOrder="stroke"
        fontSize={16}
        fontWeight={800}
      >
        LANDASAN 18 / 36
      </text>
    </RegionMap>
  );
}
