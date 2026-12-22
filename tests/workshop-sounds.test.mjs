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
const { playWorkshopStart, playWorkshopSuccess, playCashRegister } =
  await import("../src/game/audio/workshop-sounds.ts");
const { useAudioSettings, setWorldAudioQuiet, audioBus } =
  await import("../src/game/audio/audio-manager.ts");
const { resumeAudioContext } = await import("../src/game/audio/audio-context.ts");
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
    return {
      connect() {},
      gain: {
        cancelScheduledValues() {},
        setValueAtTime(value) {
          this.value = value;
        },
        setTargetAtTime(value) {
          this.value = value;
        },
      },
    };
  }
  createBufferSource() {
    return {
      connect(bus) {
        this.bus = bus;
      },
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

test("travel silences active outdoor buses immediately, then restores player levels", () => {
  const ambience = audioBus("ambience").gain;
  const vehicle = audioBus("vehicle").gain;
  const sfx = audioBus("sfx").gain;
  const settings = useAudioSettings.getState();
  for (let i = 0; i < 2; i++) {
    setWorldAudioQuiet(true);
    assert.equal(ambience.value, 0);
    assert.equal(vehicle.value, 0);
    assert.equal(sfx.value, settings.sfx);
    setWorldAudioQuiet(false);
    assert.equal(ambience.value, settings.ambience);
    assert.equal(vehicle.value, settings.vehicle);
  }
});

test("the register plays one stereo cue on SFX with outdoor audio silenced", async () => {
  const ctx = await resumeAudioContext();
  setWorldAudioQuiet(true);
  playCashRegister();
  assert.equal(played.length, 1);
  const sound = played.pop();
  assert.equal(sound.bus, audioBus("sfx"));
  assert.equal(sound.time, ctx.currentTime);
  for (const channel of [0, 1]) {
    const samples = sound.buffer.getChannelData(channel);
    assert(samples.every((v) => Number.isFinite(v) && Math.abs(v) < 1));
    assert(samples.slice(0, ctx.sampleRate * 0.1).some((v) => Math.abs(v) > 0.05));
    assert(samples.slice(ctx.sampleRate * 0.3).some((v) => Math.abs(v) > 0.02));
  }
  sound.onended();
  assert(sound.disconnected);
  setWorldAudioQuiet(false);
});

test("muted or zero-volume settings suppress tools, confirmations and the register", async () => {
  for (const settings of [{ muted: true }, { sfx: 0 }, { master: 0 }]) {
    useAudioSettings.setState({ muted: false, master: 1, sfx: 1, ...settings });
    playWorkshopStart("repair");
    playWorkshopSuccess();
    playCashRegister();
    await setImmediate();
    assert.equal(played.length, 0);
  }
});
