/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import {
  InstancedMesh,
  Matrix4,
  Object3D,
  type BufferGeometry,
  type Group,
  type Material,
  type Mesh,
} from "three";
import { getAudioContext } from "@/game/audio/audio-context";
import { audioBus, worldAudioAudible } from "@/game/audio/audio-manager";
import { createBusSound } from "@/game/audio/bus-sound";
import { sharedNoise } from "@/game/audio/sound-palette";
import { playTransportSound } from "@/game/audio/transport-sounds";
import { OptionalAsset } from "@/game/engine/OptionalAsset";
import { LOW_QUALITY } from "@/game/engine/quality";
import { busNow, useBusService } from "./bus-service";
import { LRT_FLEET, lrtCars, lrtPose, lrtTrack } from "./lrt";
import { interiorGlow } from "./interior-glow";
import { useLrtRide } from "./lrt-ride";

const RANGE = LOW_QUALITY ? 170 : 340;
const DOOR_SLIDE = 0.82;
const CARS = LRT_FLEET.length * 3;

type Part = { mesh: InstancedMesh; node: Matrix4; door: 0 | 1 | -1; side: number; car: string };
function parts(root: Object3D, cabin: Object3D): Part[] {
  const out: Part[] = [];
  const add = (name: string, source: Object3D) => {
    source.updateMatrixWorld(true);
    source.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh) return;
      const material =
        name === "cabin"
          ? interiorGlow(m.material as Material, m.matrixWorld, 0.4, false)
          : (m.material as Material);
      const mesh = new InstancedMesh(m.geometry as BufferGeometry, material, CARS);
      mesh.frustumCulled = false;
      mesh.castShadow = name !== "cabin";
      mesh.receiveShadow = true;
      mesh.count = 0;
      const door = /_door_([RL])([FB])$/.exec(name);
      out.push({
        mesh,
        node: m.matrixWorld.clone(),
        door: door ? (door[2] === "F" ? 1 : -1) : 0,
        side: door ? (door[1] === "R" ? 1 : -1) : 0,
        car: name.split("_")[0]!,
      });
    });
  };
  root.updateMatrixWorld(true);
  for (const name of ["Mid", "Head"])
    for (const suffix of ["", "_door_RF", "_door_RB", "_door_LF", "_door_LB"]) {
      const node = root.getObjectByName(name + suffix);
      if (node) add(name + suffix, node);
    }
  add("cabin", cabin);
  return out;
}

/** Twelve trains share one set of instanced meshes; only cars near the camera are drawn. */
function Trains() {
  const train = useGLTF("/assets/world/lrt-train.glb").scene;
  const cabin = useGLTF("/assets/world/lrt-cabin.glb").scene;
  const list = useMemo(() => parts(train, cabin), [train, cabin]);
  const group = useRef<Group>(null);
  useEffect(() => {
    const g = group.current!;
    for (const p of list) g.add(p.mesh);
    return () => {
      for (const p of list) {
        g.remove(p.mesh);
        p.mesh.dispose();
      }
    };
  }, [list]);
  const scratch = useMemo(
    () => ({ o: new Object3D(), m: new Matrix4(), slide: new Matrix4() }),
    [],
  );
  useFrame(({ camera }) => {
    const { synced } = useBusService.getState();
    const { trip, view } = useLrtRide.getState();
    const now = busNow();
    for (const p of list) p.mesh.count = 0;
    if (synced)
      for (const { direction, shift } of LRT_FLEET) {
        const pose = lrtPose(direction, shift, now);
        const at = lrtTrack(direction, pose.s);
        const distance = Math.hypot(at.x - camera.position.x, at.z - camera.position.z);
        if (distance > RANGE) continue;
        const mine = trip?.direction === direction && trip.shift === shift;
        lrtCars(direction, pose.s).forEach((car, i) => {
          const rear = i === 2;
          scratch.o.position.set(car.x, car.y, car.z);
          scratch.o.rotation.set(
            rear ? -car.pitch : car.pitch,
            car.yaw + (rear ? Math.PI : 0),
            0,
            "YXZ",
          );
          scratch.o.updateMatrix();
          // Inside the passenger car only its cabin and doors are drawn, never the outer shell.
          const inside = mine && view === "cabin" && i === 1;
          const kind = i === 1 ? "Mid" : "Head";
          // Platforms are always on the train's own right (local -X), so the turned car flips.
          const doorSide = rear ? 1 : -1;
          for (const p of list) {
            if (p.car === "cabin") {
              if (!inside && !(pose.door > 0 && distance < 70)) continue;
            } else if (p.car !== kind || (inside && !p.door)) continue;
            scratch.m.copy(scratch.o.matrix);
            if (p.door && p.side === doorSide)
              scratch.m.multiply(
                scratch.slide.makeTranslation(0, 0, p.door * DOOR_SLIDE * pose.door),
              );
            p.mesh.setMatrixAt(p.mesh.count++, scratch.m.multiply(p.node));
          }
        });
      }
    for (const p of list) {
      p.mesh.visible = p.mesh.count > 0;
      p.mesh.instanceMatrix.needsUpdate = p.mesh.count > 0;
    }
  });
  return <group ref={group} name="LrtFleet" />;
}

/** One running sound for the ridden train, or for the nearest one around the listener. */
function TrainSound() {
  const audio = useRef<{ key: string; sound: ReturnType<typeof createBusSound> } | null>(null);
  const stop = () => {
    audio.current?.sound.stop();
    audio.current = null;
  };
  useEffect(() => stop, []);
  useFrame(({ camera }) => {
    const ctx = getAudioContext();
    if (!ctx || !worldAudioAudible() || !useBusService.getState().synced) return stop();
    const { trip, view } = useLrtRide.getState();
    let best: { key: string; level: number; speed: number; door: number } | null = null;
    for (const { direction, shift } of LRT_FLEET) {
      const mine = trip?.direction === direction && trip.shift === shift;
      if (trip && !mine) continue;
      const { s, speed, door } = lrtPose(direction, shift, busNow());
      const at = lrtTrack(direction, s);
      const level = mine
        ? view === "cabin"
          ? 1
          : 0.6
        : Math.max(
            0,
            1 -
              Math.hypot(
                at.x - camera.position.x,
                at.y - camera.position.y,
                at.z - camera.position.z,
              ) /
                60,
          ) ** 2;
      if (level > (best?.level ?? 0)) best = { key: direction + ":" + shift, level, speed, door };
    }
    if (!best) return stop();
    if (audio.current && audio.current.key !== best.key) stop();
    audio.current ??= {
      key: best.key,
      sound: createBusSound(ctx, audioBus("vehicle"), sharedNoise(ctx), (open, output) =>
        playTransportSound(ctx, output, open ? "door-open" : "door-close", 0.16),
      ),
    };
    audio.current.sound.update(best.speed / 3, best.door, best.level);
  });
  return null;
}

export function LrtFleet() {
  return (
    <>
      <OptionalAsset>
        <Trains />
      </OptionalAsset>
      <TrainSound />
    </>
  );
}
