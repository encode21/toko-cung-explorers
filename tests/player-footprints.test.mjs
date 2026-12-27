import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

// Vite fills import.meta.env in the app. The network modules only need it to exist here.
registerHooks({
  load(url, context, next) {
    const result = next(url, context);
    if (!url.includes("/src/") || !result.source) return result;
    return { ...result, source: String(result.source).replaceAll("import.meta.env", "({})") };
  },
});
const { FOOTPRINTS, footprints, softGroundAt, trackFootprints } =
  await import("../src/game/player/footprint-model.ts");
const { BEACH_DESTINATION, beachFloorY } = await import("../src/game/swimming/model.ts");

const up = { x: 0, y: 1, z: 0 };

test("city lawns are snow, the beach is sand, raised decks and rooms keep no print", () => {
  assert.equal(softGroundAt({ x: 30, y: 0, z: 12 })?.kind, "snow");
  const [x, , z] = BEACH_DESTINATION.position;
  assert.equal(softGroundAt({ x, y: beachFloorY(x, z), z })?.kind, "sand");
  assert.equal(softGroundAt({ x, y: beachFloorY(x, z) + 0.6, z }), null);
  assert.equal(softGroundAt({ x: 30, y: 3, z: 12 }), null);
  assert.equal(softGroundAt({ x: 20000, y: 0, z: 20000 }), null);
});

test("steps alternate feet and reuse a fixed ring", () => {
  for (let i = 0; i < FOOTPRINTS * 2 + 3; i++)
    trackFootprints({ x: 30, y: 0, z: 12 + i * 0.01 }, 0, up, 0.6, false, i);
  assert.equal(footprints.steps.length, FOOTPRINTS);
  const [a, b] = footprints.steps;
  assert.notEqual(a.left, b.left);
  assert.ok(Math.abs(a.x - b.x) > 0.15, "feet land on either side of the path");
});

test("kampung shoes and prints follow snowy paving, asphalt, curbs and house paths", async (t) => {
  const { useGang } = await import("../src/game/gang/store.ts");
  const { avatarGroundOffset } = await import("../src/game/avatar/grounding.ts");
  const { ROAD_STYLE } = await import("../src/game/world/road-surfaces.ts");
  const old = useGang.getState().data;
  t.after(() => useGang.setState({ data: old }));
  useGang.setState({
    data: {
      layout: { origin: [6000, 0, 3000], house_spacing: 24, house_offset: 18 },
      houses: Array.from({ length: 10 }, (_, i) => ({ number: i + 1 })),
    },
  });
  for (const [dx, dz, y, snow] of [
    [4.2, 24, ROAD_STYLE.sidewalkY, true],
    [-7, 10, ROAD_STYLE.sidewalkY, true],
    [7, 34, ROAD_STYLE.sidewalkY, true],
    [7, 24, 0, true],
    [-3.25, 24, ROAD_STYLE.curbY + ROAD_STYLE.curbHeight / 2, false],
    [1, 24, ROAD_STYLE.asphaltY, false],
    [6, 120, 0.012, false],
  ]) {
    const p = { x: 6000 + dx, y: 0, z: 3000 + dz };
    assert.equal(avatarGroundOffset(p), y);
    assert.deepEqual(softGroundAt(p), snow ? { kind: "snow", y } : null);
    assert.equal(softGroundAt({ ...p, y: 1 }), null);
  }
});
