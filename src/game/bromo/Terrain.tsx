/** @jsxImportSource @/game/jsx */
import { useMemo, useEffect } from "react";
import { useFrame } from "@react-three/fiber";
import { RigidBody, TrimeshCollider } from "@react-three/rapier";
import * as T from "three";
import { useGame } from "@/state/game-store";
import { mountainTexture } from "../mountain/MountainTextures";
import {
  cemoroFarmland,
  elevation,
  onPlain,
  pavedFrom,
  plainSand,
  post,
  terrain,
  routes,
  type Point,
} from "./model";
import { volcanicAsh } from "./crater-relief";
import { sandMoisture, shadeRoad, shadeSand, shadeTrack } from "./sand-material";
import { currentWeather } from "../weather/store";
import { sandWetness } from "./sand-weather";
import { stone } from "./track";
import { spot, stops, type StopName } from "./track";
import { useRenderBudget, selectBudgetLow } from "../engine/AdaptiveQuality";
import { FAST_TABLET, LOW_QUALITY } from "../engine/quality";

function ground(
  x0: number,
  z0: number,
  nx: number,
  nz: number,
  step: number,
  omit?: [number, number],
) {
  const gridSize = (nx + 1) * (nz + 1);
  // Up to 600 additional samples join the coarse mesh to the 1,500 m square of 10 m tiles.
  let next = gridSize;
  const positions = new Float32Array((gridSize + (omit ? 600 : 0)) * 3);
  const colors = new Float32Array(positions.length);
  const coverage = new Uint8Array(positions.length / 3);
  const index: number[] = [];
  const green = new T.Color("#5f7340"),
    meadow = new T.Color("#a8a556"),
    sand = new T.Color("#7b736c"),
    ash = new T.Color("#5b524d"),
    stone = new T.Color("#685c51"),
    leaf = new T.Color("#4d7a3a"),
    straw = new T.Color("#94835a"),
    brush = new T.Color("#4b4d33"),
    soil = new T.Color("#7a5d42"),
    c = new T.Color();
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const x = x0 + i * step,
        z = z0 + j * step,
        y = terrain(x, z);
      const k = j * (nx + 1) + i;
      positions.set([x, y, z], 3 * k);
      const steep = Math.hypot(terrain(x + 10, z) - y, terrain(x, z + 10) - y) / 10;
      const variation =
        Math.sin(0.013 * x + 0.008 * z) * 0.045 + Math.cos(0.009 * x - 0.026 * z) * 0.06;
      // Bare ash around the active crater; the older cones to the south-west are overgrown.
      const active = Math.hypot(x + 5400, z + 5400);
      const ashen =
        1 - T.MathUtils.smoothstep(active + 160 * Math.sin(0.011 * x + 0.007 * z), 850, 1350);
      const plain = onPlain(x, z, y);
      c.copy(green).lerp(meadow, T.MathUtils.clamp((z + 3400) / 1800 + variation, 0, 1) * 0.7);
      if (z > -1400) c.copy(green).lerp(meadow, 0.28 + 0.14 * Math.sin(x * 0.02 + z * 0.009));
      // Savanna grass thins out into the Sea of Sand.
      const loose = plainSand(x, z, y);
      coverage[k] = Math.round(255 * loose);
      if (plain) c.lerp(sand, loose);
      c.lerp(sand, ashen);
      c.lerp(
        ashen > 0.5 ? ash : stone,
        T.MathUtils.clamp((steep - 0.18) * 1.8, 0, ashen > 0.5 || plain ? 0.92 : 0.4),
      ).multiplyScalar(1 + variation * (plain ? 0.35 : 1));
      // Rain gullies run straight down both cones.
      if (active > 330 && active < 900)
        c.multiplyScalar(
          1 + 0.13 * Math.min(1, steep * 2) * Math.sin(Math.atan2(x + 5400, z + 5400) * 34),
        );
      const batok = Math.hypot(x + 6047, z + 6309);
      if (batok < 680 && y > 668) {
        // Batok's ribs are dry gold with dark scrub in the gullies between them.
        const turn = Math.atan2(x + 6047, z + 6309);
        const rib = Math.sin(turn * 28 + 0.8 * Math.sin(turn * 9));
        const scrubby = T.MathUtils.clamp(0.5 - 0.55 * rib + 5 * variation, 0, 1);
        c.lerp(straw, T.MathUtils.clamp((y - 662) / 70, 0, 0.92))
          .lerp(brush, scrubby * T.MathUtils.clamp((y - 668) / 90, 0, 0.8))
          .multiplyScalar(1 + 0.12 * rib);
      }
      // Vegetable plots around Cemoro Lawang and the villages below Jemplang.
      const farm =
        (cemoroFarmland(x, z) && steep < 0.5) ||
        (z > -1300 && z < 1700 && Math.abs(x + 8500) < 800 && steep < 0.5);
      if (farm) {
        const plot = Math.abs(Math.sin(Math.floor(x / 60) * 12.99 + Math.floor(z / 50) * 78.23));
        c.lerp(plot > 0.66 ? leaf : plot > 0.33 ? soil : meadow, 0.5);
      }
      c.toArray(colors, k * 3);
      if (i === nx || j === nz) continue;
      if (
        omit &&
        x >= omit[0] - 500 &&
        x < omit[0] + 1000 &&
        z >= omit[1] - 500 &&
        z < omit[1] + 1000
      )
        continue;
      const b = k + nx + 1;
      if (omit) {
        // Split the one edge touching a detailed tile, keeping the other three unchanged.
        const [cx, cz] = omit,
          dx = x - cx,
          dz = z - cz;
        const side =
          dx >= -500 && dx < 1000
            ? dz === 1000
              ? 3
              : dz === -500 - step
                ? 1
                : -1
            : dz >= -500 && dz < 1000
              ? dx === 1000
                ? 0
                : dx === -500 - step
                  ? 2
                  : -1
              : -1;
        if (side !== -1) {
          const corners = [k, b, b + 1, k + 1];
          const a = corners[side]!,
            end = corners[(side + 1) % 4]!,
            opposite = corners[(side + 2) % 4]!;
          const ux = x + (side === 2 || side === 3 ? step : 0),
            uz = z + (side === 1 || side === 2 ? step : 0);
          let prev = a;
          for (let n = 10; n < step; n += 10) {
            const u = ux + (side === 1 ? n : side === 3 ? -n : 0),
              v = uz + (side === 0 ? n : side === 2 ? -n : 0);
            positions.set([u, terrain(u, v), v], next * 3);
            c.toArray(colors, next * 3);
            coverage[next] = coverage[k]!;
            index.push(prev, next, opposite);
            prev = next++;
          }
          index.push(prev, end, opposite, a, opposite, corners[(side + 3) % 4]!);
          continue;
        }
      }
      index.push(k, b, b + 1, k, b + 1, k + 1);
    }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.BufferAttribute(positions.subarray(0, 3 * next), 3));
  geometry.setAttribute("color", new T.BufferAttribute(colors.subarray(0, 3 * next), 3));
  geometry.setAttribute("sandCoverage", new T.BufferAttribute(coverage.subarray(0, next), 1, true));
  const triangles = new Uint32Array(index);
  geometry.setIndex(new T.BufferAttribute(triangles, 1));
  geometry.computeVertexNormals();
  return { geometry, positions, triangles };
}
function Tile({ x, z }: { x: number; z: number }) {
  const tile = useMemo(() => ground(x, z, 50, 50, 10), [x, z]);
  const forest = mountainTexture("ground"),
    rock = mountainTexture("rock");
  const byCrater = Math.hypot(x + 5660, z + 5680) < 870;
  const material = useMemo(() => {
    const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.98 });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms["earth"] = { value: forest.texture };
      shader.uniforms["stone"] = { value: rock.texture };
      shader.uniforms["earthReady"] = forest.ready;
      shader.uniforms["stoneReady"] = rock.ready;
      shadeSand(shader, true);
      shader.fragmentShader =
        "uniform sampler2D earth,stone; uniform float earthReady,stoneReady;\n" +
        shader.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
        vec2 uvGround=worldPoint.xz*.155;
        float mineral=1.-smoothstep(.0,.026,diffuseColor.g-diffuseColor.r);
        vec3 e=texture2D(earth,uvGround).rgb;
        float level=smoothstep(.975,.998,worldUp);
        // Level ground is loose sand, so most of the rock grain belongs on slopes.
        // Two scales hide the repeat on the crater walls.
        vec3 r=mix(mix(texture2D(stone,uvGround*.6).rgb,texture2D(stone,uvGround.yx*.13).rgb,.55),vec3(.187),level*.72);
        float grain=mix(mix(1.,.65+dot(e,vec3(1.65)),earthReady),mix(1.,.58+dot(r,vec3(.75)),stoneReady),mineral);
        diffuseColor.rgb *= clamp(grain,.45,1.65);
        ${byCrater ? volcanicAsh : ""}
        // Wind ripples on level sand, faded out before they alias.
        float ridge=worldPoint.x*4.6+worldPoint.z*2.1+sin(worldPoint.z*.62)*1.7+sin(worldPoint.x*.21)*2.4;
        diffuseColor.rgb *= 1.+.1*sin(ridge)*mineral*level*(1.-smoothstep(.5,1.7,fwidth(ridge)));`,
        );
    };
    mat.customProgramCacheKey = () => (byCrater ? "bromo-crater" : "bromo-terrain");
    return mat;
  }, [forest, rock, byCrater]);
  useEffect(() => () => tile.geometry.dispose(), [tile]);
  useEffect(() => () => material.dispose(), [material]);
  return (
    <RigidBody type="fixed" colliders={false} userData={{ rampDeck: true, mountainTrail: true }}>
      <mesh geometry={tile.geometry} material={material} receiveShadow />
      <TrimeshCollider args={[tile.positions, tile.triangles]} friction={0.92} />
    </RigidBody>
  );
}

const roadMaterial = new T.MeshStandardMaterial({
  side: T.DoubleSide,
  vertexColors: true,
  transparent: true,
  depthWrite: false,
  roughness: 0.95,
});
const sandMaterial = roadMaterial.clone();
sandMaterial.onBeforeCompile = shadeTrack;
/** Cross-sections: offset in metres, colour, opacity. Soft edges blend into the ground. */
type Section = [number, string, number][];
const mirror = (half: Section): Section => [
  ...half,
  ...half
    .filter(([w]) => w !== 0)
    .reverse()
    .map(([w, c, a]): Section[number] => [-w, c, a]),
];
/** Fresh asphalt with lane paint. `uv` holds metres across and along the road. */
function pavedMaterial(paint: string) {
  const material = roadMaterial.clone();
  material.roughness = 0.9;
  material.onBeforeCompile = (shader) => shadeRoad(shader, paint);
  // Each paint is its own program; three.js keys them by the callback's source otherwise.
  material.customProgramCacheKey = () => paint;
  return material;
}
const asphalt = (r: number) =>
  mirror([
    [-r - 1.1, "#8a7c69", 0],
    [-r - 0.2, "#8a7c69", 0.9],
    [-r, "#454644", 1],
    [0, "#464745", 1],
  ]);
const sections = {
  highway: mirror([
    [-9.8, "#8a7c69", 0],
    [-9.1, "#8a7c69", 0.9],
    [-9, "#3f4143", 1],
    [0, "#3f4143", 1],
  ]),
  malang: asphalt(4.2),
  summit: asphalt(2.9),
  cemoro: asphalt(2.9),
  // Two worn pairs of jeep tracks with loose sand between them.
  sand: mirror([
    [-5.6, "#8d8378", 0],
    [-3.9, "#8d8378", 0.5],
    [-3.4, "#665d55", 0.5],
    [-2.9, "#8d8378", 0.55],
    [-1.9, "#8d8378", 0.5],
    [-1.4, "#5f564e", 0.65],
    [-0.9, "#978c80", 0.6],
  ]),
  walk: mirror([
    [-2.1, "#9c8d7c", 0],
    [-1.2, "#9c8d7c", 0.85],
  ]),
  /** One set of wheel marks away from the main line. */
  ruts: mirror([
    [-1.05, "#5c534b", 0],
    [-0.78, "#5c534b", 0.5],
    [-0.5, "#5c534b", 0],
    [0, "#5c534b", 0],
  ]),
  // Trodden ground where jeeps stop and people camp.
  yard: mirror([
    [-10, "#85795f", 0],
    [-8, "#85795f", 0.75],
    [-3, "#7a6f5a", 0.8],
  ]),
  lot: mirror([
    [-10, "#8d8378", 0],
    [-8, "#8d8378", 0.6],
    [-3, "#80766c", 0.7],
  ]),
} satisfies Record<string, Section>;

/** The mountain road opens out to the full plaza at Gerbang Tol Pakis. */
const flare = (z: number) => 1 + (9 / 4.2 - 1) * T.MathUtils.smoothstep(z, 2215, 2296);

const paved = {
  // Yellow beside the barrier, dashes between two lanes, white along the hard shoulder.
  toll: pavedMaterial(`
    paint=stripe(w-.85,.07);
    white=max(stripe(w-4.3,.065)*dash(13.,5.),stripe(w-7.45,.075));
    tracks=max(wheel(w,2.6),wheel(w,5.9));`),
  mountain: pavedMaterial(`
    white=max(stripe(w,.06)*dash(8.,3.),stripe(w-3.85,.06));
    tracks=wheel(w,1.95);`),
  lane: pavedMaterial(`tracks=wheel(w,1.4);`),
};

function ribbon(path: Point[], section: Section, seed: number, stride = 2, start = 0) {
  const verts: number[] = [],
    colors: number[] = [],
    uvs: number[] = [],
    faces: number[] = [];
  let length = start;
  const palette = section.map(([, c]) => new T.Color(c));
  const n = section.length;
  let row = 0;
  path.forEach((a, i) => {
    const b = path[i + 1];
    if (!b) return;
    const before = path[i - 1] ?? a,
      after = path[i + 2] ?? b;
    // Share one mitred normal at each joint, so hairpins have no gaps.
    const angle = (p: Point, q: Point) => {
      const length = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      return [(q[1] - p[1]) / length, (p[0] - q[0]) / length] as const;
    };
    const from = angle(before, b),
      to = angle(a, after);
    const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / stride));
    for (let j = i ? 1 : 0; j <= steps; j++) {
      const t = j / steps;
      const x = a[0] + (b[0] - a[0]) * t,
        z = a[1] + (b[1] - a[1]) * t;
      const nx = from[0] + (to[0] - from[0]) * t,
        nz = from[1] + (to[1] - from[1]) * t;
      const worn = 1 + 0.07 * Math.sin(seed + x * 0.31 + z * 0.17) + 0.05 * Math.sin(z * 0.83);
      // Fade the two road ends into the shared parking surface at Jemplang.
      const opacity =
        section === sections.malang || section === sections.sand
          ? T.MathUtils.smoothstep(Math.hypot(x - post[0], z - post[2]), 5, 23)
          : 1;
      section.forEach(([w, , alpha], k) => {
        const wide = section === sections.malang ? w * flare(z) : w;
        const u = x + nx * wide,
          v = z + nz * wide,
          c = palette[k]!;
        // The lift over a small rock is for wheels, not for the painted track.
        verts.push(u, elevation(u, v) - stone(u, v) + 0.1, v);
        colors.push(c.r * worn, c.g * worn, c.b * worn, alpha * opacity);
        uvs.push(w, length + t * Math.hypot(b[0] - a[0], b[1] - a[1]));
        if (row && k) {
          const q = row * n + k;
          faces.push(q - n - 1, q - 1, q, q - n - 1, q, q - n);
        }
      });
      row++;
    }
    length += Math.hypot(b[0] - a[0], b[1] - a[1]);
  });
  const g = new T.BufferGeometry();
  g.userData["sand"] =
    section === sections.sand || section === sections.ruts || section === sections.lot;
  g.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 4));
  g.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  g.setIndex(faces);
  g.computeVertexNormals();
  return g;
}
/** Wheel marks fanning out over the sand sea, and the worn ground at each stop. */
function wear() {
  const parts: T.BufferGeometry[] = [];
  const start = routes.sand.findIndex(([, z]) => z < -3300);
  for (const [k, base] of [-46, -31, -19, -12, 12, 18, 27, 38, 54].entries()) {
    const line = routes.sand.slice(start, -30).map(([x, z], i, all): Point => {
      const [a, b] = all[Math.max(0, i - 4)]!,
        [p, q] = all[Math.min(all.length - 1, i + 4)]!;
      const yaw = Math.atan2(p - a, q - b);
      const off = base + 5 * Math.sin(i * 0.021 + k * 1.7) + 2.5 * Math.sin(i * 0.067 + k);
      return [x + off * Math.cos(yaw), z - off * Math.sin(yaw)];
    });
    for (let i = 0; i < line.length - 1; i += 90)
      parts.push(ribbon(line.slice(i, i + 91), sections.ruts, k, 5));
  }
  const strips: Record<StopName, Point[][]> = {
    kemah: [
      [
        [-60, 13],
        [60, 13],
      ],
      [
        [-46, 28],
        [46, 28],
      ],
      [
        [-50, 43],
        [38, 49],
      ],
    ],
    savana: [
      [
        [-32, 14],
        [28, 14],
      ],
    ],
    berbisik: [
      [
        [-32, 14],
        [32, 14],
      ],
    ],
    lautan: [
      [
        [-34, 14],
        [34, 14],
      ],
    ],
  };
  for (const name of Object.keys(stops) as StopName[])
    for (const strip of strips[name]) {
      const line = strip.map(([along, across]): Point => {
        const [x, z] = spot(name, along, across);
        return [x, z];
      });
      const section = line[0]![1] > -2650 ? sections.yard : sections.lot;
      const geometry = ribbon(line, section, 3);
      // Fade out at both ends as well, so no strip stops in a straight edge.
      const colors = geometry.getAttribute("color"),
        rows = colors.count / section.length;
      for (let i = 0; i < colors.count; i++) {
        const row = Math.floor(i / section.length);
        colors.setW(i, colors.getW(i) * Math.min(1, row / 7, (rows - 1 - row) / 7));
      }
      parts.push(geometry);
    }
  return parts;
}
/** Short pieces let the renderer skip the many kilometres behind the camera. */
function roadMeshes() {
  return Object.entries(routes).flatMap(([name, route]) => {
    const parts: T.BufferGeometry[] = [];
    // The first stretch can have another surface: the toll road, or sand before the asphalt.
    const first =
      name === "malang"
        ? route.findIndex(([, z]) => z <= 2300)
        : (pavedFrom[name as keyof typeof pavedFrom] ?? 0);
    let start = 0;
    for (let i = 0; i < route.length - 1;) {
      const end = Math.min(i + 90, i < first ? first : route.length - 1);
      const section =
        i < first
          ? sections[name === "malang" ? "highway" : "sand"]
          : sections[name as keyof typeof routes];
      const piece = ribbon(route.slice(i, end + 1), section, i, 2, start);
      if (section !== sections.sand && section !== sections.walk)
        piece.userData["paved"] =
          section === sections.highway ? "toll" : section === sections.malang ? "mountain" : "lane";
      parts.push(piece);
      for (let k = i; k < end; k++)
        start += Math.hypot(route[k + 1]![0] - route[k]![0], route[k + 1]![1] - route[k]![1]);
      i = end;
    }
    return parts;
  });
}
export function Terrain() {
  useFrame(() => {
    sandMoisture.value = sandWetness(currentWeather());
  });
  const cell = (v: number) => Math.floor((v + 9900) / 500) * 500 - 9900;
  const x = useGame((s) => cell(s.playerPos[0])),
    z = useGame((s) => cell(s.playerPos[2]));
  const mobile = useRenderBudget(selectBudgetLow);
  const low = mobile && z > -8900;
  const far = useMemo(
    () => ground(-9900, -9900, low ? 90 : 180, low ? 135 : 270, low ? 100 : 50, [x, z]),
    [x, z, low],
  );
  const roads = useMemo(() => [...wear(), ...roadMeshes()], []);
  useEffect(() => () => far.geometry.dispose(), [far]);
  useEffect(() => () => roads.forEach((g) => g.dispose()), [roads]);
  // At Penanjakan the entire road network fits in the frustum. Drop distant decals
  // on mobile using the same 500 m cells as the terrain. Keep the full skyline.

  const tiles = [];
  for (let i = x - 500; i <= x + 500; i += 500)
    for (let j = z - 500; j <= z + 500; j += 500) {
      if (i >= -9900 && i < -900 && j >= -9900 && j < 3600)
        tiles.push(<Tile key={i + "/" + j} x={i} z={j} />);
    }
  return (
    <>
      <mesh geometry={far.geometry}>
        <meshStandardMaterial
          vertexColors
          roughness={1}
          onBeforeCompile={(shader) => shadeSand(shader, true)}
        />
      </mesh>
      {tiles}
      {roads.map((geometry, i) => {
        if (mobile || LOW_QUALITY || FAST_TABLET) {
          if (!geometry.boundingSphere) geometry.computeBoundingSphere();
          const { center, radius } = geometry.boundingSphere!;
          const reach = geometry.userData["sand"] ? 1600 : 3200;
          if (Math.hypot(center.x - x - 250, center.z - z - 250) > reach + radius) return null;
        }
        return (
          <mesh
            key={i}
            geometry={geometry}
            material={
              geometry.userData["sand"]
                ? sandMaterial
                : (paved[geometry.userData["paved"] as keyof typeof paved] ?? roadMaterial)
            }
            receiveShadow
          />
        );
      })}
    </>
  );
}
