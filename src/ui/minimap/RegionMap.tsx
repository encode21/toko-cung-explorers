import { useGame } from "@/state/game-store";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { RegionPins, type RegionPlace } from "./RegionPins";
import { MapDrawer, MapKey, MapToggle, MapZoom, MapSearch } from "./MapControls";
import { MapSpawnButton } from "./MapSpawnButton";
import { MapPlayers } from "./MapPlayers";
import type { MapArea } from "./map-region";
import { REGION_MIN_RANGE, useMapGestures, useMapSize } from "./use-map-gestures";

type RegionMapProps = {
  className: string;
  area: MapArea | null;
  gang?: number | undefined;
  entrance?: readonly [number, number, number] | undefined;
  title: ReactNode;
  info?: ReactNode;
  places: RegionPlace[];
  searchLabel?: string;
  footer?: ReactNode;
  coverPoint?: readonly [number, number];
  children: ReactNode;
  // SVG coordinates use a fixed aspect ratio. The responsive Kampung plan uses percentages.
  viewBox?: readonly [number, number, number, number];
  label?: string;
  initialRange?: number;
  project: (x: number, z: number) => readonly [number, number];
};

export function RegionMap({
  className,
  area,
  gang,
  entrance,
  title,
  info,
  places,
  searchLabel = "Cari lokasi",
  footer,
  coverPoint,
  children,
  viewBox,
  label,
  initialRange = 1,
  project,
}: RegionMapProps) {
  const [open, setOpen] = useState(false);
  const [infoVersion, showInfo] = useState(0);
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const [focusY, setFocusY] = useState<number | null>(null);
  const [manual, setCamera] = useState<{ x: number; z: number; range: number } | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const size = useMapSize(stage);
  const [left, top, w, h] = viewBox ?? [0, 0, 100, 100];
  const fit = Math.min(size.width / w, size.height / h);
  const range = coverPoint ? Math.max(REGION_MIN_RANGE, (fit * w) / size.width) : initialRange;
  const limit = (1 - range) / 2;
  const camera = manual ?? {
    x: 0,
    z: coverPoint
      ? Math.min(
          limit,
          Math.max(-limit, (((focusY ?? coverPoint[1]) - top - h / 2) * fit) / size.height),
        )
      : 0,
    range,
  };
  const gestures = useMapGestures(stage, { ...camera, ...size }, "region", setCamera);
  const width = (viewBox ? fit * w : size.width) / camera.range;
  const height = (viewBox ? fit * h : size.height) / camera.range;

  // Keep location buttons clear of the tip and body of the player's pin.
  const player = useGame((s) => (area !== null && viewBox ? s.playerPos : null));
  const point = player && project(player[0], player[2]);
  const self = point && {
    x: ((point[0] - left) * width) / w,
    y: ((point[1] - top) * height) / h - 19,
    w: 32,
    h: 40,
  };
  const compact = size.height < 510 || size.width < 640;
  const plotted = places.map((place) => ({
    ...place,
    x: ((place.x - left) * width) / w,
    y: ((place.y - top) * height) / h,
  }));
  const matches = plotted.filter((p) =>
    [p.name, p.detail, p.keywords].join(" ").toLowerCase().includes(query),
  );
  const active = places.find((p) => p.active);
  // House cards are rendered by GangMap, outside RegionPins.
  const house = active?.card ? active.keywords : undefined;
  useEffect(() => {
    if (house) {
      setOpen(true);
      showInfo((v) => v + 1);
    }
  }, [house]);
  const choose = (place: RegionPlace) => {
    place.select();
    setOpen(true);
    showInfo((v) => v + 1);
  };
  return (
    <div className={`game-world-map world-map region-map ${className}`} data-legend-open={open}>
      <MapDrawer infoVersion={infoVersion} open={open} area={area}>
        <div className="region-title">{title}</div>
        {active && (
          <MapSpawnButton
            key={active.name}
            name={active.name}
            position={active.spawn}
            gang={gang}
          />
        )}
        <MapKey />
        {info}
        {places.length > 0 && (
          <>
            <MapSearch value={search} label={searchLabel} onChange={setSearch} />
            <nav className="region-index" aria-label="Daftar lokasi">
              {matches.map((p) => (
                <button
                  key={p.card ? p.keywords : p.name}
                  type="button"
                  className="world-map-location"
                  aria-pressed={p.active}
                  onClick={() => {
                    choose(p);
                    if (coverPoint && !manual) {
                      // Keep the fit responsive as the drawer opens and closes.
                      setFocusY(top + (p.y * h) / height);
                      return;
                    }
                    gestures.focus(
                      ((p.x - width / 2) * camera.range) / size.width,
                      ((p.y - height / 2) * camera.range) / size.height,
                    );
                  }}
                >
                  <span className="world-map-disc">{p.icon}</span>
                  <span>
                    {p.name}
                    {p.detail && <small>{p.detail}</small>}
                  </span>
                  {p.suffix}
                </button>
              ))}
              {!matches.length && <p className="world-map-caption">Lokasi tidak ditemukan.</p>}
            </nav>
          </>
        )}
        {footer}
      </MapDrawer>
      <MapToggle open={open} onToggle={() => setOpen(!open)} />
      <div
        className="game-map-stage world-map-stage region-map-stage"
        data-compact={compact || undefined}
        ref={stage}
        {...gestures.handlers}
      >
        <div
          className="region-map-plot"
          style={{
            width,
            height,
            left: `${50 - (camera.x * 100) / camera.range}%`,
            top: `${50 - (camera.z * 100) / camera.range}%`,
          }}
        >
          {viewBox ? (
            <svg viewBox={viewBox.join(" ")} role="img" aria-label={label}>
              {children}
            </svg>
          ) : (
            children
          )}
          <RegionPins
            places={plotted}
            viewport={{
              x: width / 2 + (camera.x * size.width) / camera.range,
              y: height / 2 + (camera.z * size.height) / camera.range,
              w: size.width,
              h: size.height,
            }}
            compact={compact}
            self={self}
            choose={choose}
          />
          <MapPlayers
            area={area}
            entrance={entrance}
            project={(x, z) => {
              const [u, v] = project(x, z);
              return { x: `${((u - left) / w) * 100}%`, y: `${((v - top) / h) * 100}%` };
            }}
          />
        </div>
        <MapZoom range={camera.range} min={REGION_MIN_RANGE} max={1} zoom={gestures.zoom} />
      </div>
    </div>
  );
}
