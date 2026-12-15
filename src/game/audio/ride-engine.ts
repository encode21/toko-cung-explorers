import { getAudioContext } from "./audio-context";
import { audioBus, worldAudioAudible } from "./audio-manager";
import { sharedNoise } from "./sound-palette";
import { playTransportSound, transportSample } from "./transport-sounds";
import { engineLayers, layerWeights, shiftSample, type EngineLayer } from "./engine-layers";
import {
  rideEngineParams,
  holdRideGear,
  rideEngineVoice,
  rideLoad,
  RIDE_REDLINE,
  rideGear,
  rideRpmTarget,
  type RideKind,
} from "./ride-engine-params";

export interface RideAudioState {
  id: string;
  kind: RideKind;
  speed: number;
  throttle: number;
  brake: boolean;
  slip?: number | undefined;
}

type EngineParams = ReturnType<typeof rideEngineParams>;

interface Engine {
  tune: (params: EngineParams, throttle: number, now: number) => void;
  stop: () => void;
}

interface Voice {
  kind: RideKind;
  engine: Engine;
  recording: AudioBuffer | EngineLayer[] | undefined;
  tires: GainNode;
  squeal: GainNode;
  scrape: GainNode;
  squealPitch: AudioParam;
  overtone: AudioParam;
  stop: () => void;
}

// `engine-rev*` clips are real in-gear rev climbs: played by revs (grains) instead of sped up like a loop.
const recordings = {
  bebek: { clip: "engine-motorcycle", rate: 0.93 },
  matic: { clip: "engine-motorcycle", rate: 0.85 },
  car: { clip: "engine-rev", rate: 0.72 },
  "sport-car": { clip: "engine-rev", rate: 0.85 },
  sporty: { clip: "engine-rev-bike", rate: 1 },
  diesel: { clip: "engine-rev", rate: 0.6 },
  bajaj: { clip: "engine-motorcycle", rate: 1.06 },
  truck: undefined,
} as const;

let voice: Voice | null = null;
let rideId: string | null = null;
let rpm = 0;
let gear = 0;
const SHIFT_TIME = 0.4; // s, gas off → clutch → gas back on
let shiftAt = -1;
let shiftSource: AudioBufferSourceNode | undefined;
// Cars crank on the starter (Mixkit 1561) when first driven; the engine fades in once it catches.
const STARTER: Partial<Record<RideKind, number>> = {
  car: 1,
  "sport-car": 1.05,
  diesel: 0.85,
  truck: 0.8,
};
let started: string | null = null;
let startAt = -9;

function volume(ctx: AudioContext, level = 0) {
  const gain = ctx.createGain();
  gain.gain.value = level;
  return gain;
}

