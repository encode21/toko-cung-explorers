import assert from "node:assert/strict";
import { test } from "node:test";
import { PerspectiveCamera, Vector3 } from "three";
import {
  ARCADE,
  BOWLING,
  CINEMA,
  CINEMA_SEATS,
  CABINETS,
  LANES,
  hallAt,
  hallSidewalkAt,
} from "../src/game/entertainment/layout.ts";
import { playFloor } from "../src/game/entertainment/interiors.ts";
import { cinemaFloor } from "../src/game/entertainment/cinema-interior.ts";
import { playFront } from "../src/game/entertainment/fronts.ts";
import {
  PINS,
  bowlingCamera,
  rack,
  roll,
  scoreRoll,
  useBowling,
} from "../src/game/entertainment/bowling.ts";
import {
  BOWLERS,
  approachLane,
  bowlerTurn,
  turnSeconds,
} from "../src/game/entertainment/bowler.ts";
import { JAKARTA_SIDEWALKS, SIDEWALK_Y } from "../src/game/world/jakarta.ts";
import { contains } from "../src/game/world/outdoor-layout.ts";
import { BENCH_SEATS } from "../src/game/world/street-props.ts";

const FLOORS = [playFloor(ARCADE), playFloor(BOWLING), { hall: CINEMA, ...cinemaFloor() }];

test("outdoor signs and entry lighting only require the street facade", () => {
  for (const hall of [ARCADE, BOWLING]) {
    const { trim, lights } = playFront(hall);
    for (const item of [...trim, ...lights])
      assert.ok([...item.p, ...item.s].every(Number.isFinite));
    assert.ok(lights.length > 0);
  }
});

test("each hall has separate entry and exit rings with safe landings beyond their rearm radius", () => {
  assert.equal(new Set(FLOORS.map((f) => f.hall.block.id)).size, 3);
  for (const { hall, solid } of FLOORS) {
    const [x, , z] = hall.position;
    assert.ok(
      JAKARTA_SIDEWALKS.some((b) => contains(b, { x, z })),
      hall.label,
    );
    assert.equal(hallAt(x, 0.83, z), undefined);
    assert.equal(hallAt(...hall.entryMarker), undefined);
    assert.equal(hallAt(...hall.cityReturn), undefined);
    assert.equal(hallSidewalkAt(...hall.cityReturn), hall);
    assert.equal(hallSidewalkAt(...hall.roomSpawn), undefined);
    assert.equal(hall.cityReturn[1], SIDEWALK_Y + 0.83);
    assert.equal(hallAt(...hall.exitMarker), hall);
    // Both walks must advance toward the door without crossing into the other scene.
    assert.equal(hallAt(...hall.entryWalkTo), undefined);
    assert.equal(hallAt(...hall.exitWalkTo), hall);
    assert.ok((hall.entryMarker[2] - hall.entryWalkTo[2]) * hall.facing > 0.18);
    assert.ok((hall.exitWalkTo[2] - hall.exitMarker[2]) * hall.facing > 0.18);
    assert.equal(hallAt(...hall.roomSpawn), hall);
    assert.ok((hall.cityReturn[2] - hall.entryMarker[2]) * hall.facing > 1.8);
    assert.ok((hall.exitMarker[2] - hall.roomSpawn[2]) * hall.facing > 1.8);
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

test("each blue mat clears its own approach before the player can start", () => {
  assert.equal(BOWLERS.length, LANES.length);
  assert.equal(approachLane(BOWLING.position[0], BOWLING.position[2]), -1);
  LANES.forEach(({ play: [x, , z] }, lane) => {
    for (const side of [-1, 0, 1]) assert.equal(approachLane(x + side * 1.8, z), lane);
    assert.equal(approachLane(x, z - 3), lane);
  });
});

test("chibi bowlers approach, release one ball at the line, watch and walk back", () => {
  for (const lane of LANES.keys()) {
    const targets = new Set();
    for (let round = 0; round < 3; round++) {
      let previous = bowlerTurn(0, lane, round);
      assert.ok(previous.holding);
      let throws = 0;
      for (let tick = 1; tick <= turnSeconds * 30; tick++) {
        const p = bowlerTurn(tick / 30, lane, round);
        assert.ok(Math.hypot(p.x - previous.x, p.z - previous.z) < 0.1);
        if (p.shot !== null) {
          assert.equal(p.holding, false);
          assert.ok(Math.abs(p.shot) < 1.4 && p.z > 3.75 && p.z < 4.3);
          if (previous.shot === null) {
            assert.ok(previous.holding);
            targets.add(p.shot);
            throws++;
          }
        }
        previous = p;
      }
      assert.equal(throws, 1);
      assert.equal(previous.shot, null);
      assert.equal(previous.z, 5.9);
    }
    assert.ok(targets.size > 1);
  }
});

test("both neighboring bowlers stay in the center lane aiming view on phones and tablets", () => {
  rack(1);
  for (const aspect of [844 / 390, 16 / 9, 4 / 3]) {
    const camera = new PerspectiveCamera(58, aspect, 0.1, 100);
    bowlingCamera(camera);
    camera.updateMatrixWorld();
    for (const lane of [0, 2]) {
      for (const t of [0, 2.6]) {
        const pose = bowlerTurn(t, lane, 0);
        const [x, , z] = BOWLING.point(LANES[lane].x + pose.x, pose.z);
        const head = new Vector3(x, 1.6, z).project(camera);
        assert.ok(Math.abs(head.x) < 0.96 && Math.abs(head.y) < 1 && head.z < 1);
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
