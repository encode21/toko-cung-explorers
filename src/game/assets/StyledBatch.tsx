/** @jsxImportSource @/game/jsx */
import { useOwnedInstancedMesh } from "@/game/engine/use-owned-instanced-mesh";
import { useEffect, useLayoutEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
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
import { mergeParts } from "./merge-parts";
import { mattePaint } from "./cars/paint";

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
  // A single open shell for oval tubs and round washbasins. The profile
  // runs up the outside, over the rolled rim, then down to the inner floor.
  basin: new T.LatheGeometry(
    [
      new T.Vector2(0, -0.5),
      new T.Vector2(0.341, -0.5),
      new T.Vector2(0.387, -0.466),
      new T.Vector2(0.429, -0.33),
      new T.Vector2(0.499, 0.42),
      new T.Vector2(0.5, 0.47),
      new T.Vector2(0.485, 0.5),
      new T.Vector2(0.455, 0.5),
      new T.Vector2(0.445, 0.46),
      new T.Vector2(0.376, -0.248),
      new T.Vector2(0.325, -0.348),
      new T.Vector2(0, -0.348),
    ],
    24,
  ),
  taper: new T.CylinderGeometry(0.5, 0.32, 1, 16),
  cone: new T.CylinderGeometry(0.12, 0.5, 1, 12),
  ring: new T.TorusGeometry(0.37, 0.13, 6, 16),
  rim: new T.TorusGeometry(0.477, 0.023, 5, 28),
  dome: new T.SphereGeometry(0.5, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2),
};
// Illuminated glass and preview meshes must match the original parts exactly.
function mergeStyledParts(items: AssetPart[]) {
  return mergeParts(items, (p) => geometry[p.shape ?? "bevel"]);
}
export function StyledGeometry({ items }: { items: AssetPart[] }) {
  const body = useMemo(() => mergeStyledParts(items), [items]);
  useEffect(() => () => body.dispose(), [body]);
  return <primitive object={body} attach="geometry" />;
}
export function GhostBody({ items }: { items: AssetPart[] }) {
  return (
    <mesh>
      <StyledGeometry items={items} />
      <meshBasicMaterial color="#66ebff" transparent opacity={0.28} depthWrite={false} />
    </mesh>
  );
}
const finishes: Record<Finish, [number, number]> = {
  autoPaint: [0.28, 0.28],
  brushedSteel: [0.32, 0.36],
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
/**
 * Fades out over the finished model. It always writes depth, so opacity 1 looks solid, and
 * stays transparent throughout because changing that flag would compile a new shader.
 */
export const dissolvingPaint = () =>
  new T.MeshStandardMaterial({
    roughness: finishes.paint[0],
    metalness: finishes.paint[1],
    transparent: true,
  });
// Player rides only: clearcoat paint and clear glass reflect the scene environment map (mid/high tiers).
const glossyPaint = new T.MeshPhysicalMaterial({
  roughness: 0.23,
  metalness: 0.4,
  clearcoat: 0.64,
  clearcoatRoughness: 0.18,
  envMapIntensity: 1.06,
});
// Only body panels receive a workshop finish or scratches. The generic
// "paint" batch also contains details like registration plates and LEDs.
const glossyBody = glossyPaint.clone();
glossyBody.name = materials.autoPaint.name = "autoPaint";
const matteBody = mattePaint(materials.autoPaint.clone());
const brushedSteel = new T.MeshStandardMaterial({
  roughness: 0.235,
  metalness: 0.79,
  envMapIntensity: 1.52,
});
const glossyGlass = new T.MeshPhysicalMaterial({
  color: "#8aacc1",
  roughness: 0.1,
  metalness: 0.1,
  envMapIntensity: 1.25,
  transparent: true,
  opacity: 0.64,
  depthWrite: false,
  side: T.DoubleSide,
});
const GLOSSY: Partial<Record<Finish, T.Material>> = {
  paint: glossyPaint,
  autoPaint: glossyBody,
  brushedSteel,
  glass: glossyGlass,
  window: glossyGlass,
  autoGlass: glossyGlass,
};
/** A shared panoramic reflection probe, without six extra scene renders on every frame. */
function streetReflections() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  const gradient = ctx.createLinearGradient(0, 0, 0, 512);
  gradient.addColorStop(0, "#5993d5");
  gradient.addColorStop(0.46, "#eff8ff");
  gradient.addColorStop(0.5, "#a7bacb");
  gradient.addColorStop(0.51, "#444854");
  gradient.addColorStop(1, "#25282e");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 32; i++) {
    const x = i * 32;
    const top = 95 + Math.round(70 * (1 + Math.sin(i * 17.74)));
    ctx.fillStyle = ["#506987", "#303949", "#7892ae", "#344456"][i % 4]!;
    ctx.fillRect(x, top, 31, 265 - top);
    ctx.fillStyle = i % 3 === 0 ? "#ccdbe6" : "#182536";
    for (let j = 0; j < 4; j++) ctx.fillRect(x + 8 * j, top, 1, 260 - top);
    for (let y = top; y < 260; y += 9) ctx.fillRect(x, y, 31, 1);
    ctx.fillStyle = "#edf5ff";
    ctx.fillRect(x, top, 1.5, 255 - top);
  }
  const panorama = new T.CanvasTexture(canvas);
  panorama.colorSpace = T.SRGBColorSpace;
  panorama.mapping = T.EquirectangularReflectionMapping;
  return panorama;
}
export function vehicleBodyPaint(glossy: boolean) {
  if (glossy && !glossyPaint.envMap) enableReflections();
  return glossy ? glossyBody : materials.autoPaint;
}
export function VehiclePaint({
  color,
  glossy,
  doff,
  solid = false,
}: {
  color: string;
  glossy: boolean;
  doff: boolean;
  solid?: boolean;
}) {
  const material = useMemo(() => {
    const paint = vehicleBodyPaint(glossy).clone();
    paint.color.set(color);
    // Solid fairings reflect the room through the clearcoat, not a metallic base.
    if (solid) {
      paint.metalness = 0.055;
      paint.roughness = 0.28;
      paint.envMapIntensity = 0.45;
      if (paint instanceof T.MeshPhysicalMaterial) paint.clearcoat = 0.38;
    }
    return doff ? mattePaint(paint) : paint;
  }, [color, glossy, doff, solid]);
  useEffect(() => () => material.dispose(), [material]);
  return <primitive attach="material" object={material} />;
}

