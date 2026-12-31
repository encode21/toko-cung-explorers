import { inSeribu } from "@/game/seribu/model";
import { PurchaseAmount } from "@/ui/game-ui/PurchaseAmount";
import { inMandalika } from "@/game/mandalika/model";
import {
  useMapSize,
  useMapGestures,
  MIN_RANGE,
  MAX_RANGE,
  CLUB_MAP_RANGE,
} from "./use-map-gestures";
import { GangMap } from "@/game/gang/GangMap";
import { useGang, useGangMap } from "@/game/gang/store";
import { isMountainPosition } from "@/game/mountain/model";
import { MapDrawer, MapKey, MapSearch, MapToggle, MapZoom } from "./MapControls";
import { MapPlayers } from "./MapPlayers";
import { inMapArea } from "./map-region";
import { LOW_QUALITY } from "@/game/engine/quality";
import { populationForQuality } from "@/game/npc/population";
import { npcAppearance } from "@/ui/dialogue/npc-appearance";
import { AvatarPortrait } from "@/ui/profile/AvatarPortrait";
import { useEffect, useRef, useState } from "react";
import { ChevronRight } from "lucide-react";
import { useHud } from "@/state/hud-store";
import { useGame } from "@/state/game-store";
import { useClub } from "@/game/club/store";
import { useDungeon } from "@/game/dungeon/store";
import {
  MAP_DESTINATIONS,
  cityMapSpawn,
  mapDestination,
  type MapDestination,
} from "@/game/navigation/map-destinations";
import { useWorldGuidanceTarget } from "@/game/core/use-world-guidance";
import { useDriveGuide } from "@/game/navigation/drive-guide";
import { useCustomerShops } from "@/game/world/customer-shops";
import { GameButton, GameModal } from "@/ui/game-ui/GamePanel";
import { Minimap } from "./Minimap";
import { MapPoiIcon } from "./MapPoiIcon";
import { groupMapPins, projectMapPoint } from "./map-layout";
import { mapTargetPosition, useMapGuide } from "./map-guide";
import { useMapFocus } from "./map-focus";
import { MapSpawnButton } from "./MapSpawnButton";
import { lotFront, WARUNG_LOTS } from "@/game/warung/lots";
import { rupiah } from "@/game/warung/model";
import { openWarungPanel, useWarung, warungCommand } from "@/game/warung/store";
import "./world-map.css";
import {
  loadPlaceStamps,
  unstampedDestinations,
  usePlaceStamps,
} from "@/game/adventure/place-stamps";

type MapSpot = Omit<MapDestination, "id"> & { id: MapDestination["id"] | "active-quest" };

const CITY_PINS = new Set([
  "venue-mampang",
  "venue-blok-m",
  "venue-cawang",
  "venue-ragunan",
  "venue-monas",
  "venue-gbk",
  "venue-touring",
]);
const OVERVIEW_LABELS: Partial<Record<MapSpot["id"], string>> = {
  "venue-gbk": "GBK",
  "venue-ragunan": "Ragunan",
};
const SOUTH_PINS = new Set(["venue-pancoran", "venue-semanggi", "gang-gate"]);
const PREVIEW_RANGE: Partial<Record<MapSpot["id"], number>> = {
  "venue-semanggi": 340,
  "venue-gbk": 160,
  "venue-monas": 220,
  "venue-ragunan": 110,
  "venue-blok-m": 110,
  "venue-pancoran": 110,
};
const LOT_TONE = { sale: "sale", soon: "soon", exclusive: "exclusive" } as const;

/** Pick a free side for each caption without moving the actual destination. */
function labelPositions(
  points: { id: string; x: number; y: number; lot?: number; card?: unknown }[],
  player: { x: number; y: number } | null,
) {
  const labels: { x: number; y: number }[] = [];
  const positions = new Map<string, "above" | "below">();
  for (const p of points) {
    if (p.lot !== undefined && !p.card) continue;
    for (const side of ["below", "above"] as const) {
      const y = p.y + (side === "below" ? 34 : -39);
      if (
        (player && Math.abs(player.x - p.x) < 58 && Math.abs(player.y - y) < 25) ||
        points.some((s) => s !== p && Math.abs(s.x - p.x) < 68 && Math.abs(s.y - y) < 35) ||
        labels.some((s) => Math.abs(s.x - p.x) < 96 && Math.abs(s.y - y) < 30)
      )
        continue;
      positions.set(p.id, side);
      labels.push({ x: p.x, y });
      break;
    }
  }
  return positions;
}

