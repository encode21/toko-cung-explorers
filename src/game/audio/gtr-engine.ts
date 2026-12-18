import { createGtrRecording, preloadGtrEngine } from "./gtr-recording";
import type { RideGearbox } from "./ride-engine-params";

export { preloadGtrEngine };

const unit = (n: number) => Math.max(0, Math.min(1, n));
const LIMIT = 0.58; // Launch limiter at 4640 rpm on the 8000 rpm tach.

const CUT_HZ = 12.5;
const atLimiter = (rpm: number) => rpm >= LIMIT - 0.01;

/** Keep drive torque at zero with both pedals held at rest.
 * Run even when muted so releasing the brake hands the same RPM to first gear. */
export function revGtrAtRest(box: RideGearbox, dt: number) {
  box.rpm = Math.min(LIMIT, box.rpm + 1.65 * dt);
  // On mute, keep the cuts ticking at the synthetic oscillator's rate.
  // When audible, the active voice supplies its own phase below.
  const valve = box.blowOff;
  if (!valve) return;
  if (!atLimiter(box.rpm)) valve.limiterPhase = Infinity;
  else {
    valve.limiterPhase = Number.isFinite(valve.limiterPhase)
      ? (valve.limiterPhase + dt * CUT_HZ) % 1
      : 0;
  }
}

/** The two manifolds on an inline six each feed three cylinders into a turbo.
 * One waveform spans two revolutions, six pulses, alternating between the pipes.
 * Small pressure and path length differences give half orders under the main note.
 * Web Audio band-limits these partials as the crank accelerates. */
function exhaustWave(ctx: BaseAudioContext) {
  const pulses = [1, 0.48, 0.82, 0.59, 0.96, 0.42];
  const delays = [0, 0.052, -0.019, 0.043, 0.016, 0.07];
  const real = new Float32Array(97);
  const imag = new Float32Array(97);
  for (let i = 1; i < real.length; i++) {
    const weight = 1 / (1 + (i / 8) ** 2.3);
    for (let k = 0; k < pulses.length; k++) {
      const phase = ((k + delays[k]!) * i * Math.PI) / 3 + Math.atan(i / 7) + 0.024 * i * i;
      real[i] = real[i]! + weight * pulses[k]! * Math.cos(phase);
      imag[i] = imag[i]! + weight * pulses[k]! * Math.sin(phase);
    }
  }
  return ctx.createPeriodicWave(real, imag);
}

/** Turbo pressure trails throttle. Shut the throttle with the impellers still
 * turning and the recirculation valve vents briefly, including between gears. */
export function gtrMix(box: RideGearbox, launch: boolean, pressure: number, dt: number) {
  const rev = unit(box.rpm);
  const pull = launch ? 0.87 : unit(box.load * 1.35) * (1 - box.lift);
  const demand = pull * unit((rev - 0.23) / 0.42);
  const boost =
    pressure + (demand - pressure) * (1 - Math.exp(-dt / (demand > pressure ? 0.2 : 0.225)));
  return {
    cycle: (rev * 8000) / 120,
    pull,
    boost,
    vent: Math.max(0, boost - pull),
    limiting: launch && atLimiter(rev),
  };
}

export interface GtrFrame {
  box: RideGearbox;
  mix: ReturnType<typeof gtrMix>;
  launch: boolean;
  motor: number;
  now: number;
  blip: number;
  release: number;
}

export function startGtrEngine(ctx: BaseAudioContext, output: AudioNode, noise: AudioBuffer) {
  void preloadGtrEngine(ctx);
  let recording: ReturnType<typeof createGtrRecording>;
  let synth: ReturnType<typeof startSynth> | undefined;
  let previous = ctx.currentTime;
  let boost = 0;
  let gear: number | undefined;
  let blipAt = -Infinity;
  let ventAt = -Infinity;
  let onGas = false;

  return {
    tune(box: RideGearbox, launch: boolean, throttle: number, motor: number, now: number) {
      const mix = gtrMix(box, launch, boost, now - previous);
      const shifted = gear !== undefined && box.gear > gear && box.upshiftAge < 0.1;
      // On brake release the world gearbox may still report zero load from
      // launch control. Only the pedal edge can trigger a manual release.
      const gas = launch || Math.abs(throttle) > 0.1;
      const lifted = gear === box.gear && box.lift === 0 && onGas && !gas;
      let release = 0;
      if (shifted) release = 0.68 + 0.32 * boost;
      else if (lifted && box.blowOff?.age === 0 && now - ventAt > 0.15) {
        // Even a short neutral blip should vent before sustained boost builds.
        release = 0.29 + 0.67 * unit(box.blowOff.peak / LIMIT);
      } else if (lifted && boost > 0.28 && now - ventAt > 0.5) release = 0.69 * boost;
      if (release) ventAt = now;
      if (gear !== undefined && box.gear < gear && box.rpm > 0.22) blipAt = now;
      const blip = unit(1 - (now - blipAt) / 0.16);
      previous = now;
      boost = mix.boost;
      onGas = gas;
      gear = box.gear;

      // Attach only from a live frame. A late decode cannot restart a stopped car.
      recording ??= createGtrRecording(ctx, output);
      const frame = { box, launch, motor, now, mix, release, blip };
      if (recording) {
        synth?.stop();
        synth = undefined;
        recording.tune(frame);
      } else {
        synth ??= startSynth(ctx, output, noise);
        synth.tune(frame);
      }
    },
    stop(keyOff = false) {
      recording?.stop(keyOff);
      synth?.stop(keyOff);
    },
  };
}

