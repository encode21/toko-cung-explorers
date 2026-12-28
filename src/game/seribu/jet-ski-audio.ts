import { getAudioContext } from "../audio/audio-context";
import { audioBus, useAudioSettings, worldAudioAudible } from "../audio/audio-manager";
import { sharedNoise } from "../audio/sound-palette";
import { JET_SKI_MAX_SPEED } from "./jet-ski-motion";

let voice: ReturnType<typeof start> | undefined;

function start(ctx: AudioContext) {
  const bus = audioBus("vehicle");
  const motor = ctx.createOscillator();
  const exhaust = ctx.createBiquadFilter();
  const power = ctx.createGain();
  motor.type = "sawtooth";
  motor.frequency.value = 43;
  exhaust.type = "lowpass";
  exhaust.frequency.value = 190;
  power.gain.value = 0;
  motor.connect(exhaust).connect(power).connect(bus);

  // The pump revs before the hull gets moving. Spray follows the hull, even when coasting.
  const water = ctx.createBufferSource();
  const spray = ctx.createBiquadFilter();
  const hiss = ctx.createGain();
  water.buffer = sharedNoise(ctx);
  water.loop = true;
  spray.type = "bandpass";
  spray.Q.value = 0.65;
  hiss.gain.value = 0;
  water.connect(spray).connect(hiss).connect(bus);

  // A little low-frequency drift breaks up a perfectly steady engine tone.
  const flutter = ctx.createBiquadFilter();
  const depth = ctx.createGain();
  flutter.type = "lowpass";
  flutter.frequency.value = 17;
  depth.gain.value = 650;
  water.connect(flutter).connect(depth).connect(motor.detune);
  motor.start();
  water.start();
  document.addEventListener("visibilitychange", stop);
  window.addEventListener("blur", stop);

  return {
    tune(speed: number, throttle: number) {
      const now = ctx.currentTime;
      const speedRatio = Math.min(1, Math.abs(speed) / JET_SKI_MAX_SPEED);
      const load = Math.min(1, Math.abs(throttle));
      const rev = 0.58 * speedRatio + 0.42 * load;
      motor.frequency.setTargetAtTime(43 + 127 * rev, now, 0.085);
      exhaust.frequency.setTargetAtTime(190 + 560 * rev, now, 0.09);
      power.gain.setTargetAtTime(0.027 + 0.046 * rev, now, 0.05);
      spray.frequency.setTargetAtTime(720 + 1550 * speedRatio, now, 0.14);
      hiss.gain.setTargetAtTime(0.11 * speedRatio + 0.014 * load, now, 0.1);
    },
    release() {
      document.removeEventListener("visibilitychange", stop);
      window.removeEventListener("blur", stop);
      const now = ctx.currentTime;
      const end = now + (ctx.state === "running" ? 0.06 : 0);
      power.gain.setTargetAtTime(0, now, 0.01);
      hiss.gain.setTargetAtTime(0, now, 0.01);
      motor.onended = () => {
        for (const node of [motor, exhaust, power, water, spray, hiss, flutter, depth])
          node.disconnect();
      };
      motor.stop(end);
      water.stop(end);
    },
  };
}

function stop() {
  voice?.release();
  voice = undefined;
}

/** Called for the local rider only. Never starts or resumes the shared context. */
export function updateJetSkiAudio(speed: number | null, throttle = 0) {
  const ctx = getAudioContext();
  if (
    speed === null ||
    !ctx ||
    !worldAudioAudible() ||
    !document.hasFocus() ||
    useAudioSettings.getState().vehicle <= 0
  )
    return stop();
  voice ??= start(ctx);
  voice.tune(speed, throttle);
}
