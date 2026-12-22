import { useState } from "react";
import { RegionMap } from "./RegionMap";
import { MapPoiIcon } from "./MapPoiIcon";
import { BOOTHS } from "@/game/bromo/toll";
import { Navigation, Plane, Building2, TowerControl } from "lucide-react";
import { useTollRoute, AIRPORT_STAIRS } from "@/game/airport/model";
import { useDungeon } from "@/game/dungeon/store";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { GameButton } from "@/ui/game-ui/GamePanel";
import { MAP_PALETTE } from "./map-palette";

export function AirportMap({ current }: { current: string }) {
  const dungeon = useDungeon((s) => !!s.data?.instance);
  const [selected, select] = useState("");
  const [range] = useState(() => {
    const [x, , z] = useGame.getState().playerPos;
    return current === "bandara" && (Math.abs(x - 3000) > 420 || Math.abs(z + 3000) > 440)
      ? 1
      : 0.7;
  });
  const places = [
    {
      name: "Gerbang tol",
      x: BOOTHS.airport.x,
      y: BOOTHS.airport.z,
      icon: <MapPoiIcon kind="gate" />,
    },
    { name: "Tangga jet", x: AIRPORT_STAIRS[0], y: AIRPORT_STAIRS[2], icon: <Plane /> },
    { name: "Terminal", x: 3200, y: -3090, icon: <Building2 /> },
    { name: "Menara kontrol", x: 3270, y: -2830, icon: <TowerControl /> },
    { name: "Hanggar", x: 3120, y: -2670, icon: <MapPoiIcon kind="warehouse" /> },
  ];
  return (
    <RegionMap
      className="airport-map"
      label="Denah Bandara Soekarno-Hatta"
      area={current === "bandara" ? "bandara" : null}
      viewBox={[2350, -3750, 1300, 1500]}
      initialRange={range}
      project={(x, z) => [x, z]}
      places={places.map((p) => ({
        ...p,
        active: p.name === selected,
        select: () => select(p.name),
      }))}
      title={
        <>
          <span>
            <Plane size={16} /> Tangerang
          </span>
          <h3>Bandara Soekarno-Hatta</h3>
          <p>Jet pribadi ke Bromo · Rp500.000</p>
        </>
      }
      info={
        <div className="airport-info">
          <p>
            Masuk lewat Gerbang Tol Cawang dengan mobil pribadi, pilih Bandara sebelum gardu, atau
            ikut teman sebagai penumpang. Pemilik jet membayar dari kas dan mengajak teman di tangga
            pesawat.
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
      <rect x="2350" y="-3750" width="1300" height="1500" fill={MAP_PALETTE.ground} />
      <rect x="2800" y="-3550" width="40" height="1100" fill="#425067" />
      <path d="M2820 -3530v1060" stroke="white" strokeWidth="4" strokeDasharray="30 20" />
      <rect x="2900" y="-3280" width="260" height="560" fill={MAP_PALETTE.parking} />
      <path
        d="M2820 -3180H3045V-2915H2820 M2950 -3053H3060"
        stroke={MAP_PALETTE.walk}
        strokeWidth="18"
        fill="none"
      />
      <g fill={MAP_PALETTE.store} stroke={MAP_PALETTE.storeLine} strokeWidth="4">
        <rect x="3160" y="-3155" width="80" height="260" rx="10" />
        <rect x="3055" y="-2715" width="130" height="90" rx="6" />
        <circle cx="3270" cy="-2830" r="28" />
      </g>
    </RegionMap>
  );
}