function startEngine(
  ctx: AudioContext,
  output: AudioNode,
  kind: RideKind,
  sample?: AudioBuffer | EngineLayer[],
): Engine {
  const spec = rideEngineVoice(kind);
  const recording = recordings[kind];
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  const engine = volume(ctx);
  if (Array.isArray(sample)) {
    // Steady-rpm loops crossfaded by revs, each bent a little toward the revs it is covering.
    const loops = sample.map((layer) => {
      const source = ctx.createBufferSource();
      const gain = volume(ctx);
      source.buffer = layer.buffer;
      source.loop = true;
      source.connect(gain).connect(filter);
      source.start();
      return { source, gain, rev: layer.rev };
    });
    filter.connect(engine).connect(output);
    const revs = loops.map((l) => l.rev);
    return {
      tune: (p, throttle, now) => {
        const rev = (p.pitch - spec.idle) / (spec.top - spec.idle);
        const weights = layerWeights(revs, rev);
        loops.forEach((l, i) => {
          l.gain.gain.setTargetAtTime(weights[i]!, now, 0.05);
          l.source.playbackRate.setTargetAtTime(
            Math.min(1.5, Math.max(0.7, 1 + 0.9 * (rev - l.rev))),
            now,
            0.05,
          );
        });
        filter.frequency.setTargetAtTime(p.cutoff * (2 + 1.2 * throttle), now, 0.08);
        engine.gain.setTargetAtTime(p.motor * (2.6 + 1.2 * throttle), now, 0.09);
      },
      stop: () => {
        for (const l of loops) {
          l.source.stop();
          l.source.disconnect();
          l.gain.disconnect();
        }
        filter.disconnect();
        engine.disconnect();
      },
    };
  }
  if (sample && recording?.clip.startsWith("engine-rev")) {
    // Overlapping 90 ms Hann grains read from the point of the climb matching the current revs.
    const GRAIN = 0.09;
    const window = new Float32Array(64).map((_, i) => Math.sin((Math.PI * i) / 63) ** 2);
    const grains = new Set<AudioBufferSourceNode>();
    let next = 0;
    let rev = 0;
    filter.connect(engine).connect(output);
    return {
      tune: (p, throttle, now) => {
        rev = (p.pitch - spec.idle) / (spec.top - spec.idle);
        filter.frequency.setTargetAtTime(p.cutoff * (1.35 + 0.38 * throttle), now, 0.08);
        engine.gain.setTargetAtTime(p.motor * 2.4, now, 0.09);
        next = Math.max(next, now);
        while (next < now + 0.1) {
          const rate = recording.rate * (0.9 + 0.2 * rev);
          const span = sample.duration - 2 * GRAIN * rate;
          const source = ctx.createBufferSource();
          const gain = volume(ctx);
          source.buffer = sample;
          source.playbackRate.value = rate;
          gain.gain.setValueCurveAtTime(window, next, GRAIN);
          source.connect(gain).connect(filter);
          source.start(next, Math.min(1, Math.max(0, (rev - 0.1) / 0.85)) * span, GRAIN * rate);
          grains.add(source);
          source.onended = () => {
            grains.delete(source);
            source.disconnect();
            gain.disconnect();
          };
          next += GRAIN / 2;
        }
      },
      stop: () => {
        for (const source of grains) source.stop();
        filter.disconnect();
        engine.disconnect();
      },
    };
  }
  if (sample && recording) {
    const source = ctx.createBufferSource();
    source.buffer = sample;
    source.loop = true;
    source.playbackRate.value = recording.rate * 0.8;
    source.connect(filter).connect(engine).connect(output);
    source.start();
    return {
      tune: (p, throttle, now) => {
        const rev = (p.pitch - spec.idle) / (spec.top - spec.idle);
        const load = Math.min(1, Math.abs(throttle));
        source.playbackRate.setTargetAtTime(
          recording.rate * (0.8 + 1.12 * rev + 0.28 * load),
          now,
          0.06,
        );
        filter.frequency.setTargetAtTime(p.cutoff * (1.35 + 0.38 * load), now, 0.08);
        engine.gain.setTargetAtTime(p.motor * 2.4, now, 0.09);
      },
      stop: () => {
        source.stop();
        for (const node of [source, filter, engine]) node.disconnect();
      },
    };
  }

  const low = ctx.createOscillator();
  low.type = spec.wave;
  const high = ctx.createOscillator();
  high.type = "square";
  const harmonic = volume(ctx, spec.harm);
  // Firing pulses keep the procedural fallback distinct for each kind of engine.
  const pulse = volume(ctx, 1 - spec.chug / 2);
  const lfo = ctx.createOscillator();
  const depth = volume(ctx, spec.chug / 2);
  lfo.connect(depth).connect(pulse.gain);
  low.connect(filter);
  high.connect(harmonic).connect(filter);
  filter.connect(pulse).connect(engine).connect(output);
  low.start();
  high.start();
  lfo.start();
  return {
    tune: (p, _throttle, now) => {
      low.frequency.setTargetAtTime(p.pitch, now, 0.05);
      high.frequency.setTargetAtTime(p.pitch * 2, now, 0.05);
      filter.frequency.setTargetAtTime(p.cutoff, now, 0.08);
      lfo.frequency.setTargetAtTime(p.pulse, now, 0.05);
      engine.gain.setTargetAtTime(p.motor, now, 0.08);
    },
    stop: () => {
      for (const node of [low, high, lfo]) node.stop();
      for (const node of [low, high, lfo, depth, pulse, harmonic, filter, engine])
        node.disconnect();
    },
  };
}

