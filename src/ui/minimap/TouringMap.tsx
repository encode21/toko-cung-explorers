import { useState } from "react";
import { MapPin, Navigation } from "lucide-react";
import { RegionMap } from "./RegionMap";
import { GameButton } from "@/ui/game-ui/GamePanel";
import { useHud } from "@/state/hud-store";
import { useGame } from "@/state/game-store";
import { useDungeon } from "@/game/dungeon/store";
import { useCommunity } from "@/game/social/community";
import {
  paths,
  restAreas,
  routes,
  nearest,
  activeBranch,
  selectedRoute,
} from "@/game/touring/model";

const lines = routes.map((id) => ({
  id,
  points: paths[id].map(([x, , z]) => x + "," + z).join(" "),
}));
export function TouringMap({ current }: { current: string }) {
  const group = useCommunity((s) => s.inbox.touring);
  const actual = useGame((s) => nearest(s.playerPos[0], s.playerPos[2])?.segment.route);
  const branch = activeBranch(actual, group?.branch ?? "high");
  const dungeon = useDungeon((s) => !!s.data?.instance);
  const [selected, select] = useState("");
  function guide(id: "venue-gbk" | "venue-touring") {
    useGame.getState().setWaypoint(id);
    useHud.getState().setSheet(null);
  }
  return (
    <RegionMap
      className="airport-map"
      label="Touring Jakarta ke Malang"
      area={current === "touring" ? "touring" : null}
      viewBox={[-9160, -860, 10080, 11000]}
      project={(x, z) => [x, z]}
      places={restAreas.map((s) => ({
        name: s.label,
        x: s.center[0],
        y: s.center[2],
        spawn: s.spawn,
        icon: <MapPin size={16} />,
        active: s.id === selected,
        select: () => select(s.id),
        detail: group?.meeting === s.id ? "Titik kumpul rombongan" : "Tempat istirahat",
      }))}
      title={
        <>
          <span>Touring · 25–35 menit</span>
          <h3>GBK ke Malang</h3>
          <p>Puncak · Ciwidey · Situ Patenggang</p>
        </>
      }
      info={
        <div className="airport-info">
          <p>
            Naik motor atau mobil pribadi lewat Cilandak KKO. Di Situ Patenggang, belok kanan lewat
            Batu atau lurus ke pantai selatan.
          </p>
          {group && (
            <p>
              Ketua memilih {group.branch === "high" ? "Batu" : "pantai selatan"}. Kumpul di{" "}
              {restAreas.find((s) => s.id === group.meeting)?.label}.
            </p>
          )}
          <p>
            Perjalanan tersimpan saat melewati tempat istirahat. Buat rombongan lewat Bareng di
            daftar teman.
          </p>
          {current === "city" && (
            <>
              <GameButton disabled={dungeon} onClick={() => guide("venue-gbk")}>
                <Navigation size={16} /> Ke GBK
              </GameButton>
              <GameButton disabled={dungeon} onClick={() => guide("venue-touring")}>
                <Navigation size={16} /> Ke jalur Puncak
              </GameButton>
            </>
          )}
          <p>
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
              © OpenStreetMap contributors
            </a>{" "}
            ·{" "}
            <a href="/assets/touring/LICENSE.md" target="_blank" rel="noreferrer">
              Copernicus DEM
            </a>
          </p>
        </div>
      }
    >
      <rect x="-9160" y="-860" width="10080" height="11000" fill="#b1cfac" />
      <path
        d="M -9160 10140 L -9160 4600 Q -8740 9400 -6810 9770 L 920 9840 V10140Z"
        fill="#78b8c1"
      />
      <path d="M-388 -282 L-158 850" stroke="#596c63" strokeWidth={58} strokeDasharray="100 60" />
      {lines.map(({ id, points }) => (
        <polyline
          key={id}
          points={points}
          fill="none"
          strokeWidth={78}
          strokeLinejoin="round"
          stroke={selectedRoute(id, branch) ? "#12617a" : "#fff9ea"}
        />
      ))}
    </RegionMap>
  );
}
