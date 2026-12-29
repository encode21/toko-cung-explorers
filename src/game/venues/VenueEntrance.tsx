/** @jsxImportSource @/game/jsx */
import { BuildingEntryRing } from "../home/EntryRing";
import type { VenueGate } from "./layout";
import { canWalkToVenue, walkToVenue } from "./store";

export function VenueEntrance({
  site,
  groundY = site.position[1],
  labelMinCameraDistance = 0,
}: {
  site: VenueGate;
  groundY?: number;
  labelMinCameraDistance?: number;
}) {
  return (
    <BuildingEntryRing
      position={[...site.position]}
      groundY={groundY}
      label={site.label + " · " + ("fee" in site ? site.fee : "Gratis")}
      labelMinCameraDistance={labelMinCameraDistance}
      hasAction
      canEnter={() => canWalkToVenue(site)}
      onEnter={() => walkToVenue(site)}
    />
  );
}
