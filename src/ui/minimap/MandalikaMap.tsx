import { useState } from "react";
import { RegionMap } from "./RegionMap";
import { MapPoiIcon } from "./MapPoiIcon";
import { MAP_PALETTE } from "./map-palette";
import { Flag, Navigation, Ship, Timer } from "lucide-react";
import { MANDALIKA_DOCK, MX, MZ, PIER_X, PIT_BAY } from "@/game/mandalika/model";
import { access, circuit, coastline } from "@/game/mandalika/track";
import { racePins } from "@/game/mandalika/racing";
import { useDungeon } from "@/game/dungeon/store";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { GameButton } from "@/ui/game-ui/GamePanel";
import "./mandalika-map.css";

const track = circuit.map((p) => Math.round(p.x) + "," + Math.round(p.z)).join(" ");
const coast = coastline.map((p) => p.map((pt) => pt.join(",")).join(" "));
const spur = access.map((p) => Math.round(p.x) + "," + Math.round(p.z)).join(" ");

const places = [
  { name: "Dermaga", x: PIER_X, z: 196, icon: <Ship /> },
  {
    name: "Bengkel · Pit Car Meet",
    x: PIT_BAY.position[0] - MX,
    z: PIT_BAY.position[2] - MZ,
    icon: <MapPoiIcon kind="workshop" />,
  },
  { name: "Start / Finis", x: racePins.lap.x, z: racePins.lap.z, icon: <Flag /> },
  { name: "Drag 1v1", x: racePins.drag.x, z: racePins.drag.z, icon: <Timer /> },
];
export function MandalikaMap({ current }: { current: string }) {
  const [selected, select] = useState<string | null>(null);
  const dungeon = useDungeon((s) => !!s.data?.instance);
  const here = current === "mandalika";
  // Start on the circuit, but allow zooming out to the full playable coast.
  const [range] = useState(() => {
    const [x, , z] = useGame.getState().playerPos;
    return here && (Math.abs(x - MX) > 950 || Math.abs(z - MZ - 490) > 750) ? 1 : 0.64;
  });
  return (
    <RegionMap
      className="mandalika-map"
      area={here ? "mandalika" : null}
      viewBox={[-1700, -1040, 3400, 3060]}
      initialRange={range}
      places={places.map(({ name, x, z, icon }) => ({
        name,
        x,
        y: z,
        icon,
        spawn: x === PIER_X ? MANDALIKA_DOCK.spawn : [MX + x, 0.88, MZ + z],
        active: selected === name,
        select: () => select(name),
      }))}
      label="Peta Sirkuit Mandalika"
      project={(x, z) => [x - MX, z - MZ]}
      title={
        <>
          <span>
            <Flag size={16} /> Lombok
          </span>
          <h3>Sirkuit Mandalika</h3>
          <p>4,3 km · Searah jarum jam</p>
        </>
      }
      info={
        <>
          <p className="world-map-caption">
            {here
              ? "Panggil kendaraan lewat Garasi. Bengkel Jaya ada di ujung barat jalur pit."
              : "Naik yacht gratis dari Dermaga Cung di Jakarta. Pilih Mandalika sebagai tujuan."}
          </p>
          {here && (
            <p className="world-map-caption">
              Untuk pulang, turun dari kendaraan lalu pilih Dermaga dan naik yacht ke Jakarta.
            </p>
          )}
          {current === "city" && (
            <GameButton
              disabled={dungeon}
              onClick={() => {
                if (dungeon) return;
                useGame.getState().setGuidanceMuted(false);
                useGame.getState().setWaypoint("venue-yacht");
                useHud.getState().setSheet(null);
              }}
            >
              <Navigation size={16} /> Arah ke dermaga
            </GameButton>
          )}
        </>
      }
      footer={
        <div className="region-foot">
          <a href="/assets/mandalika/LICENSE.md" target="_blank" rel="noreferrer">
            Kredit aset · © OpenStreetMap
          </a>
        </div>
      }
    >
      {coast.map((points, i) => (
        <polygon
          key={i}
          points={points}
          fill={MAP_PALETTE.ground}
          stroke={MAP_PALETTE.sand}
          strokeWidth="16"
        />
      ))}
      <path
        d="M-248 -34H248 M-648 196V146"
        stroke={MAP_PALETTE.walk}
        strokeWidth="32"
        fill="none"
      />
      <polyline points={spur} stroke={MAP_PALETTE.walk} strokeWidth="24" fill="none" />
      <polyline points={track} stroke="#fff6e6" strokeWidth="44" fill="none" />
      <polyline points={track} stroke="#425067" strokeWidth="27" fill="none" />
      <path
        d="M-95 -10L-75 0L-95 10 M305 -10L325 0L305 10 M-310 937l-21 15 27 3 M-241 536l-6 -20 -14 17"
        fill="#fff"
      />
      <path d="M90 -24V24" stroke="#e9314b" strokeWidth="16" />
      <text x="-35" y="490">
        Tribun
      </text>
      <text x="-380" y="1110">
        Bukit 360°
      </text>
    </RegionMap>
  );
}
