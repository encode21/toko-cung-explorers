/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody, type RapierRigidBody } from "@react-three/rapier";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as T from "three";
import { useGame } from "@/state/game-store";
import { LodAvatar } from "../npc/LodAvatar";
import { useRenderBudget } from "../engine/AdaptiveQuality";
import { setSolid } from "../physics/solid";
import type { Dent } from "../vehicles/collision";
import { crumple } from "../vehicles/crumple";
import { useDents } from "../vehicles/damage";
import { trafficVehicles } from "../traffic/traffic-runtime";
import { useSceneTime } from "../time/scene-time";
import { VEHICLE_DEFINITIONS, vehicleSeatAnchor } from "../vehicles/definitions";
import { tourPositions } from "./toll-flow";
import { useAsset, usePaintable } from "./asset";
import { convoy } from "./convoy";
import { nearLot } from "./jemplang-parking";
import { elevation } from "./model";
import { parked, type JeepTop } from "./places";
import { puff } from "./puff";
import { dustStrength } from "./sand-material";

const material = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.62,
  side: T.DoubleSide,
});
material.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nattribute float paintMask;")
    .replace(
      "#include <color_vertex>",
      `#include <color_vertex>
       #ifdef USE_INSTANCING_COLOR
         vColor.rgb = color.rgb * mix(vec3(1.0), instanceColor.rgb, paintMask);
       #endif`,
    );
};
const rubber = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });

const MOVING = 36;
/** The closest jeeps get characters, a collider, dust and lamps. */
const SLOTS = 6;
const { wheels: HUBS, wheelRadius: RADIUS } = VEHICLE_DEFINITIONS["bromo-jeep"];
/** Full detail up to here, in metres; the rest use the light body. */
const DETAIL = 45;
const faces = ["npc-shopper-1", "npc-hijab-a", "npc-pedestrian-1", "npc-shopper-3", "npc-hijab-b"];

type Moving = { x: number; y: number; z: number; yaw: number; pitch: number; moving: boolean };
const near = new Map<number, Moving>();
/** Jeep index per slot. A jeep keeps its slot while it stays among the closest. */
const slots: (number | undefined)[] = Array(SLOTS).fill(undefined);

function useBatch(geometry: T.BufferGeometry, skin: T.Material, count: number) {
  const mesh = useMemo(() => {
    const m = new T.InstancedMesh(geometry, skin, count);
    m.count = 0;
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    return m;
  }, [geometry, skin, count]);
  useEffect(() => () => void mesh.dispose(), [mesh]);
  return mesh;
}

