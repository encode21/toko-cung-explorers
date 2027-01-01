import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import * as T from "three";
import { createExplorerRig, EXPLORER_SCALE } from "../src/game/avatar/explorer-rig.ts";
import { createAvatarSource } from "../src/game/avatar/avatar-source.ts";
import { createSwimClips } from "../src/game/avatar/swim-clips.ts";
import { GANG_SHORE, LAND_HALF } from "../src/game/gang/beach.ts";
import {
  floatHull,
  gridStep,
  lakeScale,
  waterGrid,
  waveContacts,
  waveHeight,
  waveSeconds,
} from "../src/game/swimming/wave-contact.ts";
import { MOUNTAIN_COAST, YACHT_DOCKS } from "../src/game/mountain/model.ts";
import {
  WATER_BODIES,
  coastDistance,
  surfDistance,
  waterFloorY,
  beachApproach,
  BEACH,
  BEACH_BOUNDS,
  CITY_BEACH_BOUNDS,
  BEACH_DESTINATION,
  CITY_LAND,
  CITY_WATERLINE,
  beachTerrain,
  beachFloorY,
  waterAt,
  shouldSwim,
  surfSink,
  swimVerticalVelocity,
  setGangCoast,
} from "../src/game/swimming/model.ts";
import {
  emitSplash,
  emitSurfaceSplash,
  takeSplashes,
  clearSplashes,
} from "../src/game/swimming/splash-pool.ts";
test("water depth and hysteresis distinguish land, shallows, deep water, and a raised pier", () => {
  assert.equal(waterAt(0, 0), null);
  assert.equal(waterAt(42, -45), null, "Removed fishing pond is dry land");
  assert.equal(
    shouldSwim(waterAt(-564, -71), -2.4, false),
    true,
    "Fishing pier faces the open sea",
  );
  assert.equal(shouldSwim(waterAt(-564, -66), 0.2, false), false, "dock remains dry");
  assert.equal(shouldSwim(waterAt(52.8, -45), -0.1, true), false, "shallows allow exiting");
  const deep = waterAt(-565, -42);
  const s = deep.surface;
  assert.equal(shouldSwim(deep, s - 1.22, false), true);
  assert.equal(shouldSwim(deep, 0.2, true), false, "dry feet on a pier override water below");
  assert.equal(shouldSwim({ ...deep, depth: 0.9 }, s - 0.92, false), false);
  assert.equal(shouldSwim({ ...deep, depth: 0.9 }, s - 0.92, true), true);
  assert.equal(shouldSwim({ ...deep, depth: 0.6 }, s - 0.52, true), false);
  for (const dt of [1 / 30, 1 / 60]) {
    let y = -1.2;
    let vy = 0;
    for (let i = 0; i < 5 / dt; i++) {
      vy = swimVerticalVelocity(y, BEACH.surface, vy, dt);
      y += vy * dt;
    }
    assert(Math.abs(y - (BEACH.surface - 0.1)) < 0.001, "buoyancy converges without sinking");
  }
});
// The headland is entirely inside this tile. Only the straight western coast reaches its edges.
function coastEdgeY(x) {
  const offshore = -540 - x;
  return -0.04 - (BEACH.depth + 0.04) * Math.min(1, Math.max(0, offshore / 12));
}
test("open coast seabed has dry inland edges and remains deep toward the ocean", () => {
  const { vertices, indices } = beachTerrain();
  assert(vertices.every(Number.isFinite));
  assert(indices.every((i) => i < vertices.length / 3));
  for (let i = 0; i < vertices.length; i += 3) {
    const [x, y, z] = vertices.slice(i, i + 3);
    assert(
      x >= BEACH_BOUNDS.minX &&
        x <= BEACH_BOUNDS.maxX &&
        z >= BEACH_BOUNDS.minZ &&
        z <= BEACH_BOUNDS.maxZ,
    );
    assert(Math.abs(y - beachFloorY(x, z)) < 0.00001);
    if (
      x === BEACH_BOUNDS.minX ||
      x === BEACH_BOUNDS.maxX ||
      z === BEACH_BOUNDS.minZ ||
      z === BEACH_BOUNDS.maxZ
    )
      assert(
        Math.abs(y - coastEdgeY(x, z)) < 0.00001,
        "ocean tile meets the mainland and stays submerged along exposed edges",
      );
  }
});
const bytes = await readFile(
  new URL("../public/assets/characters/toko-cung-explorer.glb", import.meta.url),
);
const asset = await new GLTFLoader().parseAsync(
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  "",
);
for (const explorer of [false, true])
  test(`${explorer ? "Explorer" : "Base"} Swim clips bind existing joints, animate limbs, loop, and preserve root`, () => {
    const scene = explorer ? createExplorerRig(asset.scene, []).scene : createAvatarSource().scene;
    for (const clip of createSwimClips(explorer ? "explorer" : "base")) {
      assert(clip.validate());

      for (const t of clip.tracks) {
        assert(scene.getObjectByName(t.name.split(".")[0]), t.name);
        assert([...t.values].every(Number.isFinite));
        const width = t.getValueSize();
        for (let j = 0; j < width; j++)
          assert(
            Math.abs(t.values[j] - t.values[t.values.length - width + j]) < 1e-5,
            "seamless loop",
          );
      }
      const mixer = new T.AnimationMixer(scene);
      mixer.clipAction(clip).play();
      const limbs = ["Left", "Right"].flatMap((s) => [
        s + (explorer ? "Arm" : "UpperArm"),
        s + (explorer ? "Leg" : "UpperLeg"),
      ]);
      mixer.update(0.06);
      const before = limbs.map((n) => scene.getObjectByName(n).quaternion.clone());
      mixer.update(0.22);
      limbs.forEach((n, i) =>
        assert(scene.getObjectByName(n).quaternion.angleTo(before[i]) > 0.02, n),
      );
      if (clip.name === "Swim") {
        const scale = explorer ? EXPLORER_SCALE : 1;
        const knee = explorer ? "Knee" : "LowerLeg";
        const position = (name) =>
          scene.getObjectByName(name).getWorldPosition(new T.Vector3()).multiplyScalar(scale);
        const widths = [];
        for (let i = 0; i < 24; i++) {
          mixer.update(clip.duration / 24);
          const left = position("Left" + knee);
          const right = position("Right" + knee);
          assert(left.clone().setX(-left.x).distanceTo(right) < 0.001, "both knees kick together");
          widths.push(left.distanceTo(right));
          assert(position("Head").y > 1, "head stays above the waterline");
        }
        assert(Math.max(...widths) - Math.min(...widths) > 0.25, "legs open and close");
      }
      mixer.stopAllAction();
      assert.deepEqual(scene.position.toArray(), [0, 0, 0]);
    }
  });

