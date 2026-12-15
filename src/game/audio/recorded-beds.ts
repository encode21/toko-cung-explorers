/** Long recorded loops (BGM, city ambience) from scripts/generate-audio.mjs. Missing files keep the procedural sound. */
const PATHS = [
  "music/bgm-day",
  "music/bgm-night",
  "ambience/city-day",
  "ambience/city-night",
  "ambience/park-birds",
] as const;
export type BedName = (typeof PATHS)[number];

const buffers = new Map<BedName, AudioBuffer>();
let loading: Promise<void> | undefined;

export function preloadRecordedBeds(ctx: BaseAudioContext) {
  return (loading ??= Promise.all(
    PATHS.map(async (path) => {
      try {
        const response = await fetch(`/assets/audio/${path}.mp3`);
        if (response.ok) buffers.set(path, await ctx.decodeAudioData(await response.arrayBuffer()));
      } catch {
        /* Optional. */
      }
    }),
  ).then(() => {}));
}

export const hasBed = (name: BedName) => buffers.has(name);

export interface Bed {
  gain: GainNode;
  stop: () => void;
}

/** Starts a silent looping bed; fade it with `gain`. */
export function startBed(ctx: BaseAudioContext, output: AudioNode, name: BedName): Bed | undefined {
  const buffer = buffers.get(name);
  if (!buffer) return undefined;
  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  gain.gain.value = 0;
  source.buffer = buffer;
  source.loop = true;
  source.connect(gain).connect(output);
  // Random start so day/night beds and re-entries do not always open on the same bar.
  source.start(0, Math.random() * buffer.duration);
  return {
    gain,
    stop: () => {
      source.stop();
      source.disconnect();
      gain.disconnect();
    },
  };
}
