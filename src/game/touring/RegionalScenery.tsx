/** @jsxImportSource @/game/jsx */
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as T from "three";
import { CulledOutdoorBatch, type OutdoorPart } from "../world/OutdoorBatch";
import { BoulevardTrees, Shrubs } from "../world/BoulevardTrees";
import { lots } from "./estate";
import { atStop, nearJunction, nearest, plaza, pointAt, segments, type Point } from "./model";
import { coverAt, farmland, islands, mosque } from "./regions";
import { malangNorth } from "./malang-architecture";
import { LAKE_Y, lakeMirror } from "./mirror";

export function Water({ lake = false }: { lake?: boolean }) {
  const clock = useRef({ value: 0 });
  useFrame(({ clock: c }) => {
    clock.current.value = c.elapsedTime;
  });
  return (
    <meshStandardMaterial
      color={lake ? "#408884" : "#247d92"}
      roughness={0.37}
      onBeforeCompile={(shader) => {
        shader.uniforms["waveTime"] = clock.current;
        shader.uniforms["mirrorMap"] = lakeMirror.map;
        shader.uniforms["mirrorAt"] = lakeMirror.matrix;
        shader.uniforms["mirrored"] = lake ? lakeMirror.amount : { value: 0 };
        shader.vertexShader =
          "varying vec2 waterPos;\n" +
          shader.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\nwaterPos=(modelMatrix*vec4(position,1.)).xz;",
          );
        shader.fragmentShader =
          "uniform float waveTime,mirrored; uniform sampler2D mirrorMap; uniform mat4 mirrorAt; varying vec2 waterPos;\n" +
          shader.fragmentShader
            .replace(
              "#include <color_fragment>",
              `#include <color_fragment>
    vec2 p=waterPos*.63;
    p.x+=sin(p.y*.16+sin(p.x*.21))*.77;
    p.y+=sin(p.x*.41-waveTime*.3)*.65;
    float wave=sin(p.x*1.34+p.y*.5+waveTime+sin(p.y*3.2))*.32+
      cos(p.y*4.5+p.x*1.83-waveTime*1.1)*.28 + sin(p.x*5.2-p.y*2.6+waveTime)*.18;
    float fresnel=pow(1.-abs(dot(normalize(vViewPosition),normalize(vNormal))),4.);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.8,.89),.52*fresnel);
    diffuseColor.rgb*=1.+(wave*.33+smoothstep(.51,.71,wave)*.94)*(1.-smoothstep(.16,1.8,fwidth(p.x)+fwidth(p.y)));`,
            )
            .replace(
              "#include <fog_fragment>",
              `// The mirror image already holds display colours, like the fragment at this point.
    if(mirrored>0.) {
      vec4 seen=mirrorAt*vec4(waterPos.x,${LAKE_Y.toFixed(1)},waterPos.y,1.);
      float calm=1.-smoothstep(20.,220.,length(vViewPosition));
      vec2 ripple=vec2(wave*.35,wave)*mix(.004,.02,calm);
      float glance=pow(1.-abs(dot(normalize(vViewPosition),normalize(vNormal))),2.5);
      gl_FragColor.rgb=mix(gl_FragColor.rgb,texture2D(mirrorMap,seen.xy/seen.w+ripple).rgb,.2+.62*glance);
    }
    #include <fog_fragment>`,
            );
      }}
    />
  );
}
type Kind =
  | "Jami"
  | "Toko"
  | "TokoMenara"
  | "Dermaga"
  | "KapalMerah"
  | "KapalBiru"
  | "Pura"
  | "Buah"
  | "Apel"
  | "Sungkup";
const models = new Map<Kind, OutdoorPart[]>();
const leaves: OutdoorPart[] = [];
function place(kind: Kind, p: Point, ry = 0, k = 1, color = "#ffffff") {
  if (!models.has(kind)) models.set(kind, []);
  models.get(kind)!.push({ p, ry, s: [k, k, k], color });
}
for (let i = 0; i < 8; i++)
  place(
    i % 3 === 0 ? "TokoMenara" : "Toko",
    [-6750 + i * 20, 370, 2222],
    Math.PI,
    1,
    ["#ffead9", "#fffefa", "#dbf1e9"][i % 3]!,
  );