function start(ctx: AudioContext, kind: RideKind, recording?: AudioBuffer | EngineLayer[]): Voice {
  const bus = audioBus("vehicle");
  const noise = (type: BiquadFilterType, frequency: number, q: number, out: GainNode) => {
    const src = ctx.createBufferSource();
    src.buffer = sharedNoise(ctx);
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    src.connect(filter).connect(out).connect(bus);
    src.start();
    return [src, filter] as const;
  };
  const tires = volume(ctx);
  const squeal = volume(ctx);
  const [tireSrc, tireFilter] = noise("lowpass", 1400, 0.7, tires);
  // One continuous contact sound. Broad road grit gives way to two rubber resonances at lock-up.
  const scrape = volume(ctx);
  const [scrapeSrc, scrapeFilter] = noise("bandpass", 510, 0.85, scrape);
  const [squealSrc, squealFilter] = noise("bandpass", 780, 25, squeal);
  const harmonic = ctx.createBiquadFilter();
  harmonic.type = "bandpass";
  harmonic.Q.value = 41;
  const edge = volume(ctx, 0.62);
  squealSrc.connect(harmonic).connect(edge).connect(squeal);
  // Irregular contact with aggregate, without a periodic siren or a retriggered brake clip.
  const flutter = ctx.createBiquadFilter();
  flutter.frequency.value = 31;
  const drift = volume(ctx, 950);
  scrapeSrc.connect(flutter).connect(drift).connect(squealFilter.frequency);
  return {
    kind,
    engine: startEngine(ctx, bus, kind, recording),
    recording,
    tires,
    squeal,
    scrape,
    squealPitch: squealFilter.frequency,
    overtone: harmonic.frequency,
    stop: () => {
      for (const src of [tireSrc, squealSrc, scrapeSrc]) src.stop();
      for (const node of [
        tireSrc,
        tireFilter,
        tires,
        squealSrc,
        squealFilter,
        squeal,
        scrapeSrc,
        scrapeFilter,
        scrape,
        harmonic,
        edge,
        flutter,
        drift,
      ])
        node.disconnect();
    },
  };
}

function stop() {
  shiftSource?.stop();
  shiftSource = undefined;
  if (voice) {
    voice.engine.stop();
    voice.stop();
  }
  voice = null;
  rideId = null;
  rpm = 0;
  gear = 0;
  shiftAt = -1;
}

if (typeof document !== "undefined")
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
  });

/** Gear for the HUD: the audible gearbox when it runs, else the plain speed band. */
export const rideShownGear = (kind: RideKind, speed: number) =>
  voice ? gear : rideGear(kind, speed);

/** Rev-counter needle (0..1): the audible engine's revs when it runs, else the steady-state target. */
export const rideShownRpm = (kind: RideKind, speed: number, throttle: number) =>
  voice ? rpm : rideRpmTarget(kind, speed, rideLoad(speed, throttle));

/** The ridden vehicle's id, so the ambient traffic loops skip it (no doubled engine). */
export const rideAudioId = () => rideId;

