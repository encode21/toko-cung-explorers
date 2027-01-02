/** @jsxImportSource @/game/jsx */
import { Haze } from "./Haze";
import { fadeShadow, highland, lowSun } from "./atmosphere";
import { morning } from "../time/atmosphere";
import { sceneLighting, streetLevel } from "../time/lighting";
import { PanoramaCapture } from "./PanoramaCapture";
import { lazy, memo, Suspense, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  useRapier,
  CuboidCollider,
  CylinderCollider,
  RigidBody,
  TrimeshCollider,
} from "@react-three/rapier";
import * as T from "three";
import { useGame } from "@/state/game-store";
import { MountainNatureBatch } from "../mountain/MountainNatureBatch";
import { TouringTrees } from "./TouringTrees";
import { Shrubs, useShrub } from "../world/BoulevardTrees";
import { OutdoorBatch, type OutdoorPart } from "../world/OutdoorBatch";
import { LampGlow } from "../world/RoadsideProps";
import { DirectionSigns } from "../world/DirectionSigns";
import type { DirectionSign } from "../world/road-signs";
import { GravelSpray, RoadCover } from "./RoadCover";
import { conifer } from "../world/conifer";
import { loadBromo } from "../bromo/model";
import { useFrame, useThree } from "@react-three/fiber";
import { remoteStates } from "@/net/net-store";
import { intoBromo, intoMalang, translate } from "./pakis";
import { onPakisShift, shiftNearby, nearPakis, pakisOnly, junction } from "./pakis-world";
import { shadeRoad } from "../bromo/sand-material";
import { bumpGlsl } from "./surface";
import { shoreField } from "./mirror";
import { TouringWater } from "./TouringWater";
import { Lens } from "./Lens";
import { registerRaised } from "./raised";
import { registerFixtures } from "../world/roadside";
import { RootedBodies } from "./RootedBodies";
import { Puddles } from "../weather/Puddles";
import { underWater } from "../weather/ground-mirror";
import { hills, puddleLevel } from "../weather/store";
import { wetness } from "../time/atmosphere";
import { roadWet, touringPuddles } from "./puddles";
import { RoadLife } from "./roadside/RoadLife";
import { fronds } from "../bromo/fronds";
import {
  forkX,
  forkZ,
  malangX,
  malangZ,
  biome,
  nearest,
  paths,
  restAreas,
  segments,
  type Segment,
  tourRegion,
} from "./model";
import { Terrain } from "./Terrain";
import { usePaced } from "../engine/use-stages";
import { bankRails, pierFloors, pierRails, pierX } from "./piers";
import { LAKE_Y, lakeCell, outlineDistance, shoreX, shoreZ } from "./patenggang";
import { RegionalScenery } from "./RegionalScenery";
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
    left: ["Batu", "Dataran tinggi"],
    right: ["Pantai Selatan"],
  },
  {
    x: forkX + 65,
    z: forkZ,
    yaw: Math.PI / 2,
    postX: -6.7,
    left: ["Jakarta lewat", "pantai selatan"],
    right: ["Jakarta lewat Batu"],
  },
  { x: malangX + 49, z: malangZ, yaw: -Math.PI / 2, postX: -6.7, straight: ["Pakis", "Bromo"] },
];
for (const [i, label] of [
  [35, "Cisarua"],
  [240, "Gunung Mas"],
  [415, "Puncak Pass"],
  [540, "Cipanas"],
  [711, "Cianjur"],
  [923, "Soreang"],
  [1069, "Ciwidey"],
  [1246, "Rancabali"],
  [1417, "Situ Patenggang"],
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
    roadWetness: roadWet,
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
      if(roadAt.x>1000. && grey<.99) {
        vec2 soilAt=roadAt-vec2(12000.,0.);
        float dirt=texture2D(hollows,soilAt*.16).r;
        float grass=texture2D(hollows,soilAt*.026).r;
        outgoingLight*=mix(vec3(.97,.92,.85),vec3(.65,.85,.53),grass)*(.55+dirt*.67+grass*.43);
      }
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
  const { geometry, map } = useShrub();
  const fern = useMemo(fronds, []);
  useEffect(
    () => () => {
      fern.map.dispose();
      fern.geometry.dispose();
    },
    [fern],
  );
  return useMemo(() => ({ shrub: { geometry, map }, fern }), [geometry, map, fern]);
}

/** React 19 runs the returned function when the mesh goes away. */
function carriesWater(mesh: T.Mesh | null) {
  if (!mesh) return;
  underWater.add(mesh);
  return () => void underWater.delete(mesh);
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
    kerbs,
    poles,
    collider,
    parts,
    heads,
    pools,
    trees,
    ferns,
    bushes,
    grass,
    gravel,
    pines,
    palms,
    palmStems,
  } = useMemo(() => landscape(group), [group]);
  useEffect(
    () => () => {
      ground.dispose();
      rails.beam.dispose();
    },
    [ground, rails],
  );
  useEffect(() => registerRaised(kerbs), [kerbs]);
  useEffect(() => registerFixtures(poles), [poles]);
  return (
    <>
      <mesh
        ref={carriesWater}
        name="TouringRoad"
        geometry={ground}
        material={roadMaterial}
        receiveShadow
      />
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
      {!!trees.length && <TouringTrees items={trees} distance={260} solid />}
      {!!pines.length && <TouringTrees kind="Pinus" items={pines} distance={180} solid />}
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
      {!!palmStems.length && <TouringTrees kind="Palem" items={palmStems} distance={360} solid />}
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
        <Suspense fallback={null}>
          <RoadCover grass={grass} gravel={gravel} />
        </Suspense>
      )}
    </>
  );
});

