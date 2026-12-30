import { ensureAudioContext, getAudioContext, resumeAudioContext } from "../audio/audio-context";
import { audioBus, worldAudioAudible } from "../audio/audio-manager";
import { weapons } from "../../../relay/arena-world.mjs";

// Crack, body and room echo differ per weapon: rifle, SMG, shotgun, sniper, pistol.
const voices = [
  {
    length: 0.62,
    crack: 0.011,
    body: 0.055,
    cut: 0.34,
    low: 150,
    thump: 0.075,
    tail: 0.17,
    bolt: 0.062,
  },
  {
    length: 0.4,
    crack: 0.008,
    body: 0.036,
    cut: 0.46,
    low: 185,
    thump: 0.045,
    tail: 0.1,
    bolt: 0.045,
  },
  { length: 0.95, crack: 0.02, body: 0.12, cut: 0.2, low: 92, thump: 0.15, tail: 0.26, bolt: 0.42 },
  {
    length: 1.35,
    crack: 0.018,
    body: 0.095,
    cut: 0.28,
    low: 108,
    thump: 0.17,
    tail: 0.42,
    bolt: 0.62,
  },
  {
    length: 0.42,
    crack: 0.009,
    body: 0.042,
    cut: 0.4,
    low: 210,
    thump: 0.05,
    tail: 0.11,
    bolt: 0.055,
  },
];
const shots = new Map<number, AudioBuffer>();
function shot(ctx: AudioContext, kit: number) {
  let buffer = shots.get(kit);
  if (buffer) return buffer;
  const v = voices[kit]!,
    rate = ctx.sampleRate,
    size = Math.ceil(v.length * rate);
  buffer = ctx.createBuffer(1, size, rate);
  const out = buffer.getChannelData(0);
  // Filter coefficients are written for 48 kHz.
  const k = (c: number) => 1 - (1 - c) ** (48000 / rate);
  const cut = k(v.cut),
    dark = k(0.075);
  let body = 0,
    room = 0,
    phase = 0;
  for (let i = 0; i < size; i++) {
    const t = i / rate,
      noise = Math.random() * 2 - 1;
    body += (noise - body) * cut;
    phase += (2 * Math.PI * (42 + v.low * Math.exp(-t / 0.03))) / rate;
    let s =
      (noise - body) * 1.5 * Math.exp(-t / v.crack) +
      body * 1.9 * Math.exp(-t / v.body) +
      Math.sin(phase) * 1.15 * Math.exp(-t / v.thump);
    // The blast comes back off the containers and buildings.
    room += (noise - room) * dark;
    for (const [at, level] of [
      [0.02, 0.75],
      [0.093, 0.5],
      [0.171, 0.32],
    ] as const)
      if (t > at) s += room * level * Math.exp(-(t - at) / v.tail);
    const bolt = t - v.bolt;
    if (bolt > 0) s += (noise - body) * 0.2 * Math.exp(-bolt / 0.006);
    out[i] = Math.tanh(s * 1.35) * Math.min(1, (size - i) / (0.05 * rate));
  }
  shots.set(kit, buffer);
  return buffer;
}
let glass: AudioBuffer | undefined;
/** A pane breaking: one bright crash, then pieces ringing as they land, fewer and fewer. */
function shatter(ctx: AudioContext) {
  if (glass) return glass;
  const rate = ctx.sampleRate;
  glass = ctx.createBuffer(1, Math.ceil(1.1 * rate), rate);
  const out = glass.getChannelData(0);
  let last = 0;
  for (let i = 0; i < 0.3 * rate; i++) {
    const s = Math.random() * 2 - 1;
    out[i] = (s - last) * 0.42 * Math.exp(-i / rate / 0.045);
    last = s;
  }
  for (let n = 0; n < 46; n++) {
    const start = Math.floor(0.8 * Math.random() ** 2 * rate),
      step = (2 * Math.PI * (2300 + Math.random() * 6200)) / rate,
      ring = (0.018 + Math.random() * 0.05) * rate,
      level = (0.06 + Math.random() * 0.13) * Math.exp(-start / rate / 0.5);
    for (let i = 0; i < ring * 6 && start + i < out.length; i++)
      out[start + i]! += Math.sin(step * i) * level * Math.exp(-i / ring);
  }
  return glass;
}
let noise: AudioBuffer | undefined;
function hiss(ctx: AudioContext) {
  if (noise) return noise;
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const out = noise.getChannelData(0);
  for (let i = 0; i < out.length; i++) out[i] = Math.random() * 2 - 1;
  return noise;
}
/** Metal clicks for a reload: magazine out, magazine in, bolt home. */
function clicks(ctx: AudioContext, seconds: number, bus: AudioNode, level: number) {
  for (const [part, freq, gainAt] of [
    [0.12, 1900, 0.7],
    [0.62, 1300, 1],
    [0.86, 2400, 0.9],
    [0.91, 1700, 0.8],
  ] as const) {
    const at = ctx.currentTime + seconds * part;
    const source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      gain = ctx.createGain();
    source.buffer = shot(ctx, 4);
    filter.type = "bandpass";
    filter.frequency.value = freq;
    filter.Q.value = 3.5;
    gain.gain.setValueAtTime(level * gainAt, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.05);
    source.connect(filter).connect(gain).connect(bus);
    source.start(at, 0, 0.06);
  }
}
/** The city HUD suspends audio as it unmounts, so the arena keeps the context running itself. */
export function bindSound() {
  const wake = () => {
    if (!document.hidden) void resumeAudioContext();
  };
  const visibility = () => {
    if (document.hidden)
      void getAudioContext()
        ?.suspend()
        .catch(() => undefined);
    else wake();
  };
  const gestures = ["pointerdown", "pointerup", "touchend", "click", "keydown"] as const;
  wake();
  for (const name of gestures) window.addEventListener(name, wake, { passive: true });
  document.addEventListener("visibilitychange", visibility);
  return () => {
    for (const name of gestures) window.removeEventListener(name, wake);
    document.removeEventListener("visibilitychange", visibility);
  };
}
let blade: AudioBuffer | undefined;
export async function warmBlade() {
  if (blade) return;
  const ctx = ensureAudioContext();
  const file = await fetch("/assets/arena/kaldera-blade.mp3");
  if (file.ok) blade = await ctx.decodeAudioData(await file.arrayBuffer());
}
type Ear = { distance: number; pan: number };
export function sound(kind: string, kit: number, own: boolean, ear?: Ear) {
  const ctx = getAudioContext();
  if ((kind === "damage" && !own) || !ctx || !worldAudioAudible()) return;
  const bus = audioBus("sfx");
  const near = own || !ear ? 1 : 1 / (1 + ear.distance / 11);
  if (
    kind.startsWith("cut") ||
    kind.startsWith("heavy") ||
    kind === "steel" ||
    kind === "steelBig"
  ) {
    if (!blade) return;
    // Two swishes and a separate ring, so a miss never sounds like contact.
    const contact = kind.startsWith("steel");
    const heavy = kind === "cut3" || kind.startsWith("heavy") || kind === "steelBig";
    const offset = contact ? 1.28 : kind === "cut2" || heavy ? 0.64 : 0;
    const source = ctx.createBufferSource(),
      gain = ctx.createGain(),
      pan = ctx.createStereoPanner();
    source.buffer = blade;
    source.playbackRate.value =
      (contact ? (heavy ? 0.68 : 0.85) : heavy ? 0.81 : 1.09) + Math.random() * 0.08;
    gain.gain.value = (contact ? 0.43 : 0.71) * (own ? 1 : 0.45 * near);
    pan.pan.value = own || !ear ? 0 : ear.pan * 0.8;
    source.connect(gain).connect(pan).connect(bus);
    source.start(0, offset, 0.635);
    return;
  }
  if (kind === "shot" || kind === "hit") {
    const source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      gain = ctx.createGain(),
      pan = ctx.createStereoPanner();
    source.buffer = shot(ctx, kit);
    // Small pitch changes keep automatic fire from sounding like a loop.
    source.playbackRate.value = 0.96 + Math.random() * 0.08;
    filter.type = "lowpass";
    filter.frequency.value = own ? 18000 : 1400 + 14000 * near * near;
    gain.gain.value = [0.3, 0.25, 0.42, 0.44, 0.27][kit]! * near;
    pan.pan.value = own || !ear ? 0 : ear.pan * 0.8;
    source.connect(filter).connect(gain).connect(pan).connect(bus);
    source.start();
    return;
  }
  if (kind === "collapse") {
    const source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      gain = ctx.createGain(),
      pan = ctx.createStereoPanner();
    source.buffer = hiss(ctx);
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(1350, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(160, ctx.currentTime + 0.56);
    gain.gain.setValueAtTime(near * 0.85, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.76);
    pan.pan.value = (ear?.pan ?? 0) * 0.8;
    source.connect(filter).connect(gain).connect(pan).connect(bus);
    source.start();
    return;
  }
  if (kind === "shatter") {
    const source = ctx.createBufferSource(),
      gain = ctx.createGain(),
      pan = ctx.createStereoPanner();
    source.buffer = shatter(ctx);
    source.playbackRate.value = 0.88 + Math.random() * 0.24;
    gain.gain.value = 0.55 * near;
    pan.pan.value = (ear?.pan ?? 0) * 0.8;
    source.connect(gain).connect(pan).connect(bus);
    source.start();
    return;
  }
  if (kind === "whizz") {
    // The crack of a passing round, falling in pitch as it leaves.
    const source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      gain = ctx.createGain(),
      pan = ctx.createStereoPanner(),
      at = ctx.currentTime;
    source.buffer = shot(ctx, 1);
    source.playbackRate.value = 1.5 + Math.random() * 0.3;
    filter.type = "bandpass";
    filter.Q.value = 2.2;
    filter.frequency.setValueAtTime(5200, at);
    filter.frequency.exponentialRampToValueAtTime(1300, at + 0.13);
    gain.gain.setValueAtTime(0.5 * near, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.15);
    pan.pan.value = (ear?.pan ?? 0) * 0.9;
    source.connect(filter).connect(gain).connect(pan).connect(bus);
    source.start(at, 0, 0.16);
    return;
  }
  if (kind === "step") {
    const source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      gain = ctx.createGain(),
      pan = ctx.createStereoPanner();
    source.buffer = shot(ctx, 4);
    source.playbackRate.value = 0.55 + Math.random() * 0.12;
    filter.type = "lowpass";
    filter.frequency.value = own ? 380 : 620;
    gain.gain.setValueAtTime(own ? 0.13 : 0.55 * near, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.11);
    pan.pan.value = own ? 0 : (ear?.pan ?? 0) * 0.85;
    source.connect(filter).connect(gain).connect(pan).connect(bus);
    source.start(0, 0, 0.12);
    return;
  }
  if (["pin", "clink", "throw", "smoke", "scratch", "crack"].includes(kind)) {
    // Pin and bounce are small metal, a throw is a swish, and a smoke hisses for a while.
    const [from, to, length, level] = {
      pin: [3600, 5200, 0.09, 0.5],
      clink: [2900, 2300, 0.1, 0.6],
      throw: [500, 1500, 0.22, 0.8],
      smoke: [5200, 2600, 2.4, 0.5],
      scratch: [4600, 2500, 0.2, 0.7],
      crack: [7600, 4200, 0.4, 1],
    }[kind] as [number, number, number, number];
    const source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      gain = ctx.createGain(),
      pan = ctx.createStereoPanner(),
      at = ctx.currentTime;
    source.buffer = hiss(ctx);
    source.loop = true;
    filter.type = "bandpass";
    filter.Q.value = ["pin", "clink", "scratch", "crack"].includes(kind) ? 9 : 0.9;
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + length);
    gain.gain.setValueAtTime(level * near, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    pan.pan.value = own || !ear ? 0 : ear.pan * 0.8;
    source.connect(filter).connect(gain).connect(pan).connect(bus);
    source.start(at, Math.random());
    source.stop(at + length);
    return;
  }
  if (kind === "badge") {
    // A short rising call. Rarer badges climb further.
    for (let i = 0; i <= Math.min(kit, 3); i++) {
      const at = ctx.currentTime + 0.1 + i * 0.075;
      for (const [ratio, level] of [
        [1, 0.075],
        [1.5, 0.04],
      ] as const) {
        const osc = ctx.createOscillator(),
          gain = ctx.createGain();
        osc.type = "square";
        osc.frequency.value = 392 * ratio * 2 ** ((i * 4) / 12);
        gain.gain.setValueAtTime(level, at);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.24);
        osc.connect(gain).connect(bus);
        osc.start(at);
        osc.stop(at + 0.24);
      }
    }
    return;
  }
  if (kind === "reload") {
    if (own || near > 0.5) clicks(ctx, weapons[kit]!.reload, bus, (own ? 0.5 : 0.2) * near);
    return;
  }
  if (kind === "boom" || kind === "blast") {
    // A shotgun blast played far too slowly makes a deep explosion.
    const source = ctx.createBufferSource(),
      gain = ctx.createGain(),
      pan = ctx.createStereoPanner();
    source.buffer = shot(ctx, 2);
    source.playbackRate.value = kind === "blast" ? 0.3 : 0.46;
    const loud = 1 / (1 + (ear?.distance ?? 0) / 24);
    gain.gain.value = (kind === "blast" ? 0.9 : 0.6) * loud;
    pan.pan.value = (ear?.pan ?? 0) * 0.7;
    source.connect(gain).connect(pan).connect(bus);
    source.start();
    return;
  }
  const heavy =
    kind === "damage" ||
    kind === "hurt" ||
    kind === "stagger" ||
    kind === "slam" ||
    kind === "out" ||
    kind === "wind";
  const duration =
    kind === "mark" || kind === "beep"
      ? 0.07
      : kind === "head"
        ? 0.16
        : kind === "hurt"
          ? 0.16
          : heavy
            ? 0.44
            : 0.26;
  const freq = heavy
    ? 98
    : kind === "parry"
      ? 1260
      : kind === "mark" || kind === "beep"
        ? 1680
        : kind === "head"
          ? 2350
          : kind === "kill" || kind === "taken" || kind === "defused"
            ? 990
            : 620;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator(),
    gain = ctx.createGain();
  // For "kill", kit counts the earlier kills of the streak. Each one rings a tone higher.
  if (kind === "kill") osc.detune.value = Math.min(kit, 5) * 200;
  osc.type = heavy ? "sawtooth" : "triangle";
  osc.frequency.setValueAtTime(freq, t);
  if (kind === "kill" || kind === "taken" || kind === "defused")
    osc.frequency.setValueAtTime(1485, t + 0.09);
  else
    osc.frequency.exponentialRampToValueAtTime(freq * (kind === "hook" ? 2 : 0.21), t + duration);
  gain.gain.setValueAtTime(own ? 0.085 : 0.029 * near, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(gain).connect(bus);
  osc.start(t);
  osc.stop(t + duration);
}
