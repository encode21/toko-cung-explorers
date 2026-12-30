/** @jsxImportSource @/game/jsx */
import { RigidBody, TrimeshCollider } from "@react-three/rapier";
import { memo, useMemo, useEffect } from "react";
import * as T from "three";
import { MountainNatureBatch } from "../mountain/MountainNatureBatch";
import type { useShrub } from "../world/BoulevardTrees";
import { biome, nearest, paths, segments, plaza, atStop, nearJunction } from "./model";
import { conifer } from "../world/conifer";
import type { OutdoorPart } from "../world/OutdoorBatch";
import { landUse } from "./estate";
import { teaMaterial, terraceTea } from "./tea";
import relief from "./relief.json";

const clamp = (t: number) => Math.max(0, Math.min(1, t));
const mix = (a: number, b: number, t: number) => a + (b - a) * clamp(t);
const smooth = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t));
const anchors = segments.filter((s) => s.i % 5 === 0);
export const shoreX = 78,
  shoreZ = -168;
function inLake(x: number, z: number) {
  if (x < -1985 || x > -1380 || z < 7970 || z > 8700) return false;
  let inside = false;
  let [a, b] = paths.shore.at(-1)!;
  for (const [u, v] of paths.shore) {
    if (
      v! > z - shoreZ !== b! > z - shoreZ &&
      x - shoreX < ((a! - u!) * (z - shoreZ - v!)) / (b! - v!) + u!
    )
      inside = !inside;
    a = u;
    b = v;
  }
  return inside;
}
// Bilinear sampling on the same rotated, compressed DEM as the road alignment.
export function reliefAt(x: number, z: number, base: number) {
  for (const patch of relief) {
    const u = (x - patch.x) / 12,
      v = (z - patch.z) / 12;
    const blend = smooth(Math.min(u, v, 138 - u, 245 - v) / 18);
    if (!blend) continue;
    const i = Math.floor(u) + Math.floor(v) * 139;
    const row = (k: number) => mix(patch.h[k]!, patch.h[k + 1]!, u % 1);
    return mix(base, mix(row(i), row(i + 139), v % 1), blend);
  }
  return base;
}

