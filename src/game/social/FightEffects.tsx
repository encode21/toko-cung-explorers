/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as T from "three";
import { playerId, remoteStates } from "@/net/useWorldChannel";
import type { RemoteState } from "@/net/net-store";
import { activePair } from "@/game/mobility/model";
import { useMobility } from "@/game/mobility/store";
import { vehicleFor } from "../vehicles/model";
import { distanceGain } from "@/game/audio/world-acoustics";
import { playBlowSfx, playSwingSfx } from "@/game/audio/sfx";
import { kickDust } from "../vehicles/dust";
import { emitSplash, tireWaterContact } from "../swimming/splash-pool";
import {
  activeSwings,
  BLOWS,
  fighterFeet,
  judgeBlows,
  REACH,
  resetFights,
  setFighterLookup,
  type Feet,
} from "./fight";
import { localPose, queueSocialHit, setRemoteSocialAnim } from "./social-actions";

const SLOTS = 20;
type Spark = { age: number; life: number; w: number; h: number; spin: number; streak: boolean };

/** A soft streak for the smear, a pointed burst for the contact. One small texture for both. */
function texture() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 64;
  const c = canvas.getContext("2d")!;
  const image = c.createImageData(128, 64);
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < 128; x++) {
      const u = ((x % 64) - 31.5) / 32,
        v = (y - 31.5) / 32;
      const r = Math.hypot(u, v),
        a = Math.atan2(v, u);
      const light =
        x < 64
          ? // Brightest at the fist (+x), torn off towards the shoulder.
            Math.max(0, 1 - (v / (0.25 + 0.3 * (u + 1))) ** 2) *
            ((u + 1) / 2) ** 1.6 *
            (u > 0.8 ? (1 - u) * 5 : 1)
          : Math.max(0, 1 - r / (0.34 + 0.62 * Math.abs(Math.cos(a * 4)) ** 7)) ** 0.8;
      image.data.set([255, 255, 255, 255 * Math.min(1, light)], (y * 128 + x) * 4);
    }
  c.putImageData(image, 0, 0);
  return new T.CanvasTexture(canvas);
}
function sparks() {
  const geometry = new T.PlaneGeometry();
  const shade = new T.InstancedBufferAttribute(new Float32Array(SLOTS * 2), 2);
  geometry.setAttribute("shade", shade);
  const map = texture();
  const material = new T.MeshBasicMaterial({
    map,
    color: "#fff3d6",
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: T.DoubleSide,
  });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "attribute vec2 shade;varying float fade;\n" +
      shader.vertexShader.replace(
        "#include <uv_vertex>",
        "#include <uv_vertex>\nvMapUv.x=vMapUv.x*.5+shade.x*.5;fade=shade.y;",
      );
    shader.fragmentShader =
      "varying float fade;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        "#include <map_fragment>\ndiffuseColor.a*=fade;",
      );
  };
  const mesh = new T.InstancedMesh(geometry, material, SLOTS);
  mesh.name = "FightSparks";
  mesh.frustumCulled = false;
  mesh.count = 0;
  const slots = Array.from({ length: SLOTS }, () => ({
    spark: { age: 1, life: 0, w: 1, h: 1, spin: 0, streak: false } as Spark,
    at: new T.Vector3(),
    along: new T.Vector3(),
  }));
  let cursor = 0;
  const x = new T.Vector3(),
    y = new T.Vector3(),
    z = new T.Vector3(),
    m = new T.Matrix4(),
    size = new T.Vector3();
  return {
    mesh,
    emit(at: T.Vector3Tuple, along: T.Vector3Tuple, spark: Omit<Spark, "age">) {
      const slot = slots[cursor++ % SLOTS]!;
      slot.spark = { age: 0, ...spark };
      slot.at.set(...at);
      slot.along.set(...along).normalize();
    },
    draw(dt: number, camera: T.Camera) {
      let n = 0;
      for (const { spark: s, at, along } of slots) {
        if (s.age >= s.life) continue;
        const t = s.age / s.life;
        s.age += dt;
        z.subVectors(camera.position, at).normalize();
        if (s.streak) x.copy(along).addScaledVector(z, -along.dot(z)).normalize();
        else x.set(Math.cos(s.spin), Math.sin(s.spin), 0).applyQuaternion(camera.quaternion);
        y.crossVectors(z, x);
        const grown = s.streak ? 1 : 0.55 + 0.6 * Math.sqrt(t);
        m.makeBasis(x, y, z)
          .scale(size.set(s.w * grown, s.h * grown * (s.streak ? 1 - 0.6 * t : 1), 1))
          .setPosition(at);
        mesh.setMatrixAt(n, m);
        shade.setXY(n++, s.streak ? 0 : 1, (s.streak ? 0.55 : 0.95) * (1 - t * t));
      }
      mesh.count = n;
      if (n) mesh.instanceMatrix.needsUpdate = shade.needsUpdate = true;
    },
    dispose() {
      mesh.dispose();
      geometry.dispose();
      material.dispose();
      map.dispose();
    },
  };
}

