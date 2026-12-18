/** @jsxImportSource @/game/jsx */
import { Text } from "@react-three/drei";
import { RigidBody, TrimeshCollider } from "@react-three/rapier";
import { useEffect, useMemo } from "react";
import * as T from "three";
import { useGame } from "@/state/game-store";
import { mountainBoulderGeometry } from "../mountain/MountainMaterials";
import { MountainNatureBatch } from "../mountain/MountainNatureBatch";
import { elevation, terrain } from "./model";
import { bump, obstacles, rocks, type Obstacle } from "./track";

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

/** Finer ground over the 10 m terrain grid, only where a hump or a patch needs it. */
function section(o: Obstacle) {
  const raised = o.kind === "hump" || o.kind === "whoops" || o.kind === "cross";
  const s = Math.sin(o.yaw),
    c = Math.cos(o.yaw);
  const columns = 18,
    rows = o.length;
  const points: number[] = [],
    colors: number[] = [],
    index: number[] = [],
    keep: boolean[] = [];
  const tint = new T.Color(
    raised ? (o.z > -2650 ? "#857a5c" : "#857c73") : o.kind === "soft" ? "#a89b89" : "#4d453e",
  );
  for (let i = 0; i <= rows; i++)
    for (let j = 0; j <= columns; j++) {
      const v = j - columns / 2;
      const x = o.x + i * s + v * c,
        z = o.z + i * c - v * s;
      const h = bump(x, z);
      points.push(x, elevation(x, z) + (raised ? 0.03 : 0.14), z);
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
        o.kind !== "rocks" && (
          <mesh
            geometry={part.geometry}
            material={o.kind === "wet" ? wetFilm : film}
            renderOrder={1}
            receiveShadow
            dispose={null}
          />
        )
      )}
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