test("beach guidance uses the shop frontage and west footpath instead of the bus apron", () => {
  assert.deepEqual(beachApproach([41, 0.83, -8.5]), [26.2, 0, -8.5]);
  assert.deepEqual(beachApproach([26.2, 0.83, -8.5]), [10.4, 0, -8.5]);
  assert.deepEqual(beachApproach([10.4, 0.83, -8.5]), [10.4, 0, 10.8]);
  assert.deepEqual(beachApproach([10.4, 0.83, 10.8]), [-64, 0, 10.8]);
  assert.deepEqual(beachApproach([-64, 0.83, 10.8]), [-65, 0, 13.2]);
  assert.deepEqual(beachApproach([-65, 0.83, 13.2]), [-530, 0, 13.2]);
  assert.deepEqual(beachApproach([-530, 0.83, 13.2]), BEACH_DESTINATION.position);
  assert.deepEqual(beachApproach([-564, 1.03, -66]), [-564, 0.2, -47]);
  assert.deepEqual(beachApproach([-564, 1.03, -47]), [-534, 0, -47]);
  assert.deepEqual(beachApproach([-534, 0.83, -47]), [-534, 0, 0]);
  assert.deepEqual(beachApproach([0, 0.83, -25]), [10.4, 0, -25]);
});

test("the relocated beach has dry access, open sloping water and a matching map outline", async () => {
  const { BUILDING_LOTS, ROADS, buildingBounds, intersects } =
    await import("../src/game/world/outdoor-layout.ts");
  for (const area of [...ROADS, ...BUILDING_LOTS.map((lot) => buildingBounds(lot))])
    assert(!intersects(CITY_BEACH_BOUNDS, area), "beach must not cover roads or houses");
  assert.equal(waterAt(BEACH_DESTINATION.position[0], BEACH_DESTINATION.position[2]), null);
  assert.equal(waterAt(-556, -24), null);
  assert(shouldSwim(waterAt(-556, -33), -2.5, false));
  assert(shouldSwim(waterAt(-578, -8), -2.5, false));
  const { surfaceContours } = await import("../src/game/world/road-geometry.ts");
  const contours = surfaceContours(CITY_LAND, [], 0);
  assert.equal(contours.length, 1);
  assert(
    contours[0].some(({ x, z }) => x === CITY_BEACH_BOUNDS.minX && z === CITY_BEACH_BOUNDS.minZ),
  );
});

