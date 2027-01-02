import test from "node:test";
import assert from "node:assert/strict";
import {
  contactMotion,
  crashExchange,
  crashSpin,
  pushRide,
  crashTimeScale,
  dentAt,
  damageStage,
  impactPower,
  protectedPower,
  scrapePower,
  HARD_IMPACT,
} from "../src/game/vehicles/collision.ts";
import {
  recordDent,
  recordImpact,
  repairVehicle,
  syncDamage,
  useDents,
} from "../src/game/vehicles/damage.ts";
import { validTrafficSnapshot, VEHICLE_IDS } from "../src/game/traffic/traffic-protocol.ts";
import { CITY_ROUTES } from "../src/game/traffic/city-routes.ts";
import { crumple, panelCompression } from "../src/game/vehicles/crumple.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";
import { BoxGeometry, Group, InstancedMesh, Mesh, MeshStandardMaterial, Texture } from "three";

test("relative speed distinguishes following traffic from a head-on crash at the same speed", () => {
  const drive = { yaw: 0, speed: 16 };
  const normal = { x: 0, z: -1 };
  const vehicle = { dx: 0, dz: 1, speed: 14 };
  assert.equal(contactMotion(drive, normal, vehicle).closing, 2);
  assert.equal(contactMotion(drive, normal, { ...vehicle, dz: -1 }).closing, 30);
  assert.equal(contactMotion({ yaw: 0, speed: -3 }, { x: 0, z: 1 }).closing, 3);
});

test("paint, dents and crumpling follow relative impact speed and do not stack", () => {
  const hit = (kmh) => impactPower(kmh / 3.6);
  assert.equal(hit(17.99), 0);
  for (const speed of [18, 30, 49.99]) {
    assert.equal(damageStage(hit(speed)), "lecet");
    assert.equal(panelCompression(hit(speed)), 0);
  }
  for (const speed of [50, 70, 89.99]) {
    assert.equal(damageStage(hit(speed)), "penyok");
    assert(panelCompression(hit(speed)) > 0 && panelCompression(hit(speed)) < 0.2);
  }
  assert.equal(damageStage(hit(90)), "remuk");
  assert(hit(130) > hit(90));
  assert.equal(hit(340), 1);
  const id = "ride-repeat";
  for (let i = 1; i <= 50; i++) recordDent({ id, at: i, x: 0, z: 1, power: hit(35) });
  assert.equal(useDents.getState()[id].power, hit(35));
  repairVehicle(id);
  const slide = contactMotion({ yaw: 0.31, speed: 90 }, { x: -1, z: 0 });
  assert(slide.closing > HARD_IMPACT && slide.scrape);
});

test("paint film absorbs light contact and reduces deep scratches without softening dents", () => {
  const hit = (kmh) => impactPower(kmh / 3.6);
  for (const speed of [0, 17.9, 18, 29, 34]) assert.equal(protectedPower(hit(speed)), 0);
  for (const speed of [34.01, 40, 49.99]) {
    const power = hit(speed);
    assert.equal(protectedPower(power), power - 0.06);
    assert.equal(damageStage(protectedPower(power)), "lecet");
    assert.equal(panelCompression(protectedPower(power)), 0);
  }
  for (const speed of [50, 75, 90, 230]) assert.equal(protectedPower(hit(speed)), hit(speed));
  assert.equal(protectedPower(scrapePower(0)), 0);
  assert.equal(scrapePower(12), impactPower(12));
  assert.equal(damageStage(scrapePower(28)), "lecet");
});

test("armor is per car and applies only once to new live impacts, never to saved marks", () => {
  const raw = { id: "ride-coated", x: 1, z: 0.4, power: 0.17, at: 1000 };
  const coated = { id: "coated", armor: true };
  const plain = { id: "plain" };
  const rides = [plain, coated];
  assert.equal(recordImpact({ ...raw, power: 0.1 }, rides), false);
  assert.equal(useDents.getState()[raw.id], undefined);
  assert.equal(recordImpact(raw, rides), true);
  assert.equal(raw.power, 0.17, "raw force is preserved for server validation and peers");
  assert.equal(useDents.getState()[raw.id].power, raw.power - 0.06);
  assert.equal(recordImpact({ ...raw, id: "ride-plain" }, rides), true);
  assert.equal(useDents.getState()["ride-plain"].power, raw.power);
  assert.equal(recordImpact({ ...raw, at: 1100, power: 0.15 }, rides), false);
  const saved = { ...raw, at: 1250, power: 0.15 };
  syncDamage([{ ...coated, damage: saved }]);
  assert.equal(useDents.getState()[raw.id].power, saved.power);
  assert.equal(recordImpact({ ...raw, at: 1300, power: 0.19 }, rides), false);
  assert.equal(recordImpact({ ...raw, at: 1350, power: 0.21 }, rides), true);
  assert.equal(useDents.getState()[raw.id].power, 0.21);
  const fixed = { ...coated, repairedAt: 1400 };
  syncDamage([fixed]);
  assert.equal(recordImpact({ ...raw, at: 1350 }, [fixed]), false);
  assert.equal(useDents.getState()[raw.id], undefined);
  repairVehicle("ride-plain");
});

