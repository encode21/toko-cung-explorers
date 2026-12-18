/** @jsxImportSource @/game/jsx */
import { Text } from "@react-three/drei";
import { useBromoTrip } from "./trip";
import { useFrame, useThree } from "@react-three/fiber";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { useEffect, useMemo, useRef } from "react";
import * as T from "three";
import { useGame } from "@/state/game-store";
import { naturalPineGeometry } from "../world/natural-tree-geometry";
import { MountainLantern } from "../mountain/MountainLantern";
import { MountainNatureBatch } from "../mountain/MountainNatureBatch";
import { mountainBoulderGeometry } from "../mountain/MountainMaterials";
import { Model } from "../world/Model";
import { OutdoorBatch, type OutdoorPart } from "../world/OutdoorBatch";
import { useSceneTime } from "../time/scene-time";
import { ownVehicle, renderedVehicles } from "../vehicles/runtime";
import { canExploreBromo, elevation, routes, landmarks, nearRoad, inBromo } from "./model";
import { Terrain } from "./Terrain";
import { TollGate } from "./TollGate";

const boulder = mountainBoulderGeometry();
const pine = naturalPineGeometry();
const farPine = new T.ConeGeometry(2.2, 5.5, 7).translate(0, 4.8, 0);
const trunk = new T.CylinderGeometry(0.13, 0.31, 1, 6);

function Roadside() {
  const { trees, wood, rocks, props, homes } = useMemo(() => {
    let seed = 451;
    const rng = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
    const trees: OutdoorPart[] = [],
      wood: OutdoorPart[] = [],
      rocks: OutdoorPart[] = [],
      props: OutdoorPart[] = [];
    const homes: [number, number, number][] = [];
    for (const road of [routes.malang, routes.sand, routes.summit]) {
      road.forEach(([x, z], i) => {
        const [nx, nz] = road[i + 1] ?? [x, z];
        const angle = Math.atan2(nx - x, nz - z);
        const highway = z > 2300;
        if (highway && Math.abs(z - 2300) > 12) {
          props.push({ p: [x, elevation(x, z) + 0.36, z], s: [0.42, 0.72, 8.4], color: "#baa990" });
          if (i % 5 === 0) {
            props.push(
              { p: [x, elevation(x, z) + 4, z], s: [0.14, 8, 0.14], color: "#484e50" },
              { p: [x, elevation(x, z) + 8, z], s: [4, 0.13, 0.25], color: "#c7c7ae" },
            );
          }
        }
        for (const s of [-1, 1]) {
          const side = highway ? 10 : 6.2;
          const u = x + side * s * Math.cos(angle),
            v = z - side * s * Math.sin(angle);
          if (road !== routes.sand && i % 2 === 0 && Math.hypot(x + 8500, z + 1800) > 70)
            props.push({
              p: [u, elevation(u, v) + 0.54, v],
              s: [0.22, 1.16, 0.22],
              ry: angle,
              color: i % 4 ? "#e5bd52" : "#f4f1e1",
            });
          const village =
            road === routes.malang &&
            (Math.abs(z - 1320) < 200 || Math.abs(z + 810) < 130 || Math.abs(z - 380) < 130);
          if (village && i % 2 === 0) {
            const hx = x + s * 14 * Math.cos(angle),
              hz = z - s * 14 * Math.sin(angle);
            homes.push([hx, elevation(hx, hz), hz]);
          }
          if (road === routes.sand && z < -2500) {
            if (i % 2 === 0) {
              const rx = u + s * (10 + 60 * rng()),
                rz = v + 50 * rng();
              const w = 0.7 + rng() * 2;
              rocks.push({
                p: [rx, elevation(rx, rz), rz],
                s: [w, w * 0.6, w],
                ry: i,
                color: "#736961",
              });
            }
            continue;
          }
          if (road === routes.sand || (highway && i % 3)) continue;
          const d = 17 + rng() * 75;
          const tx = x + s * d * Math.cos(angle),
            tz = z - s * d * Math.sin(angle);
          if (tz > -9630 && tz < -9180 && Math.abs(tx + 5590) < (tz + 9630) * 0.62 + 10) continue;
          if (nearRoad(tx, tz, 13) || Math.hypot(tx + 8500, tz + 1800) < 75) continue;
          const h = 5 + rng() * 8,
            y = elevation(tx, tz);
          wood.push({ p: [tx, y + h * 0.24, tz], s: [1, h * 0.64, 1], color: "#58463a" });
          const scale = h / 7.5;
          trees.push({
            p: [tx, y, tz],
            s: [scale, scale, scale],
            ry: i,
            color: ["#2e5144", "#3d674d", "#527e53"][i % 3]!,
          });
        }
      });
    }
    return { trees, wood, rocks, props, homes };
  }, []);
  return (
    <>
      <MountainNatureBatch
        geometry={pine}
        items={trees}
        name="Cemara Tengger"
        wind
        distance={180}
      />
      <MountainNatureBatch
        geometry={farPine}
        items={trees}
        name="Cemara jauh"
        minimumDistance={150}
        distance={940}
      />
      <MountainNatureBatch
        geometry={trunk}
        items={wood}
        name="Batang"
        minimumDistance={150}
        distance={670}
        surface="bark"
      />
      <MountainNatureBatch
        geometry={boulder}
        items={rocks}
        name="Batu vulkanik"
        surface="rock"
        distance={250}
      />
      <OutdoorBatch items={props} shadows={false} />
      {homes.map(([x, y, z], i) => (
        <Model
          key={i}
          url="/assets/bromo/lodge.glb"
          position={[x, y - 0.3, z]}
          rotationY={x < -8500 ? Math.PI / 2 : -Math.PI / 2}
        />
      ))}
    </>
  );
}

