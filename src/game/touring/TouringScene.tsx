/** @jsxImportSource @/game/jsx */
import { Haze } from "./Haze";
import { fadeShadow, highland, lowSun } from "./atmosphere";
import { morning } from "../time/atmosphere";
import { sceneLighting, streetLevel } from "../time/lighting";
import { PanoramaCapture } from "./PanoramaCapture";
import { memo, Suspense, useEffect, useMemo, useRef } from "react";
import { RigidBody, TrimeshCollider } from "@react-three/rapier";
import * as T from "three";
import { useGame } from "@/state/game-store";
import { MountainNatureBatch } from "../mountain/MountainNatureBatch";
import { BoulevardTrees, useShrub } from "../world/BoulevardTrees";
import { OutdoorBatch, type OutdoorPart } from "../world/OutdoorBatch";
import { LampGlow } from "../world/RoadsideProps";
import { DirectionSigns } from "../world/DirectionSigns";
import type { DirectionSign } from "../world/road-signs";
import { grassGeometry } from "../world/natural-grass-geometry";
import { conifer } from "../world/conifer";
import { loadBromo } from "../bromo/model";
import { shadeRoad } from "../bromo/sand-material";
import { bumpGlsl } from "./surface";
import { LAKE_Y, lakeMirror } from "./mirror";
import { Lens } from "./Lens";
import { fronds } from "../bromo/fronds";
import { biome, nearest, paths, restAreas, segments, type Segment } from "./model";
import { Terrain } from "./Terrain";
import { shoreX, shoreZ } from "./regions";
import { RegionalScenery, Water } from "./RegionalScenery";
import { TouringCars } from "./TouringCars";
import { Roadside } from "./Roadside";
import { landscape } from "./landscape";
import { Malang, RestStop } from "./RestStop";

const groups: Segment[][] = [];
for (const s of segments) {
  if (s.i % 24 === 0) groups.push([]);
  groups.at(-1)!.push(s);
}
const signs: DirectionSign[] = [
  {
    x: -2020,
    z: 8478,
    yaw: Math.PI,
    postX: -6.7,
    right: ["Batu", "Dataran tinggi"],
    straight: ["Pantai Selatan"],
  },
  {
    x: -6618,
    z: 2180,
    yaw: Math.PI / 2,
    postX: -6.7,
    left: ["Kedai"],
    straight: ["Pakis"],
    right: ["Alun-alun"],
  },
  { x: -6715, z: 2180, yaw: Math.PI / 2, postX: -6.7, straight: ["Pakis", "Bromo"] },
  { x: -8496, z: 2140, yaw: Math.PI, postX: -7, left: ["Kota Malang"], straight: ["Tol Jakarta"] },
  { x: -8496, z: 2220, yaw: 0, postX: -7, right: ["Kota Malang"], straight: ["Jemplang"] },
];
for (const [i, label] of [
  [35, "Cisarua"],
  [240, "Gunung Mas"],
  [415, "Puncak Pass"],
  [540, "Cipanas"],
  [628, "Cianjur"],
  [734, "Soreang"],
  [807, "Ciwidey"],
  [964, "Rancabali"],
  [1135, "Situ Patenggang"],
] as const) {
  const [x, , z] = paths.main[i]!,
    [u, , v] = paths.main[i + 1]!;
  signs.push({ x, z, yaw: Math.atan2(x - u, z - v), postX: -6.7, straight: [label] });
}
const level = (x: number, z: number) => nearest(x, z)?.y ?? 384;
const roadMaterial = new T.MeshStandardMaterial({
  vertexColors: true,
  side: T.DoubleSide,
  roughness: 0.94,
});