function startSynth(ctx: BaseAudioContext, output: AudioNode, noise: AudioBuffer) {
  const gain = (value = 0) => {
    const g = ctx.createGain();
    g.gain.value = value;
    return g;
  };
  const filter = (type: BiquadFilterType, hz: number, q = 0.7) => {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = hz;
    f.Q.value = q;
    return f;
  };
  const crank = ctx.createOscillator();
  crank.setPeriodicWave(exhaustWave(ctx));
  crank.frequency.value = 800 / 120;
  const air = ctx.createBufferSource();
  air.buffer = noise;
  air.loop = true;
  const bus = gain(1);
  const motorLevel = gain();
  const pipe = filter("peaking", 125, 0.94);
  pipe.gain.value = 4;
  const port = filter("lowpass", 350);
  const pressure = gain(1);
  const exhaust = gain();
  crank.connect(pressure).connect(pipe).connect(port).connect(exhaust).connect(motorLevel);
  // Body and tailpipe reflections colour each firing pulse at fixed frequencies.
  const pipeEcho = ctx.createDelay(0.02);
  pipeEcho.delayTime.value = 0.0072;
  pressure.connect(pipeEcho).connect(gain(0.42)).connect(pipe);
  const roar = gain();
  air
    .connect(filter("bandpass", 390, 0.64))
    .connect(roar)
    .connect(port);
  const chest = filter("peaking", 725, 2.5);
  chest.gain.value = 4;
  motorLevel.connect(chest).connect(bus).connect(output);

  // Slight speed wander at idle, faster random pressure changes in the exhaust.
  const wobble = gain();
  const rasp = gain();
  const scale = Math.sqrt(ctx.sampleRate / 48000);
  air.connect(filter("lowpass", 23)).connect(wobble).connect(crank.detune);
  air.connect(filter("lowpass", 860)).connect(rasp).connect(pressure.gain);

  // The narrow compressor whine and broad rush of air have separate envelopes.
  const turbo = filter("bandpass", 1200, 85);
  const whistle = gain();
  const valve = filter("bandpass", 1600, 1.6);
  const hiss = gain();
  air.connect(turbo).connect(whistle).connect(motorLevel);
  const flutter = ctx.createOscillator();
  const modulation = gain(1);
  flutter.connect(gain(0.77)).connect(modulation.gain);
  flutter.frequency.value = 6;
  air.connect(valve).connect(modulation).connect(hiss).connect(bus);

  // Repeated ignition cuts at launch are timed by the audio clock, including on slow phones.
  const cut = ctx.createOscillator();
  cut.type = "square";
  cut.frequency.value = CUT_HZ;
  const depth = gain();
  cut.connect(depth).connect(pressure.gain);
  depth.connect(gain(95)).connect(crank.detune);
  crank.start();
  air.start();
  const cutStart = ctx.currentTime;
  cut.start(cutStart);

  flutter.start();
  return {
    tune({ box, launch, motor, now, mix, blip, release }: GtrFrame) {
      if (mix.limiting && box.blowOff)
        box.blowOff.limiterPhase = (Math.max(0, now - cutStart) * CUT_HZ) % 1;
      const boost = mix.boost;
      flutter.frequency.setTargetAtTime(5.8 + 7.4 * boost, now, 0.02);
      const idle = unit((0.32 - box.rpm) / 0.22);
      const load = mix.pull;
      crank.frequency.setTargetAtTime(mix.cycle + 4 * blip, now, 0.021);
      wobble.gain.setTargetAtTime((785 + 1250 * idle) * scale, now, 0.08);
      rasp.gain.setTargetAtTime((3.4 + 1.4 * idle) * scale, now, 0.06);
      roar.gain.setTargetAtTime((1.3 + 0.73 * load) * scale, now, 0.04);
      port.frequency.setTargetAtTime(830 + 1360 * box.rpm + 1050 * load + 720 * blip, now, 0.024);
      exhaust.gain.setTargetAtTime(1.02 + 0.2 * load + 0.44 * blip, now, 0.024);
      pressure.gain.setTargetAtTime(mix.limiting ? 0.64 : 1, now, 0.012);
      depth.gain.setTargetAtTime(mix.limiting ? 0.63 : 0, now, 0.012);
      turbo.frequency.setTargetAtTime(1050 + 1340 * boost + 950 * box.rpm, now, 0.085);
      whistle.gain.setTargetAtTime(boost * 7.6 * scale, now, 0.08);
      valve.frequency.setTargetAtTime(1120 + 2700 * boost, now, 0.04);
      if (release && box.blowOff?.age === 0) hiss.gain.setValueAtTime(0.35 * release * scale, now);
      hiss.gain.setTargetAtTime(0.37 * mix.vent * scale, now, 0.025);
      motorLevel.gain.setTargetAtTime(
        motor * (0.75 + 0.25 * idle + 0.38 * Number(launch)),
        now,
        0.023,
      );
    },
    stop(keyOff = false) {
      const now = ctx.currentTime;
      if (keyOff) {
        crank.frequency.setTargetAtTime(2.5, now, 0.085);
        port.frequency.setTargetAtTime(120, now, 0.04);
      }
      // Stop on a short ramp so a switch in the middle of a pulse cannot click.
      bus.gain.setTargetAtTime(0, now, keyOff ? 0.045 : 0.002);
      crank.onended = () => bus.disconnect();
      for (const source of [crank, air, cut, flutter]) source.stop(now + (keyOff ? 0.24 : 0.015));
    },
  };
}
