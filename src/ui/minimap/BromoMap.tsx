import { useBromoTrip } from "@/game/bromo/trip";
import { useTollRoute } from "@/game/airport/model";
import { useEffect, useState } from "react";
import {
  House,
  Navigation,
  Mountain,
  Tent,
  Sunrise,
  Waves,
  Wind,
  Trees,
  Landmark,
  Flag,
  Binoculars,
  MountainSnow,
} from "lucide-react";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { landmarkSpawn, routes, landmarks } from "@/game/bromo/model";
import { useMobility } from "@/game/mobility/store";
import { resumeBromo } from "@/game/mountain/store";
import { connectionId, useChannels } from "@/net/channel-store";
import { worldRequest } from "@/services/world/client";
import { GameButton } from "../game-ui/GamePanel";
import { RegionMap } from "./RegionMap";
import { MapPoiIcon } from "./MapPoiIcon";
import "./bromo-map.css";

const project = (x: number, z: number) =>
  [500 + (x + 5400) * 0.064, 48 + (z + 9900) * 0.048] as const;
const icons: Record<(typeof landmarks)[number][0], React.ReactNode> = {
  "GT Pakis": <MapPoiIcon kind="gate" />,
  Tumpang: <House />,
  Ngadas: <House />,
  "Pos Jemplang": <Flag />,
  Savana: <Trees />,
  "Bukit Teletubbies": <Mountain />,
  "Kemah Savana": <Tent />,
  "Pasir Berbisik": <Wind />,
  "Lautan Pasir": <Waves />,
  "Cemoro Lawang": <House />,
  "Gua Kaldera": <Mountain />,
  "Parkir Kawah": <MapPoiIcon kind="parking" />,
  "Pura Luhur Poten": <Landmark />,
  "Kawah Bromo": <MountainSnow />,
  "Gunung Batok": <Mountain />,
  Widodaren: <Mountain />,
  Dingklik: <Binoculars />,
  "Bukit Cinta": <Binoculars />,
  "Bukit King Kong": <Mountain />,
  "Penanjakan 1": <Sunrise />,
};
const lines = Object.entries(routes).map(([key, path]) => (
  <polyline
    key={key}
    points={path
      .filter((_, i) => i % 5 === 0)
      .map((p) => project(...p).join(","))
      .join(" ")}
    fill="none"
    stroke={key === "walk" ? "#975634" : key === "sand" ? "#ffd475" : "#fff7dc"}
    strokeWidth={key === "walk" ? 3 : 6}
    strokeDasharray={key === "walk" ? "3 4" : undefined}
    strokeLinejoin="round"
    strokeLinecap="round"
  />
));

export function BromoMap({ current }: { current: string }) {
  const [index, select] = useState(() => {
    const [x, , z] = useGame.getState().playerPos;
    if (current !== "bromo") return landmarks.findIndex(([name]) => name === "Kawah Bromo");
    const distance = (i: number) => Math.hypot(landmarks[i]![1] - x, landmarks[i]![2] - z);
    return landmarks.reduce((nearest, _, i) => (distance(i) < distance(nearest) ? i : nearest), 0);
  });
  const [label, x, z] = landmarks[index]!;
  const player = useGame((s) => s.playerPos);
  const [start] = useState(() =>
    current === "bromo" ? project(player[0], player[2]) : project(-5400, -5600),
  );
  const vehicleId = useBromoTrip((s) => s.vehicleId);
  const vehicle = useMobility((s) => s.vehicles?.find((v) => v.id === vehicleId));
  const room = useChannels((s) => s.lease?.channel);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (current !== "city" || !room) return;
    let live = true;
    worldRequest<{ saved: boolean }>("bromo", { action: "saved", room, connectionId })
      .then((r) => live && setSaved(r.saved))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [current, room]);
  const parked = vehicle && project(vehicle.pose.x, vehicle.pose.z);
  return (
    <RegionMap
      className="bromo-map"
      area={current === "bromo" ? "bromo" : null}
      viewBox={[0, 0, 900, 730]}
      label="Peta rute Bromo"
      coverPoint={start}
      places={landmarks.map(([name, a, b], i) => {
        const [x, y] = project(a, b);
        return {
          name,
          x,
          y,
          spawn: landmarkSpawn(name),
          icon: icons[name],
          active: i === index,
          select: () => select(i),
        };
      })}
      project={project}
      title={
        <>
          <span>
            <Mountain size={16} /> Malang · Bromo
          </span>
          <h3>{label === "GT Pakis" ? "GT Pakis · Bandara Malang" : label}</h3>
          <p>
            {current === "bromo"
              ? Math.round(Math.hypot(player[0] - x, player[2] - z)).toLocaleString("id-ID") +
                " m dari sini"
              : "Lewat Malang tanpa tol, Tol Cawang, atau jet dari Soekarno-Hatta."}
          </p>
        </>
      }
      info={
        <>
          {label === "GT Pakis" && (
            <p>
              Terminal Abdulrachman Saleh ada di samping gerbang. Panggil kendaraan dan ikuti jalan
              ke Tumpang, Ngadas, lalu Pos Jemplang. Dari Bromo, belok kanan sebelum gerbang untuk
              kembali ke Malang tanpa tol.
            </p>
          )}
          {current === "bromo" && (
            <GameButton
              className="bromo-map-home"
              onClick={() => {
                useHud.getState().setSheet(null);
                useBromoTrip.setState({ panel: "home", talk: null });
              }}
            >
              <House size={16} aria-hidden /> Pulang ke Jakarta
            </GameButton>
          )}
          {current === "city" && (
            <GameButton
              onClick={() => {
                useGame.getState().setWaypoint("venue-bromo");
                useTollRoute.setState({ airport: false });
                useHud.getState().setSheet(null);
              }}
            >
              <Navigation size={16} /> Arah ke gerbang
            </GameButton>
          )}
          {current === "city" && saved && (
            <GameButton
              disabled={busy}
              onClick={() => {
                setBusy(true);
                resumeBromo()
                  .catch((e) =>
                    useGame
                      .getState()
                      .setToast(e instanceof Error ? e.message : "Belum bisa lanjut ke Bromo."),
                  )
                  .finally(() => setBusy(false));
              }}
            >
              <Navigation size={16} /> Lanjut ke Bromo
            </GameButton>
          )}
        </>
      }
      footer={
        <div className="region-foot">
          <p>
            Panggil Trail MX atau Fulus Reptil dari Garasi untuk lanjut ke Lautan Pasir dan
            Penanjakan. Kamu juga bisa menunggangi pet dewasa atau menyewa jip di Jemplang.
          </p>

          <a href="/assets/bromo/LICENSE.md" target="_blank" rel="noreferrer">
            Elevasi · Copernicus GLO-30 | Jalan · © OpenStreetMap contributors
          </a>
        </div>
      }
    >
      <image href="/assets/bromo/relief.webp?v=cemoro-2" width="900" height="730" />
      {lines}
      <polyline
        points={[-9535, -8495].map((x) => project(x, 2180).join(",")).join(" ")}
        stroke="#fff7dc"
        strokeWidth={6}
        strokeLinecap="round"
      />
      {parked && (
        <g className="bromo-map-parked" transform={`translate(${parked.join(" ")})`}>
          <rect x="-8" y="-6" width="16" height="12" rx="3" />
          <text y="19">Kendaraanmu</text>
        </g>
      )}
    </RegionMap>
  );
}
