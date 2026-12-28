import test from "node:test";
import assert from "node:assert/strict";
import { crashBuffers } from "../src/game/audio/crash-synth.ts";

test("an impact only builds requested sounds and reuses each variant", () => {
  let builds = 0;
  const ctx = {
    sampleRate: 48000,
    createBuffer(_, length) {
      builds++;
      const samples = new Float32Array(length);
      return { getChannelData: () => samples };
    },
  };
  const sounds = crashBuffers(ctx);
  assert.equal(builds, 0);
  const first = sounds.body(1);
  assert.equal(crashBuffers(ctx).body(1), first);
  assert.equal(builds, 1);
  assert.notEqual(sounds.body(2), first);
  assert.notEqual(sounds.debris(1), sounds.metal(1));
  assert.equal(builds, 4);
});