/** Called every frame while riding; `null` (or silence/mute) tears the voice down. */
export function updateRideAudio(state: RideAudioState | null, dt: number) {
  const ctx = getAudioContext();
  if (!state) started = null; // got out: the next drive cranks again (mute/tab-out does not)
  if (!state || !ctx || !worldAudioAudible()) return stop();
  const clip = recordings[state.kind]?.clip;
  const recording = engineLayers(state.kind) ?? (clip ? transportSample(clip) : undefined);
  if (!voice || voice.kind !== state.kind || rideId !== state.id) {
    stop();
    voice = start(ctx, state.kind, recording);
    // Joining mid-drive (unmute, tab back): start in the right gear instead of "shifting" up to it.
    gear = rideGear(state.kind, state.speed);
    const starter = STARTER[state.kind];
    startAt = -9;
    if (starter && started !== state.id && Math.abs(state.speed) < 0.5) {
      const out = audioBus("vehicle");
      if (playTransportSound(ctx, out, "car-start", 0.3, { rate: starter }))
        startAt = ctx.currentTime;
    }
    started = state.id;
  } else if (voice.recording !== recording) {
    // If the ride starts before preloading finishes, keep the revs and swap just the engine.
    voice.engine.stop();
    voice.engine = startEngine(ctx, audioBus("vehicle"), state.kind, recording);
    voice.recording = recording;
  }
  rideId = state.id;
  const now = ctx.currentTime;
  let held = holdRideGear(state.kind, state.speed, gear);
  // Upshift only once the revs (the needle) actually reach the orange zone.
  if (held > gear && rpm < RIDE_REDLINE) held = gear;
  // A minimum dwell per gear (like a real driver) except when rolling to a stop.
  if (held !== gear && (now - shiftAt > 0.55 || held === 0)) {
    shiftSource?.stop();
    shiftSource = undefined;
    if (held > gear) {
      shiftAt = now;
      const shift = shiftSample(state.kind);
      if (shift && Array.isArray(voice.recording)) {
        const source = ctx.createBufferSource();
        const level = volume(ctx);
        const duration = Math.min(shift.duration, 0.24);
        source.buffer = shift;
        level.gain.setValueAtTime(0, now);
        level.gain.linearRampToValueAtTime(0.12, now + Math.min(0.015, duration / 2));
        level.gain.linearRampToValueAtTime(0, now + duration);
        source.connect(level).connect(audioBus("vehicle"));
        source.onended = () => {
          source.disconnect();
          level.disconnect();
          if (shiftSource === source) shiftSource = undefined;
        };
        shiftSource = source;
        source.start(now, 0, duration);
      }
    }
    gear = held;
  }
  // An upshift is only the driver lifting off: gas snaps off (70 ms), revs fall to the new gear,
  // then the gas comes back in smoothly beneath the short gearbox click.
  const since = now - shiftAt;
  const lift =
    since < 0.07
      ? since / 0.07
      : since < SHIFT_TIME
        ? 1 - ((since - 0.07) / (SHIFT_TIME - 0.07)) ** 2
        : 0;
  const load = rideLoad(state.speed, state.throttle) * (1 - lift);
  const target = rideRpmTarget(state.kind, state.speed, load, gear);
  // Revs climb on the gas, fall smoothly through a shift and coast down off the gas.
  const rate = lift > 0 ? 6 : target > rpm ? 8 : state.throttle > 0 ? 6 : 1.8;
  rpm += (target - rpm) * (1 - Math.exp(-rate * dt));
  const p = rideEngineParams(state.kind, state.speed, load, state.brake, rpm, state.slip);
  // Off-load the engine is quieter and duller.
  p.motor *= 1 - 0.65 * lift;
  p.cutoff *= 1 - 0.4 * lift;
  // Silent while the starter cranks (~0.75 s), then the running engine fades in.
  p.motor *= Math.min(1, Math.max(0, (now - startAt - 0.75) / 0.5));
  voice.engine.tune(p, load, now);
  voice.tires.gain.setTargetAtTime(p.tires, now, 0.15);
  voice.scrape.gain.setTargetAtTime(p.scrape, now, p.scrape ? 0.018 : 0.065);
  voice.squeal.gain.setTargetAtTime(p.squeal, now, p.squeal ? 0.026 : 0.085);
  voice.squealPitch.setTargetAtTime(p.squealPitch, now, 0.052);
  voice.overtone.setTargetAtTime(p.squealPitch * 1.78 + 40 * p.squeal, now, 0.07);
}
