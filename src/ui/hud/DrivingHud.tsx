import { atGate, nearest, routeName, tourRegion } from "@/game/touring/model";
import {
  useCommunity,
  openCommunity,
  enterConvoy,
  refreshInbox,
  type Convoy,
} from "@/game/social/community";
import { useChannels } from "@/net/channel-store";
import { RaceHud } from "./adventure/Racing";
import { inMandalika } from "@/game/mandalika/model";
import { inBromo } from "@/game/bromo/model";
import { useMountain } from "@/game/mountain/store";
import { usePatrolAlert, usePolice } from "@/game/traffic/police";
import { mobilityCommand, useMobility } from "@/game/mobility/store";
import { useVehicleInput } from "@/game/vehicles/runtime";
import { memo, useState } from "react";
import { ArrowUp, CornerUpLeft, CornerUpRight, Footprints, Undo2, X } from "lucide-react";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { useDriveGuide } from "@/game/navigation/drive-guide";
import { FISHING_DROPOFF_RADIUS, FISHING_ENTRANCE } from "@/game/fishing/model";
import { nextTurn, streetAt } from "@/game/navigation/roads";
import { JAKARTA_DISTRICTS } from "@/game/world/jakarta";
import { useGang } from "@/game/gang/store";
import { Minimap } from "@/ui/minimap/Minimap";
import { DrivingMinimap } from "@/ui/minimap/DrivingMinimap";
import { HudActionMenu } from "./HudActionMenu";
import { HudMenuArtwork } from "./HudMenuArtwork";
import { PhoneAppArtwork } from "./PhoneAppArtwork";
import { PhoneShortcut } from "./PhoneShortcut";
import { useModernHud } from "@/state/game-settings";
import { UtilityBar, WeatherAndClock } from "./UtilityBar";
import { HANDOVER_RADIUS, parkedForDelivery } from "@/game/delivery/dropoff";
import { ParcelShortcut } from "./DeliveryTracking";
import { StopGuidanceButton } from "./StopGuidanceButton";
import "./driving-hud.css";

const directions = { straight: ArrowUp, left: CornerUpLeft, right: CornerUpRight, back: Undo2 };
const links = [
  ["profile", "Profil"],
  ["daily-missions", "Misi"],
  ["delivery", "Pengiriman"],
  ["explore", "Jelajah"],
  ["daily-login", "Login Harian"],
  ["kulakan-book", "Buku Mbah"],
  ["beginner-guide", "Panduan Pemula"],
  ["help", "Panduan kontrol"],
  ["settings", "Pengaturan"],
] as const;
const distance = (m: number) =>
  m < 1000 ? Math.round(m) + " m" : (m / 1000).toFixed(1).replace(".", ",") + " km";

function convoyHint(ride: Convoy) {
  if (ride.gate) return ride.route[ride.gate]?.[0] ?? `${ride.finished}/${ride.count} tiba`;
  if (ride.ready) return ride.count < 2 ? "Teman belum ikut" : "Tunggu di sini";
  if (ride.reason === "stop") return "Berhenti di sini";
  if (ride.reason === "car") return "Cek mobilmu";
  return "Ke Jalan Utama";
}

