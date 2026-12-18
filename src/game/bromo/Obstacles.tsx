/** @jsxImportSource @/game/jsx */
import { Text } from "@react-three/drei";
import { RigidBody, TrimeshCollider } from "@react-three/rapier";
import { useEffect, useMemo } from "react";
import * as T from "three";
import { useGame } from "@/state/game-store";
import { mountainBoulderGeometry } from "../mountain/MountainMaterials";
import { MountainNatureBatch } from "../mountain/MountainNatureBatch";
import { elevation, terrain } from "./model";
import { bump, bumpy, gravel, obstacles, path, rocks, type Obstacle } from "./track";

const soil = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
const film = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 1,
  transparent: true,
  depthWrite: false,
});
const wetFilm = film.clone();
wetFilm.roughness = 0.45;
const boulder = mountainBoulderGeometry();
const boulders = () =>
  rocks.map(([x, z, w], i) => ({
    p: [x, terrain(x, z) + w * 0.12, z] as [number, number, number],
    s: [w, w * 0.75, w] as [number, number, number],
    ry: i * 2.4,
    color: "#6a635c",
  }));

const pebble = new T.IcosahedronGeometry(0.56, 0);
const greys = ["#57514b", "#6a635c", "#7d756c", "#4a443f", "#8a7f72"];
/** Loose stones, too small to collide, from `at(along 0..1, across)`: thick on the track, then
 * thinning out over the open ground on both sides. */
function scatter(count: number, seed: number, at: (t: number, v: number) => [number, number]) {
  const rng = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  return Array.from({ length: count }, () => {
    const side = rng() < 0.5 ? -1 : 1;
    const [x, z] = at(rng(), side * (rng() < 0.4 ? 6 * rng() : 6 + 38 * rng() ** 1.7));
    const w = 0.06 + 0.3 * rng() ** 3;
    return {
      p: [x, elevation(x, z) + w * 0.12, z] as [number, number, number],
      s: [w, w * (0.5 + 0.3 * rng()), w * (0.7 + 0.5 * rng())] as [number, number, number],
      ry: rng() * 6.3,
      color: greys[Math.floor(rng() * greys.length)]!,
      keep: rng() < gravel(x, z),
    };
  }).filter((p) => p.keep);
}
// About 65 m of road each, so only the stones around the player exist.
const STRETCH = 8;
const stretches = Array.from({ length: Math.ceil((path.length - 1) / STRETCH) }, (_, i) => i);
function Gravel({ index }: { index: number }) {
  const items = useMemo(() => {
    const points = path.slice(index * STRETCH, (index + 1) * STRETCH + 1);
    return scatter(2200, index * 7919 + 17, (t, v) => {
      const i = Math.min(points.length - 2, Math.floor(t * (points.length - 1)));
      const k = t * (points.length - 1) - i;
      const [a, b] = points[i]!,
        [p, q] = points[i + 1]!;
      const yaw = Math.atan2(p - a, q - b);
      return [a + (p - a) * k + v * Math.cos(yaw), b + (q - b) * k - v * Math.sin(yaw)];
    });
  }, [index]);
  return <MountainNatureBatch geometry={pebble} items={items} name="Kerikil" />;
}
/** A rocky section is strewn much more densely. */
function Rubble({ obstacle: o }: { obstacle: Obstacle }) {
  const items = useMemo(
    () =>
      scatter(2600, Math.round(Math.abs(o.x * 31 + o.z)), (t, v) => {
        const u = t * o.length;
        return [
          o.x + u * Math.sin(o.yaw) + v * Math.cos(o.yaw),
          o.z + u * Math.cos(o.yaw) - v * Math.sin(o.yaw),
        ];
      }),
    [o],
  );
  return <MountainNatureBatch geometry={pebble} items={items} name="Kerikil rapat" />;
}

