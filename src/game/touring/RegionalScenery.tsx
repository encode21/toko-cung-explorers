/** @jsxImportSource @/game/jsx */
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Suspense, useMemo, useRef, useState, type RefObject } from "react";
import { CrowdAvatar } from "../npc/CrowdAvatar";
import { ConvexHullCollider, CuboidCollider, RigidBody } from "@react-three/rapier";
import * as T from "three";
import { CulledOutdoorBatch, type OutdoorPart } from "../world/OutdoorBatch";
import { TouringTrees } from "./TouringTrees";
import { Shrubs } from "../world/BoulevardTrees";
import { hollows } from "../bromo/sand-material";
import { useOwnedInstancedMesh } from "../engine/use-owned-instanced-mesh";
import { BoatFoam, BowSpray, HullFoam } from "../swimming/BoatWater";
import { floatHull, lakeScale, waveSeconds } from "../swimming/wave-contact";
import { tideTime } from "../swimming/shoreline";
import { pierRows, pierX, pierY } from "./piers";
import { LAKE_Y, launchAt, LAUNCHES } from "./patenggang";
import { LaunchSkipper } from "./LaunchSkipper";
import { berths, LAUNCH, launchPose } from "./launch";
import { MeshGround } from "./MeshGround";
import { mobilityNow } from "../mobility/store";
import { lots } from "./estate";
import {
  malangX,
  malangZ,
  atStop,
  nearJunction,
  nearest,
  plaza,
  pointAt,
  segments,
  type Point,
  paths,
} from "./model";
import { coverAt, farmland, islands, mosque, REGIONAL_MODEL_URL, shoreX, shoreZ } from "./regions";
import { malangNorth } from "./malang-architecture";