test("every water body matches its mesh; the pond stays enclosed and ocean stays open", () => {
  // Mountain coast has its own terrain mesh; its centre is the shoreline, not deep water.
  for (const body of WATER_BODIES.filter((body) => !("mountain" in body))) {
    assert(shouldSwim(waterAt(body.x, body.z), body.surface - 1.1, false));
    const { vertices, indices } = beachTerrain(48, body);
    assert(indices.every((i) => i < vertices.length / 3));
    for (let i = 0; i < vertices.length; i += 3) {
      const [x, y, z] = vertices.slice(i, i + 3);
      assert(Math.abs(y - waterFloorY(x, z, body)) < 0.00001);
      if (
        x === body.bounds.minX ||
        x === body.bounds.maxX ||
        z === body.bounds.minZ ||
        z === body.bounds.maxZ
      )
        assert(Math.abs(y - (body.kind === "ocean" ? coastEdgeY(x, z) : -0.04)) < 0.00001);
    }
  }
});

test("the former bay and every approach to the gate are dry, with open sea at the west edge", () => {
  for (const [x, z] of [
    [-53.5, -42],
    [-65, -42],
    [-120, -120],
    [-40, -120],
    [170, 0],
    [12, 95],
    [-30, 100],
    [-23.5, 87],
    [-78, -66],
    [0, 0],
    [95, 0],
  ]) {
    assert(coastDistance(x, z) <= 0);
    assert.equal(waterAt(x, z), null, `dry at ${x},${z}`);
  }
  for (const [x, z] of [
    [-560, -42],
    [-590, 0],
    [-615, 50],
  ]) {
    assert(coastDistance(x, z) > 0);
    assert(shouldSwim(waterAt(x, z), BEACH.surface - 1.22, false));
  }
  assert.equal(waterAt(-660, 0), null, "outside western wall");
});
test("the headland curves around both seaward corners without flooding the approach", () => {
  const { minX, maxX, minZ, maxZ } = CITY_BEACH_BOUNDS;
  for (const z of [minZ, maxZ]) {
    assert(coastDistance(minX, z) > 0);
    assert(coastDistance(minX, z) < CITY_WATERLINE);
    assert.equal(coastDistance(minX + 7, z), 0);
    assert.equal(coastDistance(maxX, z), 0);
    assert(beachFloorY(minX - 1, z) < BEACH.surface);
  }
});
test("the west coast and headland slope gradually into the sea", () => {
  for (const [x, z, dx, dz] of [
    [-540, -74, -1, 0],
    [-570, -8, -1, 0],
    [-556, -24, 0, -1],
    [-556, 10, 0, 1],
  ]) {
    const step = (d) => beachFloorY(x + d * dx, z + d * dz);
    assert(Math.abs(step(0) + 0.04) < 0.00001, "shore starts at land level");
    assert(step(2) > BEACH.surface, "dry sand slopes down to the waterline");
    assert(
      Math.abs(step(CITY_WATERLINE) - BEACH.surface) < 0.00001,
      "foam meets the actual waterline",
    );
    assert(step(6) < BEACH.surface, "water starts a few metres out");
    assert(Math.abs(step(12) + BEACH.depth + 0.08) < 0.00001, "deep water 12 m offshore");
  }
});
test("the city sea does not extend past its play walls into far-off maps", () => {
  assert.equal(waterAt(6040, 3060), null, "Gang beach is not city ocean");
  assert.notEqual(waterAt(-565, -42), null);
});
test("surf is near both piers but distant at altitude, inland seams, and the city pond", () => {
  assert(surfDistance(-570 - CITY_WATERLINE, BEACH.surface, -8) < 0.001);
  assert.equal(surfDistance(1000, 0, MOUNTAIN_COAST.shoreZ), 0);
  for (const { boarding } of Object.values(YACHT_DOCKS)) assert(surfDistance(...boarding) < 30);
  assert(surfDistance(0, 0, -310) > 46);
  assert(surfDistance(106, 0, 88) > 46);
  assert(surfDistance(1000, 64, MOUNTAIN_COAST.shoreZ) > 46);
});
test("ripples and boats share the server wave, while flood and pond contacts stay flat", () => {
  const now = 1_800_000_221_000;
  const time = { value: waveSeconds(now) };
  const bind = waveContacts(BEACH.surface, time);
  const height = bind(-567, BEACH.surface + 0.025, -42);
  assert.equal(bind(-567, 0.1, -42), undefined);
  const hull = new T.Group();
  for (const seconds of [0, 1, 2, 3]) {
    time.value = waveSeconds(now + seconds * 1000);
    floatHull(hull, -567, -42, 0, time.value, 8, 3);
    assert.equal(hull.position.y, height());
    assert.equal(
      Math.sign(hull.rotation.x),
      Math.sign(waveHeight(-567, -44.88, time.value) - waveHeight(-567, -39.12, time.value)),
    );
    assert.equal(
      Math.sign(hull.rotation.z),
      Math.sign(waveHeight(-565.74, -42, time.value) - waveHeight(-568.26, -42, time.value)),
    );
  }
  assert.notEqual(height(), waveHeight(-567, -42, waveSeconds(now)));
  assert.ok(Math.abs(waveHeight(-567, -42, 256) - waveHeight(-567, -42, 0)) < 1e-10);
  floatHull(hull, -1944, 8311, Math.PI / 2, time.value, 9.8, 2.4, lakeScale);
  assert.equal(hull.position.y, lakeScale * waveHeight(-1944, 8311, time.value));
  assert.equal(
    Math.sign(hull.rotation.z),
    Math.sign(waveHeight(-1944, 8309.992, time.value) - waveHeight(-1944, 8312.008, time.value)),
  );
});