roadMaterial.onBeforeCompile = (shader) => {
  fadeShadow(shader);
  shadeRoad(shader, "paint=stripe(w,.078);white=stripe(w-4.94,.082);tracks=wheel(w,2.6);");
  Object.assign(shader.uniforms, {
    highland,
    lowSun,
    morning,
    night: streetLevel,
    lightDir: { value: sceneLighting.direction },
    sunTint: { value: sceneLighting.sun },
  });
  shader.fragmentShader =
    `uniform vec3 lightDir,sunTint; uniform float lowSun,highland,night,morning;
` +
    shader.fragmentShader
      .replace(
        "void main() {",
        `${bumpGlsl}
float stones(vec2 p){ return texture2D(hollows,p*.31).r*.0035+texture2D(hollows,p.yx*.47).r*.0025; }
void main() {`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
      // Aggregate stands proud of the binder. Paint and standing water fill it in.
      float relief=near*grey*(1.-.7*max(paint,white))*(1.-.75*film);
      if(relief>0.) {
        float at=stones(roadAt);
        normal=bumped(normal,relief*(stones(roadAt+dFdx(roadAt))-at),relief*(stones(roadAt+dFdy(roadAt))-at));
      }`,
      )
      .replace(
        "#include <opaque_fragment>",
        `
      vec3 eye=normalize(vViewPosition);
      vec3 ray=reflect(-eye,normal)*mat3(viewMatrix);
      float grazing=pow(1.-clamp(dot(eye,normal),0.,1.),3.);
      float gleam=pow(max(0.,dot(ray,lightDir)),12.);
      float grain=clamp(.8+fine*.23+broad*.22,.24,1.35);
      vec3 skylight=mix(vec3(.078,.106,.148),vec3(.024,.05,.1),night);
      vec3 sheen=skylight*(.34+.66*grazing)+sunTint*gleam*lowSun*.26;
      float sunlit=smoothstep(.005,.066,length(reflectedLight.directDiffuse));
      outgoingLight+=highland*grey*sheen*grain*(.31+.57*grazing+film*.72)*(.62+.38*sunlit);
      // Broad dry aggregate reflection. Leave white and yellow paint intact.
      float reflection=pow(max(0.,dot(ray,lightDir)),5.)*(.35+.65*grazing);
      float asphalt=grey*(1.-max(paint,white))*(1.-film);
      outgoingLight+=morning*asphalt*reflection*grain*vec3(.21,.157,.099)*(.23+.77*sunlit);
      if(roadAt.x>9000.) outgoingLight*=vec3(.65,.85,.53)*(.9+fine*.62+broad*.55);
      #include <opaque_fragment>`,
      );
};

