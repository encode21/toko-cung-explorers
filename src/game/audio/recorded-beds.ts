/** Recorded music and ambient loops. CC0 sources: water/LICENSE.md and ambience/LICENSE.md. */
const PATHS = [
  "music/bgm-day",
  "music/bgm-night",
  "ambience/city-day",
  "ambience/city-night",
  "ambience/park-birds",
  "ambience/surf",
] as const;
/** Loops for one kind of place, fetched on the first visit. */
export type PlaceBed =
  | "ambience/lrt-cabin"
  | "ambience/crowd"
  | "ambience/padel"
  | "ambience/zoo"
  | "ambience/airport"
  | "ambience/situ-ripples"
  | "ambience/situ-outboard"
  | "ambience/bromo-wind";
export type BedName = (typeof PATHS)[number] | PlaceBed;

const buffers = new Map<BedName, AudioBuffer>();
let loading: Promise<void> | undefined;

export function preloadRecordedBeds(ctx: BaseAudioContext) {
  return (loading ??= Promise.all(PATHS.map((path) => load(ctx, path))).then(() => {}));
}
async function load(ctx: BaseAudioContext, path: BedName) {
  try {
    const response = await fetch(`/assets/audio/${path}.mp3`);
    if (response.ok) buffers.set(path, await ctx.decodeAudioData(await response.arrayBuffer()));
  } catch {
    /* Optional. */
  }
}
const requested = new Set<BedName>();
/** Starts the download once; the bed can start as soon as `hasBed` says so. */
export function requestBed(ctx: BaseAudioContext, path: PlaceBed) {
  if (requested.has(path)) return;
  requested.add(path);
  void load(ctx, path);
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
