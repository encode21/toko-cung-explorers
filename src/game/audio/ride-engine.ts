import { preloadRaptorEngine, startRaptorEngine } from "./raptor-engine";
import { gsx, m4, nsx, panigale, rx7, spider, supra, trailMx } from "./turbo-engine";
import { preloadGtrEngine, revGtrAtRest, startGtrEngine } from "./gtr-engine";
import { vehiclePerformance } from "../vehicles/performance.ts";
import { getAudioContext } from "./audio-context";
import { audioBus, useAudioSettings, worldAudioAudible } from "./audio-manager";
import { sharedNoise } from "./sound-palette";
import { startRideStarter } from "./ride-starter";
import { transportSample } from "./transport-sounds";
import { engineLayers, layerWeights, shiftSample, type EngineLayer } from "./engine-layers";
import {
  rideEngineParams,
  createGearbox,
  stepGearbox,
  stepStationaryRev,
  type RideGearbox,
  rideEngineVoice,
  type RideKind,
} from "./ride-engine-params";

export interface RideAudioState {
  id: string;
  model?: string | undefined;
  kind: RideKind;
  speed: number;
  throttle: number;
  brake: boolean;
  /** Omitted when the driver does not have pedal control. */
  launchControl?: boolean | undefined;
  slip?: number | undefined;
  /** Loose stones under the wheels, 0 to 1. */
  gravel?: number | undefined;
  gearbox?: RideGearbox | undefined;
}

type EngineParams = ReturnType<typeof rideEngineParams>;

interface Engine {
  tune: (params: EngineParams, throttle: number, now: number, pitch?: number) => void;
  stop: () => void;
}

interface Voice {
  starter?: ReturnType<typeof startRideStarter>;
  raptor?: ReturnType<typeof startRaptorEngine>;
  race?: ReturnType<typeof spider.start>;
  gtr?: ReturnType<typeof startGtrEngine>;
  kind: RideKind;
  reverse: ReturnType<typeof reverseVoice>;
  engine: Engine | undefined;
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
  electric: undefined,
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
let gear = 0;
let fallback: { id: string; model: string | undefined; box: RideGearbox } | undefined;
let shiftSource: AudioBufferSourceNode | undefined;
// Only an ignition edge may crank the engine. Recreating a voice (unmute,
// a new scene or joining a moving car) must not restart it.
let ignition: { id: string; expires: number } | undefined;
export function cueRideStarter(id: string | null, keyOff = false) {
  voice?.starter?.stop();
  if (voice) voice.starter = undefined;
  if (keyOff && voice?.race) {
    voice.race.stop(true);
    delete voice.race;
  }
  if (keyOff && voice?.raptor) {
    voice.raptor.stop(true);
    delete voice.raptor;
  }
  if (keyOff && voice?.gtr) {
    voice.gtr.stop(true);
    delete voice.gtr;
  }
  ignition = id ? { id, expires: performance.now() + 200 } : undefined;
}

function volume(ctx: AudioContext, level = 0) {
  const gain = ctx.createGain();
  gain.gain.value = level;
  return gain;
}

// Fade from the real idle into a sustained firing tone. A single oscillator
// keeps its phase when R is held, even when the sample banks have short loops.
export function reverseVoice(ctx: AudioContext, output: AudioNode, kind: RideKind) {
  let tone: OscillatorNode | undefined;
  let level: GainNode;
  let noise: AudioBufferSourceNode;
  let drift: BiquadFilterNode;
  let depth: GainNode;
  let exhaust: BiquadFilterNode;
  let texture: GainNode;
  let quietSince = Infinity;
  function stop() {
    if (!tone) return;
    tone.stop();
    noise.stop();
    for (const node of [tone, level, noise, drift, depth, exhaust, texture]) node.disconnect();
    tone = undefined;
  }
  return {
    stop,
    mix(p: EngineParams, speed: number, now: number) {
      if (kind === "electric" || (!tone && speed >= 0)) return;
      quietSince = speed < 0 ? Infinity : Math.min(quietSince, now);
      if (now - quietSince > 0.4) return stop();
      if (!tone) {
        const spec = rideEngineVoice(kind);
        tone = ctx.createOscillator();
        const partials = new Float32Array([
          0,
          spec.chug,
          1,
          0.16,
          spec.harm,
          0.08,
          0.21,
          0.04,
          0.11,
          0,
          0.06,
        ]);
        tone.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(partials.length), partials));
        tone.frequency.value = p.pitch / 2;
        level = volume(ctx);
        tone.connect(level).connect(output);
        // Subtle irregular pitch drift, without a periodic throttle or limiter pulse.
        noise = ctx.createBufferSource();
        noise.buffer = sharedNoise(ctx);
        noise.loop = true;
        drift = ctx.createBiquadFilter();
        drift.frequency.value = 23;
        depth = volume(ctx, 480);
        noise.connect(drift).connect(depth).connect(tone.detune);
        exhaust = ctx.createBiquadFilter();
        exhaust.type = "bandpass";
        exhaust.Q.value = 1.5;
        texture = volume(ctx, 0.94);
        noise.connect(exhaust).connect(texture).connect(level);
        noise.start();
        tone.start();
      }
      const mix = Math.min(1, Math.max(0, -speed / 3));
      tone.frequency.setTargetAtTime(p.pitch / 2, now, 0.075);
      exhaust.frequency.setTargetAtTime(p.pitch * 3.5, now, 0.08);
      level.gain.setTargetAtTime(p.motor * mix * 1.25, now, 0.07);
      // Preserve a little of the model's recorded timbre under the continuous tone.
      p.motor *= 1 - 0.68 * mix;
    },
  };
}

