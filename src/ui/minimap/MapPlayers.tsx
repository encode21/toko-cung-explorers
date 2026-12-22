import { useEffect, useState } from "react";
import { useNet } from "@/net/net-store";
import { playerId, remoteStates } from "@/net/useWorldChannel";
import { useGame } from "@/state/game-store";
import { inMapArea, type MapArea } from "./map-region";
import { MapPoiIcon } from "./MapPoiIcon";
import "./world-map.css";

export type MapProject = (x: number, z: number) => { x: number | string; y: number | string };

// Poses are mutable, unlike the roster. Only refresh the mounted markers or player list.
function useMapPlayers(area: MapArea | null) {
  const roster = useNet((s) => s.roster);
  const [, refresh] = useState(0);
  const listen = area !== null && roster.some((p) => p.id !== playerId);
  useEffect(() => {
    if (!listen) return;
    const timer = window.setInterval(() => refresh((n) => n + 1), 150);
    return () => window.clearInterval(timer);
  }, [listen]);
  if (area === null) return [];
  return roster.flatMap(({ id, name }) => {
    const pose = remoteStates.get(id);
    return id !== playerId && pose && inMapArea(area, pose)
      ? [{ id, name, x: pose.x, z: pose.z }]
      : [];
  });
}

export function MapPlayers({
  area,
  project,
  entrance,
}: {
  area: MapArea | null;
  project: MapProject;
  entrance?: readonly [number, number, number] | undefined;
}) {
  const people = useMapPlayers(area);
  const [x, , z] = useGame((s) => s.playerPos);
  if (area === null && !entrance) return null;
  const me = entrance ? project(entrance[0], entrance[2]) : project(x, z);
  return (
    <>
      {people.map((p) => {
        const point = project(p.x, p.z);
        return (
          <span
            key={p.id}
            className="world-map-remote world-map-green-dot"
            style={{ left: point.x, top: point.y }}
            role="img"
            aria-label={`Pemain: ${p.name}`}
            title={p.name}
          />
        );
      })}
      <span
        className="world-map-self"
        style={{ left: me.x, top: me.y }}
        role="img"
        aria-label="Lokasimu"
      >
        <MapPoiIcon kind="player" />
      </span>
    </>
  );
}

export function MapPlayerList({ area }: { area: MapArea | null }) {
  const people = useMapPlayers(area);
  const [x, , z] = useGame((s) => s.playerPos);
  return (
    <>
      <h3>Pemain di area ini</h3>
      {!people.length && (
        <p className="world-map-caption">
          {area === null
            ? "Masuk ke wilayah ini untuk melihat pemain di sekitar."
            : "Belum ada pemain lain di area ini."}
        </p>
      )}
      <ul className="world-map-people">
        {people.map((p) => (
          <li key={p.id}>
            <i className="world-map-green-dot" />
            <span>{p.name}</span>
            <small>{Math.round(Math.hypot(p.x - x, p.z - z)).toLocaleString("id-ID")} m</small>
          </li>
        ))}
      </ul>
    </>
  );
}