function Trail() {
  const details = useMemo(() => {
    const parts: OutdoorPart[] = [];
    const route = routes.walk;
    const [ax, az] = route[route.length - 30]!;
    const [bx, bz] = route[route.length - 1]!;
    const len = Math.hypot(bx - ax, bz - az);
    const yaw = Math.atan2(bx - ax, bz - az);
    for (let i = 0; i < 250; i++) {
      const x = ax + ((bx - ax) * i) / 250,
        z = az + ((bz - az) * i) / 250;
      const y = elevation(x, z);
      parts.push({
        p: [x, y - 0.05, z],
        s: [4, 0.44, len / 250 + 0.04],
        ry: yaw,
        color: i % 2 ? "#b9aba0" : "#afa69b",
      });
      for (const s of [-1, 1]) {
        const u = x + s * 1.94 * Math.cos(yaw),
          v = z - s * 1.94 * Math.sin(yaw);
        parts.push({
          p: [u, y + 0.92, v],
          s: [0.16, 0.16, len / 250 + 0.12],
          ry: yaw,
          color: "#e2b248",
        });
        if (i % 3 === 0)
          parts.push({ p: [u, y + 0.39, v], s: [0.11, 1.1, 0.11], color: "#776c59" });
      }
    }
    return parts;
  }, []);
  return <OutdoorBatch items={details} shadows={false} />;
}