const waterfront: OutdoorPart[] = [];
const fence: OutdoorPart[] = [];
for (const [start, end] of bankRails) {
  for (const y of [276.28, 276.86])
    fence.push({
      p: [pierX, y, (start + end) / 2],
      s: [0.13, 0.12, end - start],
      color: "#91653e",
    });
  for (let i = 0; i <= 12; i++) {
    const z = start + ((end - start) * i) / 12;
    fence.push({ p: [pierX, 276.34, z], s: [0.17, 1.2, 0.17], color: "#785438" });
    for (let j = 0; j < 3; j++) {
      if (Math.abs(z + j - 8354) < 3 || z + j > end) continue;
      waterfront.push({
        p: [-1991 + Math.sin(i + j), 275.87, z + j],
        s: [1.8, 1.2 + Math.cos(i * 0.8) * 0.5, 2],
        ry: i,
        color: j % 2 ? "#7d8a3e" : "#4e702f",
      });
    }
  }
}
const bankTrees = [-36, -28, -19, -8, 12, 19, 25, 32].map(
  (dz, i) =>
    ({
      p: [-1995 + Math.sin(i), 275.6, 8354 + dz],
      s: [1.5, 1.3 + (i % 3) * 0.48, 1.4],
      ry: i,
      color: "#828d54",
    }) satisfies OutdoorPart,
);
// Keep the roots on the terrace, clear of the sloping rock ledges.
const lakeTrees: OutdoorPart[] = [...bankTrees];
const islandBrush: OutdoorPart[] = [];
for (let i = 0; i < paths.island.length - 1; i++) {
  const [u, v] = paths.island[i]!;
  for (let j = 0; j < 3; j++) {
    const t = 0.29 + 0.245 * j + 0.12 * Math.sin(i * 2.4 + j);
    const x = -1849 + (u! + 1849) * t,
      z = 8649 + (v! - 8649) * t;
    if (outlineDistance(x, z, paths.island) > -3.5) continue;
    const tree = j === 1 && i % 2 === 0;
    const h = 1.85 + 0.58 * Math.sin(i * 3.73 + j);
    (tree ? lakeTrees : islandBrush).push({
      p: [x + shoreX, LAKE_Y + 2.21, z + shoreZ],
      s: tree ? [1.5, h, 1.5] : [4.7, h, 4.2],
      ry: i + j,
      color: tree ? "#809457" : i % 2 ? "#698036" : "#52732d",
    });
  }
}
const Lake = memo(function Lake() {
  return (
    <>
      <OutdoorBatch items={fence} />
      <RigidBody type="fixed" colliders={false} userData={{ rampDeck: true }}>
        {pierFloors.map(({ p, half }) => (
          <CuboidCollider key={p[2]} position={p} args={half} />
        ))}
      </RigidBody>
      <RigidBody type="fixed" colliders={false}>
        {pierRails.map(({ p, half }, i) => (
          <CuboidCollider key={i} position={p} args={half} />
        ))}
        {bankTrees.map(({ p: [x, y, z] }) => (
          <CylinderCollider key={z} position={[x, y + 1.6, z]} args={[1.6, 0.3]} />
        ))}
      </RigidBody>
      <Shrubs items={waterfront} />
      <Shrubs items={islandBrush} distance={380} />
      <TouringTrees items={lakeTrees} distance={600} />
    </>
  );
});

function RoadPuddles() {
  const puddles = useMemo(touringPuddles, []);
  useEffect(() => () => puddles.forEach((p) => p.geometry.dispose()), [puddles]);
  const looked = useRef(-Infinity);
  useEffect(() => () => void (hills.inside = false), []);
  useFrame(({ clock }) => {
    if (clock.elapsedTime - looked.current > 1) {
      looked.current = clock.elapsedTime;
      const [x, , z] = useGame.getState().playerPos;
      hills.inside = tourRegion(x, z);
    }
    roadWet.value = Math.max(wetness.value, 0.85 * puddleLevel());
  });
  return <Puddles puddles={puddles} />;
}

