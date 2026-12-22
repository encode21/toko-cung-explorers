import assert from "node:assert/strict";
import test from "node:test";
import { voiceKey } from "../src/game/voice/voice-key.ts";

const seat = (connectionId, status = "active", phase) => ({
  connectionId,
  seat: 0,
  status,
  ...(phase ? { transition: { phase } } : {}),
});
const ride = (...occupants) => ({ id: "v", occupants });

test("voice follows exactly the people seated together", () => {
  assert.equal(voiceKey(undefined, "a"), null);
  assert.equal(voiceKey(ride(seat("a")), "a"), null);
  assert.equal(voiceKey(ride(seat("a"), seat("b", "pending")), "a"), null);
  assert.equal(voiceKey(ride(seat("a"), seat("b", "active", "exiting")), "a"), null);
  assert.equal(voiceKey(ride(seat("b"), seat("c")), "a"), null);
  // Seat order does not matter, membership does.
  assert.equal(
    voiceKey(ride(seat("b"), seat("a")), "a"),
    voiceKey(ride(seat("a"), seat("b")), "b"),
  );
  assert.notEqual(
    voiceKey(ride(seat("a"), seat("b")), "a"),
    voiceKey(ride(seat("a"), seat("c")), "a"),
  );
});