test("the local recoil and spark clock ramps from slow motion to real time", () => {
  assert.equal(crashTimeScale(-1), 1);
  assert.equal(crashTimeScale(0.15), 0.3);
  assert.ok(crashTimeScale(0.4) < 1 && crashTimeScale(0.4) > 0.3);
  assert.equal(crashTimeScale(0.55), 1);
  assert.equal(crashTimeScale(Infinity), 1);
});

const point = { x: 0, z: 2 };
const a = dentAt("ride-a", { x: 0, z: 0 }, 0, [1, 1, 2], point, HARD_IMPACT, 100);
const b = dentAt("ride-b", { x: 1, z: 2 }, 0, [1, 1, 2], point, HARD_IMPACT, 100);
test("a front-to-side crash damages the correct panels and repair is per spawn", () => {
  assert.deepEqual([a.x, a.z, b.x, b.z], [0, 1, -1, 0]);
  recordDent(a);
  recordDent(b);
  recordDent({ ...a, at: 99, z: -1 });
  recordDent({ ...a, at: 101, power: 0.25 });
  assert.equal(useDents.getState()[a.id], a);
  repairVehicle(a.id);
  assert.deepEqual(useDents.getState(), { [b.id]: b });
  repairVehicle(b.id);
});

test("damaged and untouched cars can share body geometry, instancing and materials", () => {
  const shell = new Group(),
    geometry = new BoxGeometry(),
    paint = new MeshStandardMaterial();
  const body = new Mesh(geometry, paint),
    door = new InstancedMesh(geometry, paint, 2);
  const healthy = new Mesh(geometry, paint);
  shell.add(body, door);
  const restore = crumple(shell, VEHICLE_DEFINITIONS.sedan, a);
  assert.notEqual(body.material, paint);
  assert.equal(body.material, door.material);
  assert.equal(healthy.material, paint);
  assert.equal(body.geometry, healthy.geometry);
  // Garage previews can clone the damaged paint before StyledBatch's first draw.
  const reflection = new Texture();
  paint.onBeforeRender = () => {
    paint.envMap = reflection;
  };
  paint.emissiveIntensity = 1.7;
  body.material.onBeforeRender();
  assert.equal(body.material.envMap, reflection);
  assert.equal(body.material.emissiveIntensity, paint.emissiveIntensity);
  restore();
  assert.equal(body.material, paint);
  assert.equal(door.material, paint);
  reflection.dispose();
});

test("online traffic accepts nearby circuits and both dents, rejects wrong routes, duplicates and invalid damage", () => {
  const snap = {
    host: "host",
    epoch: "one",
    seq: 1,
    at: 100,
    truck: "away",
    dents: [a, b],
    vehicles: VEHICLE_IDS.map((id) => ({
      id,
      distance: 0,
      speed: 0,
      active: true,
      routeId: "eastbound",
      state: "WAITING",
    })),
  };
  const route = CITY_ROUTES[0];
  const remote = { ...snap.vehicles[0], id: route.cars[0].id, routeId: route.lane.id };
  snap.vehicles.push(remote);
  assert.ok(validTrafficSnapshot(snap));
  const bus = { id: "transcung-2", time: 30000, pace: 1.1 };
  assert.ok(validTrafficSnapshot({ ...snap, buses: [bus] }));
  assert.ok(!validTrafficSnapshot({ ...snap, buses: [bus, bus] }));
  assert.ok(!validTrafficSnapshot({ ...snap, buses: [{ ...bus, pace: 2 }] }));
  assert.ok(!validTrafficSnapshot({ ...snap, buses: [{ ...bus, id: "other" }] }));
  assert.ok(
    !validTrafficSnapshot({
      ...snap,
      vehicles: snap.vehicles.map((v) => ({ ...v, rare: "unknown" })),
    }),
  );
  assert.ok(!validTrafficSnapshot({ ...snap, dents: [{ ...a, x: 2 }] }));
  assert.ok(!validTrafficSnapshot({ ...snap, dents: [{ ...b, at: NaN }] }));
  assert.ok(!validTrafficSnapshot({ ...snap, vehicles: [...snap.vehicles, remote] }));
  assert.ok(!validTrafficSnapshot({ ...snap, vehicles: snap.vehicles.slice(1) }));
  const pursuit = {
    x: 20,
    y: 0,
    z: -340,
    yaw: 0,
    vehicle: "car",
    driver: "driver",
    stoppedAt: 0,
    lostAt: 0,
  };
  remote.speed = 25;
  assert.ok(!validTrafficSnapshot(snap));
  remote.pursuit = pursuit;
  assert.ok(validTrafficSnapshot(snap));
  const ordinary = { ...remote, id: route.cars[1].id };
  assert.ok(!validTrafficSnapshot({ ...snap, vehicles: [...snap.vehicles, ordinary] }));
  remote.pursuit = { ...pursuit, x: NaN };
  assert.ok(!validTrafficSnapshot(snap));
  delete remote.pursuit;
  remote.speed = 0;
  remote.routeId = "eastbound";
  assert.ok(!validTrafficSnapshot(snap));
});

