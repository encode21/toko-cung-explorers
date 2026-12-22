import type { ReactNode } from "react";
import * as Tabs from "@radix-ui/react-tabs";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { MapPlayerList } from "./MapPlayers";
import type { MapArea } from "./map-region";
import { MapPoiIcon } from "./MapPoiIcon";

export function MapDrawer({
  open,
  area,
  residents,
  infoVersion,
  children,
}: {
  open: boolean;
  area: MapArea | null;
  residents?: ReactNode;
  infoVersion?: number;
  children: ReactNode;
}) {
  return (
    <aside
      id="world-map-locations"
      hidden={!open}
      className="game-map-drawer world-map-drawer"
      aria-label="Legenda peta"
    >
      {open && (
        <Tabs.Root key={infoVersion} defaultValue="region" className="game-map-tabs">
          <Tabs.List className="game-map-tablist" aria-label="Informasi peta">
            <Tabs.Trigger value="region">Informasi Wilayah</Tabs.Trigger>
            {residents && <Tabs.Trigger value="residents">Penduduk</Tabs.Trigger>}
            <Tabs.Trigger value="players">Pemain di Sekitar</Tabs.Trigger>
          </Tabs.List>
          <Tabs.Content value="region" className="world-map-tab-content">
            {children}
          </Tabs.Content>
          {residents && (
            <Tabs.Content value="residents" className="world-map-tab-content">
              {residents}
            </Tabs.Content>
          )}
          <Tabs.Content value="players" className="world-map-tab-content">
            <MapPlayerList area={area} />
          </Tabs.Content>
        </Tabs.Root>
      )}
    </aside>
  );
}

export function MapKey({ quest = false }: { quest?: boolean }) {
  return (
    <div className="world-map-key">
      <span>
        <i className="world-map-key-self">
          <MapPoiIcon kind="player" />
        </i>{" "}
        Kamu
      </span>
      <span>
        <i className="world-map-green-dot" /> Pemain
      </span>
      {quest && (
        <span>
          <b>!</b> Quest
        </span>
      )}
    </div>
  );
}

export function MapToggle({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      className="game-map-legend-toggle"
      aria-label={open ? "Tutup legenda peta" : "Buka legenda peta"}
      aria-expanded={open}
      aria-controls="world-map-locations"
      onClick={onToggle}
    >
      {open ? <ChevronLeft aria-hidden /> : <ChevronRight aria-hidden />}
    </button>
  );
}

export function MapZoom({
  range,
  min,
  max,
  zoom,
  children,
}: {
  range: number;
  min: number;
  max: number;
  zoom: (factor: number) => void;
  children?: ReactNode;
}) {
  return (
    <div className="world-map-tools">
      <button
        type="button"
        aria-label="Perbesar peta"
        disabled={range <= min}
        onClick={() => zoom(1 / 1.25)}
      >
        +
      </button>
      <button
        type="button"
        aria-label="Perkecil peta"
        disabled={range >= max}
        onClick={() => zoom(1.25)}
      >
        −
      </button>
      {children}
    </div>
  );
}

export function MapSearch({
  value,
  onChange,
  label = "Cari lokasi",
}: {
  value: string;
  onChange: (value: string) => void;
  label?: string;
}) {
  return (
    <input
      aria-label={label}
      type="search"
      placeholder={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}
