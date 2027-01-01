/** @jsxImportSource @/game/jsx */
import { Suspense, useMemo } from "react";
import { MountainNatureBatch } from "../mountain/MountainNatureBatch";
import { BoulevardTrees } from "../world/BoulevardTrees";
import type { OutdoorPart } from "../world/OutdoorBatch";
import { useTouringGeometry } from "./use-touring-geometry";

type GroveProps = { items: OutdoorPart[]; distance: number; kind?: "Palem" | "Pinus" };

function Grove({ items, distance, kind }: GroveProps) {
  const trunk = useTouringGeometry(kind ?? "Batang");
  const stems = useMemo(
    () => (kind === "Pinus" ? items.map((item) => ({ ...item, color: "#71543c" })) : items),
    [items, kind],
  );
  return kind ? (
    <MountainNatureBatch
      name={kind + "Bark"}
      items={stems}
      geometry={trunk}
      surface="bark"
      distance={distance}
    />
  ) : (
    <BoulevardTrees items={items} trunk={trunk} roadside={false} distance={distance} />
  );
}

export function TouringTrees(props: GroveProps) {
  return (
    <Suspense fallback={null}>
      <Grove {...props} />
    </Suspense>
  );
}