const occupied = (id: string, s: RemoteState) =>
  !!(s.parcel || s.rod || s.trophy || s.boat || s.seatId || s.pet) ||
  /^(Sit(?!Ground)|Ride|Swim|Flight|Lie|Carry|Piggyback)/.test(s.anim ?? "") ||
  !!vehicleFor(useMobility.getState().vehicles ?? [], id) ||
  !!activePair(useMobility.getState().carries, id);

/** Judges the blows of everybody nearby and shows them: smear, contact, dust or water, and sound. */
export function FightEffects() {
  const pool = useMemo(sparks, []);
  const heard = useMemo(() => new WeakSet<object>(), []);
  useEffect(() => {
    setFighterLookup((id): Feet | null => {
      const me = id === playerId ? localPose() : undefined;
      if (me) return { x: me.x, y: me.y - 0.83, z: me.z, ry: me.ry, busy: me.busy };
      const s = remoteStates.get(id);
      return s ? { x: s.x, y: s.y - 0.83, z: s.z, ry: s.ry, busy: occupied(id, s) } : null;
    });
    return () => {
      setFighterLookup(undefined);
      resetFights();
      pool.dispose();
    };
  }, [pool]);
  useFrame(({ camera }, dt) => {
    const now = performance.now();
    const me = localPose();
    const level = (x: number, z: number) =>
      me ? distanceGain(Math.hypot(x - me.x, z - me.z), 24) : 0;
    for (const { id, swing, age } of activeSwings(now)) {
      const blow = BLOWS[swing.step]!;
      if (age < blow.contact - 55 || heard.has(swing)) continue;
      heard.add(swing);
      const from = fighterFeet(id);
      if (!from) continue;
      playSwingSfx(level(from.x, from.z), swing.step === 2);
      const aim = fighterFeet(swing.to);
      const yaw = aim ? Math.atan2(aim.x - from.x, aim.z - from.z) : from.ry;
      const sin = Math.sin(yaw),
        cos = Math.cos(yaw);
      // A fist that finds nobody stays at the height of the shoulder.
      const near = aim && Math.hypot(aim.x - from.x, aim.z - from.z) < REACH;
      const high = blow.height + (near || blow.fist === undefined ? 0 : 0.17);
      const side = blow.fist === 0 ? 0.14 : -0.14;
      pool.emit(
        [from.x + 0.52 * sin + side * cos, from.y + high, from.z + 0.52 * cos - side * sin],
        [sin, 0, cos],
        {
          life: 0.13,
          w: swing.step === 2 ? 1 : 0.75,
          h: swing.step === 2 ? 0.3 : 0.2,
          spin: 0,
          streak: true,
        },
      );
    }
    for (const hit of judgeBlows(now, fighterFeet)) {
      const { step, x, y, z } = hit;
      pool.emit([x, y, z], [0, 1, 0], {
        life: 0.16,
        w: [0.5, 0.65, 0.95, 0.8][step]!,
        h: [0.5, 0.65, 0.95, 0.8][step]!,
        spin: Math.random() * 3,
        streak: false,
      });
      playBlowSfx(level(x, z), step);
      const feet = y - BLOWS[step]!.height;
      if (tireWaterContact(x, feet, z)) emitSplash(x, z, 0.5 + 0.3 * step);
      else
        for (let i = 0; i <= step; i++)
          kickDust(x + 0.3 * hit.dx, feet, z + 0.3 * hit.dz, 0.35 + 0.15 * step, 0.7 + 0.2 * step);
      if (step !== 2) continue;
      if (hit.to === playerId) {
        const force = BLOWS[2]!.push;
        queueSocialHit(hit.dx * force, hit.dz * force, 1.5, "punch", hit.back);
      } else setRemoteSocialAnim(hit.to, "Fall", 1900);
    }
    pool.draw(dt, camera);
  });
  return <primitive object={pool.mesh} />;
}