function Corridor({ x, z }: { x: number; z: number }) {
  const plants = usePlants();
  const close = (a: number, b: number, d: number) => Math.hypot(x - a, z - b) < d;
  const local = useMemo(() => signs.filter((s) => Math.hypot(x - s.x, z - s.z) < 520), [x, z]);
  const chunks = groups.filter((group) => group.some((s) => close(s.a[0], s.a[2], 380)));
  const sections = usePaced(
    chunks,
    (group) => group[0]!.route + group[0]!.i,
    (group) => group.some((s) => close(s.a[0], s.a[2], 200)),
  );
  const coast = chunks.some((group) => group.some((s) => biome(s) === "coast"));
  const lake = close(-2020, 8354, 650) || lakeCell(x, z);
  const field = useMemo(() => (lake || coast ? shoreField(lake) : null), [lake, coast]);
  return (
    <>
      {(lake || !!chunks.length) && <Terrain x={x} z={z} shrub={plants.shrub} field={field} />}
      {(lake || !!chunks.length) && (
        <Suspense fallback={null}>
          <Roadside x={x} z={z} />
          <RoadLife x={x} z={z} />
          <RoadPuddles />
          <RootedBodies />
          <RegionalScenery x={x} z={z} />
        </Suspense>
      )}
      {sections.map((group) => (
        <Section group={group} key={group[0]!.route + group[0]!.i} plants={plants} />
      ))}
      {!!local.length && <DirectionSigns sites={local} ground={level} solid />}
      {lake && <Lake />}
      {field && <TouringWater field={field} x={x} z={z} />}
      {restAreas
        .slice(1, -1)
        .map(
          (stop) =>
            close(stop.center[0], stop.center[2], 280) && <RestStop key={stop.id} stop={stop} />,
        )}
      {close(malangX, malangZ, 440) && <Malang />}
    </>
  );
}
const PakisJunction = lazy(async () => {
  const [scene] = await Promise.all([import("./PakisJunction"), loadBromo()]);
  return scene;
});

export function TouringScene() {
  const camera = useThree((state) => state.camera);
  const { rigidBodyStates } = useRapier();
  const road = useRef<T.Group>(null);
  const intersection = useRef<T.Group>(null);
  const bromo = useGame(({ playerPos: [x] }) => x < -7400);
  const prepare = useGame(({ playerPos: [x, , z] }) => nearPakis(x, z));
  const full = useGame(({ playerPos: [x, , z] }) => x < -7400 && junction.open && !pakisOnly(x, z));
  const cell = useGame(({ playerPos: [x, , z] }) => {
    if (x < -7400) {
      if (!nearPakis(x, z) || Math.abs(z - 2180) > 490) return null;
      x += intoMalang.x;
      z += intoMalang.z;
    }
    if (z < 510 || x > 8920 || x < -2650 || z > 10000) return null;
    return Math.round(x / 96) * 1000 + Math.round(z / 96);
  });
  const col = Math.floor((cell ?? 0) / 1000);
  const x = col * 96,
    z = ((cell ?? 0) - col * 1000) * 96;
  const active =
    cell !== null &&
    (lakeCell(x, z) ||
      groups.some((group) => group.some((s) => Math.hypot(x - s.a[0], z - s.a[2]) < 380)));
  useLayoutEffect(
    () =>
      onPakisShift((delta) => {
        translate(camera.position, delta);
        camera.updateMatrixWorld();
        for (const pose of remoteStates.values()) shiftNearby(pose, delta);
        for (const ref of [road, intersection]) {
          if (!ref.current) continue;
          translate(ref.current.position, delta);
          ref.current.updateMatrixWorld(true);
        }
        // Rapier caches the inverse parent matrix at mount.
        rigidBodyStates.forEach((state) => {
          if (state.rigidBody.isFixed() && state.object.parent)
            state.invertedWorldMatrix.copy(state.object.parent.matrixWorld).invert();
        });
        const [u, y, v] = useGame.getState().playerPos;
        useGame.setState({ playerPos: [u + delta.x, y, v + delta.z] });
      }),
    [camera, rigidBodyStates],
  );
  return (
    <>
      <group ref={road} position={bromo ? [intoBromo.x, 0, intoBromo.z] : [0, 0, 0]}>
        {active && (
          <Suspense fallback={null}>
            <PanoramaCapture />
            <Corridor x={x} z={z} />
          </Suspense>
        )}
      </group>
      <group ref={intersection} position={bromo ? [0, 0, 0] : [intoMalang.x, 0, intoMalang.z]}>
        {prepare && (
          <Suspense fallback={null}>
            <PakisJunction full={full} />
          </Suspense>
        )}
      </group>
      {active && (
        <Suspense fallback={null}>
          <Lens />
          <TouringCars />
          <GravelSpray />
          <Haze x={x} z={z} />
        </Suspense>
      )}
    </>
  );
}
