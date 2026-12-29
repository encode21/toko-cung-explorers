import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import { Euler, Matrix4, Vector3 } from "three";
import { elevation, setHeightData, terrain } from "../src/game/bromo/model.ts";
import { boulderGeometry, rideRocks, rockContact } from "../src/game/bromo/rock-contact.ts";
import { obstacles } from "../src/game/bromo/track.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";

setHeightData(readFileSync(new URL("../public/assets/bromo/height.bin", import.meta.url)).buffer);
const section = obstacles.find((o) => o.kind === "rocks" && o.z < -4500);
const rock = rideRocks.find(
  (r) => r.width > 1.8 && Math.hypot(section.x - r.x, section.z - r.z) < 7,
);
const vertices = boulderGeometry.getAttribute("position");
const stone = new Matrix4()
  .makeRotationY(rock.yaw)
  .scale(new Vector3(rock.width, rock.height, rock.width))
  .setPosition(rock.x, terrain(rock.x, rock.z) + rock.lift, rock.z);
// Include face interiors. A tyre can penetrate the middle without reaching a vertex.
const samples = [];
for (let i = 0; i < vertices.count; i += 3) {
  const [a, b, c] = [0, 1, 2].map((j) => new Vector3().fromBufferAttribute(vertices, i + j));
  samples.push(a, b, c, a.clone().add(b).add(c).divideScalar(3));
}

function pose(r, along, offset, yaw = section.yaw) {
  return {
    x: r.x + along * Math.sin(yaw) - offset * Math.cos(yaw),
    z: r.z + along * Math.cos(yaw) + offset * Math.sin(yaw),
    yaw,
  };
}

test("Trail MX climbs on two inline wheels without introducing a sideways roll", () => {
  const [back, nose] = VEHICLE_DEFINITIONS["sport-bike"].wheels;
  const front = rockContact("sport-bike", pose(rock, -nose[2], 0));
  const rear = rockContact("sport-bike", pose(rock, -back[2], 0));
  assert.ok(front.pitch < -0.04 && rear.pitch > 0.04);
  for (const c of [front, rear]) {
    assert.equal(c.roll, 0);
    assert.equal(c.wheelOffsets.length, 2);
    assert.ok([c.y, ...c.wheelOffsets].every(Number.isFinite));
  }
});

for (const model of ["bromo-jeep", "cung-raptor"]) {
  const { wheels, collision } = VEHICLE_DEFINITIONS[model];
  const side = wheels[3][0];
  test(model + " climbs with the front axle and settles after the rear axle", () => {
    const front = rockContact(model, pose(rock, -wheels[3][2], side));
    const rear = rockContact(model, pose(rock, -wheels[2][2], side));
    assert.ok(front.pitch < -0.04 && rear.pitch > 0.04);
    assert.ok(front.roll > 0.07 && rear.roll > 0.07);
    assert.ok(front.wheelOffsets[3] > front.wheelOffsets[1] + 0.1);
    assert.ok(rear.wheelOffsets[2] > rear.wheelOffsets[0] + 0.1);
    assert.equal(rockContact(model, pose(rock, -6, side)), null);
    assert.equal(rockContact(model, pose(rock, 6, side)), null);
  });

  test(model + " keeps the chassis and tyres above the mesh at crawling and road speeds", () => {
    const point = new Vector3();
    const halfTread = model === "bromo-jeep" ? 0.164 : 0.232;
    const fast = model === "bromo-jeep" ? 23 : 48;
    for (const [offset, yaw, step] of [
      [side, section.yaw, 3 / 60],
      [0, section.yaw, 3 / 60],
      [-side, section.yaw + Math.PI * 0.8, fast / 20],
    ]) {
      let lastY;
      let lift = 0;
      for (let t = -6; t <= 6; t += step) {
        const p = pose(rock, t, offset, yaw);
        const contact = rockContact(model, p);
        const base = elevation(p.x, p.z);
        const { y, pitch, roll, wheelOffsets } = contact ?? {
          y: base,
          pitch: 0,
          roll: 0,
          wheelOffsets: [0, 0, 0, 0],
        };
        if (lastY != null) assert.ok(Math.abs(lastY - y) <= step * 0.7, "smooth vertical motion");
        lastY = y;
        lift = Math.max(lift, y - base);
        const local = new Matrix4()
          .makeRotationFromEuler(new Euler(pitch, yaw, roll, "YXZ"))
          .setPosition(p.x, y, p.z)
          .invert()
          .multiply(stone);
        for (const sample of samples) {
          point.copy(sample).applyMatrix4(local);
          if (Math.abs(point.x) <= collision.half[0] && Math.abs(point.z) <= collision.half[2])
            assert.ok(point.y <= collision.centerY - collision.half[1], "skid plate");
          for (let j = 0; j < wheels.length; j++) {
            const [x, radius, z] = wheels[j];
            if (Math.abs(point.x - x) > halfTread) continue;
            const distance = Math.hypot(point.y - radius - wheelOffsets[j], point.z - z);
            assert.ok(distance >= radius, "tyre " + j);
          }
        }
      }
      assert.ok(lift > 0.15 && lift < 0.45);
    }
  });
}

test("large scattered stones off the marked course also carry the vehicle", () => {
  const r = rideRocks.find((r) => r.lift === 0 && r.width > 1.8 && r.z < -4500);
  const p = pose(r, 0, 0);
  assert.ok(rockContact("bromo-jeep", p).y > terrain(r.x, r.z) + 0.1);
});
