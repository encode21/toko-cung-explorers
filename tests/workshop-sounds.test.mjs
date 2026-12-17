import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { setImmediate } from "node:timers/promises";

Object.defineProperty(globalThis, "localStorage", { value: { getItem: () => null } });
const resolver = registerHooks({
  resolve(specifier, context, next) {
    return next(
      /^\.\/audio-(manager|context)$/.test(specifier) ? specifier + ".ts" : specifier,
      context,
    );
  },
});
const { playWorkshopStart, playWorkshopSuccess } =
  await import("../src/game/audio/workshop-sounds.ts");
const { useAudioSettings } = await import("../src/game/audio/audio-manager.ts");
resolver.deregister();

const played = [];
class FakeAudio extends EventTarget {
  sampleRate = 44100;
  state = "suspended";
  currentTime = 5;
  async resume() {
    this.state = "running";
  }
  createBuffer(count, length, rate) {
    const channels = Array.from({ length: count }, () => new Float32Array(length));
    return { length, duration: length / rate, getChannelData: (i) => channels[i] };
  }
  createGain() {
    return { connect() {}, gain: { setTargetAtTime() {} } };
  }
  createBufferSource() {
    return {
      connect() {},
      disconnect() {
        this.disconnected = true;
      },
      start(time) {
        this.time = time;
        played.push(this);
      },
      stop() {
        this.stopped = true;
      },
    };
  }
}
globalThis.window = { AudioContext: FakeAudio };
globalThis.document = new EventTarget();

test("a fast repair confirmation waits for the wrench, even on first audio unlock", async () => {
  playWorkshopStart("repair");
  playWorkshopSuccess();
  await setImmediate();
  const [tool, bell] = played.splice(0);
  assert.equal(tool.time, 5);
  assert.equal(bell.time, tool.time + tool.buffer.duration);
  for (const source of [tool, bell]) {
    const samples = source.buffer.getChannelData(0);
    assert(samples.some((v) => Math.abs(v) > 0.05));
    assert(samples.every((v) => Number.isFinite(v) && Math.abs(v) < 1));
    source.onended();
    assert(source.disconnected);
  }
});

test("spraying alone makes no success sound and stops when the tab is hidden", async () => {
  playWorkshopStart("paint");
  await setImmediate();
  assert.equal(played.length, 1);
  const spray = played.pop();
  assert(spray.buffer.getChannelData(1).every(Number.isFinite));
  document.hidden = true;
  document.dispatchEvent(new Event("visibilitychange"));
  assert(spray.stopped && spray.disconnected);
  document.hidden = false;
});

test("muted or zero-volume settings suppress both tool and confirmation", async () => {
  for (const settings of [{ muted: true }, { sfx: 0 }, { master: 0 }]) {
    useAudioSettings.setState({ muted: false, master: 1, sfx: 1, ...settings });
    playWorkshopStart("repair");
    playWorkshopSuccess();
    await setImmediate();
    assert.equal(played.length, 0);
  }
});
