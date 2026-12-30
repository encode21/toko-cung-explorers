/** @jsxImportSource @/game/jsx */
import { useRef, useState } from "react";
import { useFrame, type RootState } from "@react-three/fiber";
import type { LOD } from "three";
import {
  CuboidCollider,
  RigidBody,
  interactionGroups,
  type RapierRigidBody,
} from "@react-three/rapier";
import { useVehicleWarmup } from "@/game/assets/cars/vehicle-warmup";
import { frameLimiter, targetFps } from "@/game/engine/quality";
import { VehicleModel } from "@/game/traffic/VehicleModel";
import { VEHICLE_DEFINITIONS } from "@/game/vehicles/definitions";
import type { RideVehicle } from "@/game/vehicles/model";
import { useGame } from "@/state/game-store";

const players: RideVehicle[] = (["sedan", "family-mpv", "sport"] as const).map((model, i) => ({
  id: "player-" + i,
  model,
  personal: true,
  revision: 1,
  occupants: [],
  color: ["#c42118", "#dbdbd8", "#1847b8"][i]!,
  pose: { x: -32 + 9 * i, y: 0, z: 15.2, yaw: Math.PI / 2, speed: 3 },
}));
const fleet = [
  "baja-ev",
  "family-mpv",
  "sedan",
  "family-mpv",
  "sedan",
  "baja-ev",
  "sedan",
  "baja-ev",
  "family-mpv",
  "baja-ev",
  "family-mpv",
  "baja-ev",
  "cung-supra",
  "sport",
  "cung-rx7",
] as const;

let seconds = 0;
let spawn: (count: number) => void;
const playerX = () => -32 + 3 * seconds;

function TestCar({ index, count }: { index: number; count: number }) {
  const body = useRef<RapierRigidBody>(null);
  const vehicle = players[index];
  const npc = index - players.length;
  const model = vehicle?.model ?? fleet[npc]!;
  const lane = vehicle ? 0 : 1 + (npc % 3);
  const z = 15.2 + lane * 3.2;
  const { half, centerY } = VEHICLE_DEFINITIONS[model].collision;
  // Fixed lanes and a repeating 39 m window keep the load comparable on each pass.
  useFrame(() => {
    if (!body.current) return;
    const offset = vehicle
      ? index * 9
      : (((Math.floor(npc / 3) * 39) / (count / 3) +
          lane * 4 +
          (lane === 1 ? 3 : -9) * seconds +
          390) %
          39) -
        3;
    const x = playerX() + offset;
    if (Math.abs(x - body.current.translation().x) > 10)
      body.current.setTranslation({ x, y: 0, z }, true);
    body.current.setNextKinematicTranslation({ x, y: 0, z });
  }, -2);
  return (
    <RigidBody
      ref={body}
      name={"test-car-" + index}
      type="kinematicPosition"
      colliders={false}
      position={[-32, 0, z]}
      rotation={[0, lane > 1 ? -Math.PI / 2 : Math.PI / 2, 0]}
    >
      <CuboidCollider
        args={half}
        position={[0, centerY, 0]}
        collisionGroups={interactionGroups(2, [1])}
      />
      <VehicleModel
        kind={model}
        color={vehicle?.color ?? ["#ecba4c", "#eef1f0", "#406485", "#51282c"][npc % 4]!}
        {...(vehicle ? { vehicle } : { rider: true, trafficId: "test-" + npc })}
      />
    </RigidBody>
  );
}

export function TrafficRun() {
  const [count, setCount] = useState(0);
  spawn = setCount;
  useFrame(({ camera }) => {
    const x = playerX();
    camera.position.set(x - 7.5, 4.4, 16.2);
    camera.lookAt(x + 5, 0.7, 18.6);
    useGame.getState().setPlayerPos([x, 0.83, 15.2], false, Math.PI / 2);
  }, -2);
  return Array.from({ length: players.length + count }, (_, i) => (
    <TestCar key={i} index={i} count={count} />
  ));
}

// Use the same AUTO limiter as GameCanvas. Sample after an actual draw, not on every vsync.
export function startTraffic({ gl, scene, advance }: RootState) {
  const start = performance.now();
  const due = frameLimiter();
  const fps = targetFps("AUTO");
  let epoch = 0,
    npcs = 0,
    rides = 0;
  let lastDraw = 0;
  const frames: number[][] = [];
  useGame.setState({ playerPos: [-32, 0.83, 15.2] });
  useVehicleWarmup.setState({ scene: true });
  function tick(now: number) {
    requestAnimationFrame(tick);
    if (!due(now, fps)) return;
    if (epoch) seconds = Math.max(0, now - epoch) / 1000;
    npcs = rides = 0;
    const previous = gl.info.render.frame;
    advance((now - start) / 1000);
    if (gl.info.render.frame === previous) return;
    const end = performance.now();
    if (epoch)
      frames.push([end - lastDraw, gl.info.render.triangles, gl.info.render.calls, npcs, rides]);
    lastDraw = end;
  }
  requestAnimationFrame(tick);
  Object.assign(window, {
    trafficQA: {
      fps,
      spawn: (count: number) => spawn(count),
      ready(count: number) {
        if (useVehicleWarmup.getState().pending.length) return false;
        for (let i = 0; i < players.length + count; i++) {
          const car = scene.getObjectByName("test-car-" + i);
          const mesh = car?.getObjectByName("gt-body-paint");
          if (!mesh) return false;
          const drawn = () => {
            if (i < players.length) rides++;
            else npcs++;
          };
          mesh.onAfterRender = drawn;
          // Phones draw a simple body for residents further away.
          const lod = car!.getObjectByProperty("isLOD", true) as LOD | undefined;
          const far = lod?.levels[1]?.object.getObjectByProperty("isMesh", true);
          if (far) far.onAfterRender = drawn;
        }
        return !scene.getObjectByName("test-car-" + (players.length + count));
      },
      begin() {
        frames.length = 0;
        epoch = performance.now();
      },
      end() {
        epoch = 0;
        seconds = 0;
        return { frames, ...gl.info.memory };
      },
    },
  });
}
