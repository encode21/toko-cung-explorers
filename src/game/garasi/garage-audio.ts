import { getAudioContext } from "../audio/audio-context";
import { audioBus, worldAudioAudible } from "../audio/audio-manager";
import { sharedNoise } from "../audio/sound-palette";

// Local soundtrack only. The actual world vehicle waits motionless outside until the cut.
export const garageAudio = { speed: 0 };

export function rollerSound() {
  const ctx = getAudioContext();
  if (!ctx || !worldAudioAudible()) return;
  const motor = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter(),
    level = ctx.createGain();
  motor.buffer = sharedNoise(ctx);
  motor.loop = true;
  filter.type = "bandpass";
  filter.frequency.value = 460;
  const t = ctx.currentTime;
  level.gain.setValueAtTime(0, t);
  for (let i = 0; i < 14; i++) {
    level.gain.linearRampToValueAtTime(0.084, t + i * 0.092 + 0.016);
    level.gain.linearRampToValueAtTime(0.022, t + i * 0.092 + 0.09);
  }
  level.gain.linearRampToValueAtTime(0, t + 1.32);
  motor.connect(filter).connect(level).connect(audioBus("vehicle"));
  motor.onended = () => {
    motor.disconnect();
    filter.disconnect();
    level.disconnect();
  };
  motor.start(t);
  motor.stop(t + 1.33);
}