function enableReflections() {
  const map = streetReflections();
  for (const material of [glossyPaint, glossyBody, matteBody, glossyGlass, brushedSteel]) {
    material.envMap = map;
    material.needsUpdate = true;
  }
}
function useGlossyReflections(enabled: boolean | undefined) {
  useLayoutEffect(() => {
    if (!enabled || glossyPaint.envMap) return;
    // The garage and the world own separate WebGL contexts. Let each renderer
    // prefilter the shared panorama rather than sharing a GPU render target.
    enableReflections();
  }, [enabled]);
}
type AnimatePart = (part: AssetPart, object: T.Object3D) => boolean;
/** Up to this many baked vertices per shape group, one merged mesh beats instancing (same single bounding
 * sphere either way); larger groups stay instanced to keep their geometry shared. */
const MERGE_VERTS = 30000;
const vertsOf = (g: T.BufferGeometry) => g.index?.count ?? g.getAttribute("position").count;
const vertexColored = new Map<T.Material, T.Material>();
function withVertexColors(material: T.Material) {
  let m = vertexColored.get(material);
  if (!m) {
    m = material.clone();
    (m as T.MeshStandardMaterial).vertexColors = true;
    // Same reflections as the shared glossy material once useGlossyReflections fills it in.
    m.onBeforeRender = () => {
      const source = material as T.MeshStandardMaterial,
        target = m as T.MeshStandardMaterial;
      if (target.envMap !== source.envMap) {
        target.envMap = source.envMap;
        target.needsUpdate = true;
      }
    };
    vertexColored.set(material, m);
  }
  return m;
}
function Merged({ items, material }: { items: AssetPart[]; material: T.Material }) {
  const merged = useMemo(() => mergeStyledParts(items), [items]);
  useEffect(() => () => merged.dispose(), [merged]);
  return <mesh geometry={merged} material={withVertexColors(material)} castShadow receiveShadow />;
}
// Reuse the existing geometry while downloading. Baking the temporary body into
// a single mesh can itself stall the frame in which the car first appears.
export function PendingBody({
  items,
  material = materials.paint,
}: {
  items: AssetPart[];
  material?: T.Material;
}) {
  const groups = useMemo(() => {
    const map = new Map<Shape, AssetPart[]>();
    for (const part of items) {
      const shape = part.shape ?? "bevel";
      if (!map.has(shape)) map.set(shape, []);
      map.get(shape)!.push(part);
    }
    return [...map];
  }, [items]);
  return groups.map(([shape, parts]) => (
    <Instances key={shape} shape={shape} items={parts} material={material} />
  ));
}
function Instances({
  items,
  shape,
  material,
  animate,
}: {
  items: AssetPart[];
  shape: Shape;
  material: T.Material;
  animate?: AnimatePart | undefined;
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
  // R3F replaces the instanced mesh when its material argument changes.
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
  }, [items, material, invalidate, ref]);
  return (
    <instancedMesh
      ref={attachMesh}
      args={[geometry[shape], material, items.length]}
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
  doff = false,
}: {
  items: AssetPart[];
  animate?: AnimatePart | undefined;
  glossy?: boolean | undefined;
  doff?: boolean;
}) {
  useGlossyReflections(glossy);
  const materialFor = (finish: Finish) =>
    doff && finish === "autoPaint" ? matteBody : (glossy && GLOSSY[finish]) || materials[finish];
  const { groups, merged } = useMemo(() => {
    const map = new Map<string, { items: AssetPart[]; shape: Shape; finish: Finish }>();
    const probe = new T.Object3D();
    const still = new Map<Finish, AssetPart[]>();
    for (const part of items) {
      const shape = part.shape ?? "bevel",
        finish = part.finish ?? "paint",
        key = `${shape}-${finish}`;
      if (!map.has(key)) map.set(key, { items: [], shape, finish });
      map.get(key)!.items.push(part);
    }
    for (const [key, group] of map) {
      if (group.items.length * vertsOf(geometry[group.shape]) > MERGE_VERTS) continue;
      // animate() decides per part, not per frame (VehicleModel: wheels/doors only).
      const moving = animate ? group.items.filter((p) => animate(p, probe)) : [];
      const fixed = group.items.filter((p) => !moving.includes(p));
      if (!fixed.length) continue;
      still.set(group.finish, [...(still.get(group.finish) ?? []), ...fixed]);
      if (moving.length) group.items = moving;
      else map.delete(key);
    }
    return { groups: [...map], merged: [...still] };
  }, [items, animate]);
  return (
    <group>
      {groups.map(([key, value]) => (
        <Instances key={key} {...value} animate={animate} material={materialFor(value.finish)} />
      ))}
      {merged.map(([finish, parts]) => (
        <Merged key={finish} items={parts} material={materialFor(finish)} />
      ))}
    </group>
  );
}