malangNorth.forEach(({ x, z, tower }, i) =>
  place(
    tower ? "TokoMenara" : "Toko",
    [x, 370, z],
    0,
    1,
    ["#f7f0d9", "#e6f3ed", "#fed2b3"][i % 3]!,
  ),
);
place("Jami", [-6680 + mosque[0]!, 370, 2180 + mosque[1]! - 20], Math.PI / 2);
for (const s of segments) {
  const { route, i, dx, dz } = s;
  if (
    route === "coast" ||
    (route === "main" && (i < 540 || i >= 970)) ||
    (route === "pakis" && i > 336)
  )
    continue;
  for (const side of [-1, 1]) {
    const city = route === "town" && i > 14 && i < 91;
    const distance = city ? 19 : 16;
    const p = pointAt(s, side * distance, 0.5);
    const [x, , z] = p,
      yaw = Math.atan2(dx, dz) - (side * Math.PI) / 2;
    if (
      plaza(x, z) ||
      atStop(x, z) ||
      nearJunction(x, z, 42) ||
      (nearest(x, z)?.distance ?? 0) < distance - 0.7
    )
      continue;
    if (city) {
      if (i % 3 === 0 && (coverAt(s, side * 21) === 2 || i % 9 === 0)) {
        place(i % 9 === 0 ? "TokoMenara" : "Toko", p, yaw, 0.98, i % 2 ? "#ffeedc" : "#d4efe9");
      }
      continue;
    }
    if (!farmland(s, side * 18)) continue;
    if (lots.some((l) => Math.hypot(x - l.p[0], z - l.p[2]) < 14)) continue;
    if (route === "high") {
      const bank = (d: number) =>
        Math.max(0, d - 8.8) *
        (0.28 + 0.078 * (Math.sin(x * 0.045) + Math.cos(z * 0.07))) *
        (side < 0 ? 1.24 : 0.66);
      if (i % 31 === 0) {
        p[1] += bank(16);
        place("Buah", p, yaw);
      } else if (i % 31 !== 1 && i % 31 !== 30) {
        for (const d of [12, 18, 24]) {
          const a = pointAt(s, d * side, 0.5);
          if ((nearest(a[0], a[2])?.distance ?? 0) < 11 || atStop(a[0], a[2])) continue;
          a[1] += bank(d) - 0.2;
          const k = 0.92 + 0.17 * Math.sin(i + side);
          place("Apel", a, i + d, k);
          for (let j = 0; j < 5; j++) {
            const angle = j * 2.4 + i + d;
            leaves.push({
              p: [
                a[0] + k * 1.13 * Math.cos(angle),
                a[1] + k * (2.63 + 0.28 * Math.cos(j * 4)),
                a[2] - k * 1.13 * Math.sin(angle),
              ],
              ry: angle,
              s: [k * 3.7, k * 3.03, k * 3.7],
              color: j % 2 ? "#779430" : "#88a23c",
            });
          }
        }
      }
    } else if (route === "main") {
      p[1] += 0.36;
      if ((i + side * 3) % 14 === 0) place("Buah", p, yaw);
      else if ((i + side * 3) % 14 === 6 || (i + side * 3) % 14 === 9)
        place("Sungkup", p, Math.atan2(dx, dz), 0.93);
    }
  }
}
for (const z of [8305, 8379, 8427]) {
  for (let i = 0; i < 6; i++) place("Dermaga", [-1984 + i * 8, 274.5, z], Math.PI / 2);
  for (let j = 0; j < 4; j++)
    place(
      j % 2 ? "KapalMerah" : "KapalBiru",
      [-1944 + Math.floor(j / 2) * 14, 274.44, z + (j % 2 ? 6 : -6)],
      1.29 + j * 0.19,
    );
}
for (let i = 0; i < 5; i++)
  place(i % 2 ? "KapalMerah" : "KapalBiru", [-1912 + i * 30, 274.44, 8318 + i * 13], i * 0.88);