test("only a confirmed repair clears a personal dent, including after a different spawn", async () => {
  const { pendingImpact, queueImpact, syncDamage } = await import("../src/game/vehicles/damage.ts");
  const car = { id: "owned", mine: true };
  const dent = { ...a, id: "ride-owned", at: 1000 };
  recordDent(dent);
  queueImpact(dent);
  syncDamage([car]);
  assert.equal(pendingImpact([car]), dent);
  assert.equal(useDents.getState()[dent.id], dent);
  syncDamage([{ ...car, damage: dent }]);
  assert.equal(pendingImpact([car]), undefined);
  repairVehicle(dent.id);
  const parked = { id: "new", damage: { ...dent, id: "ride-new" } };
  syncDamage([parked]);
  assert.deepEqual(useDents.getState()["ride-new"], parked.damage);
  syncDamage([{ id: "new", repairedAt: 1001 }]);
  assert.equal(useDents.getState()["ride-new"], undefined);
});

test("a struck car takes its share of the blow and heavier cars move less", () => {
  const half = [0.9, 0.7, 2.2];
  const normal = { x: 0, z: -1 }; // Out of the struck car, towards the one behind it.
  const rear = crashExchange(10, normal, half, half);
  const a = { x: 0, y: 0, z: 0, yaw: 0, speed: 20 },
    b = { ...a, speed: 10 };
  assert.ok(Math.hypot(...Object.values(pushRide(a, rear.self, 70))) < 1e-9);
  pushRide(b, rear.struck, 70);
  assert.ok(Math.abs(a.speed - 14) < 1e-9 && Math.abs(b.speed - 16) < 1e-9);
  const bike = crashExchange(10, normal, [0.4, 0.6, 1], half);
  assert.ok(bike.struck.z < 3 && -bike.self.z > 9);
  // A side hit slides the car without changing its speedometer.
  const side = { ...b, yaw: Math.PI / 2, speed: 5 };
  const slide = pushRide(side, { x: 0, z: 6 }, 70);
  assert.ok(Math.abs(side.speed - 5) < 1e-9 && Math.abs(slide.z - 6) < 1e-9);
  // The server rejects anything below -4 m/s or above the model's limit.
  assert.equal((pushRide(b, { x: 0, z: -90 }, 70), b.speed), -4);
  assert.equal((pushRide(b, { x: 0, z: 900 }, 70), b.speed), 70);
});

test("only an off-centre hit spins a car, towards the side that was pushed", () => {
  const half = [0.9, 0.7, 2.2],
    me = { x: 0, z: 0, yaw: 0 };
  // Square from behind, then on the left and the right corner of the tail.
  assert.ok(Math.abs(crashSpin(me, { x: 0, z: 8 }, { x: 0, z: -4.4 }, half)) < 1e-9);
  const left = crashSpin(me, { x: 0, z: 8 }, { x: 1.2, z: -4.4 }, half);
  const right = crashSpin(me, { x: 0, z: 8 }, { x: -1.2, z: -4.4 }, half);
  assert.ok(left < -0.5 && Math.abs(left + right) < 1e-9);
  // A hit on the front wing pushes the nose away. The result does not depend on the heading.
  const nose = crashSpin(me, { x: 6, z: 0 }, { x: -2, z: 3 }, half);
  assert.ok(nose > 0.5);
  const turned = crashSpin({ ...me, yaw: Math.PI / 2 }, { x: 0, z: -6 }, { x: 3, z: 2 }, half);
  assert.ok(Math.abs(turned - nose) < 1e-9);
  assert.equal(crashSpin(me, { x: 99, z: 0 }, { x: -2, z: 3 }, half), 2.4);
});