/** DOM markers keep touch targets, keyboard focus and detail dialogs accessible. */
export function CityMap({ forceCity = false }: { forceCity?: boolean } = {}) {
  const inGang = useGangMap();
  return inGang && !forceCity ? <GangMap /> : <CityMapContents forceCity={forceCity} />;
}
function CityMapContents({ forceCity = false }: { forceCity?: boolean }) {
  const gang = useGang((s) => s.data);
  const [legendOpen, setLegendOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const earned = usePlaceStamps((s) => s.earned);
  const unstamped = unstampedDestinations(
    earned,
    usePlaceStamps((s) => s.offered),
  );
  useEffect(() => void loadPlaceStamps(), []);
  const stage = useRef<HTMLDivElement>(null);
  const size = useMapSize(stage);

  const guide = useMapGuide();
  const [center, setCenter] = useState<{ x: number; z: number; range?: number } | null>(() => {
    const [x, y, z] = useGame.getState().playerPos;
    const from = { x, y, z, gangId: useGang.getState().inside };
    // Open on the whole way: the player and the destination together.
    if (
      guide &&
      !useMapFocus.getState().lots &&
      inMapArea("city", from) &&
      inMapArea("city", { ...from, x: guide[0], z: guide[2] })
    ) {
      const span = Math.max(Math.abs(guide[0] - x), Math.abs(guide[2] - z)) * 1.4;
      return {
        x: (x + guide[0]) / 2,
        z: (z + guide[2]) / 2,
        range: Math.min(MAX_RANGE, Math.max(240, span)),
      };
    }
    return !isMountainPosition(x, z) &&
      Math.abs(x) < 1500 &&
      Math.abs(z) < 2200 &&
      !useMapFocus.getState().lots
      ? { x, z }
      : null;
  });
  const [showLots, setShowLots] = useState(() => useMapFocus.getState().lots);
  const [selectedLot, setSelectedLot] = useState<number | null>(null);
  const lotCards = useWarung((s) => s.lots);
  const lotMarket = useWarung((s) => s.data?.lotMarket);
  const myWarung = useWarung((s) => s.data?.warung ?? null);
  const warungBusy = useWarung((s) => s.busy);
  useEffect(() => useMapFocus.setState({ lots: false }), []);
  const playerPos = useGame((s) => s.playerPos);
  const waypoint = useGame((s) => s.waypoint);
  const underground = useClub((s) => s.inside && !s.outdoor);
  const dungeon = useDungeon((s) => s.data?.instance);
  const insideGang = useGang((s) => s.inside);
  const [x, y, z] = playerPos;
  const area = underground
    ? "underground"
    : inMapArea("city", { x, y, z, gangId: insideGang })
      ? "city"
      : null;
  const questTarget = useWorldGuidanceTarget(true);
  const [search, setSearch] = useState("");
  const range = underground ? CLUB_MAP_RANGE : (center?.range ?? 240);
  const view = { ...size, range, x: center?.x ?? 0, z: center?.z ?? (underground ? 0 : 8) };
  const gestures = useMapGestures(stage, view, underground ? "club" : "city", setCenter);
  const pixelsPerMeter = Math.min(size.width, size.height) / range;
  const compact = range > 390;
  const project = (x: number, z: number) => projectMapPoint(x, z, view);
  const shops = useCustomerShops((s) => s.shops);
  const spots: MapSpot[] = underground ? [] : [...MAP_DESTINATIONS, ...shops];
  const gate = gang && !underground ? mapDestination("gang-gate") : null;
  if (gate) spots.push(gate);
  // A guided place without a pin of its own, such as a delivery, an order or a prolog step.
  if (area === "city" && guide && waypoint && !spots.some((s) => s.id === waypoint)) {
    const guided = mapDestination(waypoint);
    if (guided) spots.push(guided);
  }
  const objective = questTarget?.objective;
  const questPosition = mapTargetPosition(questTarget);
  if (questPosition)
    spots.push({
      id: "active-quest",
      label: objective?.label || "Tujuan quest",
      detail: objective?.hint || "Lanjutkan perjalanan menuju tujuan quest yang sedang kamu ikuti.",
      icon: "quest",
      position: questPosition,
    });
  const selected = spots.find((s) => s.id === selectedId);
  // Project the original location directly: no collision offsets or edge clamping.
  // Interior destinations remain available in the location drawer.
  const pins = spots
    .filter((s) => !s.interior || (guide && s.id === waypoint))
    .filter(
      (s) =>
        !compact ||
        ((s.icon === "racket" || s.icon === "basketball") && pixelsPerMeter >= 0.82) ||
        s.id === waypoint ||
        s.id === "active-quest" ||
        CITY_PINS.has(s.id) ||
        (range <= 1550 && SOUTH_PINS.has(s.id)),
    )
    .map((s) => ({
      ...s,
      ...project(s.marker?.[0] ?? s.position[0], s.marker?.[1] ?? s.position[2]),
    }));
  const lotPins =
    showLots && !underground
      ? WARUNG_LOTS.map((lot, i) => {
          const card = lotCards.find((c) => c.lot === i) ?? null;
          return {
            id: `lot-${i}`,
            label: `Kavling #${i + 1}${card ? " · " + card.name : ""}`,
            lot: i,
            card,
            offer: lotMarket?.find((m) => m.lot === i) ?? null,
            ...project(lot.x, lot.z),
          };
        })
      : [];
  // Prioritize the current route, then lots when toggled, then familiar landmarks.
  const priority = (p: MapSpot) =>
    p.id === "delivery-target"
      ? 4
      : p.icon === "quest"
        ? 3
        : p.id === waypoint
          ? 2
          : p.id === "map-store"
            ? 1
            : 0;
  pins.sort((a, b) => priority(b) - priority(a));
  const groups = groupMapPins([
    ...pins.filter((p) => priority(p) >= 2),
    ...lotPins,
    ...pins.filter((p) => priority(p) < 2),
  ]);
  const labelled = labelPositions(
    groups.map((g) => g.anchor),
    area ? project(x, z) : null,
  );
  // On foot the arrows point straight at the goal. Drivers already get their road route on the canvas.
  const onRoad = useDriveGuide((s) => s.points.length > 0);
  let way = null;
  if (area === "city" && guide && !onRoad) {
    const from = project(x, z);
    const to = project(guide[0], guide[2]);
    way = { x1: from.x, y1: from.y, x2: to.x, y2: to.y };
  }
  const [groupId, setGroupId] = useState<string | null>(null);
  const choices = groups.find((g) => g.anchor.id === groupId)?.members;
  const selectPin = (p: (typeof groups)[number]["anchor"]) => {
    setGroupId(null);
    if ("lot" in p) setSelectedLot(p.lot);
    else setSelectedId(p.id);
  };
  const lotSel = selectedLot === null ? null : (lotPins.find((l) => l.lot === selectedLot) ?? null);
  const mountain = isMountainPosition(playerPos[0], playerPos[2]);
  const mandalika = inMandalika(playerPos[0], playerPos[2]);
  const seribu = inSeribu(playerPos[0], playerPos[2]);
  const lotSpawn = lotSel && lotFront(WARUNG_LOTS[lotSel.lot]!);
  const blocked = seribu || mandalika || mountain || (!!dungeon && selected?.id !== "active-quest");
  const navigate = () => {
    if (!selected || blocked) return;
    const game = useGame.getState();
    game.setWaypoint(selected.id === "active-quest" ? null : selected.id);
    game.setGuidanceMuted(false);
    game.setToast(`Petunjuk jalan: ${selected.label}`);
    useHud.getState().setSheet(null);
  };

  return (
    <div className="game-world-map world-map" data-legend-open={legendOpen}>
      <MapDrawer
        open={legendOpen}
        area={area}
        residents={
          <>
            <h3>Penduduk kota</h3>
            <ul className="world-map-people">
              {populationForQuality(LOW_QUALITY).map((p) => {
                const [name, ...details] = p.label.split(" · ");
                return (
                  <li key={p.id} className="world-map-resident">
                    <AvatarPortrait
                      avatar={npcAppearance(p.id, p.avatarId)}
                      size="sm"
                      label={`Potret ${name}`}
                    />
                    <span className="world-map-resident-copy">
                      <strong>{name}</strong>
                      {details.length > 0 && <small>{details.join(" · ")}</small>}
                    </span>
                  </li>
                );
              })}
            </ul>
          </>
        }
      >
        <h3>{underground ? "Cung Underground" : "Jelajahi kota"}</h3>
        <p className="world-map-caption">Pilih lokasi untuk melihat detailnya.</p>
        <MapKey quest />
        <nav aria-label="Daftar lokasi">
          <MapSearch value={search} onChange={setSearch} />
          {spots
            .filter((s) => s.label.toLowerCase().includes(search.trim().toLowerCase()))
            .map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedId(s.id)}
                className="world-map-location"
              >
                <span className={`world-map-disc ${s.icon === "quest" ? "is-quest" : ""}`}>
                  <MapPoiIcon kind={s.icon} />
                </span>
                <span>{s.label}</span>
                <ChevronRight aria-hidden="true" />
              </button>
            ))}
        </nav>
      </MapDrawer>
      <div
        ref={stage}
        className="game-map-stage world-map-stage"
        data-overview={compact || undefined}
        {...gestures.handlers}
      >
        <Minimap
          size={size.width}
          height={size.height}
          range={range}
          centerX={view.x}
          centerZ={view.z}
          follow={false}
          detailed
          terrainOnly
          forceCity={forceCity}
        />
        {way && (
          <svg className="world-map-way" aria-hidden>
            <line {...way} />
            <line {...way} />
          </svg>
        )}
        {groups.map(({ anchor: p, members }) => {
          const lot = "lot" in p;
          const grouped = members.length > 1;
          return (
            <button
              key={p.id}
              type="button"
              className={
                lot ? "world-map-lot" : `world-map-pin ${p.icon === "quest" ? "is-quest" : ""}`
              }
              style={{ left: p.x, top: p.y }}
              aria-label={
                grouped ? `${members.length} lokasi di sekitar ${p.label}` : `Lihat ${p.label}`
              }
              aria-haspopup="dialog"
              data-active={waypoint === p.id}
              data-caption={labelled.get(p.id)}
              data-unstamped={(!lot && !grouped && unstamped.has(p.id)) || undefined}
              data-kind={
                lot
                  ? p.card
                    ? "warung"
                    : (p.offer && LOT_TONE[p.offer.status]) || "sale"
                  : undefined
              }
              data-mine={(lot && p.offer?.mine) || undefined}
              onClick={() => (grouped ? setGroupId(p.id) : selectPin(p))}
            >
              {lot ? (
                <span className="world-map-lot-chip">{p.card ? "🏪" : `#${p.lot + 1}`}</span>
              ) : (
                <span className="world-map-disc">
                  <MapPoiIcon kind={p.icon} />
                </span>
              )}
              {grouped && <span className="world-map-count">{members.length}</span>}
              {(!lot || p.card) && (
                <span
                  className="world-map-pin-label"
                  data-hidden={!labelled.has(p.id) || undefined}
                >
                  {lot ? p.card?.name : compact ? (OVERVIEW_LABELS[p.id] ?? p.label) : p.label}
                </span>
              )}
            </button>
          );
        })}
        <MapPlayers area={area} project={project} />
        <MapToggle open={legendOpen} onToggle={() => setLegendOpen((open) => !open)} />
        {!underground && (
          <MapZoom range={range} min={MIN_RANGE} max={MAX_RANGE} zoom={gestures.zoom}>
            <button
              type="button"
              className="world-map-tools-lots"
              aria-pressed={showLots}
              onClick={() => setShowLots((v) => !v)}
            >
              Kavling
            </button>
          </MapZoom>
        )}
        <p className="world-map-hint">Geser peta · Ketuk lokasi</p>
      </div>
      {choices && (
        <GameModal
          title="Pilih lokasi"
          className="game-map-poi-sheet"
          onClose={() => setGroupId(null)}
        >
          {choices.map((p) => (
            <button
              key={p.id}
              type="button"
              className="world-map-location"
              onClick={() => selectPin(p)}
            >
              <span className="world-map-disc">
                <MapPoiIcon kind={"lot" in p ? "market" : p.icon} />
              </span>
              <span>{p.label}</span>
              <ChevronRight aria-hidden />
            </button>
          ))}
        </GameModal>
      )}
      {lotSel && (
        <GameModal
          title={`Kavling #${lotSel.lot + 1}${lotSel.offer ? ` · ${lotSel.offer.tierName}` : ""}`}
          className="game-map-poi-sheet"
          onClose={() => setSelectedLot(null)}
          footer={(() => {
            const o = lotSel.offer;
            if (!o) return null;
            if (o.mine) return <p className="world-map-caption">Ini kavling warungmu.</p>;
            const why =
              o.status === "exclusive"
                ? "Kavling eksklusif, tidak dijual."
                : o.status === "soon"
                  ? "Kavling ini akan hadir."
                  : o.unique && o.ownerName
                    ? `Sudah dimiliki ${o.ownerName}.`
                    : null;
            if (why) return <p className="world-map-caption">{why}</p>;
            if (!myWarung)
              return (
                <GameButton
                  aria-label={o.price ? `Buka warung di sini · ${rupiah(o.price)}` : undefined}
                  onClick={() => {
                    useWarung.setState({ openLot: o.lot });
                    openWarungPanel("home");
                  }}
                >
                  {o.price ? <PurchaseAmount amount={o.price} /> : "Buka warung di sini · Gratis"}
                </GameButton>
              );
            return (
              <>
                <GameButton
                  aria-label={o.price ? `Pindah ke sini · ${rupiah(o.price)}` : undefined}
                  disabled={warungBusy || myWarung.cash < o.price}
                  onClick={() =>
                    void warungCommand("move_lot", { lot: o.lot }).then(
                      (s) => s && setSelectedLot(null),
                    )
                  }
                >
                  {myWarung.cash < o.price ? (
                    `Kas kurang (${rupiah(o.price)})`
                  ) : o.price ? (
                    <PurchaseAmount amount={o.price} />
                  ) : (
                    "Pindah ke sini · Gratis"
                  )}
                </GameButton>
                <p className="world-map-caption">
                  Kavling lama dilepas tanpa uang kembali. Butuh level pemain {o.level}.
                </p>
              </>
            );
          })()}
        >
          <p className="world-map-description">
            {lotSel.card
              ? `Sekarang tampil: ${lotSel.card.name} milik ${lotSel.card.ownerName ?? "pemain"} (${lotSel.card.levelName}, ${lotSel.card.online ? "buka" : "dijaga NPC"}).`
              : "Kavling ini belum menampilkan warung di channel ini."}
          </p>
          {lotSpawn && <MapSpawnButton position={[lotSpawn[0], 0.83, lotSpawn[1]]} />}
          {lotSel.offer && (
            <p className="world-map-distance">
              {lotSel.offer.price ? rupiah(lotSel.offer.price) : "Gratis"} · Lv.{lotSel.offer.level}
              {lotSel.offer.unique
                ? " · satu pemilik untuk semua channel"
                : ` · ${lotSel.offer.owners} warung berbagi kavling ini`}
            </p>
          )}
        </GameModal>
      )}
      {selected && (
        <GameModal
          title={selected.label}
          className="game-map-poi-sheet"
          onClose={() => setSelectedId(null)}
          footer={
            <>
              <div className="world-map-actions">
                <GameButton className="world-map-navigate" disabled={blocked} onClick={navigate}>
                  <MapPoiIcon kind="direction" />
                  Petunjuk Jalan
                </GameButton>
                <MapSpawnButton key={selected.id} position={cityMapSpawn(selected)} />
              </div>
              {blocked && (
                <p className="world-map-caption">
                  {seribu
                    ? "Naik speedboat ke Jakarta untuk memakai petunjuk kota."
                    : mandalika
                      ? "Naik yacht ke Jakarta untuk memakai petunjuk kota."
                      : mountain
                        ? "Kembali ke kota dengan helikopter di basecamp untuk memakai petunjuk kota."
                        : "Petunjuk misi Principal tetap aktif selama misi berlangsung."}
                </p>
              )}
            </>
          }
        >
          <div
            className="world-map-preview"
            data-junction={selected.id === "venue-semanggi" || undefined}
            role="img"
            aria-label={`Pratinjau lokasi ${selected.label} di peta`}
          >
            <Minimap
              size={600}
              height={210}
              range={PREVIEW_RANGE[selected.id] ?? 34}
              centerX={selected.marker?.[0] ?? selected.position[0]}
              centerZ={selected.marker?.[1] ?? selected.position[2]}
              follow={false}
              detailed
              terrainOnly
              forceCity={forceCity}
            />
            <span className="world-map-preview-symbol">
              <MapPoiIcon kind={selected.icon} />
            </span>
            <span className="world-map-preview-tag">Lokasi di peta</span>
          </div>
          <p className="world-map-description">{selected.detail}</p>
          {unstamped.has(selected.id) && (
            <p className="world-map-stamp-hint">
              Belum ada di Paspor · kunjungan pertama dapat stempel dan Kas
            </p>
          )}
          <p className="world-map-distance">
            {Math.round(
              Math.hypot(selected.position[0] - playerPos[0], selected.position[2] - playerPos[2]),
            )}{" "}
            m dari lokasimu
          </p>
        </GameModal>
      )}
    </div>
  );
}
