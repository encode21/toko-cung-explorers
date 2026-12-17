import { useMountain } from "@/game/mountain/store";
import { usePatrolAlert } from "@/game/traffic/police";
import { useMobility } from "@/game/mobility/store";
import { useState } from "react";
import {
  ArrowUp,
  CornerUpLeft,
  CornerUpRight,
  Menu,
  MessageSquare,
  Footprints,
  Smartphone,
  Undo2,
} from "lucide-react";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { useDriveGuide } from "@/game/navigation/drive-guide";
import { FISHING_DROPOFF_RADIUS, FISHING_ENTRANCE } from "@/game/fishing/model";
import { nextTurn, streetAt } from "@/game/navigation/roads";
import { JAKARTA_DISTRICTS } from "@/game/world/jakarta";
import { useGang } from "@/game/gang/store";
import { Minimap } from "@/ui/minimap/Minimap";
import { UtilityBar } from "./UtilityBar";
import { StopGuidanceButton } from "./StopGuidanceButton";
import "./driving-hud.css";

const directions = { straight: ArrowUp, left: CornerUpLeft, right: CornerUpRight, back: Undo2 };
const links = [
  ["profile", "Profil"],
  ["daily-missions", "Kerja Sambilan"],
  ["delivery", "Pengiriman"],
  ["explore", "Jelajah"],
  ["daily-login", "Login Harian"],
  ["kulakan-book", "Buku Mbah"],
  ["beginner-guide", "Panduan Pemula"],
  ["settings", "Pengaturan"],
] as const;
const distance = (m: number) =>
  m < 1000 ? Math.round(m) + " m" : (m / 1000).toFixed(1).replace(".", ",") + " km";

export function DrivingHud({ touch }: { touch: boolean }) {
  const [open, toggle] = useState(false);
  const setSheet = useHud((s) => s.setSheet);
  const [x, y, z] = useGame((s) => s.playerPos);
  const pilot = useMountain((s) => s.flight?.pilot);
  const gang = useGang((s) => s.inside !== null);
  const chased = usePatrolAlert((s) => !!s.id);
  const police = useMobility((s) => s.traffic);
  const wait = police?.inspection;
  const guide = useDriveGuide();
  const fishing = useGame(
    (s) => (s.waypoint === "venue-fishing" || s.waypoint === "venue-yacht") && !s.guidanceMuted,
  );
  const atPier =
    fishing &&
    Math.hypot(x - FISHING_ENTRANCE[0], z - FISHING_ENTRANCE[2]) <= FISHING_DROPOFF_RADIUS;
  const turn = nextTurn(guide.points);
  const Arrow = directions[turn.turn];
  const district = JAKARTA_DISTRICTS.find(
    (d) => x >= d.minX && x <= d.maxX && z >= d.minZ && z <= d.maxZ,
  );
  const street = gang ? "Jalan Kampung" : (guide.points[0]?.name ?? streetAt({ x, y, z }));
  return (
    <div className="drive-ui">
      <button
        className="drive-map"
        type="button"
        data-hud-control
        aria-label="Perbesar peta"
        onClick={() => setSheet("map")}
      >
        <span>
          <Minimap follow navigation round size={touch ? 94 : 168} range={touch ? 195 : 255} />
          <b>U</b>
        </span>
        <strong>
          {pilot?.from === "mountain"
            ? "Gunung Cung"
            : gang
              ? "Kampung"
              : (district?.name ?? "Jakarta")}
        </strong>
        <small>{pilot ? "Cung Air · EC 135" : street}</small>
      </button>
      {!pilot && (
        <div className="drive-nav" data-hud-control>
          {atPier ? (
            <>
              <Footprints />
              <div>
                <strong>Jalan kaki</strong>
                <span>Ke ujung dermaga</span>
              </div>
            </>
          ) : (
            guide.points.length > 0 && (
              <>
                <Arrow
                  aria-label={
                    {
                      straight: "Lurus",
                      left: "Belok kiri",
                      right: "Belok kanan",
                      back: "Putar balik",
                    }[turn.turn]
                  }
                />
                <div>
                  <strong>{distance(turn.meters)}</strong>
                  <span>{turn.street}</span>
                </div>
                {turn.meters + 5 < guide.distance && <small>{distance(guide.distance)}</small>}
              </>
            )
          )}
          <StopGuidanceButton compact />
        </div>
      )}
      {!pilot && (chased || police?.warning || wait != null) && (
        <div role="status" className="drive-police">
          {chased && <strong>Polisi mengejar · Menepi dan berhenti 3 detik</strong>}
          {police?.warning && <strong>Batas 80 km/j · Kurangi kecepatan dalam 2 detik</strong>}
          {wait != null && (
            <span>
              {wait === 0
                ? "Pemeriksaan selesai · Silakan jalan"
                : z < -687
                  ? "Razia Semanggi · Berhenti " + distance(-687 - z) + " lagi"
                  : "Pemeriksaan · Berhenti " + wait + " dtk"}
            </span>
          )}
        </div>
      )}
      <div className="drive-actions" data-hud-control>
        <UtilityBar />
        <button aria-label="Chat" onClick={() => setSheet("chat")}>
          <MessageSquare />
        </button>
        <button aria-label="Handphone" onClick={() => setSheet("phone")}>
          <Smartphone />
        </button>
        <button aria-label="Menu" aria-expanded={open} onClick={() => toggle(!open)}>
          <Menu />
        </button>
        {open && (
          <nav>
            {links.map(([id, label]) => (
              <button key={id} onClick={() => setSheet(id)}>
                {label}
              </button>
            ))}
          </nav>
        )}
      </div>
    </div>
  );
}
