/** @jsxImportSource @/game/jsx */
import { useGLTF } from "@react-three/drei";
import { useEffect, useMemo, useState } from "react";
import * as T from "three";
import { streetLevel } from "../time/lighting";
import { CulledOutdoorBatch, type OutdoorPart } from "../world/OutdoorBatch";
import { paths } from "./model";
import { ridgeFog } from "../time/atmosphere";
import { lots, hamlets, type House } from "./estate";
import { reliefAt } from "./Terrain";
import { MeshGround } from "./MeshGround";
import { StairFlight } from "../player/StairFlight";
import { landAt } from "./land";

// Through the noses of the steps, including the ones below that reach sloping ground.
const porchSteps = [1.8, 5.88, 0.29, 8.1, -1.27] as const;
type Stairs = { body: T.BufferGeometry; step: T.BufferGeometry };
const split = new WeakMap<T.BufferGeometry, Stairs>();
/** Take the four equal steps off a house, and keep one of them with a wall reaching into the soil. */
function stairs(source: T.BufferGeometry) {
  let parts = split.get(source);
  if (parts) return parts;
  const at = source.getAttribute("position"),
    index = source.index!;
  const body: number[] = [],
    step: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const face = [0, 1, 2].map((n) => index.getX(i + n));
    const stair = face.every(
      (v) => at.getZ(v) > 5.55 && at.getY(v) < 0.28 && Math.abs(at.getX(v)) < 1.82,
    );
    if (!stair) body.push(...face);
    else if (face.every((v) => at.getZ(v) < 5.95 && at.getY(v) > 0.02)) step.push(...face);
  }
  parts = { body: source.clone().setIndex(body), step: source.clone().setIndex(step) };
  const wall = parts.step.getAttribute("position");
  for (const v of new Set(step)) if (wall.getY(v) < 0.1) wall.setY(v, -1.3);
  parts.step.computeBoundingBox();
  parts.step.computeBoundingSphere();
  split.set(source, parts);
  return parts;
}

/** Steps go down from the porch for as long as the whole tread lies above the ground. */
function treads(house: OutdoorPart): OutdoorPart[] | undefined {
  const {
    p: [x, y, z],
    s: [k],
    ry = 0,
  } = house;
  const sin = Math.sin(ry) * k,
    cos = Math.cos(ry) * k;
  const out: OutdoorPart[] = [];
  for (let n = 0; n < 8; n++) {
    const front = 5.92 + 0.27 * n;
    for (const u of [-1.8, 0, 1.8])
      for (const v of [front - 0.27, front]) {
        const ground = landAt(x + u * cos + v * sin, z - u * sin + v * cos);
        if (ground === undefined) return;
        if (ground > y + (0.24 - 0.19 * n) * k) return out;
      }
    out.push({ ...house, p: [x + 0.27 * n * sin, y - 0.19 * n * k, z + 0.27 * n * cos] });
  }
  return out;
}

/** The ground arrives tile by tile, so each house gets its steps once its plot is there. */
function PorchSteps({ houses, mesh }: { houses: OutdoorPart[]; mesh: T.Mesh }) {
  const [flights, show] = useState<OutdoorPart[][]>([]);
  const items = useMemo(() => flights.flat(), [flights]);
  useEffect(() => {
    const ready = new Map<OutdoorPart, OutdoorPart[]>();
    const look = () => {
      const before = ready.size;
      for (const house of houses) {
        const steps = ready.has(house) ? undefined : treads(house);
        if (steps) ready.set(house, steps);
      }
      if (ready.size > before) show([...ready.values()].filter((steps) => steps.length));
      if (ready.size === houses.length) clearInterval(timer);
    };
    const timer = setInterval(look, 500);
    look();
    return () => clearInterval(timer);
  }, [houses]);
  if (!items.length) return null;
  return (
    <>
      <CulledOutdoorBatch
        items={items}
        geometry={stairs(mesh.geometry).step}
        material={mesh.material as T.Material}
      />
      {/* Only the steps above the soil, so a boot never reaches for a buried tread. */}
      {flights.map((steps) => {
        const { p, s, ry = 0 } = steps[0]!;
        const n = steps.length;
        return (
          <group key={p.join("/") + n} position={p} rotation-y={ry} scale={s}>
            <StairFlight
              bottom={[0, 0.26 - 0.19 * n, 5.65 + 0.27 * n]}
              top={[0, 0.26, 5.65]}
              width={3.6 * s[0]}
              count={n}
            />
          </group>
        );
      })}
    </>
  );
}

export function Roadside({ x, z }: { x: number; z: number }) {
  const { nodes } = useGLTF("/assets/touring/rumah.glb");
  const { houses, near, all } = useMemo(() => {
    const houses = new Map<House, OutdoorPart[]>();
    function place(kind: House, p: OutdoorPart["p"], ry: number, k: number) {
      if (!houses.has(kind)) houses.set(kind, []);
      houses.get(kind)!.push({
        p,
        s: [k, k, k],
        ry,
        color: ["#fffaf2", "#efd3b1", "#d2dedd", "#f2eac7"][Math.abs(Math.round(p[0])) % 4]!,
      });
    }
    const local = lots.filter(({ p }) => Math.hypot(x - p[0], z - p[2]) < 360);
    for (const { kind, p, yaw } of local) place(kind, p, yaw, 1);
    for (const [a, b, i, id] of hamlets) {
      if (Math.hypot(x - a!, z - b!) > 360) continue;
      const [u, h, v] = paths.main[i!]!;
      place(
        id! % 2 ? "Vila" : "Pondok",
        [a!, reliefAt(a!, b!, h) - 0.5, b!],
        Math.atan2(u - a!, v - b!),
        1.1,
      );
    }
    const near = Array.from(houses).flatMap(([kind, items]) =>
      items
        .filter(({ p }) => Math.hypot(x - p[0], z - p[2]) < 132)
        .map((item) => ({ kind, ...item })),
    );
    return { houses, near, all: Array.from(houses.values()).flat() };
  }, [x, z]);
  return (
    <>
      {Array.from(houses, ([kind, items]) => {
        const mesh = nodes["GEO-" + kind] as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
        mesh.material.onBeforeCompile = (shader) => {
          ridgeFog(shader);
          shader.uniforms["streetLevel"] = streetLevel;
          shader.fragmentShader =
            "uniform float streetLevel;\n" +
            shader.fragmentShader.replace(
              "#include <emissivemap_fragment>",
              `#include <emissivemap_fragment>
        // The glTF exporter flips Blender's V coordinate. The windows
        // occupy the left half of the third quarter of the atlas.
        if(vMapUv.x<.5 && vMapUv.y>.5 && vMapUv.y<.75)
          totalEmissiveRadiance += streetLevel*vec3(1.,.49,.13)*(.18+diffuseColor.g*6.);
        if(vMapUv.y>.75) totalEmissiveRadiance+=streetLevel*vec3(.32,.23,.15)*diffuseColor.rgb;`,
            );
        };
        return (
          <CulledOutdoorBatch
            key={kind}
            items={items}
            geometry={stairs(mesh.geometry).body}
            material={mesh.material}
          />
        );
      })}
      {all.length > 0 && (
        <PorchSteps houses={all} mesh={nodes["GEO-" + [...houses.keys()][0]!] as T.Mesh} />
      )}
      {near.map(({ kind, p, ry, s: [k] }) => (
        <MeshGround
          key={p.join("/")}
          mesh={nodes["GEO-" + kind] as T.Mesh}
          at={p}
          yaw={ry!}
          scale={k}
          steps={porchSteps}
        />
      ))}
    </>
  );
}
