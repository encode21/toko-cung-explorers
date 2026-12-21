import type { RideKind } from "./ride-engine-params";

// Speed of the starter motor, peak revs once combustion catches, and time back to idle.
const profiles = {
  regular: { rate: 1, rev: 0.34, settle: 0.59 },
  luxury: { rate: 0.91, rev: 0.27, settle: 0.72 },
  sport: { rate: 1.19, rev: 0.53, settle: 0.74 },
  m4: { rate: 1, rev: 0.54, settle: 1.65 },
  skyline: { rate: 0.66, rev: 0.36, settle: 1.16 },
  nsx: { rate: 1, rev: 0.47, settle: 1.24 },
  gsx: { rate: 1, rev: 0.44, settle: 1.38 },
  rotary: { rate: 1, rev: 0.4, settle: 1.32 },
  supra: { rate: 0.96, rev: 0.42, settle: 0.93 },
  spider: { rate: 1.33, rev: 0.67, settle: 0.86 },
  raptor: { rate: 0.75, rev: 0.225, settle: 0.88 },
  diesel: { rate: 0.79, rev: 0.3, settle: 0.82 },
  truck: { rate: 0.69, rev: 0.27, settle: 0.96 },
  light: { rate: 1.1, rev: 0.38, settle: 0.45 },
};

export function starterProfile(kind: RideKind, model?: string) {
  switch (kind) {
    case "car":
      if (model === "cung-raptor") return profiles.raptor;
      if (model === "double-cabin") return profiles.diesel;
      return model === "luxury-van" || model === "cung-imperial"
        ? profiles.luxury
        : profiles.regular;
    case "sport-car":
      if (model === "cung-m4-csl") return profiles.m4;
      if (model === "cung-nsx") return profiles.nsx;
      if (model === "cung-eclipse-gsx") return profiles.gsx;
      if (model === "cung-rx7") return profiles.rotary;
      if (model === "cung-supra") return profiles.supra;
      if (model === "sport") return profiles.skyline;
      return model === "cung-velocity" ? profiles.spider : profiles.sport;
    case "diesel":
    case "truck":
      return profiles[kind];
    case "bajaj":
      return profiles.light;
    default:
      return undefined; // Electric drive and bikes have no ignition cue.
  }
}

// Only needed if the local recording hasn't decoded yet. Motor whine slows under
// each compression stroke, followed by the first few exhaust pulses.
function crankFallback(ctx: BaseAudioContext) {
  const sample = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.84), ctx.sampleRate);
  const data = sample.getChannelData(0);
  let phase = 0;
  for (let i = 0; i < data.length; i++) {
    const t = i / ctx.sampleRate;
    const stroke = Math.sin(2 * Math.PI * (6 * t + 2 * t * t));
    phase += (2 * Math.PI * (290 + 185 * Math.min(1, t * 8) - 52 * stroke)) / ctx.sampleRate;
    const drive = Math.max(0, Math.min(1, (0.43 - t) * 18));
    const motor = Math.sin(phase) + 0.55 * Math.sin(phase * 2) + 0.25 * Math.sin(phase * 3);
    const fire = 2 * Math.PI * (56 * t + 45 * t * t);
    data[i] =
      0.12 * drive * (1 + 0.5 * stroke) * motor +
      0.25 * (1 - drive) * (Math.sin(fire) + 0.4 * Math.sin(fire * 2));
  }
  return sample;
}

export function startRideStarter(
  ctx: BaseAudioContext,
  output: AudioNode,
  kind: RideKind,
  model: string | undefined,
  sample: AudioBuffer | { bank: AudioBuffer; offset: number; end: number } | undefined,
) {
  const profile = starterProfile(kind, model);
  if (!profile) return;
  // The key turns at 0.71 s in car-start.mp3, and the engine catches at 1.10 s.
  // Fade its generic tail under the actual vehicle's own engine layers.
  const { bank, offset, duration } =
    sample && "bank" in sample
      ? { ...sample, duration: sample.end - sample.offset }
      : { bank: sample, offset: sample ? 0.71 : 0, duration: 0 };
  const now = ctx.currentTime;
  const catchAt = now + 0.39 / profile.rate;
  // These cars have their own recorded idle. Keep only the key and starter motor.
  const dedicated =
    profile === profiles.m4 ||
    profile === profiles.skyline ||
    profile === profiles.raptor ||
    profile === profiles.spider ||
    profile === profiles.nsx ||
    profile === profiles.gsx ||
    profile === profiles.rotary ||
    profile === profiles.supra;
  const end = duration ? now + duration : dedicated ? catchAt + 0.235 : now + 0.84 / profile.rate;
  const source = ctx.createBufferSource();
  const level = ctx.createGain();
  source.buffer = bank ?? crankFallback(ctx);
  source.playbackRate.value = profile.rate;
  level.gain.setValueAtTime(0, now);
  level.gain.linearRampToValueAtTime(0.48, now + 0.012);
  if (duration) {
    // Let the recorded engine catch and settle, then crossfade into its idle loop.
    level.gain.setValueAtTime(0.48, end - 0.52);
  } else {
    level.gain.setValueAtTime(0.48, catchAt - 0.05);
    level.gain.linearRampToValueAtTime(0.19, catchAt);
  }
  level.gain.linearRampToValueAtTime(0, end);
  source.connect(level).connect(output);
  const release = () => {
    source.onended = null;
    source.disconnect();
    level.disconnect();
  };
  source.onended = release;
  source.start(now, offset);
  source.stop(end);
  let driving = false;
  return {
    endsAt: duration ? end : catchAt + profile.settle,
    stop() {
      if (!source.onended) return;
      if (dedicated) {
        const t = ctx.currentTime;
        level.gain.cancelScheduledValues(t);
        level.gain.setTargetAtTime(0, t, 0.002);
        source.stop(t + 0.015);
        return;
      }
      source.stop();
      release();
    },
    // The flare is audio only. As soon as the player drives, real RPM takes over.
    flare(time: number, moving: boolean) {
      if (duration && moving && !driving) {
        level.gain.cancelScheduledValues(time);
        level.gain.setTargetAtTime(0, time, 0.035);
      }
      driving ||= moving;
      if (driving) return;
      if (duration) {
        // The bank already contains a flare. Leave the tachometer at real RPM.
        return { volume: Math.min(1, Math.max(0, 1 + (time - end) / 0.55)), power: 0, rev: 0 };
      }
      const t = (time - catchAt) / profile.settle;
      if (t >= 1) return;
      const rise = Math.min(1, Math.max(0, t / 0.18));
      const power = rise * (1 - Math.max(0, (t - 0.18) / 0.82)) ** 2;
      return {
        volume: Math.min(1, Math.max(0, (time - catchAt + 0.07) / 0.16)),
        power,
        rev: profile.rev,
      };
    },
  };
}
