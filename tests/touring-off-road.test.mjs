import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { landAt, offRoadLevel, registerLand } from "../src/game/touring/land.ts";
import { onTour, pointAt, segments, tourRegion } from "../src/game/touring/model.ts";
import { overCityWater, leaveWater } from "../src/game/vehicles/plunge.ts";
import { waterAt } from "../src/game/swimming/model.ts";

const hill = (x, z) => 300 + 6 * Math.sin(x * 0.05) + 4 * Math.cos(z * 0.08);
function tile(cx, cz, height = hill) {
  const geometry = new T.PlaneGeometry(96, 96, 24, 24)
    .rotateX(-Math.PI / 2)
    .translate(cx * 96, 0, cz * 96);
  const p = geometry.getAttribute("position");
  for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
  return { geometry, release: registerLand(cx * 96, cz * 96, p.array) };
}

test("land heights match the terrain triangles that walkers stand on", () => {
  const { geometry, release } = tile(20, 40);
  const mesh = new T.Mesh(geometry, new T.MeshBasicMaterial({ side: T.DoubleSide }));
  const ray = new T.Raycaster();
  for (let i = 0; i < 200; i++) {
    const x = 1920 + 47.9 * Math.sin(i * 2.3),
      z = 3840 + 47.9 * Math.cos(i * 3.7);
    ray.set(new T.Vector3(x, 500, z), new T.Vector3(0, -1, 0));
    assert.ok(Math.abs(ray.intersectObject(mesh)[0].point.y - landAt(x, z)) < 1e-3, `${x},${z}`);
  }
  release();
  assert.equal(landAt(1920, 3840), undefined);
});

test("open land reaches well past the road on every route and eases down from the asphalt", () => {
  for (const s of segments.filter((s) => s.i % 40 === 0 && s.a[2] > 1300))
    for (const side of [-1, 1]) {
      const [x, , z] = pointAt(s, side * 200);
      assert.ok(tourRegion(x, z), `${s.route} ${s.i}`);
    }
  const s = segments.find((s) => s.route === "main" && s.i === 150);
  const at = (d) => pointAt(s, d, 0.5);
  const [cx, , cz] = at(8);
  const { release } = tile(Math.round(cx / 96), Math.round(cz / 96), () => at(0)[1] - 0.3);
  let last;
  for (let d = 7; d < 12; d += 0.1) {
    const [x, , z] = at(d);
    const y = onTour(x, z) ? at(0)[1] : offRoadLevel(x, z);
    if (last !== undefined) assert.ok(Math.abs(y - last) < 0.06, `step at ${d}`);
    last = y;
  }
  release();
});

test("the lake still swallows a vehicle and puts it back on the nearest road", () => {
  const [x, z] = [-1700, 8354];
  assert.ok(waterAt(x, z).depth > 0.5 && overCityWater(x, z));
  const back = leaveWater([], { x, y: 273, z, yaw: 0, speed: 0 }, () => true);
  assert.ok(onTour(back.x, back.z) && !overCityWater(back.x, back.z));
});
