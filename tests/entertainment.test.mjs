import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ARCADE,
  BOWLING,
  CINEMA,
  CINEMA_SEATS,
  CABINETS,
  LANES,
  hallAt,
} from "../src/game/entertainment/layout.ts";
import { FLOORS } from "../src/game/entertainment/interiors.ts";
import { PINS, rack, roll, scoreRoll, useBowling } from "../src/game/entertainment/bowling.ts";
import { JAKARTA_SIDEWALKS } from "../src/game/world/jakarta.ts";
import { contains } from "../src/game/world/outdoor-layout.ts";
import { BENCH_SEATS } from "../src/game/world/street-props.ts";

test("three different Jakarta blocks open onto sidewalks with a continuous path inside", () => {
  assert.equal(new Set(FLOORS.map((f) => f.hall.block.id)).size, 3);
  for (const { hall, solid } of FLOORS) {
    const [x, , z] = hall.position;
    assert.ok(
      JAKARTA_SIDEWALKS.some((b) => contains(b, { x, z })),
      hall.label,
    );
    assert.equal(hallAt(x, 0.83, z), undefined);
    const b = hall.block;
    assert.ok(b.front === "north" || b.front === "south");
    assert.ok(!b.residential && (b.kind === "mall" || (b.kind === "office" && b.h < 43)));
    assert.equal(hallAt(b.x, 0.83, b.z), hall);
    assert.equal(hallAt(b.x, b.h, b.z), undefined);
    for (const { p, s } of solid) {
      if (p[1] + s[1] / 2 < 0.13 || p[1] - s[1] / 2 > 1.8) continue;
      assert.ok(Math.abs(p[0]) - s[0] / 2 > 0.4 || p[2] + s[2] / 2 < b.d / 2 - 5, hall.label);
    }
  }
});

test("play spots and cinema dismounts have room for a standing player", () => {
  for (const { hall, solid } of FLOORS) {
    const spots =
      hall === ARCADE
        ? CABINETS.map((c) => c.play)
        : hall === BOWLING
          ? LANES.map((l) => l.play)
          : CINEMA_SEATS.map((seat) => {
              assert.ok(BENCH_SEATS.includes(seat));
              assert.ok(seat.id.startsWith("cinema-"));
              const [x, y, z] = seat.position;
              assert.equal(hallAt(x, 1, z), CINEMA);
              return [x, y, z - 1.05];
            });
    for (const [x, , z] of spots) {
      assert.equal(hallAt(x, 0.83, z), hall);
      const u = (x - hall.block.x) * hall.facing,
        v = (z - hall.block.z) * hall.facing;
      for (const { p, s } of solid) {
        if (p[1] + s[1] / 2 < 0.13 || p[1] - s[1] / 2 > 1.8) continue;
        assert.ok(
          Math.abs(p[0] - u) > s[0] / 2 + 0.38 || Math.abs(p[2] - v) > s[2] / 2 + 0.38,
          hall.label,
        );
      }
    }
  }
});

test("bowling allows one spare attempt, ends immediately on a strike and resets per lane", () => {
  assert.equal(PINS.length, 10);
  rack(1);
  roll();
  scoreRoll([0, 1, 4]);
  assert.equal(useBowling.getState().attempt, 2);
  assert.equal(useBowling.getState().phase, "aim");
  roll();
  scoreRoll([0, 1, 4, 5]);
  roll();
  assert.equal(useBowling.getState().phase, "done");
  rack(2);
  assert.deepEqual(useBowling.getState(), { lane: 2, phase: "aim", attempt: 1, fallen: [] });
  roll();
  scoreRoll(PINS.map((_, i) => i));
  assert.equal(useBowling.getState().attempt, 1);
  assert.equal(useBowling.getState().phase, "done");
});
