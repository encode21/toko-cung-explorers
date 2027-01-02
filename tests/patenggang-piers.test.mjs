import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { waterAt, swimPhase } from "../src/game/swimming/model.ts";
import {
  LAKE_Y,
  launchAt,
  launchClock,
  nextLaunch,
  LAUNCHES,
  LAUNCH_PERIOD,
  LAUNCH_STOP,
} from "../src/game/touring/patenggang.ts";
import { LAUNCH_SEATS, placeLaunchSeats } from "../src/game/touring/launch.ts";
import RAPIER from "@dimforge/rapier3d-compat";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import {
  pierFloors,
  pierRails,
  pierRows,
  pierX,
  pierY,
  pierLength,
} from "../src/game/touring/piers.ts";
import {
  restAreas,
  tourFootRecovery,
  tourRegion,
  touringAmbience,
  onTour,
} from "../src/game/touring/model.ts";

test("the Blender boards cover the full physics deck from the terrace to the end rail", async () => {
  const bytes = readFileSync(new URL("../public/assets/touring/daerah.glb", import.meta.url));
  const { scene } = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), "");
  const mesh = scene.getObjectByName("GEO-DermagaSitu");
  const pos = mesh.geometry.getAttribute("position");
  const boards = [];
  for (let i = 0; i < pos.count; i++) {
    if (Math.abs(pos.getY(i) * mesh.scale.y + mesh.position.y) > 0.005) continue;
    if (Math.abs(pos.getX(i) * mesh.scale.x) > 1.79)
      boards.push(pos.getZ(i) * mesh.scale.z + mesh.position.z);
  }
  boards.sort((a, b) => a - b);
  assert.ok(boards[0] < 0.02 && boards.at(-1) > pierLength - 0.02);
  for (let i = 1; i < boards.length; i++) assert.ok(boards[i] - boards[i - 1] < 0.5);
  const {
    center: [x, y, z],
  } = restAreas.find((s) => s.id === "lake");
  assert.equal(x + 27, pierX);
  assert.equal(y, pierY);
  assert.ok(Math.abs(z - pierRows[1]) < 0.1);
});

test("all three piers support walkers past 40 m, block the sides and preserve driving limits", async () => {
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: -20, z: 0 });
  for (const { p, half } of [...pierFloors, ...pierRails])
    world.createCollider(RAPIER.ColliderDesc.cuboid(...half).setTranslation(...p));
  world.step();
  const capsule = new RAPIER.Capsule(0.45, 0.38);
  for (const z of pierRows) {
    const cast = (x, dx, dz) =>
      world.castShape(
        { x, y: pierY + 0.85, z },
        { x: 0, y: 0, z: 0, w: 1 },
        { x: dx, y: 0, z: dz },
        capsule,
        0,
        60,
        true,
      )?.time_of_impact;
    assert.ok(Math.abs(cast(pierX - 1, 1, 0) - (pierLength + 1 - 0.51)) < 0.03);
    for (const side of [-1, 1]) assert.ok(Math.abs(cast(pierX + 23, 0, side) - 1.04) < 0.02);
    for (let x = pierX; x < pierX + pierLength - 0.5; x += 0.25) {
      const floor = world.castRay(
        new RAPIER.Ray({ x, y: pierY + 1, z }, { x: 0, y: -1, z: 0 }),
        2,
        true,
      );
      assert.ok(Math.abs(floor.timeOfImpact - 1) < 0.001);
      assert.equal(tourFootRecovery(x, pierY + 0.83, z), undefined);
      assert.ok(tourRegion(x, z));
      assert.equal(touringAmbience(x, z), "highlands");
      assert.ok(!onTour(x + 0.1, z));
    }
  }
  world.free();
  assert.equal(tourFootRecovery(-1976, 276.4, 8379), undefined);
  assert.deepEqual(tourFootRecovery(-1955, 260, 8354), [-1998, 276, 8354]);
  assert.equal(tourFootRecovery(-2062, 276.83, 8354), undefined, "the opposite hillside is open");
});