/** Finer ground over the 10 m terrain grid, only where a hump or a patch needs it. */
function section(o: Obstacle) {
  const raised = bumpy(o);
  const s = Math.sin(o.yaw),
    c = Math.cos(o.yaw);
  const columns = 18,
    rows = o.length;
  const points: number[] = [],
    colors: number[] = [],
    index: number[] = [],
    keep: boolean[] = [];
  const tint = new T.Color(
    raised
      ? o.z > -2650
        ? "#857a5c"
        : "#857c73"
      : { soft: "#a89b89", wet: "#4d453e", rocks: "#746d65" }[o.kind as "soft"],
  );
  for (let i = 0; i <= rows; i++)
    for (let j = 0; j <= columns; j++) {
      const v = j - columns / 2;
      const x = o.x + i * s + v * c,
        z = o.z + i * c - v * s;
      const h = bump(x, z);
      points.push(x, terrain(x, z) + h + (raised ? 0.03 : 0.14), z);
      keep.push(h > 0.015);
      const edge = Math.min(1, i / 10, (rows - i) / 10) * Math.max(0, 1 - (Math.abs(v) / 7.5) ** 4);
      const worn = 0.94 + 0.09 * Math.sin(v * 2.2 + Math.sin(i * 0.5)) + 0.12 * h;
      colors.push(
        tint.r * worn,
        tint.g * worn,
        tint.b * worn,
        raised ? 1 : (o.kind === "wet" ? 0.68 : 0.85) * edge,
      );
    }
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < columns; j++) {
      const a = i * (columns + 1) + j,
        b = a + columns + 1;
      if (raised && !keep[a] && !keep[a + 1] && !keep[b] && !keep[b + 1]) continue;
      index.push(a, b, b + 1, a, b + 1, a + 1);
    }
  const positions = new Float32Array(points),
    triangles = new Uint32Array(index);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 4));
  geometry.setIndex(new T.BufferAttribute(triangles, 1));
  geometry.computeVertexNormals();
  return { geometry, positions, triangles, raised };
}

function Section({ obstacle: o }: { obstacle: Obstacle }) {
  const part = useMemo(() => section(o), [o]);
  useEffect(() => () => part.geometry.dispose(), [part]);
  return (
    <>
      {part.raised ? (
        <RigidBody
          type="fixed"
          colliders={false}
          userData={{ rampDeck: true, mountainTrail: true }}
        >
          <mesh geometry={part.geometry} material={soil} castShadow receiveShadow dispose={null} />
          <TrimeshCollider args={[part.positions, part.triangles]} friction={0.92} />
        </RigidBody>
      ) : (
        <mesh
          geometry={part.geometry}
          material={o.kind === "wet" ? wetFilm : film}
          renderOrder={1}
          receiveShadow
          dispose={null}
        />
      )}
      {o.kind === "rocks" && <Rubble obstacle={o} />}
      <Warning o={o} along={-9} across={-7.4} yaw={o.yaw + Math.PI} />
      <Warning o={o} along={o.length + 9} across={7.4} yaw={o.yaw} />
    </>
  );
}
/** Yellow board on the near side of each approach. */
function Warning({
  o,
  along,
  across,
  yaw,
}: {
  o: Obstacle;
  along: number;
  across: number;
  yaw: number;
}) {
  const x = o.x + along * Math.sin(o.yaw) + across * Math.cos(o.yaw),
    z = o.z + along * Math.cos(o.yaw) - across * Math.sin(o.yaw);
  return (
    <group position={[x, elevation(x, z), z]} rotation-y={yaw}>
      <mesh position-y={0.8} castShadow>
        <boxGeometry args={[0.1, 1.7, 0.1]} />
        <meshStandardMaterial color="#5d4c3a" />
      </mesh>
      <mesh position-y={1.75} castShadow>
        <boxGeometry args={[2.1, 0.62, 0.07]} />
        <meshStandardMaterial color="#f0b72f" />
      </mesh>
      <Text
        position={[0, 1.75, 0.045]}
        fontSize={0.235}
        color="#2d2418"
        maxWidth={2}
        textAlign="center"
      >
        {o.label}
      </Text>
    </group>
  );
}

export function Obstacles() {
  const cx = useGame((s) => Math.round(s.playerPos[0] / 60) * 60),
    cz = useGame((s) => Math.round(s.playerPos[2] / 60) * 60);
  const stones = useMemo(boulders, []);
  return (
    <>
      {obstacles
        .filter((o) => Math.hypot(o.x - cx, o.z - cz) < 330)
        .map((o) => (
          <Section key={o.x + "/" + o.z} obstacle={o} />
        ))}
      {stretches
        .filter((i) => {
          const [x, z] = path[Math.min(path.length - 1, i * STRETCH + STRETCH / 2)]!;
          return Math.hypot(x - cx, z - cz) < 140;
        })
        .map((i) => (
          <Gravel key={i} index={i} />
        ))}
      <MountainNatureBatch
        geometry={boulder}
        items={stones}
        name="Batu jalur"
        distance={300}
        shadows
      />
    </>
  );
}