type Kind =
  | "Jami"
  | "Toko"
  | "TokoMenara"
  | "Dermaga"
  | "DermagaSitu"
  | "KapalMerah"
  | "KapalBiru"
  | `Pulau${number}`
  | "PulauSitu"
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
    [malangX - 70 + i * 20, 370, malangZ + 42],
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
place("Jami", [malangX + mosque[0]!, 370, malangZ + mosque[1]! - 20], Math.PI / 2);
for (const s of segments) {
  const { route, i, dx, dz } = s;
  if (
    route === "coast" ||
    (route === "main" && (i < 540 || i >= 1252)) ||
    (route === "pakis" && i > 231)
  )
    continue;
  for (const side of [-1, 1]) {
    const city = route === "town" && i > 14 && i < 83;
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
for (const z of pierRows) place("DermagaSitu", [pierX, pierY, z], Math.PI / 2);
for (const { x, z, yaw, red } of berths)
  place(red ? "KapalMerah" : "KapalBiru", [x, LAKE_Y + 0.04, z], yaw);
const copses: OutdoorPart[] = [];
const rocks: OutdoorPart[] = [];
for (const s of segments) {
  if (
    s.route !== "coast" ||
    s.i === 840 ||
    s.i === 448 ||
    s.i < 330 ||
    s.i > 1040 ||
    s.i % 56 !== 0
  )
    continue;
  const [x, , z] = pointAt(s, -128 - 55 * Math.sin(s.i));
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
const [lakeX, lakeZ] = paths.island[0]!;
place("PulauSitu", [lakeX! + shoreX, LAKE_Y, lakeZ! + shoreZ], 0);
const islandShrubs: OutdoorPart[] = [];
/** Solid boards and handrails of the long pier to the temple. */
const templePier = { at: [0, 0, 0] as Point, yaw: 0, half: 0 };
for (const { id, x, z, s, shape, distance } of islands) {
  place(`Pulau${id}`, [x, 28, z], 0);
  const yaw = Math.atan2(-s.dz, s.dx);
  if (id === 932744422) {
    place("Pura", [x, 31.91, z], yaw + Math.PI, 1.08);
    const last = 18 + 8 * (Math.ceil((distance - 41) / 8) - 1);
    const mid = 9 + last / 2;
    Object.assign(templePier, {
      at: [x - mid * Math.sin(yaw), 30.98, z - mid * Math.cos(yaw)],
      yaw,
      half: (last - 18) / 2 + 4.1,
    });
    for (let j = 18; j <= last; j += 8)
      place("Dermaga", [x - j * Math.sin(yaw), 30.98, z - j * Math.cos(yaw)], yaw);
  }
  for (let i = 0; i < shape.length; i++) {
    const [u, v] = shape[i]!;
    const [a, b] = shape[(i + 1) % shape.length]!;
    for (let j = 0; j < 7; j++) {
      const k = j / 7,
        dx = (u! + (a! - u!) * k) * 0.87,
        dz = (v! + (b! - v!) * k) * 0.87;
      if (id === 932744422 && dz < 0 && Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw)) < 3.4)
        continue;
      islandShrubs.push({
        p: [x + dx, 31.64, z + dz],
        s: [4.2, 1.8 + 0.72 * Math.sin(i + j * 3), 4.1],
        ry: i + j,
        color: j % 2 ? "#628436" : "#879b48",
      });
    }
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

type Launch = T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;

// Local coordinates on the benches in GEO-Kapal*. Keep the crew on the
// moving hull, before the dequantization transform of the Blender mesh.
function LaunchCrew({ skipper, helm }: { skipper: string; helm?: RefObject<number> }) {
  const seat = useRef<T.Group>(null);
  const eye = useMemo(() => new T.Vector3(), []);
  const check = useRef(0);
  const [near, setNear] = useState(false);
  useFrame(({ camera, clock }) => {
    if (clock.elapsedTime < check.current || !seat.current) return;
    check.current = clock.elapsedTime + 0.25;
    const distance = seat.current.getWorldPosition(eye).distanceTo(camera.position);
    const visible = distance < (near ? 90 : 84);
    if (near !== visible) setNear(visible);
  });
  return (
    <group ref={seat} name="PatenggangCrew">
      {near && (
        <Suspense fallback={null}>
          {!helm && (
            <group position={[0.4, 0.66, -2.5]}>
              <CrowdAvatar avatarId={skipper} animation="Sit" speed={0} />
            </group>
          )}
          {helm && (
            <>
              <LaunchSkipper avatarId={skipper} helm={helm} />
              <group position={[-0.42, 0.66, 1.4]}>
                <CrowdAvatar avatarId="npc-visitor-window" animation="Sit" speed={0} />
              </group>
              <group position={[0.42, 0.66, 0.1]}>
                <CrowdAvatar avatarId="npc-shopper-2" animation="Sit" speed={0} />
              </group>
            </>
          )}
        </Suspense>
      )}
    </group>
  );
}

// Retain one draw per paint colour. Apply the glTF dequantization after
// buoyancy so each boat rocks about its keel, not the mesh bounds centre.
function MooredLaunches({ mesh, items }: { mesh: Launch; items: OutdoorPart[] }) {
  const [batch, attach] = useOwnedInstancedMesh();
  const crews = useRef<(T.Group | null)[]>([]);
  const pose = useMemo(() => new T.Object3D(), []);
  const frame = useMemo(() => new T.Matrix4(), []);
  const foam = useMemo(
    () =>
      items.map(({ p: [x, y, z], ry = 0 }): OutdoorPart => ({
        p: [x, y > 100 ? LAKE_Y : 28, z],
        ry,
        s: [3.8, y > 100 ? lakeScale : 1, 12],
        color: "#fff",
      })),
    [items],
  );
  useFrame(() => {
    const boats = batch.current;
    if (!boats) return;
    for (let i = 0; i < items.length; i++) {
      const {
        p: [x, y, z],
        ry = 0,
      } = items[i]!;
      floatHull(pose, x, z, ry, tideTime.value, 9.8, 2.4, foam[i]!.s[1]);
      pose.updateMatrix();
      frame.makeRotationY(ry).setPosition(x, y, z).multiply(pose.matrix);
      const crew = crews.current[i];
      if (crew) {
        crew.matrix.copy(frame);
        crew.matrixWorldNeedsUpdate = true;
      }
      boats.setMatrixAt(i, frame.multiply(mesh.matrix));
    }
    boats.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <instancedMesh
        ref={attach}
        args={[mesh.geometry, mesh.material, items.length]}
        castShadow
        frustumCulled={false}
        dispose={null}
      />
      {items.map(
        ({ p: [x, y, z] }, i) =>
          y > 100 && (
            <group
              key={x + "/" + z}
              ref={(node) => {
                crews.current[i] = node;
              }}
              matrixAutoUpdate={false}
            >
              <LaunchCrew
                skipper={
                  ["npc-bang-jali", "npc-mang-udin", "npc-usep", "npc-agus"][Math.abs(x + z) % 4]!
                }
              />
            </group>
          ),
      )}
      <HullFoam items={foam} />
    </>
  );
}

// Calls at the middle pier, then tours the island. Players ride on LAUNCH_SEATS.
function LakeLaunch({ mesh, boat }: { mesh: Launch; boat: number }) {
  const root = useRef<T.Group>(null);
  const hull = useRef<T.Group>(null);
  const helm = useRef(0);
  useFrame(() => {
    const t = waveSeconds(mobilityNow());
    const { x, z, yaw } = launchAt(t, boat);
    root.current!.position.set(x, LAKE_Y, z);
    root.current!.rotation.y = yaw;
    // An outboard's tiller points to the outside of the turn.
    const turn = launchAt(t + 0.6, boat).yaw - launchAt(t - 0.6, boat).yaw;
    helm.current = T.MathUtils.clamp(
      -2.4 * Math.atan2(Math.sin(turn), Math.cos(turn)),
      -0.38,
      0.38,
    );
    const pose = launchPose(boat, t, tideTime.value);
    hull.current!.position.y = pose.position.y - LAKE_Y;
    hull.current!.rotation.set(pose.rotation.x, 0, pose.rotation.z);
  });
  return (
    <group ref={root} name="PatenggangLaunch">
      <BoatFoam {...LAUNCH} scale={lakeScale} />
      <group ref={hull}>
        <mesh
          geometry={mesh.geometry}
          material={mesh.material}
          position={mesh.position}
          scale={mesh.scale}
          castShadow
          dispose={null}
        />
        <LaunchCrew skipper={boat ? "npc-agus" : "seribu-captain"} helm={helm} />
        <BowSpray {...LAUNCH} />
      </group>
    </group>
  );
}

const islandGround = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
islandGround.onBeforeCompile = (shader) => {
  shader.uniforms["soil"] = { value: hollows };
  shader.vertexShader =
    "varying vec3 coastPoint;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
    coastPoint=(instanceMatrix*vec4(transformed,1.)).xyz;`,
    );
  shader.fragmentShader =
    "uniform sampler2D soil; varying vec3 coastPoint;\n" +
    shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
    vec2 islandUV=coastPoint.xz+coastPoint.y*vec2(.42,.78);
    float grain=texture2D(soil,islandUV*.12).r;
    float moss=texture2D(soil,islandUV*.017).r;
    diffuseColor.rgb*=.62+.56*grain+.36*moss;
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.65,1.,.56),smoothstep(.6,.84,moss));`,
    );
};

const templeSteps = [1.6, 9.4, 0.6, 11.2, -0.05] as const;
// The same faceted ball that CulledOutdoorBatch stretches into a boulder.
const ball = new T.IcosahedronGeometry(0.5, 1).getAttribute("position");
const boulder = (s: OutdoorPart["s"]) =>
  Float32Array.from({ length: ball.count * 3 }, (_, i) => ball.array[i]! * s[i % 3]!);

export function RegionalScenery({ x, z }: { x: number; z: number }) {
  const { nodes } = useGLTF(REGIONAL_MODEL_URL);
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
        if (
          Math.hypot(x - u, z - v) > (kind === "Apel" ? 198 : kind.startsWith("Pulau") ? 480 : 405)
        )
          continue;
        if (kind === "KapalBiru" || kind === "KapalMerah") {
          items.push({ p: [u, h, v], s, ry, color });
          continue;
        }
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
  const solid = useMemo(
    () =>
      (["Toko", "TokoMenara", "Jami", "Pura", "Buah"] as const).flatMap((kind) =>
        (models.get(kind) ?? [])
          .filter(({ p }) => Math.hypot(p[0] - x, p[2] - z) < 132)
          .map((item) => ({ kind, ...item })),
      ),
    [x, z],
  );
  const nearby = islands.filter((site) => Math.hypot(x - site.x, z - site.z) < 450);
  return (
    <>
      {Math.hypot(x + 1909, z - 8350) < 405 &&
        Array.from({ length: LAUNCHES }, (_, i) => (
          <LakeLaunch
            key={i}
            boat={i}
            mesh={nodes[i % 2 ? "GEO-KapalMerah" : "GEO-KapalBiru"] as Launch}
          />
        ))}
      {batches.map(({ kind, mesh, items }) =>
        kind === "KapalBiru" || kind === "KapalMerah" ? (
          <MooredLaunches key={kind} mesh={mesh} items={items} />
        ) : (
          <CulledOutdoorBatch
            key={kind}
            geometry={mesh.geometry}
            material={kind.startsWith("Pulau") ? islandGround : mesh.material}
            items={items}
            castShadow={kind !== "Apel"}
          />
        ),
      )}
      {nearby
        .filter((site) => Math.hypot(x - site.x, z - site.z) < 210)
        .map((site) => (
          <MeshGround
            key={site.id}
            mesh={nodes[`GEO-Pulau${site.id}`] as T.Mesh}
            at={[site.x, 28, site.z]}
          />
        ))}
      {solid.map(({ kind, p, ry, s: [k] }) => (
        <MeshGround
          key={p.join("/")}
          mesh={nodes["GEO-" + kind] as T.Mesh}
          at={p}
          yaw={ry!}
          scale={k}
          steps={kind === "Pura" ? templeSteps : undefined}
        />
      ))}
      <RigidBody type="fixed" colliders={false}>
        {shore
          .filter(({ p }) => Math.hypot(p[0] - x, p[2] - z) < 160)
          .map(({ p, s, ry }) => (
            <ConvexHullCollider
              key={p.join("/")}
              position={p}
              rotation={[0, ry!, 0]}
              args={[boulder(s)]}
            />
          ))}
      </RigidBody>
      {Math.hypot(templePier.at[0] - x, templePier.at[2] - z) < 240 && (
        <RigidBody
          type="fixed"
          colliders={false}
          position={templePier.at}
          rotation={[0, templePier.yaw, 0]}
        >
          <CuboidCollider position={[0, 0.8, 0]} args={[1.8, 0.1, templePier.half]} />
          {[-1.7, 1.7].map((side) => (
            <CuboidCollider
              key={side}
              position={[side, 1.55, 0]}
              args={[0.08, 0.65, templePier.half]}
            />
          ))}
        </RigidBody>
      )}
      {!!nearby.length && <Shrubs items={islandShrubs} distance={360} />}
      {!!crowns.length && <Shrubs items={crowns} />}
      {!!shore.length && <CulledOutdoorBatch shape="foliage" items={shore} />}
      {(!!nearby.length || !!shore.length) && <TouringTrees items={copses} distance={350} />}
    </>
  );
}
