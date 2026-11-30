/**
 * One-shot SFX procedural (tabrakan, rem, jejak kaki).
 * Bus terpisah dari musik — volume SFX bisa diatur sendiri.
 */

import { audioBus, audioAudible, useAudioSettings, worldAudioAudible } from "./audio-manager";
import { playTransportSound } from "./transport-sounds";
import type { FootSurface } from "./world-acoustics";
import { ensureAudioContext, getAudioContext } from "./audio-context";
import type { VehicleKind } from "@/game/traffic/traffic-math";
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
  const variant = Math.floor(Math.random() * set.body.length);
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
  layer(set.body[variant]!, 0, (truck ? 0.75 : 0.55) * (0.9 + severity * 0.1));
  // Recorded metal hit (Mixkit) when loaded; the synthesized crumple stays as the fallback.
  const recorded = playTransportSound(ctx, out, "crash", 0.12 + severity ** 1.2 * 0.5, {
    rate,
    maxSeconds: 0.5 + severity,
    release: 0.25,
  });
  if (!recorded) layer(set.metal[variant]!, 0.003, 0.04 + severity ** 1.4 * 0.5);
  if (severity > 0.6) layer(set.debris[variant]!, 0.012, ((severity - 0.6) / 0.4) * 0.24);
  thump(ctx, out, truck ? 72 : 95, (truck ? 0.5 : 0.32) * severity, truck ? 0.35 : 0.22);
}

/**
 * Hitting a pedestrian: a soft body thud on the bumper with a cloth rustle (no metal, no glass),
 * then the body landing on the road after `airTime` seconds.
 */
let lastNpcHitAt = 0;
export function playNpcHitSfx(level: number, airTime: number) {
  const ctx = getAudioContext();
  const nowMs = performance.now();
  if (!ctx || !worldAudioAudible() || nowMs - lastNpcHitAt < 250) return;
  lastNpcHitAt = nowMs;
  const out = audioBus("vehicle");
  const l = clamp01(level);
  thump(ctx, out, 78, 0.34 * (0.5 + l * 0.5), 0.16); // body against bumper
  noiseBurst(ctx, out, 0.09, 0.16 * (0.5 + l * 0.5), 520); // padded, muffled contact
  noiseBurst(ctx, out, 0.22, 0.05 * l, 2600, 0.02); // clothes rustle as the body flies
  thump(ctx, out, 62, 0.26 * (0.4 + l * 0.6), 0.2, airTime); // landing on the asphalt
  noiseBurst(ctx, out, 0.16, 0.12 * (0.4 + l * 0.6), 900, airTime); // scuff/slide
}

/** Gearbox: an upshift clunks (sport engines add an exhaust pop); a downshift is a softer click. */
export function playGearShiftSfx(up: boolean, sporty: boolean) {
  const ctx = getAudioContext();
  if (!ctx || !worldAudioAudible()) return;
  const out = audioBus("vehicle");
  // The engine's unload/reload envelope carries the shift; this is only the dull gearbox "tk"
  // under it (low, short, no bright noise). Sport engines add a muffled exhaust burble on upshift.
  noiseBurst(ctx, out, 0.035, up ? 0.07 : 0.05, 650);
  thump(ctx, out, up ? 85 : 110, up ? 0.14 : 0.09, 0.06);
  if (up && sporty) noiseBurst(ctx, out, 0.14, 0.12, 320);
}

/** Rem singkat (opsional, pelan). */
let lastBrakeAt = 0;
export async function playBrakeSfx(level = 1) {
  const ctx = getAudioContext();
  const now = performance.now();
  if (!ctx || !worldAudioAudible() || now - lastBrakeAt < 650 || level <= 0) return;
  lastBrakeAt = now;
  const out = audioBus("vehicle");
  if (playTransportSound(ctx, out, "brake", 0.19 * level)) return;
  noiseBurst(ctx, out, 0.22, 0.08 * level, 1800);
  thump(ctx, out, 220, 0.05 * level, 0.15);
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

export type WarungSfx = "arrive" | "cash" | "angry" | "visitor" | "thief" | "chapter";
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

/** Klakson: motor "tin" tipis bernada tinggi, mobil/truk dua nada lebih berat. */
export function playHornSfx(bike: boolean, level = 1) {
  const ctx = getAudioContext();
  if (!ctx || !worldAudioAudible() || level <= 0.01) return;
  const out = audioBus("vehicle");
  const rate = bike ? 1.35 : 1;
  if (playTransportSound(ctx, out, "horn", 0.23 * level, { rate })) return;
  const now = ctx.currentTime;
  const g = ctx.createGain();
  const f = ctx.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = bike ? 1500 : 900;
  f.Q.value = 1.2;
  g.gain.setValueAtTime(0, now);
  g.gain.linearRampToValueAtTime(0.16 * level, now + 0.02);
  g.gain.setValueAtTime(0.16 * level, now + 0.3);
  g.gain.linearRampToValueAtTime(0, now + 0.36);
  f.connect(g).connect(out);
  const oscs = (bike ? [440, 446] : [349, 440]).map((hz) => {
    const o = ctx.createOscillator();
    o.type = "square";
    o.frequency.value = hz;
    o.connect(f);
    o.start(now);
    o.stop(now + 0.38);
    return o;
  });
  oscs[0]!.onended = () => {
    for (const o of oscs) o.disconnect();
    f.disconnect();
    g.disconnect();
  };
}
