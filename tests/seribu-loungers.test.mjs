import assert from "node:assert/strict";
import test from "node:test";
import { createHomeBedMotion, EXPLORER_BED_LIE_Y } from "../src/game/home/bed-motion.ts";
import { loungeClip } from "../src/game/avatar/lounge-clip.ts";
import { createEmoteClips } from "../src/game/avatar/emote-clips.ts";
import {
  LOUNGERS,
  nearbyLounger,
  onLounger,
  SUNBEDS,
  SUNSHADES,
} from "../src/game/seribu/sunbeds.ts";
import { DECK_Y, SX, SERIBU_DECKS, seribuFloorY, shoreDistance } from "../src/game/seribu/model.ts";
import { drawShore } from "../src/game/seribu/plan.ts";
import { trees, crowns, trunks } from "../src/game/seribu/foliage.ts";

// Trace the rendered walkways, including the rounded corners between control points.
test("sunshades and both beds leave the island footpaths and boardwalks clear", () => {
  assert.equal(SUNSHADES.length, 7);
  assert.equal(SUNBEDS.length, 2 * SUNSHADES.length);
  let x, z;
  function check(u, v) {
    for (const p of SUNSHADES) {
      // 1.9 m path half-width + 1.9 m parasol radius, with room for a passerby.
      assert.ok(Math.hypot(u - p.x, v - p.z) > 4.8, "walkway at " + [p.x, p.z]);
    }
  }
  drawShore({
    beginPath() {},
    ellipse() {},
    fill() {},
    stroke() {},
    moveTo(u, v) {
      x = u;
      z = v;
    },
    lineTo(u, v) {
      this.quadraticCurveTo(x, z, u, v);
    },
    quadraticCurveTo(cx, cz, u, v) {
      for (let i = 0; i <= 100; i++) {
        const t = i / 100,
          a = 1 - t;
        check(a * a * x + 2 * t * a * cx + t * t * u, a * a * z + 2 * t * a * cz + t * t * v);
      }
      x = u;
      z = v;
    },
  });
  for (const { x, z } of SUNSHADES) {
    for (const deck of SERIBU_DECKS) {
      assert.ok(
        Math.abs(x + SX - deck.x) > deck.width / 2 + 3 || Math.abs(z - deck.z) > deck.depth / 2 + 3,
      );
    }
    for (const [px, pz] of trees) assert.ok(Math.hypot(px - x, pz - z) > 2.5);
    for (const {
      p: [px, py, pz],
    } of crowns)
      if (py === 0) assert.ok(Math.hypot(px - x, pz - z) > 3.6);
  }
});

test("every sunbed faces the sea and rests wholly on level sand away from fishing", () => {
  for (const { x, z, yaw } of SUNBEDS) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    for (const side of [-0.365, 0.365])
      for (const end of [-1, 1]) {
        const u = SX + x + c * side + s * end,
          v = z + c * end - s * side;
        assert.equal(seribuFloorY(u, v), DECK_Y);
        const shore = shoreDistance(u, v);
        assert.ok(shore > -10 && shore < -5, "outside dry beach at " + [x, z]);
      }
    assert.ok(shoreDistance(SX + x - 14 * s, z - 14 * c) > 0, "facing inland at " + [x, z]);
  }
});

test("every beach, terrace and spa cushion has its own dry exit and reserved reclining pose", () => {
  assert.equal(LOUNGERS.length, 26);
  for (const bed of LOUNGERS) {
    const [x, y, z] = bed.access[0];
    if (bed.place === "beach") assert.equal(seribuFloorY(x, z), DECK_Y);
    else
      assert.ok(
        SERIBU_DECKS.some(
          (d) => Math.abs(x - d.x) < d.width / 2 && Math.abs(z - d.z) < d.depth / 2,
        ),
      );
    const start = [x, y + 0.83, z];
    assert.equal(nearbyLounger(start, []), bed);
    assert.equal(nearbyLounger([x, y + 5, z], []), undefined);
    if (bed.place === "terrace")
      assert.notEqual(nearbyLounger(bed.point(0, 0.83, 1.7), []), bed, "behind glass");
    const motion = createHomeBedMotion({ x, y: y + 0.83, z }, bed);
    const { position, ready } = motion.update(5);
    assert.ok(ready);
    assert.deepEqual(motion.floorEdge, { x, y: y + 0.83, z });
    assert.deepEqual(motion.update(30).position, position);
    for (const offset of [0, EXPLORER_BED_LIE_Y]) {
      assert.ok(onLounger(position.x, position.y - 0.83 + offset, position.z));
    }
    assert.ok(!onLounger(position.x, position.y + 4, position.z));
    assert.notEqual(nearbyLounger(start, [{ ...position, anim: "LieDown" }]), bed);
    assert.equal(nearbyLounger(start, [{ ...position, anim: "Idle" }]), bed);
  }
});

test("the beach camera stays clear of the palms along the shore", () => {
  for (const bed of LOUNGERS.filter((b) => b.place === "beach")) {
    const [x, , z] = bed.position,
      [u, , v] = bed.camera;
    const dx = u - x,
      dz = v - z;
    for (const {
      p: [tx, ty, tz],
    } of trunks) {
      if (ty > 3) continue;
      const ax = tx + SX - x,
        az = tz - z;
      const t = Math.max(0, Math.min(1, (ax * dx + az * dz) / (dx * dx + dz * dz)));
      assert.ok(Math.hypot(ax - t * dx, az - t * dz) > 0.85);
    }
  }
});

test("both avatar rigs recline without changing the normal bed clip", () => {
  for (const explorer of [true, false]) {
    const original = createEmoteClips(explorer).find((c) => c.name === "LieDown");
    const reclined = loungeClip(explorer);
    for (const bone of explorer
      ? ["Body", "LeftLeg", "RightLeg"]
      : ["Hips", "LeftUpperLeg", "RightUpperLeg"]) {
      const track = (clip) => clip.tracks.find((t) => t.name === bone + ".quaternion").values;
      assert.notDeepEqual(track(reclined), track(original));
      const q = track(reclined);
      for (let i = 0; i < q.length; i += 4)
        assert.ok(Math.abs(Math.hypot(...q.slice(i, i + 4)) - 1) < 1e-5);
    }
  }
});