/** Waiting jeeps and the tour convoy are light copies of the rental Rubicon, one draw per part. */
export function JeepFleet() {
  const total = parked.length + MOVING;
  const body = useBatch(usePaintable("jeep"), material, total);
  const far = useBatch(usePaintable("jeep-far"), material, total);
  const hard = useBatch(usePaintable("jeep-hard"), material, total);
  const soft = useBatch(usePaintable("jeep-soft"), material, total);
  const rack = useBatch(usePaintable("jeep-rack"), material, total);
  const wheels = useBatch(useAsset("jeep-wheel"), rubber, total * 4);
  const rigid = useRef<(RapierRigidBody | null)[]>([]);
  const dust = useRef<T.Group>(null);
  const lamps = useRef<T.Group>(null);
  const state = useMemo(
    () => ({
      scan: 0,
      near: [] as number[],
      still: [] as number[],
      roll: new Float32Array(convoy.length),
      jeep: new T.Object3D(),
      wheel: new T.Object3D(),
      matrix: new T.Matrix4(),
      tint: new T.Color(),
      turn: new T.Quaternion(),
    }),
    [],
  );
  useEffect(
    () => () => {
      for (const i of slots) if (i !== undefined) trafficVehicles.delete("tour-" + i);
      slots.fill(undefined);
      near.clear();
    },
    [],
  );
  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.1);
    const s = state;
    const [px, , pz] = useGame.getState().playerPos;
    const reach = useRenderBudget.getState().tier === "LOW" ? 380 : 700;
    if (clock.elapsedTime >= s.scan) {
      s.scan = clock.elapsedTime + 0.5;
      s.near = [...tourPositions]
        .map(([i, p]) => [i, Math.hypot(p.x - px, p.z - pz)] as const)
        .filter(([, d]) => d < reach)
        .sort((a, b) => a[1] - b[1])
        .slice(0, MOVING)
        .map(([i]) => i);
      s.still = parked.flatMap((p, i) => (Math.hypot(p.x - px, p.z - pz) < reach ? [i] : []));
    }
    const batches = [body, far, hard, soft, rack, wheels];
    for (const mesh of batches) mesh.count = 0;
    const add = (mesh: T.InstancedMesh) => {
      mesh.setMatrixAt(mesh.count, s.jeep.matrix);
      mesh.setColorAt(mesh.count++, s.tint);
    };
    const draw = (top: JeepTop, paint: string, roll: number, damaged = false) => {
      const { x, z } = s.jeep.position;
      s.jeep.updateMatrix();
      s.tint.set(paint);
      if (!damaged) add(Math.hypot(x - px, z - pz) < DETAIL ? body : far);
      if (top !== "open") add({ hard, soft, rack }[top]);
      for (const hub of HUBS) {
        s.wheel.position.set(...hub);
        // The wheel is modelled for the left side.
        s.wheel.rotation.set(hub[0] < 0 ? -roll : roll, hub[0] < 0 ? Math.PI : 0, 0, "YXZ");
        s.wheel.updateMatrix();
        wheels.setMatrixAt(
          wheels.count++,
          s.matrix.multiplyMatrices(s.jeep.matrix, s.wheel.matrix),
        );
      }
    };
    s.jeep.rotation.order = "YXZ";
    for (const i of s.still) {
      const p = parked[i]!;
      s.jeep.position.set(p.x, elevation(p.x, p.z), p.z);
      s.jeep.rotation.set(0, p.yaw, 0);
      draw(p.top, p.paint, 0);
    }
    near.clear();
    for (const i of s.near) {
      const jeep = convoy[i]!;
      const p = tourPositions.get(i);
      if (!p) continue;
      const fx = Math.sin(p.yaw),
        fz = Math.cos(p.yaw);
      const front = elevation(p.x + fx * 1.7, p.z + fz * 1.7),
        back = elevation(p.x - fx * 1.7, p.z - fz * 1.7);
      const pitch = -Math.atan2(front - back, 3.4),
        y = (front + back) / 2;
      s.jeep.position.set(p.x, y, p.z);
      s.jeep.rotation.set(pitch, p.yaw, 0);
      const moving = p.speed > 0;
      if (moving) s.roll[i] = (s.roll[i]! + (p.speed * dt) / RADIUS) % (Math.PI * 2);
      draw(
        jeep.top,
        jeep.paint,
        s.roll[i]!,
        slots.includes(i) && !!useDents.getState()["tour-" + i],
      );
      near.set(i, { x: p.x, y, z: p.z, yaw: p.yaw, pitch, moving });
    }
    for (const mesh of batches) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    const closest = s.near.filter((i) => near.has(i)).slice(0, SLOTS);
    for (let k = 0; k < SLOTS; k++)
      if (slots[k] !== undefined && !closest.includes(slots[k]!)) {
        trafficVehicles.delete("tour-" + slots[k]);
        slots[k] = undefined;
      }
    for (const i of closest)
      if (!slots.includes(i)) {
        const k = slots.indexOf(undefined);
        slots[k] = i;
        const j = near.get(i)!;
        const rb = rigid.current[k];
        if (rb?.isValid()) {
          rb.userData = { trafficId: "tour-" + i };
          rb.setTranslation({ x: j.x, y: j.y + 1.15, z: j.z }, true);
          rb.setRotation(s.turn.setFromAxisAngle(T.Object3D.DEFAULT_UP, j.yaw), true);
        }
      }
    slots.forEach((i, k) => {
      const j = i === undefined ? undefined : near.get(i);
      const rb = rigid.current[k];
      if (!rb?.isValid()) return;
      setSolid(rb, !!j);
      if (!j || i === undefined) return;
      rb.setNextKinematicTranslation({ x: j.x, y: j.y + 1.15, z: j.z });
      rb.setNextKinematicRotation(s.turn.setFromAxisAngle(T.Object3D.DEFAULT_UP, j.yaw));
      trafficVehicles.set("tour-" + i, {
        x: j.x,
        y: j.y,
        z: j.z,
        dx: Math.sin(j.yaw),
        dz: Math.cos(j.yaw),
        speed: tourPositions.get(i)!.speed,
        kind: "car",
        visualKind: "bromo-jeep",
        halfWidth: 1.05,
        halfLength: 2.65,
      });
    });
    const t = clock.elapsedTime;
    const dry = dustStrength();
    dust.current?.children.forEach((m, i) => {
      const j = near.get(slots[Math.floor(i / 4)]!);
      m.visible = dry > 0 && !!j?.moving && j.z > -7050 && j.x > -8000;
      if (!j || !m.visible) return;
      const a = (t * 0.7 + i / 4) % 1,
        behind = 2 + a * 6,
        side = (i % 2 ? 1 : -1) * (0.8 + a * 0.6);
      m.position.set(
        j.x - Math.sin(j.yaw) * behind + Math.cos(j.yaw) * side,
        j.y + 0.3 + a * 1.3,
        j.z - Math.cos(j.yaw) * behind - Math.sin(j.yaw) * side,
      );
      m.scale.setScalar(1.2 + a * 4.4);
      (m as T.Sprite).material.opacity = dry * 0.4 * (1 - a);
    });
    const minutes = useSceneTime.getState().minutes,
      dark = minutes < 480 || minutes > 1020;
    lamps.current?.children.forEach((m, i) => {
      const j = near.get(slots[i >> 1]!);
      m.visible = !!j && dark && (j.moving || !nearLot(j));
      if (!j) return;
      const side = i % 2 ? 0.53 : -0.53;
      m.position.set(
        j.x + Math.sin(j.yaw) * 2.46 + Math.cos(j.yaw) * side,
        j.y + 1.12 + 2.46 * Math.sin(-j.pitch),
        j.z + Math.cos(j.yaw) * 2.46 - Math.sin(j.yaw) * side,
      );
    });
  });
  return (
    <>
      {[body, far, hard, soft, rack].map((mesh, i) => (
        <primitive key={i} object={mesh} dispose={null} />
      ))}
      <primitive object={wheels} dispose={null} />
      {Array.from({ length: SLOTS }, (_, i) => (
        <RigidBody
          key={i}
          ref={(b) => {
            rigid.current[i] = b;
          }}
          type="kinematicPosition"
          colliders={false}
          position={[-5400, -500, -5400]}
        >
          <CuboidCollider args={[1.05, 0.95, 2.65]} />
        </RigidBody>
      ))}
      <group ref={dust}>
        {Array.from({ length: SLOTS * 4 }, (_, i) => (
          <sprite key={i} visible={false}>
            <spriteMaterial map={puff} transparent depthWrite={false} color="#a3978a" />
          </sprite>
        ))}
      </group>
      <group ref={lamps}>
        {Array.from({ length: SLOTS * 2 }, (_, i) => (
          <sprite key={i} visible={false} scale={0.95}>
            <spriteMaterial
              map={puff}
              transparent
              depthWrite={false}
              blending={T.AdditiveBlending}
              color="#ffe9b0"
            />
          </sprite>
        ))}
      </group>
      {Array.from({ length: SLOTS }, (_, i) => (
        <Crew key={i} slot={i} />
      ))}
    </>
  );
}

