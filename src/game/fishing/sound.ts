import { getAudioContext } from "../audio/audio-context";
import { audioBus, worldAudioAudible } from "../audio/audio-manager";

type Cue = "throw" | "land" | "tap" | "bite" | "wind" | "lift" | "catch" | "miss";
let noise: AudioBuffer | undefined;
export function fishingSound(cue: Cue) {
  const ctx = getAudioContext();
  if (!ctx || ctx.state !== "running" || !worldAudioAudible()) return;
  const out = audioBus("sfx"),
    now = ctx.currentTime;
  if (!noise || noise.sampleRate !== ctx.sampleRate) {
    noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.6), ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const air = noise;
  function play(
    delay: number,
    length: number,
    hz: number,
    end: number,
    volume: number,
    rush = false,
  ) {
    const t = now + delay,
      g = ctx!.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(volume, t + Math.min(0.026, length * 0.14));
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    g.connect(out);
    const source = rush ? ctx!.createBufferSource() : ctx!.createOscillator();
    let freq: AudioParam;
    if ("buffer" in source) {
      source.buffer = air;
      const filter = ctx!.createBiquadFilter();
      filter.type = "bandpass";
      filter.Q.value = 1.2;
      source.connect(filter).connect(g);
      freq = filter.frequency;
    } else {
      source.connect(g);
      freq = source.frequency;
    }
    freq.setValueAtTime(hz, t);
    freq.exponentialRampToValueAtTime(end, t + length);
    source.start(t);
    source.stop(t + length + 0.01);
  }
  if (cue === "throw") {
    play(0, 0.43, 800, 6700, 0.52, true);
    play(0.045, 0.16, 1610, 740, 0.072);
  } else if (cue === "wind") {
    play(0, 0.37, 4400, 950, 0.21, true);
    for (let i = 0; i < 8; i++) play(i * 0.041, 0.042, 1800 + i * 68, 600, 0.15, true);
  } else if (cue === "catch") {
    [523, 659, 784, 1046].forEach((hz, i) => play(i * 0.086, 0.4, hz, hz * 1.01, 0.085));
  } else if (cue === "miss") play(0, 0.34, 550, 195, 0.07);
  else if (cue === "tap") play(0, 0.14, 380, 695, 0.055);
  else {
    play(0, 0.47, 4800, 550, 0.44, true);
    for (let i = 0; i < 5; i++) play(0.032 * i, 0.13, 130 + i * 66, 320 + i * 127, 0.082);
    if (cue === "bite") {
      play(0, 0.21, 780, 1460, 0.13);
      play(0.116, 0.29, 1480, 1600, 0.072);
    }
    if (cue === "lift") play(0.07, 0.41, 360, 1170, 0.07);
  }
}
