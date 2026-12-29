import * as T from "three";
import { VEHICLE_DEFINITIONS } from "../vehicles/definitions.ts";
import type { RidePose, RideVehicle } from "../vehicles/model";
import { getWheelSizes } from "../vehicles/tuning.ts";
import { canExploreBromo, elevation, onSand, terrain } from "./model.ts";
import { bump } from "./track.ts";

type Car = Pick<RideVehicle, "model" | "personal" | "id" | "tuning">;
export const TRACK_LIFETIME = 24;

// Fine stones move the suspension, but the tread prints into the sand beneath them.
const floor = (x: number, z: number) => terrain(x, z) + bump(x, z) + 0.065;
export function touchingSand(p: RidePose) {
  return onSand(p.x, p.z) && Math.abs(p.y - elevation(p.x, p.z)) < 0.015;
}

function wheelContacts(car: Car) {
  const widths = getWheelSizes(car.tuning);
  return VEHICLE_DEFINITIONS[car.model].wheels.map(([side, , axle]) => ({
    side,
    axle,
    width:
      car.model === "sport-bike"
        ? axle > 0
          ? 0.09
          : 0.13
        : car.model === "bromo-jeep"
          ? 0.327
          : 0.463 * (1 + widths[axle > 0 ? "front" : "rear"].width / 100),
    left: new T.Vector3(),
    right: new T.Vector3(),
    along: axle,
    sandy: false,
  }));
}

type Stroke = {
  x: number;
  z: number;
  yaw: number;
  frame: number;
  wheels: ReturnType<typeof wheelContacts>;
};

/** All contact patches in one bounded ribbon buffer. Each quad owns both ends, so
 * wrapping, changing vehicles and skipping air time can never join unrelated ruts. */
export function createTireTracks(capacity = 2048) {
  const geometry = new T.BufferGeometry();
  const position = new T.BufferAttribute(new Float32Array(capacity * 12), 3).setUsage(
    T.DynamicDrawUsage,
  );
  const imprint = new T.BufferAttribute(new Float32Array(capacity * 16), 4).setUsage(
    T.DynamicDrawUsage,
  );
  geometry.setAttribute("position", position);
  geometry.setAttribute("imprint", imprint);
  const indices = new Uint16Array(capacity * 6);
  for (let i = 0; i < capacity; i++) {
    const n = i * 4;
    indices.set([n, n + 1, n + 2, n + 2, n + 1, n + 3], 6 * i);
  }
  geometry.setIndex(new T.BufferAttribute(indices, 1));
  geometry.setDrawRange(0, 0);
  const strokes = new Map<string, Stroke>();
  let cursor = 0,
    written = 0,
    lastTime = -Infinity,
    frame = 0;

  function row(stroke: Stroke, x: number, z: number, yaw: number, step: number, time: number) {
    const s = Math.sin(yaw),
      c = Math.cos(yaw);
    for (const wheel of stroke.wheels) {
      const { side, axle, width, left, right, along } = wheel;
      const u = x + side * c + axle * s,
        v = z - side * s + axle * c;
      // Sample across both edges to follow crossfalls, including alternating humps.
      const dx = width * 0.78 * c,
        dz = width * 0.78 * s;
      const sandy = onSand(u, v);
      const draw = step !== 0 && sandy && wheel.sandy;
      const n = (cursor % capacity) * 4;
      if (draw) {
        position.setXYZ(n, left.x, left.y, left.z);
        position.setXYZ(n + 1, right.x, right.y, right.z);
      }
      wheel.sandy = sandy;
      wheel.along += step;
      if (!sandy) continue;
      left.set(u - dx, floor(u - dx, v + dz), v + dz);
      right.set(u + dx, floor(u + dx, v - dz), v - dz);
      if (!draw) continue;
      position.setXYZ(n + 2, left.x, left.y, left.z);
      position.setXYZ(n + 3, right.x, right.y, right.z);
      // Align both patterns in straight travel. The trailing axle deepens the rut.
      const pressure = axle * step > 0 ? 0.48 : 1;
      imprint.setXYZW(n, -1.56, along, time, pressure);
      imprint.setXYZW(n + 1, 1.56, along, time, pressure);
      imprint.setXYZW(n + 2, -1.56, wheel.along, time, pressure);
      imprint.setXYZW(n + 3, 1.56, wheel.along, time, pressure);
      cursor++;
      lastTime = time;
    }
  }

  function follow(car: Car, p: RidePose, time: number) {
    if (!canExploreBromo(car) || Math.abs(p.speed) < 0.04 || !touchingSand(p)) {
      strokes.delete(car.id);
      return;
    }
    let prev = strokes.get(car.id);
    if (!prev) {
      prev = { x: p.x, z: p.z, yaw: p.yaw, frame, wheels: wheelContacts(car) };
      strokes.set(car.id, prev);
      row(prev, p.x, p.z, p.yaw, 0, time);
      return;
    }
    prev.frame = frame;
    const dx = p.x - prev.x,
      dz = p.z - prev.z,
      distance = Math.hypot(dx, dz);
    if (distance < 0.24) return;
    const turn = Math.atan2(Math.sin(p.yaw - prev.yaw), Math.cos(p.yaw - prev.yaw));
    // A full-speed Raptor advances at most 2.56 m per local physics step.
    if (distance > 3.5 || Math.abs(turn) > 0.6) {
      row(prev, p.x, p.z, p.yaw, 0, time);
    } else {
      const count = Math.ceil(distance / 0.65);
      const step = (Math.sign(p.speed) * distance) / count;
      for (let i = 1; i <= count; i++) {
        const t = i / count;
        row(prev, prev.x + dx * t, prev.z + dz * t, prev.yaw + turn * t, step, time);
      }
    }
    prev.x = p.x;
    prev.z = p.z;
    prev.yaw = p.yaw;
  }

  function finish(time: number) {
    for (const [id, stroke] of strokes) if (stroke.frame !== frame) strokes.delete(id);
    frame++;
    if (time - lastTime >= TRACK_LIFETIME) cursor = written = 0;
    // Send only the newly imprinted sections. Fading happens on the GPU even at a stop.
    if (cursor > written) {
      for (const attr of [position, imprint]) {
        const stride = attr.itemSize * 4;
        const start = written % capacity;
        const count = Math.min(cursor - written, capacity);
        attr.addUpdateRange(start * stride, Math.min(count, capacity - start) * stride);
        if (start + count > capacity) attr.addUpdateRange(0, (start + count - capacity) * stride);
        attr.needsUpdate = true;
      }
      written = cursor;
    }
    geometry.setDrawRange(0, Math.min(cursor, capacity) * 6);
  }
  return { geometry, follow, finish };
}
