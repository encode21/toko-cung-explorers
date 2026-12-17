import type { RideKind } from "./ride-engine-params";

/** Steady-rpm engine loops (public/assets/audio/engine, from scripts/generate-audio.mjs). */
export type EngineFamily = "car" | "bike" | "truck";
const FAMILY: Record<Exclude<RideKind, "electric">, EngineFamily> = {
  bebek: "bike",
  matic: "bike",
  sporty: "bike",
  bajaj: "bike",
  car: "car",
  "sport-car": "car",
  diesel: "truck",
  truck: "truck",
};
/** Rev (0..1) each loop was recorded at; the game crossfades neighbours and bends pitch between. */
const LAYERS: Record<EngineFamily, [string, number][]> = {
  car: [
    ["idle", 0],
    ["low", 0.33],
    ["mid", 0.66],
    ["high", 1],
  ],
  bike: [
    ["idle", 0],
    ["low", 0.33],
    ["mid", 0.66],
    ["high", 1],
  ],
  truck: [
    ["idle", 0],
    ["low", 0.45],
    ["high", 1],
  ],
};
export interface EngineLayer {
  buffer: AudioBuffer;
  rev: number;
}
const loaded = new Map<EngineFamily, EngineLayer[]>();
const shifts = new Map<"car" | "bike", AudioBuffer>();
let loading: Promise<void> | undefined;

async function decode(ctx: AudioContext, path: string) {
  try {
    const response = await fetch(`/assets/audio/engine/${path}.mp3`);
    return response.ok ? await ctx.decodeAudioData(await response.arrayBuffer()) : undefined;
  } catch {
    return undefined; // Optional: the older engine voices stay in use.
  }
}

/** A family is usable only when every one of its layers decoded. */
export function preloadEngineLayers(ctx: AudioContext) {
  return (loading ??= Promise.all([
    ...Object.entries(LAYERS).map(async ([family, layers]) => {
      const buffers = await Promise.all(layers.map(([name]) => decode(ctx, `${family}-${name}`)));
      if (buffers.every(Boolean))
        loaded.set(
          family as EngineFamily,
          layers.map(([, rev], i) => ({ buffer: buffers[i]!, rev })),
        );
    }),
    ...(["car", "bike"] as const).map(async (family) => {
      const buffer = await decode(ctx, `shift-${family}`);
      if (buffer) shifts.set(family, buffer);
    }),
  ]).then(() => {}));
}

export const engineLayers = (kind: RideKind) =>
  kind === "electric" ? undefined : loaded.get(FAMILY[kind]);
export const shiftSample = (kind: RideKind) => {
  if (kind === "electric") return undefined;
  const family = FAMILY[kind];
  return family === "truck" ? shifts.get("car") : shifts.get(family);
};

/** Equal-power weights of the two layers around `rev`; every other layer is silent. */
export function layerWeights(revs: readonly number[], rev: number) {
  const r = Math.min(1, Math.max(0, rev));
  const weights = revs.map(() => 0);
  let i = 0;
  while (i < revs.length - 2 && r > revs[i + 1]!) i++;
  const t = (r - revs[i]!) / (revs[i + 1]! - revs[i]! || 1);
  weights[i] = Math.cos((t * Math.PI) / 2);
  weights[i + 1] = Math.sin((t * Math.PI) / 2);
  return weights;
}