export function DrivingHud({ touch }: { touch: boolean }) {
  const modern = useModernHud();
  const clockOnDash = useVehicleInput((s) => !!s.cabinVehicleId && s.cabinClock);
  const setSheet = useHud((s) => s.setSheet);
  const [x, y, z] = useGame((s) => s.playerPos);
  const pilot = useMountain((s) => s.flight?.pilot);
  const gang = useGang((s) => s.inside !== null);
  const chased = usePatrolAlert((s) => !!s.id);
  const busted = usePatrolAlert((s) => s.busted);
  const police = useMobility((s) => s.traffic);
  const wait = police?.inspection;
  const { line, atWindow, papers } = usePolice();
  const ride = useCommunity((s) => s.ride);
  const offer = useCommunity((s) => s.inbox.convoy);
  const channel = useChannels((s) => s.lease?.channel);
  const showOffer = !ride && !gang && offer && offer.room === channel;
  const [joining, setJoining] = useState(false);
  async function join() {
    if (!offer || joining) return;
    setJoining(true);
    try {
      await enterConvoy(offer.id);
    } catch (error) {
      useGame.getState().setToast(error instanceof Error ? error.message : "Gagal ikut konvoi.");
      void refreshInbox().catch(() => {});
    } finally {
      setJoining(false);
    }
  }
  const guide = useDriveGuide();
  const toDoor = guide.door ? Math.hypot(x - guide.door.x, z - guide.door.z) : Infinity;
  const atCustomer = toDoor <= HANDOVER_RADIUS;
  // Also right after driving past the stop, when the route would lead around the block.
  const walkToDoor =
    guide.door && (guide.distance < 15 || toDoor < 20) && parkedForDelivery({ x, z }, guide.door);
  const fishing = useGame(
    (s) =>
      (s.waypoint === "venue-fishing" ||
        s.waypoint === "venue-nelayan" ||
        s.waypoint === "venue-yacht") &&
      !s.guidanceMuted,
  );
  const atPier =
    fishing &&
    Math.hypot(x - FISHING_ENTRANCE[0], z - FISHING_ENTRANCE[2]) <= FISHING_DROPOFF_RADIUS;
  const turn = nextTurn(guide.points);
  const Arrow = directions[turn.turn];
  const district = JAKARTA_DISTRICTS.find(
    (d) => x >= d.minX && x <= d.maxX && z >= d.minZ && z <= d.maxZ,
  );
  const pakis = atGate(x, z);
  const bromo = !pakis && inBromo(x, z);
  const mandalika = inMandalika(x, z);
  const tour = !bromo && !gang && !pilot && tourRegion(x, z) ? nearest(x, z)?.segment : undefined;
  const street = mandalika
    ? "Sirkuit Mandalika"
    : bromo
      ? z > 2300
        ? "Tol Malang"
        : z > -1800 && x < -8000
          ? "Malang • Jemplang"
          : "Tengger"
      : gang
        ? "Jalan Kampung"
        : (guide.points[0]?.name ?? streetAt({ x, y, z }));
  return (
    <div className="drive-ui" data-road={!pilot || undefined}>
      <button
        className="drive-map"
        type="button"
        data-hud-control
        aria-label="Perbesar peta"
        onClick={() => setSheet("map")}
      >
        {pilot ? (
          <span>
            <Minimap follow navigation round size={touch ? 94 : 168} range={touch ? 195 : 255} />
            <b>U</b>
          </span>
        ) : (
          <DrivingMinimap touch={touch} />
        )}
        <strong>
          {pilot?.from === "mountain"
            ? "Gunung Cung"
            : gang
              ? "Kampung"
              : pakis
                ? "Pakis"
                : bromo
                  ? "Bromo"
                  : mandalika
                    ? "Mandalika"
                    : tour
                      ? routeName(tour)
                      : (district?.name ?? "Jakarta")}
        </strong>
        <small>{pilot ? "Cung Air · EC 135" : pakis || tour ? "Touring" : street}</small>
      </button>
      {!pilot && mandalika && <RaceHud />}
      {!pilot && !bromo && !mandalika && (
        <div className="drive-nav" data-hud-control>
          {atCustomer || walkToDoor ? (
            <div className="parcel-arrival">
              <strong>Turun & ambil dus</strong>
              <span>{distance(toDoor)} ke tujuan</span>
            </div>
          ) : atPier ? (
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
          <ParcelShortcut driving />
          {showOffer && (
            <button
              type="button"
              className="convoy-status convoy-join"
              disabled={joining}
              onClick={join}
            >
              {joining ? "Bergabung…" : "Ikut konvoi"}
              <span>Keliling Jakarta</span>
            </button>
          )}
          {ride && ride.gate !== null && !gang && (
            <button className="convoy-status" type="button" onClick={() => openCommunity("club")}>
              {ride.gate === ride.route.length
                ? "Finis"
                : ride.gate
                  ? `Konvoi ${ride.gate}/${ride.route.length - 1}`
                  : ride.started
                    ? "Ke titik awal"
                    : `${ride.readyCount}/2 mobil siap`}
              <span>{convoyHint(ride)}</span>
            </button>
          )}
          {showOffer ? (
            <button
              type="button"
              className="drive-stop"
              aria-label="Sembunyikan ajakan konvoi"
              onClick={() =>
                useCommunity.setState((s) => ({
                  dismissedRide: offer.id,
                  inbox: { ...s.inbox, convoy: null },
                }))
              }
            >
              <X size={18} />
            </button>
          ) : (
            <StopGuidanceButton compact />
          )}
        </div>
      )}
      {busted && (
        <div className="drive-busted" role="status">
          <strong>Tertangkap!</strong>
        </div>
      )}
      {!pilot && (chased || police?.warning || wait != null) && (
        <div role="status" className="drive-police">
          {chased && (
            <strong>
              {line
                ? `Polisi: “${line}”`
                : busted
                  ? "Petugas menghampiri · Tetap di kendaraan"
                  : "Polisi mengejar · Menepi dan tunggu petugas"}
            </strong>
          )}
          {police?.warning && <strong>Batas 80 km/j · Kurangi kecepatan dalam 2 detik</strong>}
          {wait != null && (
            <span>
              {wait === 0
                ? "Polisi: “Surat lengkap. Silakan jalan, hati-hati.”"
                : z < -687
                  ? "Razia Semanggi · Berhenti " + distance(-687 - z) + " lagi"
                  : !atWindow
                    ? "Razia · Berhenti dan tunggu petugas"
                    : papers
                      ? "Polisi: “Sebentar, saya periksa.”"
                      : "Polisi: “Permisi, boleh lihat SIM dan STNK?”"}
            </span>
          )}
          {wait != null && wait > 0 && atWindow && !papers && (
            <button
              type="button"
              data-hud-control
              className="drive-papers"
              onClick={() => {
                usePolice.setState({ papers: true });
                void mobilityCommand("read");
              }}
            >
              Tunjukkan surat
            </button>
          )}
        </div>
      )}
      <UtilityBar />
      {modern && <WeatherAndClock clockOnDash={clockOnDash} />}
      <DrivingMenu />
    </div>
  );
}

const DrivingMenu = memo(function DrivingMenu() {
  const setSheet = useHud((s) => s.setSheet);
  return (
    <HudActionMenu
      className="drive-actions"
      label="Menu berkendara"
      shortcuts={
        <>
          <button
            type="button"
            className="mmo-side-button"
            aria-label="Chat"
            onClick={() => setSheet("chat")}
          >
            <PhoneAppArtwork kind="cungchat" />
            <span className="mmo-side-label">Chat</span>
          </button>
          <PhoneShortcut onClick={() => setSheet("phone")} />
        </>
      }
    >
      <button type="button" onClick={() => setSheet("hotkeys")} aria-keyshortcuts="F1 Shift+/">
        <PhoneAppArtwork kind="help" />
        Tombol pintas
      </button>
      {links.map(([id, label]) => (
        <button type="button" key={id} onClick={() => setSheet(id)}>
          {id === "beginner-guide" ? (
            <img src="/assets/beginner-guide/koko-cung.webp" alt="" draggable={false} />
          ) : id === "delivery" || id === "kulakan-book" ? (
            <HudMenuArtwork kind={id} />
          ) : (
            <PhoneAppArtwork kind={id} />
          )}
          {label}
        </button>
      ))}
    </HudActionMenu>
  );
});