export function startEngine(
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
      tune: (p, throttle, now, pitch = 1) => {
        const rev = (p.pitch - spec.idle) / (spec.top - spec.idle);
        const weights = layerWeights(revs, rev);
        loops.forEach((l, i) => {
          l.gain.gain.setTargetAtTime(weights[i]!, now, 0.05);
          l.source.playbackRate.setTargetAtTime(
            pitch * Math.min(1.5, Math.max(0.7, 1 + 0.9 * (rev - l.rev))),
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
      tune: (p, throttle, now, pitch = 1) => {
        rev = (p.pitch - spec.idle) / (spec.top - spec.idle);
        filter.frequency.setTargetAtTime(p.cutoff * (1.35 + 0.38 * throttle), now, 0.08);
        engine.gain.setTargetAtTime(p.motor * 2.4, now, 0.09);
        next = Math.max(next, now);
        while (next < now + 0.1) {
          const rate = pitch * recording.rate * (0.9 + 0.2 * rev);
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
      tune: (p, throttle, now, pitch = 1) => {
        const rev = (p.pitch - spec.idle) / (spec.top - spec.idle);
        const load = Math.min(1, Math.abs(throttle));
        source.playbackRate.setTargetAtTime(
          pitch * recording.rate * (0.8 + 1.12 * rev + 0.28 * load),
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
    tune: (p, _throttle, now, pitch = 1) => {
      low.frequency.setTargetAtTime(p.pitch * pitch, now, 0.05);
      high.frequency.setTargetAtTime(p.pitch * pitch * 2, now, 0.05);
      filter.frequency.setTargetAtTime(p.cutoff, now, 0.08);
      lfo.frequency.setTargetAtTime(p.pulse * pitch, now, 0.05);
      engine.gain.setTargetAtTime(p.motor, now, 0.08);
    },
    stop: () => {
      for (const node of [low, high, lfo]) node.stop();
      for (const node of [low, high, lfo, depth, pulse, harmonic, filter, engine])
        node.disconnect();
    },
  };
}

function start(ctx: AudioContext, kind: RideKind): Voice {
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
    reverse: reverseVoice(ctx, bus, kind),
    engine: undefined,
    recording: undefined,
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
    voice.starter?.stop();
    voice.engine?.stop();
    voice.reverse.stop();
    voice.race?.stop();
    voice.raptor?.stop();
    voice.gtr?.stop();
    voice.stop();
  }
  voice = null;
  rideId = null;
  gear = 0;
}

if (typeof document !== "undefined")
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      ignition = undefined;
      stop();
    }
  });

/** The ridden vehicle's id, so the ambient traffic loops skip it (no doubled engine). */
export const rideAudioId = () => rideId;

const RAPTOR = "cung-raptor";
function bankFor(model?: string | undefined) {
  if (model === "sport-bike") return trailMx;
  if (model === "cung-eclipse") return panigale;
  if (model === "cung-m4-csl") return m4;
  if (model === "cung-velocity") return spider;
  if (model === "cung-supra") return supra;
  if (model === "cung-nsx") return nsx;
  if (model === "cung-eclipse-gsx") return gsx;
  if (model === "cung-rx7") return rx7;
  return undefined;
}

/** The recording of this exact model, for its driver and for everyone nearby. */
export function startModelEngine(
  ctx: AudioContext,
  output: AudioNode,
  kind: RideKind,
  model?: string | undefined,
): Pick<Voice, "race" | "raptor" | "gtr"> {
  const bank = bankFor(model);
  if (bank) return { race: bank.start(ctx, output) };
  if (model === RAPTOR && kind === "car") return { raptor: startRaptorEngine(ctx, output) };
  if (model === "sport" && kind === "sport-car")
    return { gtr: startGtrEngine(ctx, output, sharedNoise(ctx)) };
  return {};
}

/** Use the door animation to load the recording without delaying boarding. */
export function preloadRideAudio(model: string) {
  const bank = bankFor(model);
  if (!bank && model !== RAPTOR && model !== "sport") return;
  const ctx = getAudioContext();
  if (!ctx || !worldAudioAudible()) return;
  if (model === "sport") void preloadGtrEngine(ctx);
  else if (model === RAPTOR) void preloadRaptorEngine(ctx);
  else void bank?.preload(ctx);
}

/** Called every frame while riding; `null` (or silence/mute) tears the voice down. */
export function updateRideAudio(state: RideAudioState, dt: number): RideGearbox;
export function updateRideAudio(state: null, dt: number): void;
export function updateRideAudio(state: RideAudioState | null, dt: number) {
  if (!state) {
    ignition = undefined;
    fallback = undefined;
    return stop();
  }
  // The separate delivery mission and the first frame before a ride mounts have no world gearbox.
  let box = state.gearbox;
  if (!box) {
    // Delivery missions still start their truck automatically on boarding.
    if (state.id === "delivery-truck" && fallback?.id !== state.id && Math.abs(state.speed) < 0.5)
      cueRideStarter(state.id);
    if (
      fallback?.id !== state.id ||
      fallback.model !== state.model ||
      fallback.box.kind !== state.kind
    )
      fallback = {
        id: state.id,
        model: state.model,
        box: createGearbox(
          state.kind,
          state.speed,
          vehiclePerformance(state.model).topKmh,
          state.model,
        ),
      };
    box = fallback.box;
    stepGearbox(box, state.speed, state.throttle, state.brake, dt);
  } else fallback = undefined;
  const speed = state.launchControl === undefined ? undefined : state.speed;
  const stopped = speed !== undefined && Math.round(Math.abs(speed) * 3.6) === 0;
  const launch = !!(
    stopped &&
    state.launchControl &&
    state.brake &&
    (box.parkedRev || box.blowOff)
  );
  const bank = bankFor(state.model);
  if (bank) bank.stepRev(box, launch, speed, state.throttle, dt);
  else if (launch && state.model === "sport") revGtrAtRest(box, dt);
  stepStationaryRev(box, stopped, launch, state.throttle, dt);
  const ctx = getAudioContext();
  if (ctx && worldAudioAudible() && useAudioSettings.getState().vehicle > 0)
    playRide(ctx, state, box, launch);
  else {
    if (ctx?.state === "running") ignition = undefined;
    stop();
  }
  return box;
}

function playRide(ctx: AudioContext, state: RideAudioState, box: RideGearbox, launch: boolean) {
  const bank = bankFor(state.model);
  const raptor = state.model === RAPTOR && state.kind === "car";
  const gtr = state.model === "sport" && state.kind === "sport-car";
  if (
    !voice ||
    voice.kind !== state.kind ||
    rideId !== state.id ||
    voice.race?.profile !== bank?.profile ||
    !!voice.raptor !== raptor ||
    !!voice.gtr !== gtr
  ) {
    stop();
    voice = {
      ...start(ctx, state.kind),
      ...startModelEngine(ctx, audioBus("vehicle"), state.kind, state.model),
    };
    // Joining mid-drive (unmute, tab back): start in the right gear instead of "shifting" up to it.
    gear = box.gear;
  }
  if (ignition) {
    if (
      ignition.id === state.id &&
      performance.now() <= ignition.expires &&
      state.kind !== "electric"
    )
      voice.starter = startRideStarter(
        ctx,
        audioBus("vehicle"),
        state.kind,
        state.model,
        bank?.starter ?? transportSample("car-start"),
      );
    ignition = undefined;
  }
  // Keep stock loops out of model-specific voices, even during decoding.
  if (voice.raptor) {
    if (!voice.raptor.ready) voice.engine ??= startEngine(ctx, audioBus("vehicle"), "diesel");
    else if (voice.engine) {
      voice.engine.stop();
      voice.engine = undefined;
    }
  } else if (state.kind !== "electric" && !voice.gtr && (!voice.race || voice.race.failed)) {
    const clip = recordings[state.kind]?.clip;
    const recording = engineLayers(state.kind) ?? (clip ? transportSample(clip) : undefined);
    if (!voice.engine || voice.recording !== recording) {
      voice.engine?.stop();
      voice.engine = startEngine(ctx, audioBus("vehicle"), state.kind, recording);
      voice.recording = recording;
    }
  }
  rideId = state.id;
  const now = ctx.currentTime;
  if (box.gear !== gear) {
    shiftSource?.stop();
    shiftSource = undefined;
    if (!voice.gtr && !voice.raptor && !voice.race && box.gear > gear && box.upshiftAge < 0.1) {
      const shift = shiftSample(state.kind);
      if (shift && Array.isArray(voice.recording)) {
        const source = ctx.createBufferSource();
        const level = volume(ctx);
        const duration = Math.min(shift.duration, 0.24, box.drive.cut);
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
    gear = box.gear;
  }
  if (voice.starter && now >= voice.starter.endsAt) voice.starter = undefined;
  const flare = voice.starter?.flare(
    now,
    launch || state.throttle !== 0 || Math.abs(state.speed) > 0.5,
  );
  if (flare) {
    box = { ...box, rpm: box.rpm + (flare.rev - box.rpm) * flare.power, load: 0.55 * flare.power };
  }
  const { lift, rpm } = box;
  const rev = box.parkedRev;
  const load = rev && launch ? 0.55 : box.load;
  const p = rideEngineParams(state.kind, state.speed, load, state.brake, rpm, state.slip);
  // Off-load the engine is quieter and duller.
  p.motor *= 1 - 0.65 * lift;
  p.cutoff *= 1 - 0.4 * lift;
  if (flare) p.motor *= flare.volume;
  voice.reverse.mix(p, state.speed, now);
  voice.raptor?.tune(box, state.throttle, p.motor, now, launch);
  voice.gtr?.tune(box, launch, state.throttle, p.motor, now);
  if (voice.race && !voice.engine) {
    voice.race.tune(box, state.speed, state.brake, p.motor, now, launch);
    if (state.brake) {
      p.squeal *= 0.72;
      p.scrape *= 0.72;
    }
  }
  let pitch = 1;
  if (rev?.mix) {
    const cut =
      launch && rev.limiterHz && rpm >= rev.limit
        ? (0.5 + 0.5 * Math.sin(now * Math.PI * 2 * rev.limiterHz)) ** 2
        : 0;
    pitch += rev.mix * (rev.pitch - 1) - 0.06 * cut;
    p.cutoff *= 1 + rev.mix * (rev.brightness - 1);
    p.motor *= 1 - 0.52 * cut;
  }
  if (state.gravel) {
    const crunch = state.gravel * Math.min(1, Math.abs(state.speed) / 9);
    p.tires += 0.05 * crunch;
    // Uneven from frame to frame, so it crackles instead of hissing.
    p.scrape += 0.11 * crunch * (0.35 + 1.3 * Math.random());
  }
  voice.engine?.tune(p, load, now, pitch);
  voice.tires.gain.setTargetAtTime(p.tires, now, 0.15);
  voice.scrape.gain.setTargetAtTime(p.scrape, now, p.scrape ? 0.018 : 0.065);
  voice.squeal.gain.setTargetAtTime(p.squeal, now, p.squeal ? 0.026 : 0.085);
  voice.squealPitch.setTargetAtTime(p.squealPitch, now, 0.052);
  voice.overtone.setTargetAtTime(p.squealPitch * 1.78 + 40 * p.squeal, now, 0.07);
}
