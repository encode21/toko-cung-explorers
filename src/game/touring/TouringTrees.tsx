/** @jsxImportSource @/game/jsx */
import { Suspense, useEffect, useMemo } from "react";
import { MountainNatureBatch } from "../mountain/MountainNatureBatch";
import { BoulevardTrees } from "../world/BoulevardTrees";
import type { OutdoorPart } from "../world/OutdoorBatch";
import { fixture, registerFixtures } from "../world/roadside";
import { useTouringGeometry } from "./use-touring-geometry";

type GroveProps = {
  items: OutdoorPart[];
  distance: number;
  kind?: "Palem" | "Pinus";
  solid?: boolean;
};

function Grove({ items, distance, kind, solid }: GroveProps) {
  const trunk = useTouringGeometry(kind ?? "Batang");
  const stems = useMemo(
    () => (kind === "Pinus" ? items.map((item) => ({ ...item, color: "#71543c" })) : items),
    [items, kind],
  );
  // Trunks stop vehicles. They have no falling animation, so they never break.
  useEffect(
    () =>
      solid
        ? registerFixtures(
            items.map(({ p, s }) => ({ ...fixture("tree", ...p, 0.2 * s[0]), rooted: true })),
          )
        : undefined,
    [solid, items],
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
