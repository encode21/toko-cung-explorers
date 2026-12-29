import { test } from "node:test";
import assert from "node:assert/strict";
import { DoubleSide, Mesh, MeshBasicMaterial, PerspectiveCamera, Raycaster, Vector3 } from "three";
import {
  racketCamera,
  SITES,
  ALL_SITES,
  siteAt,
  atGate,
  HABITATS,
  venueWalkTarget,
} from "../src/game/venues/layout.ts";
import { ENTRY_RING_RADIUS } from "../src/game/home/model.ts";
import { gates, returnPoint, arenaGate } from "../src/game/arena/gates.ts";
import { servicePose } from "../src/game/vehicles/workshop.ts";
import { BUILDING_LOTS } from "../src/game/world/outdoor-layout.ts";
import { MONAS, inMonasMuseum, WORKSHOPS } from "../src/game/world/expansion-plan.ts";
import { animalRig } from "../src/game/venues/animals.ts";

test("both workshop doors face the parking bay and the car reverses to the same pose", () => {
  for (const bay of WORKSHOPS) {
    const lot = BUILDING_LOTS.find((l) => l.id === bay.lotId);
    assert.equal(lot.kind, "workshop");
    const parked = { x: bay.position[0], z: bay.position[2], yaw: -0.63, y: 0 };
    const service = { lot, parked, start: 0, duration: 2050, phase: "enter" };
    assert.deepEqual(servicePose(service, 0), parked);
    const heading = servicePose(service, 800);
    const atDoor = servicePose(service, 1300);
    const inside = servicePose({ ...service, phase: "quote" }, 10000);
    assert.ok(Math.hypot(heading.x - parked.x, heading.z - parked.z) < 0.6);
    assert.ok(Math.hypot(inside.x - lot.x, inside.z - lot.z) < 0.01);
    assert.ok(Math.abs(Math.cos(heading.yaw - lot.rotation) + 1) < 0.001);
    const exit = { ...service, phase: "exit" };
    assert.deepEqual(servicePose(exit, 750), atDoor);
    assert.deepEqual(servicePose(exit, 2050), parked);
  }
});

test("Monas shelters the full gallery, excluding the entrance, grounds and viewing platforms", () => {
  for (const [x, z] of [
    [0, 6.5],
    [0, 0],
    [-9.5, -9],
    [9, 7.5],
  ]) {
    for (const y of [4.83, 6.2]) assert.ok(inMonasMuseum([MONAS.x + x, y, MONAS.z + z]));
    for (const y of [0.83, 17.83, 115.83]) assert.ok(!inMonasMuseum([MONAS.x + x, y, MONAS.z + z]));
  }
  assert.ok(!inMonasMuseum([MONAS.x, 4.83, MONAS.z + 34.5]));
});

test("basketball and padel are sheltered, the other sports stay outdoors", () => {
  const basket = SITES.find((s) => s.key === "basketball");
  assert.equal(basket.label, "Hall Basket GBK");
  assert.deepEqual(basket.fields, [{ x: 0, z: 0 }]);
  for (const site of SITES) assert.equal(site.indoor, ["padel", "basketball"].includes(site.sport));
});

test("nine gates, separate interiors, walkable returns and room for every court", () => {
  assert.equal(new Set(SITES.map((v) => v.key)).size, 9);
  assert.deepEqual(
    SITES.map((v) => v.courts),
    [0, 9, 6, 3, 2, 2, 1, 1, 1],
  );
  for (const site of SITES) {
    assert.equal(
      site.price,
      site.sport === "zoo" ? 5000 : site.sport === "football" ? 150000 : 100000,
    );
    assert.equal(siteAt(site.spawn[0], site.spawn[2]), site);
    assert.equal(siteAt(site.returnPoint[0], site.returnPoint[2]), undefined);
    assert.ok(atGate(site, site.returnPoint));
    assert.ok(!atGate(site, site.spawn));
    const w = site.sport === "football" ? 16 : site.sport === "basketball" ? 7.5 : 5.49;
    const d =
      site.sport === "football"
        ? 25
        : site.sport === "basketball"
          ? 14
          : site.sport === "tennis"
            ? 11.9
            : 10;
    for (const f of site.fields) {
      assert.ok(Math.abs(f.x) + w < site.width / 2 && Math.abs(f.z) + d < site.depth / 2);
      for (const g of site.fields)
        if (g !== f) assert.ok(Math.abs(f.x - g.x) > 2 * w || Math.abs(f.z - g.z) > 2 * d);
    }
  }
});
test("six animated Ragunan habitats work in both detail settings and pause without sliding", () => {
  assert.equal(HABITATS.length, 6);
  for (const low of [true, false])
    for (const [i, h] of HABITATS.entries()) {
      const rig = animalRig(i, low);
      try {
        const pose = (t) => {
          rig.animate(t);
          rig.root.updateMatrixWorld(true);
          rig.root.traverse((o) =>
            assert.ok(o.matrixWorld.elements.every(Number.isFinite), h.name),
          );
          return rig.root.position.toArray();
        };
        assert.notDeepEqual(pose(0), pose(4), h.name);
        if (i !== 0 && i !== 3) assert.deepEqual(pose(13), pose(15), h.name);
      } finally {
        rig.dispose();
      }
    }
});

