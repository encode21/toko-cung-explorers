/**
 * One-shot SFX procedural (tabrakan, rem, jejak kaki).
 * Bus terpisah dari musik — volume SFX bisa diatur sendiri.
 */

import { audioBus, audioAudible, useAudioSettings, worldAudioAudible } from "./audio-manager";
import { playTransportSound } from "./transport-sounds";
import type { FootSurface } from "./world-acoustics";
import { ensureAudioContext, getAudioContext } from "./audio-context";
import type { VehicleKind } from "@/game/traffic/traffic-math";
import { HORNS } from "./vehicle-horns";
import { sharedNoise } from "./sound-palette";
import { crashBuffers } from "./crash-synth";

const VOLUME_KEY = "tokocung-explorers-sfx-volume";
const BUS_PEAK = 0.85;

let sfxBus: GainNode | null = null;
let lastImpactAt = 0;
let volume = 0.85;

function clamp01(v: number) {
  return Math.min(1, Math.max(0, v));
}

function loadVolume() {
  try {
    const raw = localStorage.getItem(VOLUME_KEY);
    if (raw != null) return clamp01(Number(raw));
  } catch {
    /* ignore */
  }
  return 0.85;
}

function saveVolume(value: number) {
  try {
    localStorage.setItem(VOLUME_KEY, String(value));
  } catch {
    /* ignore */
  }
}

function applyBusGain() {
  if (sfxBus) sfxBus.gain.value = BUS_PEAK;
}

function bus() {
  const ctx = ensureAudioContext();
  if (!sfxBus) {
    volume = loadVolume();
    sfxBus = ctx.createGain();
    applyBusGain();
    sfxBus.connect(audioBus("sfx"));
  }
  return { ctx, bus: sfxBus };
}

export function setSfxVolume(next: number) {
  volume = clamp01(next);
  saveVolume(volume);
  useAudioSettings.getState().setVolume("sfx", volume);
}

export function getSfxVolume() {
  return useAudioSettings.getState().sfx;
}

const noiseBuffers = new Map<number, AudioBuffer>();

