import type { GtrFrame } from "./gtr-engine";

// R32 GT-R Soundmod on Spa, supplied recording. Each segment is flattened to
// a steady firing frequency and looped across a whole number of firing pulses.
// Offsets in seconds also work when decodeAudioData resamples for the device.
const PULL = [
  { start: 0, hz: 60 },
  { start: 0.8, hz: 120 },
  { start: 1, hz: 195 },
  { start: 1.4, hz: 250 },
  { start: 2, hz: 300 },
  { start: 2.8, hz: 344 },
  { start: 3.55, hz: 368 },
];
const LIMITER = 4.3;
const OVERRUN = 5.5;
// Attack offsets in the 1.2 s two-step loop. The double hit at 647/681 ms
// reads as one longer plume. This loop is already running before the pedal press.
const CUTS = [0.083, 0.205, 0.328, 0.398, 0.527, 0.647, 0.79, 0.884, 1.001, 1.118];
function limiterPhase(elapsed: number) {
  const period = OVERRUN - LIMITER;
  const t = Math.max(0, elapsed) % period;
  let index = CUTS.length - 1;
  while (index >= 0 && t < CUTS[index]!) index--;
  const last = index < 0 ? CUTS[CUTS.length - 1]! - period : CUTS[index]!;
  return (t - last) / (last === 0.647 ? 0.112 : 0.086);
}

const TURBO = 6.3;
const DURATION = TURBO + 0.645;
const unit = (value: number) => Math.min(1, Math.max(0, value));
let bank: AudioBuffer | undefined;
let loading: Promise<void> | undefined;

export function preloadGtrEngine(ctx: BaseAudioContext) {
  if (bank) return;
  loading ??= fetch("/assets/audio/engine/gtr-r34.wav")
    .then(async (response) => {
      if (!response.ok) return;
      const decoded = await ctx.decodeAudioData(await response.arrayBuffer());
      if (Math.abs(decoded.duration - DURATION) < 0.001) bank = decoded;
    })
    .catch(() => {
      // Keep the procedural voice. Retry on the next boarding.
    })
    .finally(() => {
      loading = undefined;
    });
  return loading;
}

export function createGtrRecording(ctx: BaseAudioContext, output: AudioNode) {
  if (!bank) return;
  const sample = bank;
  const bus = ctx.createGain();
  bus.connect(output);
  const exhaust = ctx.createGain();
  exhaust.gain.value = 0;
  exhaust.connect(bus);
  const startAt = ctx.currentTime;
  const loop = (start: number, end: number) => {
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    gain.gain.value = 0;
    source.buffer = sample;
    source.loop = true;
    source.loopStart = start;
    source.loopEnd = end;
    source.connect(gain).connect(exhaust);
    source.start(startAt, start);
    return { source, gain: gain.gain };
  };
  const pull = PULL.map(({ start }, i) => loop(start, PULL[i + 1]?.start ?? LIMITER));
  const limiter = loop(LIMITER, OVERRUN);
  const coast = loop(OVERRUN, TURBO);
  const shots = new Set<AudioBufferSourceNode>();

  // The short exhaust cut and flutter are one event, independent of the
  // throttle envelope. A lift under boost vents less than a full shift.
  function vent(now: number, power: number) {
    const source = ctx.createBufferSource();
    source.buffer = sample;
    const level = ctx.createGain();
    level.gain.value = 0.51 * power;
    source.playbackRate.value = 0.87 + 0.13 * power;
    source.connect(level).connect(bus);
    shots.add(source);
    source.onended = () => {
      shots.delete(source);
      source.disconnect();
      level.disconnect();
    };
    source.start(now, TURBO);
  }

  let first = true;
  return {
    tune({ box, mix, motor, now, launch, blip, release }: GtrFrame) {
      if (release) vent(now, release);
      // Match the low growl and the ~368 Hz exhaust note just before redline.
      const hz = 10 + 420 * unit(box.rpm) + 48 * blip;
      const gas = launch ? 1 : unit(box.load / 0.4) * (1 - box.lift);
      const overrun = (1 - gas) * unit((box.rpm - 0.15) / 0.2) * (1 - 0.35 * blip);
      const drive = mix.limiting ? 0 : Math.sqrt(1 - overrun);
      for (let i = 0; i < pull.length; i++) {
        const layer = pull[i]!;
        const pitch = PULL[i]!.hz;
        const adjacent = PULL[hz < pitch ? i - 1 : i + 1]?.hz;
        const distance = adjacent === undefined ? 0 : unit((hz - pitch) / (adjacent - pitch));
        const weight = distance === 1 ? 0 : Math.cos((distance * Math.PI) / 2);
        // All layers follow the same crank even while inaudible. Starting at
        // the same phase avoids a hollow dip when crossing between recordings.
        if (first) layer.source.playbackRate.value = hz / pitch;
        layer.source.playbackRate.setTargetAtTime(hz / pitch, now, 0.026);
        layer.gain.setTargetAtTime(drive * weight, now, 0.018);
      }
      first = false;
      if (mix.limiting && box.blowOff) box.blowOff.limiterPhase = limiterPhase(now - startAt);
      limiter.gain.setTargetAtTime(Number(mix.limiting), now, 0.018);
      coast.source.playbackRate.setTargetAtTime(0.57 + 0.55 * box.rpm + 0.12 * blip, now, 0.05);
      coast.gain.setTargetAtTime(0.64 * Math.sqrt(overrun), now, 0.025);
      exhaust.gain.setTargetAtTime(
        motor * (2.45 + 0.94 * gas + 1.35 * Number(launch) + 0.92 * blip),
        now,
        0.021,
      );
    },
    stop(keyOff = false) {
      const now = ctx.currentTime;
      const end = now + (keyOff ? 0.24 : 0.015);
      bus.gain.setTargetAtTime(0, now, keyOff ? 0.045 : 0.002);
      coast.source.onended = () => bus.disconnect();
      for (const { source } of [...pull, limiter, coast]) {
        if (keyOff) source.playbackRate.setTargetAtTime(0.1, now, 0.11);
        source.stop(end);
      }
      for (const source of shots) source.stop(end);
    },
  };
}
