/** @jsxImportSource @/game/jsx */
import { useEffect, useId, useMemo } from "react";
import * as THREE from "three";
import { MountainNatureBatch } from "../mountain/MountainNatureBatch";
import { LOW_QUALITY } from "../engine/quality";
import { avatarSurfaceY } from "../avatar/grounding";
import { groundContacts } from "./contact-shadows";
import { conifer } from "./conifer";
import { BoulevardTrees } from "./BoulevardTrees";
import { naturalTreeParts, type TreeSpot } from "./vegetation";

/** Keep existing tree locations and trunk footprints, including small courtyard plantings. */
export function NaturalTrees({ spots, snow = false }: { spots: TreeSpot[]; snow?: boolean }) {
  const id = useId();
  const forest = useMemo(() => {
    const pines = spots.filter((t) => (t.seed ?? 0) % 5 === 4).map(naturalTreeParts);
    const broadleaf = spots
      .filter((t) => (t.seed ?? 0) % 5 !== 4)
      .map(({ x, y = 0, z, scale = 1, seed = 0 }) => ({
        p: [x, y, z] as [number, number, number],
        s: [scale, scale, scale] as [number, number, number],
        ry: seed * 0.61,
        color: ["#92ad78", "#acbf78", "#83a579"][Math.abs(seed) % 3]!,
      }));
    return {
      trunks: pines.flatMap((tree) => tree.trunks),
      branches: pines.flatMap((tree) => tree.branches),
      broadleaf,
      pine: pines.map((tree) => tree.canopy),
    };
  }, [spots]);
  const trunk = useMemo(() => new THREE.CylinderGeometry(0.32, 0.5, 1, 8), []);
  useEffect(() => () => trunk.dispose(), [trunk]);
  const pine = useMemo(() => (forest.pine.length > 0 ? conifer() : null), [forest]);
  useEffect(() => {
    groundContacts.set(
      id,
      spots.map((p) => ({
        x: p.x,
        y: p.y ?? avatarSurfaceY(p),
        z: p.z,
        width: 4.5 * (p.scale ?? 1),
        length: 4.5 * (p.scale ?? 1),
        yaw: 0,
      })),
    );
    return () => {
      groundContacts.delete(id);
    };
  }, [id, spots]);
  return (
    <group name="NaturalCityTrees">
      {forest.broadleaf.length > 0 && <BoulevardTrees items={forest.broadleaf} snow={snow} />}
      {pine && (
        <>
          <MountainNatureBatch
            items={forest.trunks}
            geometry={trunk}
            name="CityTreeBark"
            surface="bark"
            distance={260}
            shadows={!LOW_QUALITY}
          />
          <MountainNatureBatch
            items={forest.branches}
            geometry={trunk}
            name="CityTreeBranches"
            surface="bark"
            distance={100}
            shadows={!LOW_QUALITY}
          />
          <MountainNatureBatch
            snow={snow}
            items={forest.pine}
            geometry={pine.geometry}
            leafMap={pine.map}
            name="CityTreeLeaves-pine"
            distance={260}
            wind
            shadows={!LOW_QUALITY}
          />
        </>
      )}
    </group>
  );
}