function noiseBurst(
  ctx: AudioContext,
  destination: AudioNode,
  duration: number,
  peak: number,
  lowpass: number,
  delay = 0,
) {
  let buffer = noiseBuffers.get(duration);
  if (!buffer) {
    const samples = Math.max(1, Math.floor(ctx.sampleRate * duration));
    buffer = ctx.createBuffer(1, samples, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < samples; i++) {
      const t = i / samples;
      data[i] = (Math.random() * 2 - 1) * (1 - t) * (1 - t);
    }
    noiseBuffers.set(duration, buffer);
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = lowpass;
  const g = ctx.createGain();
  const now = ctx.currentTime + delay;
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(peak, now + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  src.connect(filter);
  filter.connect(g);
  g.connect(destination);
  src.onended = () => {
    src.disconnect();
    filter.disconnect();
    g.disconnect();
  };
  src.start(now);
  src.stop(now + duration + 0.02);
}

function thump(
  ctx: AudioContext,
  destination: AudioNode,
  freq: number,
  peak: number,
  duration: number,
  delay = 0,
) {
  const osc = ctx.createOscillator();
  osc.type = "sine";
  const g = ctx.createGain();
  const now = ctx.currentTime + delay;
  osc.frequency.setValueAtTime(freq, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.45), now + duration);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(peak, now + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(g);
  g.connect(destination);
  osc.onended = () => {
    osc.disconnect();
    g.disconnect();
  };
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

/** Short overlapping rasps along a panel, without the crash thump or glass. */
export function playScrapeSfx(level: number) {
  const ctx = getAudioContext();
  if (!ctx || !worldAudioAudible()) return;
  const out = audioBus("vehicle");
  const gain = clamp01(level);
  for (let i = 0; i < 5; i++)
    noiseBurst(
      ctx,
      out,
      0.15,
      gain * (0.08 + Math.random() * 0.09),
      1600 + Math.random() * 3400,
      i * 0.038,
    );
}

/** Bunyi tabrakan — truk lebih berat/keras dari mobil. */
export async function playImpactSfx(kind: VehicleKind = "car", level = 1) {
  const ctx = getAudioContext();
  if (!ctx || !worldAudioAudible()) return;
  const nowMs = performance.now();
  if (nowMs - lastImpactAt < 180) return;
  lastImpactAt = nowMs;

  const out = audioBus("vehicle");
  const truck = kind === "truck";
  // Chassis thud + crumpling metal, and flying debris on hard hits; heavier = slower playback.
  const severity = clamp01(level);
  const set = crashBuffers(ctx);
  const variant = Math.floor(Math.random() * 3);
  const body = set.body(variant);
  const rate = (1.16 - severity * 0.24) * (0.96 + Math.random() * 0.08) * (truck ? 0.78 : 1);
  const now = ctx.currentTime;
  const layer = (buffer: AudioBuffer, delay: number, gain: number) => {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(g).connect(out);
    src.onended = () => {
      src.disconnect();
      g.disconnect();
    };
    src.start(now + delay);
  };
  layer(body, 0, (truck ? 0.75 : 0.55) * (0.9 + severity * 0.1));
  // Recorded metal hit (Mixkit) when loaded; the synthesized crumple stays as the fallback.
  const recorded = playTransportSound(ctx, out, "crash", 0.12 + severity ** 1.2 * 0.5, {
    rate,
    maxSeconds: 0.5 + severity,
    release: 0.25,
  });
  if (!recorded) layer(set.metal(variant), 0.003, 0.04 + severity ** 1.4 * 0.5);
  if (severity > 0.6) layer(set.debris(variant), 0.012, ((severity - 0.6) / 0.4) * 0.24);
  thump(ctx, out, truck ? 72 : 95, (truck ? 0.5 : 0.32) * severity, truck ? 0.35 : 0.22);
}

/** A single muffled contact for people. Ignore parking-speed nudges. */
let lastNpcHitAt = -Infinity;
export function playNpcHitSfx(speed: number, proximity = 1) {
  const level = clamp01((Math.abs(speed) - 1) / 7) * clamp01(proximity);
  if (level < 0.02) return;
  const ctx = getAudioContext();
  const nowMs = performance.now();
  if (!ctx || !worldAudioAudible() || nowMs - lastNpcHitAt < 400) return;
  lastNpcHitAt = nowMs;
  const out = audioBus("vehicle");
  thump(ctx, out, 116, 0.11 * level, 0.105);
  noiseBurst(ctx, out, 0.075, 0.055 * level, 780);
}

/** Short road scuff for nearby ambient traffic. Ridden vehicles use continuous tire contact. */
let lastBrakeAt = 0;
export async function playBrakeSfx(level = 1) {
  const ctx = getAudioContext();
  const now = performance.now();
  if (!ctx || !worldAudioAudible() || now - lastBrakeAt < 650 || level <= 0) return;
  lastBrakeAt = now;
  const out = audioBus("vehicle");
  noiseBurst(ctx, out, 0.31, 0.075 * level, 640);
  noiseBurst(ctx, out, 0.19, 0.024 * level, 1100, 0.045);
}

/** Air torn by a fist or a foot. */
export function playSwingSfx(level: number, heavy = false) {
  const ctx = getAudioContext();
  if (!ctx || !audioAudible() || level <= 0.02) return;
  noiseBurst(ctx, bus().bus, heavy ? 0.2 : 0.13, 0.05 * level, heavy ? 700 : 1300);
}
/** A dull body blow with a short slap on top. */
export function playBlowSfx(level: number, step: number) {
  const ctx = getAudioContext();
  if (!ctx || !audioAudible() || level <= 0.02) return;
  const { bus: out } = bus();
  thump(
    ctx,
    out,
    [150, 122, 92, 105][step]!,
    [0.24, 0.32, 0.46, 0.4][step]! * level,
    0.1 + 0.04 * step,
  );
  noiseBurst(ctx, out, 0.05, 0.13 * level, 2600);
}

let lastSkidAt = 0;
/** Locked tyres of a car that has to stop at once: rubber squealing lower as it slows down. */
export function playSkidSfx(level = 1) {
  const ctx = getAudioContext();
  const now = performance.now();
  if (!ctx || !worldAudioAudible() || now - lastSkidAt < 1400 || level <= 0) return;
  lastSkidAt = now;
  const out = audioBus("vehicle");
  const t = ctx.currentTime,
    length = 0.95;
  const src = ctx.createBufferSource();
  src.buffer = sharedNoise(ctx);
  const nodes: AudioNode[] = [src];
  for (const [hz, q, peak] of [
    [860, 25, 1.1],
    [1540, 34, 0.55],
  ] as const) {
    const rubber = ctx.createBiquadFilter();
    rubber.type = "bandpass";
    rubber.Q.value = q;
    rubber.frequency.setValueAtTime(hz, t);
    rubber.frequency.linearRampToValueAtTime(hz * 0.74, t + length);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak * level, t + 0.05);
    g.gain.setValueAtTime(peak * level, t + length * 0.6);
    g.gain.linearRampToValueAtTime(0, t + length);
    src.connect(rubber).connect(g).connect(out);
    nodes.push(rubber, g);
  }
  noiseBurst(ctx, out, 0.7, 0.06 * level, 900);
  src.onended = () => nodes.forEach((n) => n.disconnect());
  src.start(t, Math.random() * 0.5, length);
}

let lastStepAt = 0;
let stepSide = 0;

/** Jejak kaki pelan — kiri/kanan sedikit beda pitch. */
export function playFootstepSfx(intensity = 1, surface: FootSurface = "asphalt") {
  const audio = getAudioContext();
  if (!audio || !audioAudible()) return;
  const nowMs = performance.now();
  if (nowMs - lastStepAt < 90) return;
  lastStepAt = nowMs;

  const { ctx, bus: out } = bus();
  const side = stepSide++ % 2;
  const amp = 0.045 + Math.min(1, intensity) * 0.055;
  const base =
    (side === 0 ? 95 : 108) * (surface === "tile" ? 1.5 : surface === "warehouse" ? 0.85 : 1);
  const jitter = (Math.random() - 0.5) * 12;
  noiseBurst(
    ctx,
    out,
    0.05,
    amp * 0.55,
    (surface === "tile"
      ? 2400
      : surface === "concrete"
        ? 1700
        : surface === "warehouse"
          ? 800
          : 1100) +
      side * 150,
  );
  thump(ctx, out, base + jitter, amp, 0.07);
}

/** Leaves brushing past: a few dry, airy strokes of uneven length. */
export function playRustleSfx(intensity = 1) {
  if (!getAudioContext() || !audioAudible()) return;
  const { ctx, bus: out } = bus();
  const level = 0.5 + 0.5 * Math.min(1, intensity);
  // Keep only the hiss. The low half of the noise would read as another footstep.
  const hiss = ctx.createBiquadFilter();
  hiss.type = "highpass";
  hiss.frequency.value = 1900 + Math.random() * 700;
  hiss.connect(out);
  for (const [duration, delay, peak] of [
    [0.24, 0, 0.1],
    [0.16, 0.07, 0.07],
    [0.31, 0.13, 0.055],
  ] as const)
    noiseBurst(
      ctx,
      hiss,
      duration,
      peak * level * (0.7 + 0.6 * Math.random()),
      5200 + 2600 * Math.random(),
      delay + 0.03 * Math.random(),
    );
  setTimeout(() => hiss.disconnect(), 700);
}

/** A tyre letting go: a dull bang, then the air hissing out. */
export function playBurstSfx() {
  const ctx = getAudioContext();
  if (!ctx || !worldAudioAudible()) return;
  const out = audioBus("vehicle");
  thump(ctx, out, 120, 0.5, 0.16);
  noiseBurst(ctx, out, 0.09, 0.42, 2600);
  for (let i = 0; i < 4; i++) noiseBurst(ctx, out, 0.3, 0.13 - i * 0.028, 7000, 0.06 + i * 0.22);
}

/** One hoof on packed sand: a dull knock with a little grit. Fore and hind hooves differ in pitch. */
export function playHoofSfx(level: number, fore: boolean) {
  if (!getAudioContext() || !audioAudible() || level < 0.03) return;
  const { ctx, bus: out } = bus();
  const pitch = (fore ? 190 : 150) * (0.94 + Math.random() * 0.12);
  thump(ctx, out, pitch, 0.16 * level, 0.085);
  noiseBurst(ctx, out, 0.06, 0.07 * level, fore ? 1500 : 1100);
}

/** Short enveloped tone at `start` seconds from now (warung jingles). */
function tone(
  ctx: AudioContext,
  destination: AudioNode,
  freq: number,
  start: number,
  duration: number,
  peak: number,
  type: OscillatorType = "triangle",
) {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.value = freq;
  const g = ctx.createGain();
  const t = ctx.currentTime + start;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(g);
  g.connect(destination);
  osc.onended = () => {
    osc.disconnect();
    g.disconnect();
  };
  osc.start(t);
  osc.stop(t + duration + 0.02);
}

export type WarungSfx = "arrive" | "cash" | "angry" | "visitor" | "thief" | "chapter" | "toll";
// [freq Hz, start s, duration s, peak, wave]
const WARUNG_NOTES: Record<WarungSfx, [number, number, number, number, OscillatorType?][]> = {
  arrive: [
    [1319, 0, 0.35, 0.12],
    [988, 0.16, 0.45, 0.1],
  ],
  cash: [
    [1568, 0, 0.12, 0.1, "square"],
    [2093, 0.07, 0.32, 0.12],
  ],
  angry: [
    [220, 0, 0.22, 0.1, "sawtooth"],
    [165, 0.18, 0.3, 0.1, "sawtooth"],
  ],
  visitor: [
    [784, 0, 0.18, 0.1],
    [988, 0.13, 0.18, 0.1],
    [1175, 0.26, 0.32, 0.11],
  ],
  thief: [
    [880, 0, 0.16, 0.11, "square"],
    [660, 0.18, 0.16, 0.11, "square"],
    [880, 0.36, 0.16, 0.11, "square"],
    [660, 0.54, 0.2, 0.11, "square"],
  ],
  toll: [
    [1760, 0, 0.09, 0.12, "square"],
    [2349, 0.12, 0.18, 0.12, "square"],
  ],
  chapter: [
    [523, 0, 0.2, 0.1],
    [659, 0.12, 0.2, 0.1],
    [784, 0.24, 0.2, 0.1],
    [1047, 0.36, 0.55, 0.12],
  ],
};
const lastWarungAt = new Map<WarungSfx, number>();

/** Warung cues on the SFX bus (follows SFX volume, master and mute). */
export function playWarungSfx(kind: WarungSfx) {
  if (!getAudioContext() || !audioAudible()) return;
  const nowMs = performance.now();
  if (nowMs - (lastWarungAt.get(kind) ?? 0) < 250) return;
  lastWarungAt.set(kind, nowMs);
  const { ctx, bus: out } = bus();
  for (const [freq, start, duration, peak, type] of WARUNG_NOTES[kind])
    tone(ctx, out, freq, start, duration, peak, type);
  if (kind === "cash") noiseBurst(ctx, out, 0.06, 0.05, 5000);
}

export function playHornSfx(model: keyof typeof HORNS, level = 1) {
  const ctx = getAudioContext();
  if (!ctx || !worldAudioAudible() || level <= 0.01) return;
  const out = audioBus("vehicle");
  const [tones, resonance, duration] = HORNS[model];
  // Keep the mechanical attack from the recording underneath the tuned notes.
  playTransportSound(ctx, out, "horn", 0.08 * level, { rate: tones[0]! / 349, maxSeconds: 0.09 });
  const now = ctx.currentTime;
  const g = ctx.createGain();
  const f = ctx.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = resonance;
  f.Q.value = 1.1;
  const peak = (tones.length === 1 ? 0.22 : 0.15) * level;
  g.gain.setValueAtTime(0, now);
  g.gain.linearRampToValueAtTime(peak, now + 0.015);
  g.gain.setValueAtTime(peak, now + duration - 0.05);
  g.gain.linearRampToValueAtTime(0, now + duration);
  f.connect(g).connect(out);
  const oscs = tones.map((hz) => {
    const o = ctx.createOscillator();
    o.type = "square";
    o.frequency.setValueAtTime(hz * 0.96, now);
    o.frequency.linearRampToValueAtTime(hz, now + 0.025);
    o.connect(f);
    o.start(now);
    o.stop(now + duration);
    return o;
  });
  oscs[0]!.onended = () => {
    for (const o of oscs) o.disconnect();
    f.disconnect();
    g.disconnect();
  };
}
