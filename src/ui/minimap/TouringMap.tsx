import { useState } from "react";
import { Camera, Navigation, Mountain, Waves, Trees, Landmark, Sailboat, Flag } from "lucide-react";
import {
  coastPath,
  lakePath,
  islandPath,
  plots,
  panoramas,
  tourPoint,
  pakisRoad,
} from "./touring-roads";
import { RegionMap } from "./RegionMap";
import { TripCard } from "./TripCard";
import { GameButton } from "@/ui/game-ui/GamePanel";
import { useHud } from "@/state/hud-store";
import { useGame } from "@/state/game-store";
import { useDungeon } from "@/game/dungeon/store";
import { useCommunity } from "@/game/social/community";
import { usePlaceStamps } from "@/game/adventure/place-stamps";
import {
  paths,
  restAreas,
  routes,
  nearest,
  activeBranch,
  selectedRoute,
} from "@/game/touring/model";

const icons = {
  gbk: Flag,
  mas: Mountain,
  tea: Trees,
  lake: Sailboat,
  pass: Mountain,
  bay: Waves,
  malang: Landmark,
};
const lines = routes.map((id) => ({
  id,
  points: paths[id].map(([x, , z]) => x + "," + z).join(" "),
}));
export function TouringMap({ current }: { current: string }) {
  const group = useCommunity((s) => s.inbox.touring);
  const actual = useGame(
    (s) => nearest(...tourPoint(s.playerPos[0], s.playerPos[2]))?.segment.route,
  );
  const branch = activeBranch(actual, group?.branch ?? "high");
  const { earned, offered } = usePlaceStamps();
  const dungeon = useDungeon((s) => !!s.data?.instance);
  const [selected, select] = useState("");
  function guide(id: "venue-gbk" | "venue-touring") {
    useGame.getState().setWaypoint(id);
    useHud.getState().setSheet(null);
  }
  return (
    <>
      <RegionMap
        className="touring-map"
        label="Touring Jakarta ke Malang"
        area={current === "touring" ? "touring" : null}
        viewBox={[-2810, -860, 12000, 11000]}
        project={tourPoint}
        places={restAreas.map((s) => {
          const Icon = icons[s.id];
          return {
            name: s.label,
            x: s.center[0],
            y: s.center[2],
            spawn: s.spawn,
            icon: <Icon size={17} />,
            active: s.id === selected,
            select: () => select(s.id),
            detail:
              group?.meeting === s.id
                ? "Titik kumpul rombongan"
                : earned && offered.includes(`tour-${s.id}`) && !earned.includes(`tour-${s.id}`)
                  ? "Turun di sini untuk stempel Paspor"
                  : "Tempat istirahat",
            keywords: {
              gbk: "Senayan Cilandak KKO Jakarta",
              mas: "Puncak Cisarua",
              tea: "Cianjur Soreang Rancabali",
              lake: "perahu dermaga",
              pass: "apel",
              bay: "pantai selatan Balekambang",
              malang: "Pakis Kayutangan",
            }[s.id],
          };
        })}
        title={
          <>
            <span>Touring · 25–35 menit</span>
            <h3>GBK ke Malang</h3>
            <p>Puncak · Ciwidey · Situ Patenggang</p>
          </>
        }
        info={
          <div className="airport-info">
            <TripCard />
            <p>
              Dari Jakarta, ikuti petunjuk ke Jl. Cilandak KKO dengan motor atau mobil pribadi. Di
              simpang Jl. Sagu, lurus ke Puncak. GBK bisa jadi titik kumpul.
            </p>
            <p>
              Di Situ Patenggang, ambil kiri lewat Batu atau kanan lewat pantai selatan. Keduanya
              bertemu di Malang. Ke Bromo, belok kiri di simpang Pakis. Kalau ke kanan, kamu masuk
              GT Pakis menuju Jakarta.
            </p>
            <p>
              <Camera size={15} aria-hidden /> Ruas jingga menandai lokasi Rekam panorama. Pelankan
              kendaraan hingga 50 km/jam. Untuk Panorama udara, berhenti di parkiran tempat
              istirahat.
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
        <defs>
          <pattern
            id="tour-fields"
            width="124"
            height="124"
            patternTransform="rotate(35)"
            patternUnits="userSpaceOnUse"
          >
            <rect width="124" height="124" fill="#c8d887" />
            <rect width="65" height="124" fill="#a4c572" />
          </pattern>
          <pattern id="tour-trees" width="610" height="550" patternUnits="userSpaceOnUse">
            <path d="M50 215l73-162 73 162zm260 220 80-171 80 171z" fill="#528a63" opacity=".28" />
          </pattern>
        </defs>
        <rect x="-40000" y="-10000" width="80000" height="32000" fill="#cde0b0" />
        <rect x="-40000" y="-10000" width="80000" height="32000" fill="url(#tour-trees)" />
        {lines.map(({ id, points }) => (
          <g key={id} strokeLinejoin="round" fill="none" opacity=".58">
            <polyline points={points} stroke="#92bc80" strokeWidth="1280" />
            <polyline points={points} stroke="#77ab73" strokeWidth="950" />
          </g>
        ))}
        {plots.map(({ d, city }, i) => (
          <path
            key={i}
            d={d}
            stroke={city ? "#e9ceb3" : "url(#tour-fields)"}
            strokeWidth={city ? 440 : 640}
            fill="none"
            strokeLinejoin="round"
          />
        ))}
        <path d={coastPath} fill="#75c3d3" stroke="#ffe3ad" strokeWidth="118" />
        <path d={lakePath} fill="#4facc1" stroke="#ddf6ed" strokeWidth="48" />
        <path d={islandPath} fill="#82a96c" />
        <path d="M-388 -282 L-158 850" stroke="#596c63" strokeWidth={58} strokeDasharray="100 60" />
        <path d={pakisRoad} fill="none" stroke="#fffef5" strokeWidth={35} />
        {lines.map(({ id, points }) => (
          <polyline
            key={id}
            points={points}
            fill="none"
            strokeWidth={94}
            strokeLinejoin="round"
            stroke={selectedRoute(id, branch) ? "#12617a" : "#fff9ea"}
          />
        ))}
        {panoramas.map(({ name, d, x, z }) => (
          <g key={name} aria-label={"Panorama " + name}>
            <path
              d={d}
              fill="none"
              stroke="#f4872b"
              strokeWidth="108"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <g transform={`translate(${x} ${z})`}>
              <circle r="210" fill="#a9481f" stroke="#fff5dd" strokeWidth="36" />
              <Camera x="-135" y="-135" size={270} color="white" />
            </g>
          </g>
        ))}
      </RegionMap>
      {current === "city" && (
        <div className="touring-start">
          <GameButton disabled={dungeon} onClick={() => guide("venue-touring")}>
            <Navigation size={18} /> Ke jalur Puncak
          </GameButton>
        </div>
      )}
    </>
  );
}
