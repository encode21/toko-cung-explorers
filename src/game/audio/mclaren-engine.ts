import type { RideGearbox } from "./ride-engine-params";

// Three consecutive 2 s loops from the supplied race-car-362035 recording.
// Each is tuned to the same engine order, so crossfading does not change RPM.
const LOOP_SECONDS = 2;
let bank: AudioBuffer | undefined;
let loading: Promise<void> | undefined;

async function load(ctx: AudioContext) {
  try {
    const response = await fetch("/assets/audio/engine/mclaren-spider.wav");
    if (!response.ok) return;
    const decoded = await ctx.decodeAudioData(await response.arrayBuffer());
    if (Math.abs(decoded.duration - 3 * LOOP_SECONDS) < 0.001) bank = decoded;
  } catch {
    // Only a failed load needs the fallback. A later drive can retry.
  } finally {
    loading = undefined;
  }
}

export function preloadMcLarenEngine(ctx: AudioContext) {
  if (!bank) loading ??= load(ctx);
  return loading;
}

const unit = (n: number) => Math.max(0, Math.min(1, n));

/** The driver's gearbox already accounts for the throttle cut during upshifts.
 * At full speed the gearbox deliberately limits load to 0.4, even at full gas. */
export function mcLarenMix(box: RideGearbox, speed: number, brake: boolean) {
  const rpm = unit(box.rpm);
  const power = brake ? 0 : unit(box.load / 0.4) * (1 - box.lift);
  const high = unit((rpm - 0.57) / 0.25);
  // Use a quieter overrun for idle. Throttle is independent of road speed.
  const coast = 0.32 + unit(Math.abs(speed) / 4) * (brake ? 0.38 : 0.31);
  return {
    rate: 0.22 + rpm,
    pull: power * (1 - high),
    high: power * high,
    coast: (1 - power) * coast,
  };
}

export function startMcLarenEngine(ctx: AudioContext, output: AudioNode) {
  void preloadMcLarenEngine(ctx);
  let gear: number | undefined;
  let downshiftAt = -Infinity;
  const loops: { source: AudioBufferSourceNode; gain: GainNode }[] = [];
  return {
    get failed() {
      return !bank && !loading;
    },
    // Attach only from a live frame, never from an async completion after dismount.
    tune(box: RideGearbox, speed: number, brake: boolean, motor: number, now: number) {
      if (!bank) return;
      const mix = mcLarenMix(box, speed, brake);
      // A brief rev match only on a real downshift, never on mount or at rest.
      if (brake && gear !== undefined && box.gear < gear && speed > 4) downshiftAt = now;
      gear = box.gear;
      const blip = brake ? Math.max(0, 1 - (now - downshiftAt) / 0.18) : 0;
      if (!loops.length) {
        for (let i = 0; i < 3; i++) {
          const source = ctx.createBufferSource();
          source.buffer = bank;
          source.loop = true;
          source.loopStart = i * LOOP_SECONDS;
          source.loopEnd = source.loopStart + LOOP_SECONDS;
          source.playbackRate.value = mix.rate;
          const gain = ctx.createGain();
          gain.gain.value = 0;
          source.connect(gain).connect(output);
          source.start(now, source.loopStart);
          loops.push({ source, gain });
        }
      }
      const weights = [mix.pull, mix.high, mix.coast * (1 + 0.32 * blip)];
      for (const [i, { source, gain }] of loops.entries()) {
        source.playbackRate.setTargetAtTime(mix.rate + 0.085 * blip, now, 0.021);
        gain.gain.setTargetAtTime(
          weights[i]! * motor * 3.35,
          now,
          brake || box.lift > 0 || speed < 4 ? 0.018 : 0.04,
        );
      }
    },
    stop() {
      for (const { source, gain } of loops) {
        source.stop();
        source.disconnect();
        gain.disconnect();
      }
    },
  };
}
