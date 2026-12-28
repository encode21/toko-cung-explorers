import test from "node:test";
import assert from "node:assert/strict";
import { ISLAND_PEOPLE, GRILL } from "../src/game/seribu/people.ts";
import {
  SERIBU_DOCK,
  DECK_Y,
  SX,
  SERIBU_DECK_PANELS,
  seribuFloorY,
  resortPoint,
  BAR,
  LOBBY,
} from "../src/game/seribu/model.ts";
import { SERIBU_SEATS } from "../src/game/seribu/seats.ts";
import { SPEEDBOAT_BERTHS } from "../src/game/seribu/speedboat-docks.ts";
import { trees } from "../src/game/seribu/foliage.ts";
import { residentPose } from "../src/game/gang/ambient.ts";
import { NPC_SCRIPTS } from "../src/game/npc/scripts.ts";
import { npcAppearance } from "../src/ui/dialogue/npc-appearance.ts";
import { NPC_AVATARS, npcExplorerLook } from "../src/identity/characters.ts";

test("island staff can be greeted at arrival and in front of each counter, clear of seat and boat actions", () => {
  for (const [id, [x, , z]] of [
    ["seribu-captain", SERIBU_DOCK.spawn],
    ["seribu-bar", resortPoint(BAR, -0.61, 2.92)],
    ["seribu-grill", resortPoint(GRILL, 0, 1.04)],
    ["seribu-lobby", resortPoint(LOBBY, -5.05, 0)],
  ]) {
    const actor = ISLAND_PEOPLE.find((p) => p.id === id);
    assert.ok(actor, id);
    const dx = x - actor.from[0],
      dz = z - actor.from[1];
    assert.ok(dx * Math.sin(actor.yaw) + dz * Math.cos(actor.yaw) > 0, id);
    assert.ok(Math.hypot(dx, dz) < actor.radius, id);
    for (const { position, radius } of SERIBU_SEATS)
      assert.ok(Math.hypot(x - position[0], z - position[2]) > radius, id);
    for (const { boarding, radius } of SPEEDBOAT_BERTHS.seribu)
      assert.ok(Math.hypot(x - boarding[0], z - boarding[2]) > radius, id);
  }
});

test("each islander has a matching dialogue portrait and distinct conversation", () => {
  assert.equal(new Set(ISLAND_PEOPLE.map((p) => p.id)).size, ISLAND_PEOPLE.length);
  for (const { id, avatar } of ISLAND_PEOPLE) {
    const script = NPC_SCRIPTS[id];
    assert.equal(script.options.length, 3, id);
    const look = npcExplorerLook(avatar) ?? NPC_AVATARS[avatar];
    assert.ok(look?.explorer, id);
    assert.equal(npcAppearance(id, script.avatar), look, id);
  }
});

test("walking tourists stay on flat ground or the boardwalk, away from seats and trees", () => {
  const guests = ISLAND_PEOPLE.filter((p) => p.speed > 0);
  assert.ok(guests.length >= 2);
  for (const guest of guests) {
    for (let i = 0; i < 360; i++) {
      const { x, z } = residentPose(guest, i / 10);
      assert.ok(
        seribuFloorY(x, z) === DECK_Y ||
          SERIBU_DECK_PANELS.some(
            (deck) =>
              Math.abs(deck.x - x) < deck.width / 2 - 0.35 &&
              Math.abs(deck.z - z) < deck.depth / 2 - 0.35,
          ),
        guest.id,
      );
      assert.ok(
        trees.every(([tx, tz]) => Math.hypot(SX + tx - x, tz - z) > 0.78),
        guest.id,
      );
      for (const { standPosition: p } of SERIBU_SEATS)
        assert.ok(Math.hypot(p[0] - x, p[2] - z) > 1, guest.id);
    }
  }
});