function Plume() {
  const smoke = useRef<T.Group>(null);
  const dust = useRef<T.Group>(null);
  useFrame(({ clock, scene }) => {
    const t = clock.elapsedTime;
    const minutes = useSceneTime.getState().minutes;
    const dawn = Math.max(0, 1 - Math.abs(minutes - 357) / 80);
    if (scene.fog instanceof T.Fog) {
      scene.fog.near = 800 - dawn * 650;
      scene.fog.far = 22500 - dawn * 8500;
    }
    smoke.current?.children.forEach((m, i) => {
      const a = (t * 0.046 + i / 14) % 1;
      m.position.set(165 * a * a, 310 * a, 24 * Math.sin(a * 5));
      m.scale.setScalar(35 + 84 * a);
      ((m as T.Mesh).material as T.MeshBasicMaterial).opacity = 0.21 * (1 - a);
    });
    const car = ownVehicle();
    const p = car && canExploreBromo(car) && renderedVehicles.get(car.id);
    if (!dust.current) return;
    dust.current.visible = !!p && Math.abs(p.speed) > 4 && p.z < -2500 && p.z > -7800;
    if (!p || !dust.current.visible) return;
    dust.current.position.set(p.x, p.y + 0.32, p.z);
    dust.current.rotation.y = p.yaw;
    dust.current.children.forEach((m, i) => {
      const a = (t * 1.4 + i / 10) % 1;
      m.position.set((i % 2 ? 1 : -1) * (0.84 + a * 0.65), a * 0.92, -1.52 - a * p.speed * 0.48);
      m.scale.setScalar(0.32 + a * 1.14);
      ((m as T.Mesh).material as T.MeshBasicMaterial).opacity = 0.24 * (1 - a);
    });
  });
  return (
    <>
      <group ref={smoke} position={[-5400, 654, -5400]}>
        {Array.from({ length: 14 }, (_, i) => (
          <mesh key={i}>
            <icosahedronGeometry args={[1, 1]} />
            <meshBasicMaterial transparent depthWrite={false} color="#e6dfd5" />
          </mesh>
        ))}
      </group>
      <group ref={dust}>
        {Array.from({ length: 10 }, (_, i) => (
          <mesh key={i}>
            <icosahedronGeometry args={[1, 1]} />
            <meshBasicMaterial transparent depthWrite={false} color="#c6ae91" />
          </mesh>
        ))}
      </group>
    </>
  );
}
function Sign({ x, z, label }: { x: number; z: number; label: string }) {
  const y = elevation(x, z);
  return (
    <group position={[x, y, z]}>
      <mesh position-y={1.3}>
        <boxGeometry args={[0.18, 2.6, 0.18]} />
        <meshStandardMaterial color="#777369" />
      </mesh>
      <mesh position-y={3.2}>
        <boxGeometry args={[6, 1.23, 0.13]} />
        <meshStandardMaterial color="#135848" />
      </mesh>
      {[0, Math.PI].map((a) => (
        <Text
          key={a}
          fontSize={0.48}
          maxWidth={5.8}
          textAlign="center"
          position={[0, 3.2, 0.08 * Math.cos(a)]}
          rotation-y={a}
          color="white"
        >
          {label}
        </Text>
      ))}
    </group>
  );
}
export default function BromoScene() {
  const panorama = useBromoTrip((s) => s.panorama);
  const camera = useThree((s) => s.camera);
  useEffect(() => {
    if (!panorama) return;
    const zoom = camera.zoom;
    camera.zoom = zoom * 1.8;
    camera.updateProjectionMatrix();
    return () => {
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
    };
  }, [panorama, camera]);
  useEffect(() => {
    useGame.getState().setWaypoint(null);
  }, []);
  useFrame(() => {
    const game = useGame.getState(),
      [x, y, z] = game.playerPos;
    if (!inBromo(x, z) || game.pendingTeleport || ownVehicle()) return;
    if (
      y < elevation(x, z) - 6 ||
      x <= -9890 ||
      z <= -9890 ||
      x >= -910 ||
      z >= 3570 ||
      (z > -430 && x > -7430)
    )
      game.requestTeleport([-8500, 850.83, -1800]);
  });
  return (
    <group name="Bromo">
      <Terrain />
      <Model url="/assets/bromo/horizon-0.glb" groundAlign={false} />
      <Model url="/assets/bromo/horizon-1.glb" groundAlign={false} />
      <Roadside />
      <TollGate />
      <group position={[-5590, 1260, -9629]}>
        <mesh position-y={-0.03}>
          <boxGeometry args={[16, 0.2, 9]} />
          <meshStandardMaterial color="#856f55" />
        </mesh>
        {[-8, -6, -4, -2, 0, 2, 4, 6, 8].map((i) => (
          <mesh key={i} position={[i, 0.58, 4]}>
            <boxGeometry args={[0.17, 1.2, 0.17]} />
            <meshStandardMaterial color="#534639" />
          </mesh>
        ))}
        {[0.6, 1.16].map((y) => (
          <mesh key={y} position={[0, y, 4]}>
            <boxGeometry args={[16, 0.13, 0.14]} />
            <meshStandardMaterial color="#c59051" />
          </mesh>
        ))}
        <Text
          position={[0, 0.8, 3.91]}
          rotation-y={Math.PI}
          fontSize={0.47}
          outlineWidth={0.05}
          outlineColor="#3a3028"
        >
          BATOK • BROMO • SEMERU
        </Text>
      </group>
      <Sign x={-8488} z={3300} label="Jakarta ↑" />
      <Sign x={-8511} z={-1737} label="Parkir • Sewa jip" />
      <Sign x={-8489} z={-1854} label="Jip & Raptor ↑" />
      {landmarks.slice(1).map(([label, x, z]) => (
        <Sign key={label} x={x + 9} z={z} label={label} />
      ))}
      <Model url="/assets/bromo/poten.glb" position={[-5125, 664, -6120]} />
      <Trail />
      <Plume />
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider position={[-5125, 668, -6120]} args={[18, 4, 16]} />
        {[-8539, -8526, -8513, -8487].map((x, i) => (
          <group key={x}>
            <Model url="/assets/bromo/lodge.glb" position={[x, 850, -1838]} />
            <CuboidCollider position={[x, 851.6, -1838]} args={[4.5, 1.6, 2.5]} />
            <Text fontSize={0.56} position={[x, 852.57, -1833.94]} color="white">
              {["WARUNG", "KOPI TENGGER", "LOKET JIP", "POS JEMPLANG"][i]}
            </Text>
            <MountainLantern position={[x + 4, 850, -1834]} active />
          </group>
        ))}
      </RigidBody>
      {[-8500, -4930, -5610].map((x, i) => {
        const z = [-1800, -6410, -9650][i]!;
        return (
          <group key={x} position={[x, elevation(x, z) + 0.054, z]}>
            <mesh rotation-x={-Math.PI / 2}>
              <planeGeometry args={[76, 46]} />
              <meshStandardMaterial color="#887e6e" />
            </mesh>
            {Array.from({ length: 13 }, (_, j) => (
              <mesh key={j} position={[-30 + j * 5, 0.018, 14]}>
                <boxGeometry args={[0.13, 0.025, 7]} />
                <meshStandardMaterial color="#f1e6bf" />
              </mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
}