test("both PvP cameras clear the back posts and frame the full playable area", () => {
  for (const site of SITES.filter((s) => ["padel", "tennis"].includes(s.sport))) {
    const tennis = site.sport === "tennis";
    for (const side of [-1, 1]) {
      const view = racketCamera(site.sport, side);
      for (const field of site.fields)
        assert(Math.abs(field.z + view.z) < site.depth / 2 - 1, site.key);
      const camera = new PerspectiveCamera(58, 4 / 3, 0.1, 100);
      camera.position.set(0, view.height, view.z);
      camera.lookAt(0, 0, view.focusZ);
      camera.updateMatrixWorld();
      for (const z of [-1, 1]) {
        for (const y of [0, 1.9]) {
          const point = new Vector3(tennis ? 6.99 : 4.68, y, z * (tennis ? 13.9 : 9.65)).project(
            camera,
          );
          assert(Math.abs(point.x) < 1 && point.y > -1 && point.y < 0.66, site.key);
        }
      }
    }
  }
});

test("venue walks go beyond the ring towards the door and remain in admission range", () => {
  for (const site of [...ALL_SITES, ...gates]) {
    const [x, y, z] = venueWalkTarget(site);
    const [gx, gy, gz] = site.position;
    assert.equal(y, gy);
    assert.ok(atGate(site, [x, y + 0.83, z]), site.key);
    assert.ok(Math.hypot(x - gx, z - gz) > ENTRY_RING_RADIUS + 0.18, site.key);
    if (site.key === "sword") {
      assert.ok(x < gx);
      assert.equal(z, gz);
      continue;
    }
    if (!site.marker) {
      assert.equal(x, gx);
      assert.equal(Math.sign(z - gz), site.key === "gun" ? -1 : 1);
      continue;
    }
    const [cx, cz] = site.marker;
    assert.ok(Math.hypot(x - cx, z - cz) < Math.hypot(gx - cx, gz - cz), site.key);
    const [w, d] = site.size;
    assert.ok(Math.abs(x - cx) > w / 2 + 0.4 || Math.abs(z - cz) > d / 2 + 0.4, site.key);
  }
});

test("arena exits land on their own unlocked gate, including Bromo elevation", () => {
  const exits = { gun: [298, 0.83, -46], sword: [-5465, 647.83, -6575] };
  for (const gate of gates) {
    const p = returnPoint(gate);
    assert.equal(arenaGate(gate.key), gate);
    assert.deepEqual(p, exits[gate.key]);
    assert.ok(atGate(gate, p));
    assert.ok(!atGate(gate, [p[0], p[1] + 3, p[2]]));
    assert.ok(!atGate(gate, [p[0] + 4, p[1], p[2]]));
    assert.ok(!siteAt(p[0], p[2]));
  }
  assert.equal(arenaGate("gbk"), undefined);
});

test("Gua Kaldera opens onto level ground at the eastern foot of Batok", async () => {
  const { readFileSync } = await import("node:fs");
  const { setHeightData, elevation, landmarks, hazardousGround, solids } =
    await import("../src/game/bromo/model.ts");
  setHeightData(readFileSync(new URL("../public/assets/bromo/height.bin", import.meta.url)).buffer);
  const {
    label,
    position: [x, y, z],
  } = gates[1];
  assert.deepEqual(
    landmarks.find(([name]) => name === label),
    [label, x, z],
  );
  for (const dx of [-4, 0, 4]) {
    for (const dz of [-2, 0, 2]) assert.equal(elevation(x + dx, z + dz), y);
  }
  for (let i = 0; i <= 40; i++) {
    assert.ok(!hazardousGround(x + i, z, true));
    assert.ok(!solids.some(([a, b, w, d]) => Math.abs(x + i - a) < w && Math.abs(z - b) < d));
  }
  for (const side of [-1, 1]) {
    assert.ok(elevation(x - 15, z + side * 15) > elevation(x - 15, z) + 14);
  }
  assert.ok(elevation(x - 40, z) > y + 12);
  assert.ok(elevation(x + 40, z) < y);
});

test("the passage is open across the entry ring with a rock ceiling overhead", async () => {
  const { calderaMouth } = await import("../src/game/arena/caldera-mouth.ts");
  const { readFileSync } = await import("node:fs");
  const { setHeightData } = await import("../src/game/bromo/model.ts");
  setHeightData(readFileSync(new URL("../public/assets/bromo/height.bin", import.meta.url)).buffer);
  const wall = new Mesh(calderaMouth(), new MeshBasicMaterial({ side: DoubleSide }));
  for (const x of [-2, 0, 2]) {
    for (const h of [0.15, 1, 1.8]) {
      const walk = new Raycaster(new Vector3(x, h, 20), new Vector3(0, 0, -1));
      assert.ok(walk.intersectObject(wall)[0].distance > 24);
    }
    const up = new Raycaster(new Vector3(x, 0, 0), new Vector3(0, 1, 0));
    assert.ok(up.intersectObject(wall)[0].distance > 4);
  }
});
