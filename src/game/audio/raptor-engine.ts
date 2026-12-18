import type { RideGearbox } from "./ride-engine-params";

// Supplied Ranger Raptor recording. Each pull is tuned to a constant firing
// frequency, with whole cycles per loop. Store offsets in seconds so the same
// bank works at the audio device's sample rate.
const BANDS = [
  { start: 0, hz: 46 / 1.5 }, // 46 diesel pulses at idle
  { start: 1.5, hz: 46 },
  { start: 2.5, hz: 70 },
  { start: 3.3, hz: 85 },
  { start: 4.5, hz: 100 },
  { start: 5.5, hz: 110 },
  { start: 6.5, hz: 126 },
  { start: 7.5, hz: 140 },
];
const COAST = 8;
const BARK = 9.2;
const SHIFT = 9.6;
const RELEASE = 9.76;
const END = 10.74;
const unit = (n: number) => Math.min(1, Math.max(0, n));
let bank: AudioBuffer | undefined;
let loading: Promise<void> | undefined;

export function preloadRaptorEngine(ctx: BaseAudioContext) {
  if (bank) return;
  loading ??= fetch("/assets/audio/engine/ford-raptor.wav")
    .then(async (response) => {
      if (!response.ok) return;
      const decoded = await ctx.decodeAudioData(await response.arrayBuffer());
      if (Math.abs(decoded.duration - END) < 0.001) bank = decoded;
    })
    .catch(() => {
      // Keep the procedural diesel running. Retry on the next ride.
    })
    .finally(() => {
      loading = undefined;
    });
  return loading;
}

/** The HUD tach is normalized for all vehicles. Match the recording's idle
 * cadence and the 140 Hz pull at the top of a gear, without changing gearing. */
export function raptorMix(box: RideGearbox, revving = false) {
  const rev = unit(box.rpm);
  const hz = BANDS[0]!.hz + (93 + 50 * rev) * Math.max(0, rev - 0.1);
  // With both pedals held the wheels have zero load but the diesel still pulls.
  const gas = revving ? 1 : unit(box.load / 0.4) * (1 - box.lift);
  const coast = (1 - gas) * unit((rev - 0.16) / 0.32) * (1 - 0.36 * box.lift);
  let low = 0;
  while (low < BANDS.length - 2 && hz > BANDS[low + 1]!.hz) low++;
  const lower = BANDS[low]!.hz;
  const blend = (unit((hz - lower) / (BANDS[low + 1]!.hz - lower)) * Math.PI) / 2;
  return { hz, low, blend, coast, gas };
}

export function startRaptorEngine(ctx: BaseAudioContext, output: AudioNode) {
  void preloadRaptorEngine(ctx);
  const bus = ctx.createGain();
  bus.connect(output);
  const loops: { source: AudioBufferSourceNode; gain: AudioParam }[] = [];
  const shots = new Set<AudioBufferSourceNode>();
  let gear: number | undefined;
  let pedal = 0;
  let lastBark = -Infinity;
  let lastRelease = -Infinity;

  function play(
    sample: AudioBuffer,
    now: number,
    start: number,
    end: number,
    rate: number,
    volume: number,
    loop = false,
  ) {
    const source = ctx.createBufferSource();
    source.buffer = sample;
    source.playbackRate.value = rate;
    const level = ctx.createGain();
    level.gain.value = volume;
    source.connect(level).connect(bus);
    if (loop) {
      source.loop = true;
      source.loopStart = start;
      source.loopEnd = end;
      loops.push({ source, gain: level.gain });
      source.start(now, start);
    } else {
      shots.add(source);
      source.onended = () => {
        shots.delete(source);
        source.disconnect();
        level.disconnect();
      };
      source.start(now, start, end - start);
    }
  }

  return {
    get ready() {
      return !!bank;
    },
    tune(box: RideGearbox, throttle: number, motor: number, now: number, revving = false) {
      // Decoding may finish after the player exits. Only a live frame starts audio.
      if (!bank) return;
      const { hz, low, blend, gas, coast } = raptorMix(box, revving);
      if (!loops.length) {
        for (const [i, band] of BANDS.entries())
          play(bank, now, band.start, BANDS[i + 1]?.start ?? COAST, hz / band.hz, 0, true);
        play(bank, now, COAST, BARK, 1, 0, true);
      }
      // The transmission briefly reads zero load on every upshift. Only actual
      // pedal edges can open the exhaust from idle or vent on deceleration.
      // A brake release into first gear is one continuous pedal press.
      const demand = revving ? 1 : unit(Math.abs(throttle));
      if (gear !== undefined) {
        if (box.gear > gear && box.upshiftAge < 0.1 && throttle > 0)
          play(
            bank,
            now,
            SHIFT,
            RELEASE,
            1.06 - 0.018 * box.gear,
            (0.2 - 0.014 * box.gear) * demand,
          );
        if (pedal < 0.15 && demand > 0.5 && box.rpm < 0.35 && now - lastBark > 0.48) {
          play(bank, now, BARK, SHIFT, 1, 0.5 * demand);
          lastBark = now;
        }
        if (pedal > 0.45 && demand < 0.1 && box.rpm > 0.37 && now - lastRelease > 0.9) {
          play(bank, now, RELEASE, END, 0.85 + 0.13 * box.rpm, 0.13 * box.rpm);
          lastRelease = now;
        }
      }
      gear = box.gear;
      pedal = demand;

      // A short automatic shift keeps a low growl under the next gear.
      // Compensate for part of the common transmission volume cut.
      motor *= 1 + 1.38 * box.lift;
      // Let the first exhaust pulse lead into the continuous pull.
      motor *= 0.58 + 0.42 * unit((now - lastBark) / (SHIFT - BARK));
      const power =
        motor * (3.28 + 0.44 * gas + 0.68 * unit((0.27 - box.rpm) / 0.17)) * Math.sqrt(1 - coast);
      for (let i = 0; i < BANDS.length; i++) {
        const layer = loops[i]!;
        const weight = i === low ? Math.cos(blend) : i === low + 1 ? Math.sin(blend) : 0;
        layer.source.playbackRate.setTargetAtTime(hz / BANDS[i]!.hz, now, 0.022);
        layer.gain.setTargetAtTime(power * weight, now, box.lift ? 0.018 : 0.026);
      }
      const overrun = loops[BANDS.length]!;
      overrun.source.playbackRate.setTargetAtTime(0.57 + 0.54 * box.rpm, now, 0.05);
      overrun.gain.setTargetAtTime(2.35 * motor * Math.sqrt(coast), now, 0.025);
    },
    stop(keyOff = false) {
      const now = ctx.currentTime;
      const end = now + (keyOff ? 0.2 : 0.015);
      if (!loops.length) return bus.disconnect();
      bus.gain.setTargetAtTime(0, now, keyOff ? 0.039 : 0.002);
      loops[0]!.source.onended = () => bus.disconnect();
      for (const { source } of loops) {
        if (keyOff) source.playbackRate.setTargetAtTime(0.24, now, 0.103);
        source.stop(end);
      }
      for (const shot of shots) shot.stop(end);
    },
  };
}
