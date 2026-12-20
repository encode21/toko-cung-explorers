import { Flag, Navigation } from "lucide-react";
import { MX, MZ, PIER_X, PIT_BAY } from "@/game/mandalika/model";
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

export function MandalikaMap({ current }: { current: string }) {
  const [x, , z] = useGame((s) => s.playerPos);
  const dungeon = useDungeon((s) => !!s.data?.instance);
  const here = current === "mandalika";
  return (
    <div className="mandalika-map">
      <aside className="region-info">
        <div className="region-title">
          <span>
            <Flag size={16} /> Lombok
          </span>
          <h3>Sirkuit Mandalika</h3>
          <p>4,3 km · Searah jarum jam</p>
        </div>
        <p>
          {here
            ? "Panggil kendaraan lewat Garasi. Bengkel Jaya ada di ujung barat jalur pit."
            : "Naik yacht gratis dari Dermaga Cung di Jakarta. Pilih Mandalika sebagai tujuan."}
        </p>
        {here && (
          <p>Untuk pulang, turun dari kendaraan lalu pilih Dermaga dan naik yacht ke Jakarta.</p>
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
        <a href="/assets/mandalika/LICENSE.md" target="_blank" rel="noreferrer">
          Kredit aset · © OpenStreetMap
        </a>
      </aside>
      <svg viewBox="-1100 -330 1940 1840" aria-label="Peta Sirkuit Mandalika">
        {coast.map((points, i) => (
          <polygon key={i} points={points} fill="#a5c77c" stroke="#f9e2ae" strokeWidth="16" />
        ))}
        <path d="M-248 -34H248 M-648 196V146" stroke="#fcf2e1" strokeWidth="32" fill="none" />
        <polyline points={spur} stroke="#fcf2e1" strokeWidth="24" fill="none" />
        <polyline points={track} stroke="#fff6e6" strokeWidth="44" fill="none" />
        <polyline points={track} stroke="#425067" strokeWidth="27" fill="none" />
        <path
          d="M-95 -10L-75 0L-95 10 M305 -10L325 0L305 10 M-310 937l-21 15 27 3 M-241 536l-6 -20 -14 17"
          fill="#fff"
        />
        <path d="M90 -24V24" stroke="#e9314b" strokeWidth="16" />
        <circle cx={PIER_X} cy={196} r={16} fill="#006b89" stroke="#fff" strokeWidth="6" />
        <text x="-966" y="235">
          Dermaga
        </text>
        <circle
          cx={PIT_BAY.position[0] - MX}
          cy={PIT_BAY.position[2] - MZ}
          r={18}
          fill="#e5671e"
          stroke="#fff"
          strokeWidth="6"
        />
        <text x="-650" y="-105">
          Bengkel · Pit Car Meet
        </text>
        <circle
          cx={racePins.drag.x}
          cy={0}
          r={19}
          fill="#ffc443"
          stroke="#724321"
          strokeWidth={6}
        />
        <text x="90" y="-74">
          Start / Finis
        </text>
        <text x="-310" y="95">
          Drag 1v1
        </text>
        <text x="90" y="95">
          Tribun
        </text>
        <text x="-380" y="1110">
          Bukit 360°
        </text>
        {here && (
          <circle
            cx={x - MX}
            cy={z - MZ}
            r={31}
            fill="#157fff"
            stroke="#fff"
            strokeWidth="8"
            aria-label="Kamu di sini"
          />
        )}
      </svg>
    </div>
  );
}