const railPosts = new T.MeshStandardMaterial({ roughness: 0.72 });
railPosts.onBeforeCompile = (shader) => {
  shader.uniforms["night"] = streetLevel;
  shader.fragmentShader =
    "uniform float night;\n" +
    shader.fragmentShader.replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>
    if(diffuseColor.r>diffuseColor.b*2.) totalEmissiveRadiance+=diffuseColor.rgb*night*.75;`,
    );
};

function usePlants() {
  const shrub = useShrub();
  const fern = useMemo(fronds, []);
  const blades = useMemo(grassGeometry, []);
  useEffect(
    () => () => {
      fern.map.dispose();
      fern.geometry.dispose();
      blades.dispose();
    },
    [fern, blades],
  );
  return useMemo(() => ({ shrub, fern, blades }), [shrub.geometry, shrub.map, fern, blades]);
}

const Section = memo(function Section({
  group,
  plants,
}: {
  group: Segment[];
  plants: ReturnType<typeof usePlants>;
}) {
  const {
    ground,
    rails,
    collider,
    parts,
    heads,
    pools,
    trees,
    ferns,
    bushes,
    grass,
    pines,
    palms,
  } = useMemo(() => landscape(group), [group]);
  useEffect(
    () => () => {
      ground.dispose();
      rails.beam.dispose();
    },
    [ground, rails],
  );
  return (
    <>
      <mesh name="TouringRoad" geometry={ground} material={roadMaterial} receiveShadow />
      <RigidBody type="fixed" colliders={false} userData={{ rampDeck: true }}>
        <TrimeshCollider args={collider} />
      </RigidBody>
      {!!rails.parts.length && (
        <>
          <mesh geometry={rails.beam} receiveShadow>
            <meshStandardMaterial
              color="#b5bdbd"
              roughness={0.55}
              metalness={0.23}
              side={T.DoubleSide}
              flatShading
            />
          </mesh>
          <OutdoorBatch items={rails.parts} material={railPosts} shadows={false} />
          <RigidBody type="fixed" colliders={false}>
            <TrimeshCollider args={[rails.vertices, rails.indices]} />
          </RigidBody>
        </>
      )}
      {!!parts.length && <OutdoorBatch items={parts} />}
      {!!heads.length && <LampGlow heads={heads} pools={pools} />}
      {!!trees.length && <BoulevardTrees items={trees} roadside={false} distance={260} />}
      {!!pines.length && (
        <MountainNatureBatch
          name="Pinus"
          items={pines}
          geometry={conifer().far}
          leafMap={conifer().map}
          distance={260}
        />
      )}
      {!!bushes.length && (
        <MountainNatureBatch
          name="Kebun"
          skyExposure={0.64}
          items={bushes}
          geometry={plants.shrub.geometry}
          leafMap={plants.shrub.map}
          distance={160}
          wind
        />
      )}
      {!!ferns.length && (
        <MountainNatureBatch
          name="Pakis"
          skyExposure={0.56}
          items={ferns}
          geometry={plants.fern.geometry}
          leafMap={plants.fern.map}
          distance={80}
          wind
        />
      )}
      {!!palms.length && (
        <MountainNatureBatch
          name="Palem pesisir"
          items={palms}
          geometry={plants.fern.geometry}
          leafMap={plants.fern.map}
          distance={360}
          wind
        />
      )}
      {!!grass.length && (
        <MountainNatureBatch
          name="Rumput"
          items={grass}
          geometry={plants.blades}
          distance={45}
          wind
        />
      )}
    </>
  );
});

const waterfront: OutdoorPart[] = [];
const fence: OutdoorPart[] = [];
for (let i = -12; i <= 12; i++) {
  const z = 8354 + 3 * i;
  fence.push({ p: [-1993, 276.34, z], s: [0.17, 1.2, 0.17], color: "#785438" });
  if (i < 12)
    for (const y of [276.28, 276.86])
      fence.push({ p: [-1993, y, z + 1.5], s: [0.13, 0.12, 3.1], color: "#91653e" });
  for (let j = 0; j < 3; j++)
    waterfront.push({
      p: [-1991 + Math.sin(i + j), 275.87, z + j],
      s: [1.8, 1.2 + Math.cos(i * 0.8) * 0.5, 2],
      ry: i,
      color: j % 2 ? "#7d8a3e" : "#4e702f",
    });
}
const Lake = memo(function Lake() {
  const outline = (line: number[][]) =>
    new T.Shape(line.map(([x, z]) => new T.Vector2(x! + shoreX, -z! - shoreZ)));
  const lake = useMemo(() => outline(paths.shore), []);
  const land = useMemo(() => outline(paths.island), []);
  const surface = useRef<T.Mesh>(null);
  useEffect(() => {
    lakeMirror.mesh = surface.current;
    return () => {
      lakeMirror.mesh = null;
    };
  }, []);
  const copses = useMemo(
    () =>
      paths.island
        .filter((_, i) => i % 2 === 0)
        .map(
          ([x, z]) =>
            ({
              p: [x! + shoreX, 276.6, z! + shoreZ],
              s: [1.5, 2.1, 1.5],
              color: "#809457",
            }) satisfies OutdoorPart,
        ),
    [],
  );
  return (
    <>
      <mesh ref={surface} rotation-x={-Math.PI / 2} position-y={LAKE_Y}>
        <shapeGeometry args={[lake]} />
        <Water lake />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={275.4}>
        <extrudeGeometry args={[land, { depth: 1.4, bevelEnabled: false }]} />
        <meshStandardMaterial color="#546038" />
      </mesh>
      <OutdoorBatch items={fence} />
      <OutdoorBatch items={waterfront} shape="foliage" />
      <BoulevardTrees
        items={[
          ...copses,
          ...[-36, -28, -19, -8, 12, 19, 25, 32].map(
            (dz, i) =>
              ({
                p: [-1995 + Math.sin(i), 275.6, 8354 + dz],
                s: [1.5, 1.3 + (i % 3) * 0.48, 1.4],
                ry: i,
                color: "#828d54",
              }) satisfies OutdoorPart,
          ),
        ]}
        roadside={false}
        distance={600}
      />
    </>
  );
});

function Corridor({ x, z }: { x: number; z: number }) {
  const plants = usePlants();
  const close = (a: number, b: number, d: number) => Math.hypot(x - a, z - b) < d;
  const local = useMemo(() => signs.filter((s) => Math.hypot(x - s.x, z - s.z) < 520), [x, z]);
  const chunks = groups.filter((group) => group.some((s) => close(s.a[0], s.a[2], 380)));
  const coast = chunks.find((group) => biome(group[0]!) === "coast");
  useEffect(() => {
    if (x < -6650 && z < 2800)
      void Promise.all([loadBromo(), import("../bromo/BromoScene")]).catch(() => {});
  }, [x, z]);
  return (
    <>
      {!!chunks.length && <Terrain x={x} z={z} shrub={plants.shrub} />}
      {!!chunks.length && (
        <Suspense fallback={null}>
          <Roadside x={x} z={z} />
          <RegionalScenery x={x} z={z} />
        </Suspense>
      )}
      {!!chunks.length && <Lens />}
      {!!chunks.length && <TouringCars />}
      {!!chunks.length && <Haze x={x} z={z} />}
      {chunks.map((group) => (
        <Section group={group} key={group[0]!.route + group[0]!.i} plants={plants} />
      ))}
      {!!local.length && <DirectionSigns sites={local} ground={level} />}
      {close(-2020, 8354, 650) && <Lake />}
      {coast && (
        <mesh rotation-x={-Math.PI / 2} position={[x, 28, z]}>
          <planeGeometry args={[1900, 1900]} />
          <Water />
        </mesh>
      )}
      {restAreas
        .slice(1, -1)
        .map(
          (stop) =>
            close(stop.center[0], stop.center[2], 280) && <RestStop key={stop.id} stop={stop} />,
        )}
      {close(-6680, 2180, 440) && <Malang />}
    </>
  );
}
export function TouringScene() {
  const cell = useGame(({ playerPos: [x, , z] }) =>
    z > 510 && x < 470 && x > -8900 ? Math.round(x / 96) * 1000 + Math.round(z / 96) : null,
  );
  if (cell === null) return null;
  const col = Math.floor(cell / 1000);
  return (
    <Suspense fallback={null}>
      <PanoramaCapture />
      <Corridor x={col * 96} z={(cell - col * 1000) * 96} />
    </Suspense>
  );
}
