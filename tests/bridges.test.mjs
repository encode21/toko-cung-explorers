import test from "node:test";
import assert from "node:assert/strict";
import { GANG_BRIDGE_LENGTH, bridgeParts, bridgeSection } from "../src/game/world/bridges.ts";
import { ROADS, contains } from "../src/game/world/outdoor-layout.ts";
import { registerHooks } from "node:module";
// Native Node needs the extensions that Vite resolves for the production water model.
const resolver = registerHooks({
  resolve(specifier, context, next) {
    return next(
      specifier.startsWith(".") && !/\.[a-z]+$/.test(specifier) ? `${specifier}.ts` : specifier,
      context,
    );
  },
});
const { JAKARTA_GROUND_ROADS, JAKARTA_BLOCKS } = await import("../src/game/world/jakarta.ts");
const { waterAt } = await import("../src/game/swimming/model.ts");
const { boundaryDepth } = await import("../src/game/vehicles/boundary.ts");
resolver.deregister();

test("all Mampang approaches are paved, dry, clear of buildings and open to vehicles", () => {
  const pavement = [...ROADS, ...JAKARTA_GROUND_ROADS.map(({ bounds }) => bounds)];
  const half = [1.05, 0.95, 2.56];
  for (const [axis, fixed, start, end, offsets] of [
    ["x", 20, -495, 652, [-4.8, -1.6, 1.6, 4.8]],
    ["z", -30, -325, 340, [-1.6, 1.6]],
    ["z", 72, 20, 605, [-1.6, 1.6]],
  ]) {
    for (const d of offsets)
      for (let t = start; t <= end; t += 0.5) {
        const [x, z, yaw] = axis === "x" ? [t, fixed + d, Math.PI / 2] : [fixed + d, t, 0];
        assert(
          pavement.some((b) => contains(b, { x, z })),
          `road gap at ${x},${z}`,
        );
        assert.equal(waterAt(x, z), null);
        assert(boundaryDepth({ x, z, yaw }, half) <= 0, `blocked at ${x},${z}`);
        assert(
          !JAKARTA_BLOCKS.some(
            (b) => Math.abs(x - b.x) < b.w / 2 + 1 && Math.abs(z - b.z) < b.d / 2 + 1,
          ),
        );
      }
  }
  assert(boundaryDepth({ x: -565, z: -65, yaw: 0 }, half) > 0, "no driving into the ocean");
});

test("bridge masonry supports the road and leaves lanes and walkways clear", () => {
  const length = GANG_BRIDGE_LENGTH,
    roadWidth = 6.4;
  const { stone, iron } = bridgeParts(length, roadWidth);
  const section = bridgeSection(roadWidth);
  assert(section.deckHalf > roadWidth / 2 + 2);
  assert(section.towerX - 1.55 > roadWidth / 2 + 2);
  assert(section.railX - 0.08 > roadWidth / 2 + 2);
  assert(stone.every((p) => p.p.every(Number.isFinite) && p.s.every((v) => v > 0)));
  assert(iron.every((p) => p.p.every(Number.isFinite) && p.s.every((v) => v > 0)));
  assert(
    stone.some((p) => p.p[1] - p.s[1] / 2 <= -5),
    "piers reach below the Gang seabed",
  );
  for (const part of stone) {
    const crossesPath = Math.abs(part.p[0]) - part.s[0] / 2 < roadWidth / 2 + 2;
    if (crossesPath)
      assert(
        part.p[1] + part.s[1] / 2 < 0 || part.p[1] - part.s[1] / 2 > 6,
        "cars, trucks and pedestrians fit under the towers",
      );
  }
});
