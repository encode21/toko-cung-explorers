import { preloadRideAudio } from "../audio/ride-engine";
import { VEHICLE_DEFINITIONS } from "../vehicles/definitions";
import type { ApproachPoint } from "../vehicles/boarding-path";
import { reducedMotion } from "../vehicles/visual";
import { useHud } from "@/state/hud-store";
import {
  ROW_Z,
  initialPose,
  approachCar,
  canWalk,
  nearestDisplay,
  parkingBayAt,
  type Parked,
} from "./garage-floor";
import { GarageOrbit } from "./garage-camera";
import { rollerSound } from "./garage-audio";
import { returnToGang, takeFromGarage } from "./garage-exit";

export type Phase = "walk" | "approach" | "board" | "wait" | "open" | "drive" | "fade";
type RoomStatus = { phase: Phase; near: number; bay: number; error: string };

// Isolated from the networked player. Only phase and proximity changes need a HUD render.
export class GarageSession {
  keys = new Set<string>();
  stick = { x: 0, z: 0 };
  orbit = new GarageOrbit();
  time = 0;
  phase: Phase = "walk";
  near = -1;
  bay = -1;
  target = -1;
  targetId = "";
  path: ApproachPoint[] = [];
  pose = { current: initialPose() };
  constructor(private update: (status: RoomStatus) => void) {}
  stop() {
    this.keys.clear();
    this.stick.x = this.stick.z = 0;
  }
  change(phase: Phase, error = "") {
    this.phase = phase;
    this.time = 0;
    this.update({ phase, near: this.near, bay: this.bay, error });
  }
  focus(cars: Parked[], index: number) {
    const car = cars[index];
    if (!car) return;
    this.stop();
    this.orbit.angle = this.orbit.tilt = 0;
    const p = this.pose.current;
    p.x = car.x;
    p.z = ROW_Z + VEHICLE_DEFINITIONS[car.model].size[2] / 2 + 1.1;
    p.yaw = Math.PI;
    this.near = index;
    this.bay = car.bay;
    this.change("walk");
  }
  board(cars: Parked[], capacity: number) {
    const car = cars[this.near];
    if (this.phase !== "walk" || !car) return;
    if (car.unavailable) return this.change("walk", car.unavailable);
    const p = this.pose.current;
    const path = approachCar(cars, capacity, [p.x, 0, p.z], this.near);
    if (!path) {
      this.change("walk", "Dekati sisi pintu pengemudi.");
      return;
    }
    this.stop();
    this.orbit.tilt = 0;
    this.target = this.near;
    this.targetId = car.id;
    this.path = path;
    preloadRideAudio(car.model);
    this.change("approach");
  }
  async depart(car: Parked) {
    this.change("wait");
    try {
      await takeFromGarage(car);
    } catch (e) {
      const p = this.pose.current;
      p.index = -1;
      p.board = 0;
      this.change("walk", e instanceof Error ? e.message : "Gagal keluar garasi.");
      return;
    }
    if (useHud.getState().sheet !== "home-garage") return;
    if (reducedMotion()) {
      returnToGang();
      return;
    }
    this.change("open");
    rollerSound();
  }
  walk(cars: Parked[], capacity: number, dt: number) {
    const p = this.pose.current;
    const key = (...codes: string[]) => Number(codes.some((code) => this.keys.has(code)));
    this.orbit.angle += (key("KeyQ") - key("KeyE")) * dt * 2;
    const dx = this.stick.x + key("KeyD", "ArrowRight") - key("KeyA", "ArrowLeft");
    const dz = this.stick.z + key("KeyS", "ArrowDown") - key("KeyW", "ArrowUp");
    const step = (dt * 4.5) / Math.max(1, Math.hypot(dx, dz));
    const sin = Math.sin(this.orbit.angle),
      cos = Math.cos(this.orbit.angle);
    const x = p.x + (dx * cos + dz * sin) * step,
      z = p.z + (dz * cos - dx * sin) * step;
    const oldX = p.x,
      oldZ = p.z;
    if (canWalk(cars, capacity, x, p.z)) p.x = x;
    if (canWalk(cars, capacity, p.x, z)) p.z = z;
    p.walking = oldX !== p.x || oldZ !== p.z;
    if (p.walking) p.yaw = Math.atan2(p.x - oldX, p.z - oldZ);
    const near = nearestDisplay(cars, p.x, p.z);
    const bay = cars[near]?.bay ?? parkingBayAt(capacity, p.x, p.z);
    if (near !== this.near || bay !== this.bay) {
      this.near = near;
      this.bay = bay;
      this.change("walk");
    }
  }
  approach(car: Parked, dt: number) {
    const p = this.pose.current;
    const [x, , z] = this.path[0]!;
    const distance = Math.hypot(x - p.x, z - p.z);
    p.walking = true;
    p.yaw = Math.atan2(x - p.x, z - p.z);
    const step = Math.min(1, (dt * 4.5) / Math.max(0.001, distance));
    p.x += (x - p.x) * step;
    p.z += (z - p.z) * step;
    if (step === 1) this.path.shift();
    if (!this.path.length) {
      p.walking = false;
      p.yaw = 0;
      p.index = this.target;
      p.carX = car.x;
      this.change("board");
    }
  }
}