test("leaving any pier enters the lake, without recovering to the bank or swimming on deck", () => {
  for (const z of pierRows) {
    const x = pierX + pierLength - 2;
    const water = waterAt(x, z);
    assert.ok(water && water.surface === LAKE_Y && water.depth >= 1.05);
    assert.equal(swimPhase("dry", water, pierY, 0, true, false), "dry");
    assert.equal(swimPhase("dry", water, LAKE_Y - 1.1, -4, false, false), "swim");
    for (let y = pierY + 0.83; y >= water.floor; y -= 0.1)
      assert.equal(tourFootRecovery(x, y, z), undefined);
    for (let u = x; u <= -1870; u += 2) {
      assert.ok(tourRegion(u, z));
      assert.ok(waterAt(u, z));
      assert.equal(tourFootRecovery(u, LAKE_Y - 0.1, z), undefined);
    }
  }
  const shallows = waterAt(-1961, 8354);
  assert.ok(shallows && shallows.depth < 0.72);
  assert.equal(swimPhase("swim", shallows, shallows.floor, 0, true, false), "dry");
  assert.equal(tourFootRecovery(-1961, shallows.floor + 0.83, 8354), undefined);
  assert.equal(waterAt(pierX - 2, 8354), null);
  assert.equal(waterAt(-1760, 8476), null);
  assert.ok(waterAt(-1540, 8354));
  assert.ok(tourRegion(-1540, 8354));
});

test("both launches stop at the middle pier and tour the island in open water", () => {
  assert.equal(256 % LAUNCH_PERIOD, 0, "no jump when the wave clock wraps");
  const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const end = { x: pierX + pierLength, z: pierRows[1] };
  for (let boat = 0; boat < LAUNCHES; boat++) {
    let docked = 0,
      around = 0,
      bearing;
    for (let t = 0; t < 256; t += 0.5) {
      const pose = launchAt(t, boat);
      const next = launchAt((t + 0.5) % 256, boat);
      assert.ok(gap(pose, next) < 5, "slower than the server's 14 m/s limit");
      for (const reach of [-4.6, 0, 4.6]) {
        const x = pose.x + reach * Math.sin(pose.yaw),
          z = pose.z + reach * Math.cos(pose.yaw);
        assert.ok(waterAt(x, z)?.depth > 1, `afloat at ${t}`);
        for (const row of pierRows)
          assert.ok(x > end.x + 1.2 || Math.abs(z - row) > 3, "clear of the piers");
      }
      assert.equal(tourFootRecovery(pose.x, LAKE_Y + 1.6, pose.z), undefined);
      const angle = Math.atan2(pose.x + 1769, pose.z - 8479);
      if (bearing !== undefined)
        around += Math.atan2(Math.sin(angle - bearing), Math.cos(angle - bearing));
      bearing = angle;
      if (!pose.docked) continue;
      docked += 0.5;
      placeLaunchSeats(t, t);
      const seats = LAUNCH_SEATS.filter((seat) => seat.benchId === `launch-${boat}`);
      assert.ok(
        seats.some((s) => gap(end, { x: s.position[0], z: s.position[2] }) < s.radius),
        "within reach of the pier end",
      );
    }
    assert.ok(Math.abs(docked - 2 * LAUNCH_STOP) <= 1.5);
    assert.ok(Math.abs(Math.abs(around) - 4 * Math.PI) < 0.2, "once around the island per tour");
  }
});

test("the countdown on board ends when the launch casts off, and again when it is back", () => {
  for (let boat = 0; boat < LAUNCHES; boat++)
    for (let t = 0; t < 256; t += 3.3) {
      const { docked, left } = launchClock(t, boat);
      assert.ok(left > 0 && docked === launchAt(t, boat).docked);
      assert.equal(launchAt((t + left - 0.05) % 256, boat).docked, docked);
      assert.equal(launchAt((t + left + 0.05) % 256, boat).docked, !docked);
      assert.ok(nextLaunch(t) <= (docked ? left : left + LAUNCH_STOP));
    }
});
