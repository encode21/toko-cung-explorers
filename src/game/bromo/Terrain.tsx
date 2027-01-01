/** @jsxImportSource @/game/jsx */
import { useMemo, useEffect, useLayoutEffect, useRef, useState, type ReactElement } from "react";
import { useFrame } from "@react-three/fiber";
import { RigidBody, TrimeshCollider } from "@react-three/rapier";
import * as T from "three";
import { DelayedBody } from "./DelayedBody";
import { useGame } from "@/state/game-store";
import { mountainTexture } from "../mountain/MountainTextures";
import { elevation, pavedFrom, post, routes, type Point } from "./model";
import { distantGround, ground, paveRoad, terrainWindow } from "./ground";
import { volcanicAsh } from "./crater-relief";
import { sandMoisture, shadeRoad, shadeSand, shadeTrack } from "./sand-material";
import { currentWeather } from "../weather/store";
import { sandWetness } from "./sand-weather";
import { stone } from "./track";
import { spot, stops, type StopName } from "./track";
import { useRenderBudget, selectBudgetLow } from "../engine/AdaptiveQuality";
import { useStages } from "../engine/use-stages";
import { FAST_TABLET, LOW_QUALITY } from "../engine/quality";

function Tile({ x, z, near }: { x: number; z: number; near: boolean }) {
  const tile = useMemo(() => ground(x, z, 50, 50, 10), [x, z]);
  const forest = mountainTexture("ground"),
    rock = mountainTexture("rock");
  const farms = tile.geometry.hasAttribute("uv");
  const byCrater = Math.hypot(x + 5660, z + 5680) < 870;
  const material = useMemo(() => {
    const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.98 });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms["earth"] = { value: forest.texture };
      shader.uniforms["stone"] = { value: rock.texture };
      shader.uniforms["earthReady"] = forest.ready;
      shader.uniforms["stoneReady"] = rock.ready;
      shadeSand(shader, true);
      if (farms) {
        shader.vertexShader =
          "varying vec2 bed;\n" +
          shader.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\n bed=uv;",
          );
        shader.fragmentShader =
          "varying vec2 bed;\n" +
          shader.fragmentShader.replace(
            "#include <roughnessmap_fragment>",
            `#include <roughnessmap_fragment>
          if(abs(bed.y)>.01){
            float grain=texture2D(hollows,worldPoint.xz*.013).r-.5;
            float moisture=texture2D(hollows,worldPoint.xz*.00048).r-.5;
            float weight=abs(bed.y);
            diffuseColor.rgb*=1.+weight*(.19*grain+.33*moisture);
            if(bed.y>0.) {
              float row=bed.x/.23+.07*grain;
              float furrow=1.-smoothstep(.16,.48,fwidth(row));
              float ridge=cos(6.283*row);
              diffuseColor.rgb*=1.+weight*(.21*ridge*furrow-.07);
              float path=smoothstep(.26,.34,bed.x+.04*grain);
              diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.136,.09,.042),weight*path*.76);
            }else{
              float grass=smoothstep(.04,.15,bed.x+grain*.13);
              diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.066,.123,.024),weight*grass*.59);
            }
          }`,
          );
      }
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
    mat.customProgramCacheKey = () =>
      byCrater ? "bromo-crater" : farms ? "bromo-beds" : "bromo-terrain";
    return mat;
  }, [forest, rock, byCrater, farms]);
  useEffect(() => () => tile.geometry.dispose(), [tile]);
  useEffect(() => () => material.dispose(), [material]);
  if (!near) return <mesh geometry={tile.geometry} material={material} receiveShadow />;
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
  // Keep lane markings above coplanar terrain and the tiled apron at a distance.
  material.polygonOffset = true;
  material.polygonOffsetUnits = -3;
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
  malang: mirror([
    [-5.3, "#393423", 0],
    [-4.35, "#4a4030", 0.9],
    [-4.2, "#323336", 1],
    [0, "#3a3c41", 1],
  ]),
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
    paint=stripe(w,.075);
    white=stripe(w-3.85,.075);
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
  const malang = section === sections.highway || section === sections.malang;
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
        verts.push(u, malang ? 0 : elevation(u, v) - stone(u, v) + 0.1, v);
        colors.push(c.r * worn, c.g * worn, c.b * worn, alpha * opacity);
        uvs.push(w, length + t * Math.hypot(b[0] - a[0], b[1] - a[1]));
        if (!malang && row && k) {
          const q = row * n + k;
          faces.push(q - n - 1, q - 1, q, q - n - 1, q, q - n);
        }
      });
      row++;
    }
    length += Math.hypot(b[0] - a[0], b[1] - a[1]);
  });
  const g = new T.BufferGeometry();
  const triangles = malang ? paveRoad(verts, colors, uvs, n) : faces;
  g.userData["sand"] =
    section === sections.sand || section === sections.ruts || section === sections.lot;
  g.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 4));
  g.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  g.setIndex(triangles);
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
function* roadMeshes() {
  for (const [name, route] of Object.entries(routes)) {
    // The first stretch can have another surface: the toll road, or sand before the asphalt.
    const first =
      name === "malang"
        ? route.findIndex(([, z]) => z <= 2300)
        : (pavedFrom[name as keyof typeof pavedFrom] ?? 0);
    // Smooth the painted bends between the original road samples, before
    // paveRoad cuts them to the same terrain triangles as the wheels.
    const bends =
      name === "malang"
        ? new T.CatmullRomCurve3(route.map(([x, z]) => new T.Vector3(x, 0, z)))
            .getPoints((route.length - 1) * 3)
            .map(({ x, z }): Point => [x, z])
        : null;
    let start = 0;
    for (let i = 0; i < route.length - 1;) {
      const end = Math.min(i + 90, i < first ? first : route.length - 1);
      const section =
        i < first
          ? sections[name === "malang" ? "highway" : "sand"]
          : sections[name as keyof typeof routes];
      const path = bends && i >= first ? bends.slice(i * 3, end * 3 + 1) : route.slice(i, end + 1);
      const piece = ribbon(path, section, i, name === "malang" ? 10 : 2, start);
      if (section !== sections.sand && section !== sections.walk)
        piece.userData["paved"] =
          section === sections.highway ? "toll" : section === sections.malang ? "mountain" : "lane";
      yield piece;
      for (let k = 1; k < path.length; k++)
        start += Math.hypot(path[k]![0] - path[k - 1]![0], path[k]![1] - path[k - 1]![1]);
      i = end;
    }
  }
}
function* roadPieces() {
  yield* wear();
  yield* roadMeshes();
}
export function Terrain({ gradual, onReady }: { gradual: boolean; onReady: () => void }) {
  useFrame(() => {
    sandMoisture.value = sandWetness(currentWeather());
  });
  const cell = (v: number) => Math.floor((v + 9900) / 500) * 500 - 9900;
  const x = useGame((s) => cell(s.playerPos[0])),
    z = useGame((s) => cell(s.playerPos[2]));
  const mobile = useRenderBudget(selectBudgetLow);
  const low = mobile && z > -8900;
  const far = useMemo(distantGround, []);
  useLayoutEffect(() => far.focus(x, z, low), [far, x, z, low]);
  const source = useMemo(roadPieces, []);
  const [roads, addRoads] = useState(() => (gradual ? [] : [...roadPieces()]));
  const complete = useRef(!gradual);
  useEffect(() => () => far.geometry.dispose(), [far]);
  const built = useRef(roads);
  built.current = roads;
  useEffect(() => () => built.current.forEach((g) => g.dispose()), []);
  // At Penanjakan the entire road network fits in the frustum. Drop distant decals
  // on mobile using the same 500 m cells as the terrain. Keep the full skyline.

  const tiles: ReactElement<{ x: number; z: number }>[] = [];
  const { west, east, north, south } = terrainWindow(x, z);
  for (let i = west; i < east; i += 500)
    for (let j = north; j < south; j += 500) {
      if (i >= -9900 && i < -900 && j >= -9900 && j < 3600)
        tiles.push(
          <Tile
            key={i + "/" + j}
            x={i}
            z={j}
            near={Math.abs(i - x) <= 500 && Math.abs(j - z) <= 500}
          />,
        );
    }
  // The ground under the player comes first.
  const from = (tile: (typeof tiles)[number]) => Math.hypot(tile.props.x - x, tile.props.z - z);
  if (gradual) tiles.sort((a, b) => from(a) - from(b));
  const shown = useStages(tiles.length, gradual);
  useFrame(() => {
    if (complete.current || shown < tiles.length) return;
    const pieces: T.BufferGeometry[] = [];
    const start = performance.now();
    while (performance.now() - start < 3) {
      const next = source.next();
      if (next.done) {
        complete.current = true;
        onReady();
        break;
      }
      pieces.push(next.value);
    }
    addRoads((roads) => [...roads, ...pieces]);
  });
  return (
    <>
      <mesh geometry={far.geometry}>
        <meshStandardMaterial
          vertexColors
          roughness={1}
          onBeforeCompile={(shader) => shadeSand(shader, true)}
        />
      </mesh>
      {tiles.slice(0, shown)}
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

// The rest of the 13.5 km map stays unloaded on the approach from Malang.
export function NearPakisRoad() {
  const patch = useMemo(() => ground(-8920, 1410, 92, 154, 10), []);
  const spans = useMemo(() => {
    const road = routes.malang;
    const split = road.findIndex(([, z]) => z <= 2300);
    const pieces = [];
    for (let i = 87; i < 254;) {
      const end = Math.min(i + 8, i < split ? split : 254);
      const toll = i < split;
      const geometry = ribbon(
        road.slice(i, end + 1),
        toll ? sections.highway : sections.malang,
        i,
        10,
      );
      pieces.push({ geometry, material: toll ? paved.toll : paved.mountain });
      i = end;
    }
    return pieces;
  }, []);
  useEffect(
    () => () => {
      patch.geometry.dispose();
      spans.forEach(({ geometry }) => geometry.dispose());
    },
    [patch, spans],
  );
  return (
    <>
      <mesh geometry={patch.geometry} receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.98} />
      </mesh>
      <DelayedBody
        type="fixed"
        colliders={false}
        userData={{ rampDeck: true, mountainTrail: true }}
      >
        <TrimeshCollider args={[patch.positions, patch.triangles]} friction={0.92} />
      </DelayedBody>
      {spans.map(({ geometry, material }) => (
        <mesh key={geometry.uuid} geometry={geometry} material={material} receiveShadow />
      ))}
    </>
  );
}