test("water cells widen to the horizon and the phone uses fewer vertices", () => {
  const counts = [];
  for (const mobile of [false, true]) {
    const grid = waterGrid(650, mobile);
    const p = grid.getAttribute("position");
    const steps = Math.sqrt(p.count) - 1;
    assert.equal(p.getX(steps / 2), 0);
    // Keep all displaced vertices on the same regular grid as the camera moves.
    const step = gridStep(mobile);
    for (let i = 0; i * step <= 36; i++) {
      assert.equal(p.getX(steps / 2 + i), i * step);
      assert.equal(p.getX(steps / 2 - i) + i * step, 0);
    }
    assert.equal(p.getX(steps), 650);
    assert.ok(p.getX(steps) - p.getX(steps - 1) > p.getX(steps / 2 + 1) * 10);
    for (let i = 1; i <= steps; i++) assert.ok(p.getX(i) > p.getX(i - 1));
    counts.push(p.count);
    grid.dispose();
  }
  assert.ok(counts[1] < counts[0] / 2);
});
test("Gang ankle-deep water emits contacts without triggering city swimming, and clears on exit", () => {
  const origin = [6000, 0, 3000];
  const waterline = origin[0] + LAND_HALF + GANG_SHORE;
  const wetX = waterline + 1;
  const z = origin[2] + 60;
  setGangCoast({ origin, end: 130 });
  try {
    assert(surfDistance(waterline, 0, z) < 2);
    assert.equal(waterAt(waterline - 1, z), null, "sand above sea remains dry");
    const water = waterAt(wetX, z);
    assert(water.depth > 0.1 && water.depth < 0.3);
    assert.equal(shouldSwim(water, water.floor, false), false);
    clearSplashes();
    assert(emitSplash(wetX, z, 0.6, "entry"));
    const [splash] = takeSplashes();
    assert.equal(splash.kind, "entry");
    assert.equal(splash.y, water.surface + 0.025);
  } finally {
    setGangCoast(null);
    clearSplashes();
  }
  assert.equal(waterAt(wetX, z), null, "unmounted Gang has no phantom water");
  assert(surfDistance(waterline, 0, z) > 46);
});
test("water entries retain impact strength and the shared effect queue stays bounded", () => {
  clearSplashes();
  assert.equal(emitSplash(0, 0, 1.5, "plunge"), false);
  assert(emitSplash(-565, -38, 3, "plunge"));
  for (let i = 0; i < 30; i++) emitSplash(-565, -38, 0.4);
  const events = takeSplashes();
  assert.equal(events.length, 16);
  assert.equal(events[0].kind, "plunge");
  assert.equal(events[0].strength, 1.5);
  assert(events.slice(1).every((e) => e.kind === "ripple" && e.strength === 0.4));
  assert.deepEqual(takeSplashes(), []);
});
test("a flood step uses the supplied surface above dry swimming terrain", () => {
  const x = 6000,
    z = 3016,
    surface = 0.515;
  assert.equal(waterAt(x, z), null);
  clearSplashes();
  assert.equal(emitSurfaceSplash(x, surface, z, 0.8, "step"), true);
  assert.deepEqual(takeSplashes(), [{ x, y: surface + 0.025, z, strength: 0.8, kind: "step" }]);
});

test("feet sink into the painted surf, but not on dry sand, decks, deep water or inland", () => {
  const at = (d) => {
    const x = CITY_BEACH_BOUNDS.minX - d;
    return surfSink(x, beachFloorY(x, -5) + 0.02, -5);
  };
  assert.equal(at(0.5), 0, "dry sand");
  assert(at(2.9) > 0.18, "covered by the wash");
  assert(Math.abs(at(CITY_WATERLINE - 0.01) - at(CITY_WATERLINE + 0.01)) < 0.01, "no step at sea");
  assert.equal(at(4.6), 0, "the real sea already covers the feet");
  for (let d = 0; d < 6; d += 0.05) assert(Math.abs(at(d + 0.05) - at(d)) < 0.03, `jump at ${d}`);
  assert.equal(surfSink(-556, 0.2, -30), 0, "jetty");
  assert.equal(surfSink(0, 0, 0), 0, "inland");
});