function tile(cx: number, cz: number) {
  const nearby = anchors.filter(({ a: [x, , z] }) => Math.hypot(x - cx, z - cz) < 830);
  const land = new T.PlaneGeometry(96, 96, 24, 24).rotateX(-Math.PI / 2).translate(cx, 0, cz);
  const p = land.getAttribute("position"),
    colors: number[] = [];
  const c = new T.Color();
  const shadeTrees: OutdoorPart[] = [];
  const cover = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i);
    const near = nearest(x, z);
    let s = near?.segment;
    let h = near?.y ?? 0,
      d = near?.distance ?? Infinity;
    let sum = 0,
      weight = 0;
    for (const a of nearby) {
      const sq = (a.a[0] - x) ** 2 + (a.a[2] - z) ** 2;
      if (!near && sq < d * d) {
        d = Math.sqrt(sq);
        s = a;
        h = a.a[1];
      }
      const w = 1 / (sq + 4900) ** 2;
      sum += a.a[1] * w;
      weight += w;
    }
    if (!s) continue;
    const side = (x - s.a[0]) * s.dz - (z - s.a[2]) * s.dx > 0;
    const style = biome(s),
      coast = style === "coast" && side;
    const lake = smooth((535 - Math.hypot((x + 1830) * 0.85, z - 8330)) / 190);
    const waves = Math.sin(x * 0.045) + Math.cos(z * 0.07);
    const foothills =
      0.46 * Math.sin(x * 0.016 + z * 0.012) +
      0.3 * Math.sin(z * 0.026) +
      0.19 * Math.cos(x * 0.061);
    const village = style === "village" || style === "town";
    const slope = coast ? -0.72 : village ? 0.09 : (0.28 + 0.078 * waves) * (side ? 0.66 : 1.24);
    const verge = h - 0.26 + Math.max(0, d - 8.8) * slope;
    const hill = reliefAt(x, z, sum / weight + (village ? 16 : 48) * (1 + foothills));
    let y = mix(verge, coast ? 18 : hill, smooth((d - 33) / 105));
    if (style === "tea") {
      // Ease the roadside bank into the surveyed hills beyond the first rows.
      const use = landUse(x, z);
      const end = s.i < 600 ? Math.min(s.i - 285, 526 - s.i) : Math.min(s.i - 969, 1150 - s.i);
      const clearing = smooth(
        (Math.hypot(x - paths.main[316]![0], z - paths.main[316]![2]) - 34) / 14,
      );
      const edge = smooth((d - 9) / 6) * smooth((235 - d) / 73) * smooth(end / 8) * clearing;
      const orchard = use === 1 || d < 74 || s.i > 960;
      // Footpaths divide the garden into plots even between mapped tracks.
      const trail = Math.abs(
        Math.sin(0.047 * x - 0.034 * z + 0.57 * Math.sin(0.057 * z + 0.024 * x)),
      );
      // The survey cell is wider than a footpath. Keep shrubs at its margins.
      const mappedPath = use === 2 && (x % 8 === 0 || z % 8 === 0);
      const density = mappedPath ? 0.28 : use === 3 ? 0.54 : orchard ? 1 : 0.38;
      cover[i] = edge * density * smooth(trail / 0.13);
      const hillside = reliefAt(x, z, sum / weight + 8 * foothills);
      const field = hillside + (2.4 * foothills + 1.3 * waves) * smooth((d - 20) / 38);
      const bank = mix(h, hillside, smooth((d - 10) / 22)) - 0.26 + (d - 9) * (side ? -0.12 : 0.2);
      y = mix(y, mix(bank, field, smooth((d - 12) / 36)), edge);
      const random = Math.abs(Math.sin(x * 78.233 + z * 12.989) * 43758.5453) % 1;
      if (
        i % 25 &&
        i >= 25 &&
        d > 25 &&
        d < 222 &&
        use !== 3 &&
        random < (orchard ? 0.014 : 0.061)
      ) {
        const k = 0.64 + 0.45 * Math.abs(Math.sin(x + z));
        shadeTrees.push({
          p: [x, y - 0.35, z],
          s: [k, k * 1.55, k],
          ry: z,
          color: random < 0.01 ? "#52653d" : "#374e35",
        });
      }
    }
    if (lake) {
      const bank = inLake(x, z) ? 272.3 : 275.35 + Math.max(0, d - 75) * (0.09 + foothills * 0.09);
      y = mix(y, bank, lake * smooth((x + 2030) / 28) * smooth((d - 20) / 16));
    }
    if (plaza(x, z)) y = 369.7;
    if (atStop(x, z) || nearJunction(x, z, 23)) y = h - 0.24;
    if (Math.abs(x + 6680) < 96 && Math.abs(z - 2180) < 66) y = 369.7;
    if (z < 920) y = Math.min(y, -0.24);
    if (s.route === "pakis" && x < -7400) y -= Math.min(32, Math.max(0, d - 8));
    p.setY(i, y);
    c.set(
      coast
        ? "#9a825e"
        : village
          ? "#707049"
          : style === "tea"
            ? landUse(x, z) === 2
              ? "#8e824c"
              : "#698334"
            : "#58603a",
    );
    const f = 0.84 + 0.1 * waves + 0.1 * Math.sin(z * 0.63 + x * 1.65);
    c.multiplyScalar(f).toArray(colors, i * 3);
  }
  land.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  const rows = cover.some((v) => v > 0) ? terraceTea(land, cover) : undefined;
  land.computeVertexNormals();
  return { geometry: land, rows, shadeTrees };
}
const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
let tea: T.MeshStandardMaterial | undefined;
type TerrainProps = { x: number; z: number; shrub: ReturnType<typeof useShrub> };
const Tile = memo(function Tile({ x, z, near, shrub }: TerrainProps & { near: boolean }) {
  const { geometry, rows, shadeTrees } = useMemo(() => tile(x, z), [x, z]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const collider = useMemo(
    () =>
      [
        geometry.getAttribute("position").array as Float32Array,
        new Uint32Array(geometry.index!.array),
      ] as [Float32Array, Uint32Array],
    [geometry],
  );
  return (
    <>
      <mesh
        geometry={geometry}
        material={rows ? (tea ??= teaMaterial()) : material}
        receiveShadow
      />
      {!!shadeTrees.length && (
        <MountainNatureBatch
          name="TeaShade"
          items={shadeTrees}
          geometry={conifer().far}
          leafMap={conifer().map}
          distance={300}
        />
      )}
      {!!rows?.length && (
        <MountainNatureBatch
          name="TeaRows"
          items={rows}
          geometry={shrub.geometry}
          leafMap={shrub.map}
          distance={135}
          wind
        />
      )}
      {near && (
        <RigidBody type="fixed" colliders={false} userData={{ rampDeck: true }}>
          <TrimeshCollider args={collider} />
        </RigidBody>
      )}
    </>
  );
});
const tiles = Array.from(
  { length: 81 },
  (_, i) => [((i % 9) - 4) * 96, (Math.floor(i / 9) - 4) * 96] as const,
);
export function Terrain({ x, z, shrub }: TerrainProps) {
  return (
    <>
      {tiles.map(([u, v]) => (
        <Tile
          key={[x + u, z + v].join("/")}
          x={x + u}
          z={z + v}
          shrub={shrub}
          near={Math.abs(u) <= 96 && Math.abs(v) <= 96}
        />
      ))}
    </>
  );
}
