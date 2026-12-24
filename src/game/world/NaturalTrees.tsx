/** @jsxImportSource @/game/jsx */
import { useEffect, useId, useMemo } from "react";
import * as THREE from "three";
import { MountainNatureBatch } from "../mountain/MountainNatureBatch";
import { LOW_QUALITY } from "../engine/quality";
import { avatarSurfaceY } from "../avatar/grounding";
import { groundContacts } from "./contact-shadows";
import { naturalPineGeometry } from "./natural-tree-geometry";
import { BoulevardTrees } from "./BoulevardTrees";
import { naturalTreeParts, type TreeSpot } from "./vegetation";

/** Keep complete folded leaves at distance; foliage never becomes an opaque canopy ball. */
function distantLeaves(source: THREE.BufferGeometry, leafVertices: number) {
  const geometry = new THREE.BufferGeometry();
  for (const name of ["position", "normal", "color"] as const) {
    const attribute = source.getAttribute(name);
    const values: number[] = [];
    for (let leaf = 0; leaf < attribute.count / leafVertices; leaf += 2)
      for (let vertex = 0; vertex < leafVertices; vertex++) {
        const i = leaf * leafVertices + vertex;
        values.push(attribute.getX(i), attribute.getY(i), attribute.getZ(i));
      }
    geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, 3));
  }
  geometry.computeBoundingSphere();
  return geometry;
}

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
  const geometry = useMemo(() => {
    const pine = naturalPineGeometry();
    return {
      trunk: new THREE.CylinderGeometry(0.32, 0.5, 1, 8),
      pine,
      distantPine: distantLeaves(pine, 24),
    };
  }, []);
  useEffect(
    () => () => {
      Object.values(geometry).forEach((item) => item.dispose());
    },
    [geometry],
  );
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
      {forest.pine.length > 0 && (
        <>
          <MountainNatureBatch
            items={forest.trunks}
            geometry={geometry.trunk}
            name="CityTreeBark"
            surface="bark"
            distance={260}
            shadows={!LOW_QUALITY}
          />
          <MountainNatureBatch
            items={forest.branches}
            geometry={geometry.trunk}
            name="CityTreeBranches"
            surface="bark"
            distance={100}
            shadows={!LOW_QUALITY}
          />
          <MountainNatureBatch
            snow={snow}
            items={forest.pine}
            geometry={geometry.pine}
            name="CityTreeLeaves-pine"
            distance={100}
            wind
            shadows={!LOW_QUALITY}
          />
          <MountainNatureBatch
            snow={snow}
            items={forest.pine}
            geometry={geometry.distantPine}
            name="CityDistantLeaves-pine"
            distance={260}
            minimumDistance={100}
            wind
          />
        </>
      )}
    </group>
  );
}
