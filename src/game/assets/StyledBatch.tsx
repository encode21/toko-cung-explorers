/** @jsxImportSource @/game/jsx */
import { useOwnedInstancedMesh } from "@/game/engine/use-owned-instanced-mesh";
import { useLayoutEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  hoodGeometry,
  sideWindowGeometry,
  mpvPanelGeometry,
  mpvHoodGeometry,
  mpvRoofGeometry,
  mpvFrontWindowGeometry,
  truckCabGeometry,
} from "./vehicle-geometry";
import type { AssetPart, Finish, Shape } from "./parts";
import { BRICK_FINISH } from "./brick-finish";
import { blueprintGeometries } from "./blueprint-geometry";

import { motorcycleGeometries } from "./motorcycle-geometry";
import { showroomCarGeometries, showroomTireGeometry } from "./showroom-car-geometry";

// Unit geometry/materials are shared across every vehicle and accessory. No textures.
const geometry = {
  ...blueprintGeometries,
  ...motorcycleGeometries,
  ...showroomCarGeometries,
  showroomTire: showroomTireGeometry,
  hood: hoodGeometry,
  mpvPanel: mpvPanelGeometry,
  mpvHood: mpvHoodGeometry,
  mpvRoof: mpvRoofGeometry,
  mpvFrontWindow: mpvFrontWindowGeometry,
  truckCab: truckCabGeometry,
  sideWindow: sideWindowGeometry,
  arch: new T.TorusGeometry(0.44, 0.06, 5, 14, Math.PI),
  sphere: new T.SphereGeometry(0.5, 12, 8),
  coach: new RoundedBoxGeometry(1, 1, 1, 2, 0.18),
  bevel: new RoundedBoxGeometry(1, 1, 1, 1, 0.07),
  box: new T.BoxGeometry(1, 1, 1),
  cylinder: new T.CylinderGeometry(0.5, 0.5, 1, 12),
  cone: new T.CylinderGeometry(0.12, 0.5, 1, 12),
  ring: new T.TorusGeometry(0.37, 0.13, 6, 16),
  dome: new T.SphereGeometry(0.5, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2),
};
const finishes: Record<Finish, [number, number]> = {
  autoPaint: [0.34, 0.2],
  autoGlass: [0.24, 0.3],
  paint: [0.48, 0.08],
  plastic: [0.7, 0],
  cardboard: [0.92, 0],
  wood: [0.85, 0],
  exposedBrick: [0.94, 0],
  terrazzo: [0.43, 0.03],
  rubber: [0.96, 0],
  glass: [0.32, 0.15],
  window: [0.22, 0.08],
  metal: [0.5, 0.35],
  concrete: [0.95, 0],
  fabric: [0.94, 0],
};
const materials = Object.fromEntries(
  Object.entries(finishes).map(([name, [roughness, metalness]]) => [
    name,
    new T.MeshStandardMaterial({
      roughness,
      metalness,
      ...(name === "window"
        ? { transparent: true, opacity: 0.36, depthWrite: false, side: T.DoubleSide }
        : {}),
      // Window panes are thin shells seen from inside the cabin too: single-sided showed the background.
      ...(name === "glass" ? { side: T.DoubleSide } : {}),
      ...(name === "autoGlass"
        ? { transparent: true, opacity: 0.68, depthWrite: false, side: T.DoubleSide }
        : {}),
    }),
  ]),
) as Record<Finish, T.MeshStandardMaterial>;
// Player rides only: clearcoat paint and clear glass reflect the scene environment map (mid/high tiers).
const glossyPaint = new T.MeshPhysicalMaterial({
  roughness: 0.42,
  metalness: 0.05,
  clearcoat: 1,
  clearcoatRoughness: 0.04,
  envMapIntensity: 0.32,
});
const glossyGlass = new T.MeshPhysicalMaterial({
  color: "#2b3c47",
  roughness: 0.03,
  metalness: 0.1,
  envMapIntensity: 0.6,
  transparent: true,
  opacity: 0.5,
  depthWrite: false,
  side: T.DoubleSide,
});
const GLOSSY: Partial<Record<Finish, T.Material>> = {
  paint: glossyPaint,
  autoPaint: glossyPaint,
  glass: glossyGlass,
  window: glossyGlass,
  autoGlass: glossyGlass,
};
/** The scene env map is mostly black; glossy panels get their own studio reflections, built once. */
function useGlossyReflections(enabled: boolean | undefined) {
  const gl = useThree((state) => state.gl);
  useLayoutEffect(() => {
    if (!enabled || glossyPaint.envMap) return;
    const pmrem = new T.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    glossyPaint.envMap = glossyGlass.envMap = pmrem.fromScene(room, 0.04).texture;
    glossyPaint.needsUpdate = glossyGlass.needsUpdate = true;
    room.dispose();
    pmrem.dispose();
  }, [enabled, gl]);
}
type AnimatePart = (part: AssetPart, object: T.Object3D) => boolean;
function Instances({
  items,
  shape,
  finish,
  animate,
  glossy,
}: {
  items: AssetPart[];
  shape: Shape;
  finish: Finish;
  animate?: AnimatePart | undefined;
  glossy?: boolean | undefined;
}) {
  const [ref, attachMesh] = useOwnedInstancedMesh();
  const invalidate = useThree((state) => state.invalidate);
  const moving = useMemo(() => new T.Object3D(), []);
  useFrame(() => {
    if (!animate || !ref.current) return;
    let dirty = false;
    items.forEach((part, i) => {
      if (!animate(part, moving)) return;
      moving.updateMatrix();
      ref.current!.setMatrixAt(i, moving.matrix);
      dirty = true;
    });
    if (dirty) ref.current.instanceMatrix.needsUpdate = true;
  });
  useLayoutEffect(() => {
    const o = new T.Object3D(),
      color = new T.Color(),
      mesh = ref.current!;
    items.forEach((part, i) => {
      o.position.set(...part.p);
      o.scale.set(...part.s);
      o.rotation.set(part.rx ?? 0, part.ry ?? 0, part.rz ?? 0);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      mesh.setColorAt(i, color.set(part.color));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    // Buffer changes bypass React props; demand-rendered previews need a new frame.
    invalidate();
  }, [items, invalidate, ref]);
  return (
    <instancedMesh
      ref={attachMesh}
      args={[geometry[shape], (glossy && GLOSSY[finish]) || materials[finish], items.length]}
      castShadow
      receiveShadow
      dispose={null}
    />
  );
}
export function StyledBatch({
  items,
  animate,
  glossy,
}: {
  items: AssetPart[];
  animate?: AnimatePart | undefined;
  glossy?: boolean | undefined;
}) {
  useGlossyReflections(glossy);
  const groups = useMemo(() => {
    const map = new Map<string, { items: AssetPart[]; shape: Shape; finish: Finish }>();
    for (const part of items) {
      const shape = part.shape ?? "bevel",
        finish = part.finish ?? "paint",
        key = `${shape}-${finish}`;
      if (!map.has(key)) map.set(key, { items: [], shape, finish });
      map.get(key)!.items.push(part);
    }
    return [...map];
  }, [items]);
  return (
    <group>
      {groups.map(([key, value]) => (
        <Instances key={key} {...value} animate={animate} glossy={glossy} />
      ))}
    </group>
  );
}
