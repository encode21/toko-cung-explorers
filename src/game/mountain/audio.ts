import type { MountainFlight } from "./store";
import { getAudioContext } from "@/game/audio/audio-context";
import {
  audioAudible,
  audioBus,
  useAudioSettings,
  worldAudioAudible,
} from "@/game/audio/audio-manager";
import { sharedNoise } from "@/game/audio/sound-palette";
import { transportSample } from "@/game/audio/transport-sounds";

export type MountainCue = "checkpoint" | "summit" | "flashlight";
let voices = 0;
const MAX_VOICES = 8;

/** Mountain actions share the game's audio preferences. */
export function playMountainCue(cue: MountainCue) {
  const ctx = getAudioContext();
  if (!ctx || !audioAudible()) return;
  const settings = useAudioSettings.getState();
  if (settings.sfx <= 0) return;
  const t = ctx.currentTime;
  const note = (
    frequency: number,
    offset: number,
    duration: number,
    level: number,
    type: OscillatorType = "sine",
  ) => {
    if (voices >= MAX_VOICES) return;
    const source = ctx.createOscillator();
    const gain = ctx.createGain();
    source.type = type;
    source.frequency.setValueAtTime(frequency, t + offset);
    gain.gain.setValueAtTime(0, t + offset);
    gain.gain.linearRampToValueAtTime(level, t + offset + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + offset + duration);
    source.connect(gain).connect(audioBus("sfx"));
    voices++;
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      voices--;
    };
    source.start(t + offset);
    source.stop(t + offset + duration + 0.02);
  };

  if (cue === "checkpoint") {
    note(784, 0, 0.24, 0.055);
    note(1174.66, 0.13, 0.38, 0.045);
  } else if (cue === "summit") {
    note(523.25, 0, 0.38, 0.04);
    note(659.25, 0.14, 0.42, 0.04);
    note(783.99, 0.28, 0.5, 0.04);
    note(1046.5, 0.42, 0.7, 0.035);
  } else if (cue === "flashlight") {
    note(460, 0, 0.045, 0.025, "triangle");
  }
}

/** The same envelope fades out on arrival, skip or a room change. */
export function playCrossing(mode: MountainFlight["mode"], duration: number) {
  const ctx = getAudioContext();
  if (!ctx || !worldAudioAudible() || useAudioSettings.getState().vehicle <= 0) return;
  const t = ctx.currentTime;
  const sailing = mode !== "helicopter";
  const rotor = sailing ? null : transportSample("helicopter");
  const source = ctx.createBufferSource();
  source.buffer = rotor ?? sharedNoise(ctx);
  source.loop = true;
  source.playbackRate.setValueAtTime(0.76, t);
  source.playbackRate.linearRampToValueAtTime(1.04, t + 2.5);
  const filter = ctx.createBiquadFilter();
  filter.frequency.setValueAtTime(rotor ? 2400 : 320, t);
  filter.frequency.linearRampToValueAtTime(rotor ? 7000 : sailing ? 2300 : 600, t + 3);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(rotor ? 0.24 : 0.16, t + 0.5);
  gain.gain.setValueAtTime(rotor ? 0.24 : 0.16, t + duration - 0.6);
  gain.gain.linearRampToValueAtTime(0, t + duration);
  source.connect(filter).connect(gain).connect(audioBus("vehicle"));
  const motor = rotor ? null : ctx.createOscillator();
  if (motor) {
    motor.type = "triangle";
    motor.frequency.setValueAtTime(mode === "speedboat" ? 74 : sailing ? 52 : 14, t);
    motor.frequency.linearRampToValueAtTime(
      mode === "speedboat" ? 148 : sailing ? 90 : 22,
      t + 2.5,
    );
    const level = ctx.createGain();
    level.gain.value = sailing ? 0.22 : 0.08;
    motor.connect(level);
    if (sailing) level.connect(gain);
    else level.connect(gain.gain);
    motor.start();
  }
  source.start();
  return () => {
    const now = ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0, now, 0.02);
    source.stop(now + 0.1);
    motor?.stop(now + 0.1);
  };
}