const copses: OutdoorPart[] = [];
const rocks: OutdoorPart[] = [];
for (const s of segments) {
  if (s.route !== "coast" || s.i === 504 || s.i < 275 || s.i > 1285 || s.i % 56 !== 0) continue;
  const [x, , z] = pointAt(s, 128 + 55 * Math.sin(s.i));
  for (let j = 0; j < 14; j++) {
    const h = 4 + Math.abs(Math.sin(j * 1.7 + s.i)) * 17;
    const a = x + j * 2.2,
      b = z + 14 * Math.cos(j * 4);
    rocks.push({
      p: [a, 27, b],
      s: [h * 1.45, h, h * 1.6],
      ry: j,
      color: j % 2 ? "#8d785f" : "#726757",
    });
    if (h > 15)
      copses.push({ p: [a, 26 + h * 0.45, b], s: [1.25, 1.4, 1.25], ry: j, color: "#668645" });
  }
}
for (const { id, x, z, s, shape, distance } of islands) {
  const yaw = Math.atan2(s.dz, -s.dx);
  if (id === 932744422) {
    place("Pura", [x, 32, z], yaw + Math.PI, 1.08);
    for (let j = 20; j < distance - 23; j += 8)
      place("Dermaga", [x - j * Math.sin(yaw), 30.98, z - j * Math.cos(yaw)], yaw);
  }
  for (const [u, v] of shape) {
    copses.push({
      p: [x + 0.78 * u!, 31.8, z + 0.78 * v!],
      ry: u!,
      s: [1.2, 1.48, 1.2],
      color: "#769052",
    });
  }
  for (let k = 0; k < 3; k++)
    place(k % 2 ? "KapalBiru" : "KapalMerah", [x + 58 + k * 16, 28.05, z - 5 + k * 8], k * 0.84);
}

function Islet({ site }: { site: (typeof islands)[number] }) {
  const outline = useMemo(
    () => new T.Shape(site.shape.map(([x, z]) => new T.Vector2(x!, -z!))),
    [site],
  );
  return (
    <group position={[site.x, 27, site.z]} rotation-x={-Math.PI / 2}>
      <mesh receiveShadow>
        <extrudeGeometry
          args={[outline, { depth: 4, bevelSize: 1.3, bevelThickness: 1, bevelSegments: 1 }]}
        />
        <meshStandardMaterial color="#75654c" flatShading />
      </mesh>
    </group>
  );
}

export function RegionalScenery({ x, z }: { x: number; z: number }) {
  const { nodes } = useGLTF("/assets/touring/daerah.glb");
  const batches = useMemo(() => {
    const local = [];
    for (const [kind, props] of models) {
      const mesh = nodes["GEO-" + kind] as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
      const items: OutdoorPart[] = [];
      for (const {
        p: [u, h, v],
        s,
        ry = 0,
        color,
      } of props) {
        if (Math.hypot(x - u, z - v) > (kind === "Apel" ? 198 : 405)) continue;
        // Meshopt stores its dequantization on the node, before instance placement.
        const k = s[0],
          a = mesh.position;
        items.push({
          p: [
            u + k * (a.x * Math.cos(ry) + a.z * Math.sin(ry)),
            h + k * a.y,
            v + k * (a.z * Math.cos(ry) - a.x * Math.sin(ry)),
          ],
          ry,
          color,
          s: [k * mesh.scale.x, k * mesh.scale.y, k * mesh.scale.z],
        });
      }
      if (items.length) local.push({ kind, mesh, items });
    }
    return local;
  }, [x, z, nodes]);
  const crowns = useMemo(
    () => leaves.filter(({ p }) => Math.hypot(p[0] - x, p[2] - z) < 190),
    [x, z],
  );
  const shore = useMemo(
    () => rocks.filter(({ p }) => Math.hypot(p[0] - x, p[2] - z) < 406),
    [x, z],
  );
  const nearby = islands.filter((site) => Math.hypot(x - site.x, z - site.z) < 450);
  return (
    <>
      {batches.map(({ kind, mesh, items }) => (
        <CulledOutdoorBatch
          key={kind}
          geometry={mesh.geometry}
          material={mesh.material}
          items={items}
          castShadow={kind !== "Apel"}
        />
      ))}
      {nearby.map((site) => (
        <Islet key={site.id} site={site} />
      ))}
      {!!crowns.length && <Shrubs items={crowns} />}
      {!!shore.length && <CulledOutdoorBatch shape="foliage" items={shore} />}
      {(!!nearby.length || !!shore.length) && (
        <BoulevardTrees items={copses} roadside={false} distance={350} />
      )}
    </>
  );
}