/** A damaged shell gets a private material; keep the rest of the convoy instanced. */
function DamagedBody({ paint, dent }: { paint: string; dent: Dent }) {
  const shell = useRef<T.Group>(null);
  const geometry = usePaintable("jeep", paint);
  useLayoutEffect(
    () => crumple(shell.current!, VEHICLE_DEFINITIONS["bromo-jeep"], dent),
    [dent, geometry],
  );
  return (
    <group ref={shell}>
      <mesh geometry={geometry} castShadow receiveShadow>
        <meshStandardMaterial name="paint" vertexColors roughness={0.62} side={T.DoubleSide} />
      </mesh>
    </group>
  );
}

/** The game's own characters ride in the closest jeeps. */
function Crew({ slot }: { slot: number }) {
  const root = useRef<T.Group>(null);
  const [index, setIndex] = useState<number | null>(null);
  useFrame(() => {
    const next = slots[slot] ?? null;
    const mine = next === null ? undefined : near.get(next);
    if (next !== index) setIndex(next);
    const g = root.current;
    if (!g) return;
    g.visible = !!mine && next === index;
    if (!mine) return;
    g.position.set(mine.x, mine.y, mine.z);
    g.rotation.set(mine.pitch, mine.yaw, 0, "YXZ");
  });
  const dent = useDents((s) => (index === null ? undefined : s["tour-" + index]));
  const jeep = index === null ? null : convoy[index]!;
  return (
    <group ref={root}>
      {jeep && dent && <DamagedBody paint={jeep.paint} dent={dent} />}
      {jeep && (
        <Suspense fallback={null}>
          {Array.from({ length: 2 + (index! % 3) }, (_, i) => {
            const p = vehicleSeatAnchor("bromo-jeep", { x: 0, y: 0, z: 0, yaw: 0 }, i);
            return (
              <group key={i} position={[p.x, p.y - 0.83, p.z]}>
                <LodAvatar
                  lodId={`bromo-crew-${slot}-${i}`}
                  avatarId={i ? faces[(index! + i) % faces.length]! : "npc-bang-jali"}
                  animation={i ? "RidePassenger" : "RideDrive"}
                />
              </group>
            );
          })}
          {jeep.waving &&
            [0.36, -0.36].map((x, i) => (
              <group key={x} position={[x, 0.86, -1.45]}>
                <LodAvatar
                  lodId={`bromo-wave-${slot}-${i}`}
                  avatarId={i ? "npc-shopper-2" : "npc-pedestrian-2"}
                  animation="Wave"
                />
              </group>
            ))}
        </Suspense>
      )}
    </group>
  );
}
