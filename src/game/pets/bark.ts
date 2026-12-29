import { resumeAudioContext } from "../audio/audio-context";
import { audioAudible, audioBus, useAudioSettings } from "../audio/audio-manager";
import { barkBeats, tricks } from "./tricks";
import type { PetKind } from "./model";

let clip: Promise<AudioBuffer> | undefined;

// One short recording, re-pitched by age. Schedule both calls against the jaw animation.
export function bark(kind: PetKind, stage: number, started: number) {
  let stopped = false;
  const sources: AudioBufferSourceNode[] = [];
  const { muted, master, sfx } = useAudioSettings.getState();
  if (!muted && master && sfx && !document.hidden) {
    void resumeAudioContext(200)
      .then(async (ctx) => {
        if (!audioAudible() || ctx.state !== "running") return;
        clip ??= fetch("/assets/pets/bark.mp3")
          .then(async (response) => {
            if (!response.ok) throw Error("Bark unavailable");
            return ctx.decodeAudioData(await response.arrayBuffer());
          })
          .catch((error) => {
            clip = undefined;
            throw error;
          });
        const buffer = await clip;
        if (stopped || !audioAudible()) return;
        const elapsed = (performance.now() - started) / 1000;
        for (const beat of barkBeats) {
          const rate =
            (kind === "doberman" ? 0.87 : kind === "poodle" ? 1.11 : 1) + (3 - stage) * 0.115;
          const delay = beat * tricks.bark[1] - elapsed - 0.168 / rate;
          if (delay < -0.05) continue;
          const gain = ctx.createGain(),
            source = ctx.createBufferSource();
          gain.gain.value = 0.42;
          source.playbackRate.value = rate;
          source.buffer = buffer;
          source.connect(gain).connect(audioBus("sfx"));
          source.onended = () => {
            source.disconnect();
            gain.disconnect();
          };
          source.start(ctx.currentTime + Math.max(0, delay));
          sources.push(source);
        }
      })
      .catch(() => {
        /* Optional effect, keep playing the animation offline. */
      });
  }
  return () => {
    stopped = true;
    for (const source of sources) source.stop();
  };
}
