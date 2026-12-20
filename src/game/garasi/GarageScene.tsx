/** @jsxImportSource @/game/jsx */
import { Suspense, useRef, useEffect } from "react";
import { useFrame } from "@react-three/fiber";
import { MathUtils, type Group } from "three";
import { VEHICLE_DEFINITIONS } from "../vehicles/definitions";
import { reducedMotion } from "../vehicles/visual";
import { garageAudio } from "./garage-audio";
import { WorkshopShell } from "./WorkshopShell";
import { GarageCast } from "./GarageCast";
import {
  EXIT_RING,
  ROW_Z,
  BOARD_MS,
  drivePose,
  ease,
  halfWidth,
  type Parked,
} from "./garage-floor";
import type { GarageSession } from "./garage-session";
import { leaveOnFoot, returnToGang } from "./garage-exit";
import { EntryRing } from "../home/EntryRing";

export function GarageScene({
  cars,
  capacity,
  session: s,
  owner,
  showExit,
}: {
  cars: Parked[];
  capacity: number;
  session: GarageSession;
  owner: string;
  showExit: boolean;
}) {
  const shutter = useRef<Group>(null);
  useEffect(
    () => () => {
      garageAudio.speed = 0;
    },
    [],
  );
  useFrame(({ camera }, delta) => {
    const dt = Math.min(delta, 0.1);
    const p = s.pose.current;
    const car = cars[s.target];
    // A collection refresh can invalidate the selected bay. Never substitute another vehicle.
    if ((s.phase === "approach" || s.phase === "board") && car?.id !== s.targetId) {
      p.index = -1;
      p.board = 0;
      p.walking = false;
      s.change("walk", "Koleksi berubah. Pilih kendaraan lagi.");
      return;
    }
    const side = halfWidth(capacity) - 0.9;
    s.time += dt;
    // Include both end bays on arrival, then narrow the lens as we approach the row.
    if ("fov" in camera) {
      const wide = capacity === 6 && s.phase === "walk" ? ease((p.z - 1) / 4) : 0;
      const fov = 50 + wide * MathUtils.clamp(118 / camera.aspect - 50, 0, 18);
      if (Math.abs(camera.fov - fov) > 0.02) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
    }
    if (s.phase === "walk" || s.phase === "approach") {
      if (s.phase === "walk") s.walk(cars, capacity, dt);
      else s.approach(car!, dt);
      const sin = Math.sin(s.angle),
        cos = Math.cos(s.angle);
      const x = MathUtils.clamp(p.x + sin * 5.3, -side, side);
      const z = MathUtils.clamp(p.z + cos * 5.3, -9.3, 11.7);
      const back = Math.hypot(x - p.x, z - p.z);
      camera.position.set(x, 3.45 + 0.65 * ease(5 - back), z);
      camera.lookAt(p.x - 1.8 * sin, 1.16, p.z - 1.8 * cos);
      return;
    }
    if (!car) {
      if (s.phase !== "wait") returnToGang();
      return;
    }
    if (s.phase === "board" || s.phase === "wait") {
      const sign = Math.sign(VEHICLE_DEFINITIONS[car.model].seats[0]!.door[0]) || 1;
      camera.position.set(MathUtils.clamp(car.x + sign * 3.5, -side, side), 2.18, ROW_Z + 4.8);
      camera.lookAt(car.x + sign * 0.55, 0.95, ROW_Z);
      if (s.phase === "board") {
        p.board = reducedMotion() ? 1 : Math.min(1, (s.time * 1000) / BOARD_MS);
        if (p.board === 1) void s.depart(car);
      }
      return;
    }
    if (s.phase === "open") {
      if (shutter.current) shutter.current.scale.y = 1 - 0.99 * ease(s.time / 1.35);
      if (s.time >= 1.46) s.change("drive");
    }
    if (s.phase === "drive") {
      const t = Math.min(1, s.time / 4.25);
      const { x, z, yaw, steering } = drivePose(car.x, t);
      const distance = Math.hypot(x - p.carX, z - p.carZ);
      p.distance += distance;
      garageAudio.speed = distance / Math.max(0.001, dt);
      p.carX = x;
      p.carZ = z;
      p.carYaw = yaw;
      p.steering = steering;
      if (t === 1) s.change("fade");
    }
    // Rear three-quarter cut reveals the rolling shutter, then follow through the opening.
    const follow = ease((p.carZ - ROW_Z) / 12);
    const offset = -Math.sign(car.x) * 2.15 * (1 - follow);
    camera.position.set(p.carX + offset, 2.1 + (1 - follow) * 0.78, p.carZ - 6.06);
    camera.lookAt(p.carX * 0.84, 1.1, p.carZ + 1.4);
    if (s.phase === "fade" && s.time >= 0.27) returnToGang();
  }, -2);
  return (
    <>
      <color attach="background" args={["#f5dcaf"]} />
      <WorkshopShell capacity={capacity} shutter={shutter} owner={owner} />
      {showExit && (
        <Suspense fallback={null}>
          <EntryRing
            position={EXIT_RING}
            label="Keluar garasi"
            labelMinCameraDistance={3}
            localPlayer={s.pose}
            canEnter={() => s.phase === "walk"}
            onEnter={leaveOnFoot}
          />
        </Suspense>
      )}
      <GarageCast cars={cars} pose={s.pose} />
    </>
  );
}
