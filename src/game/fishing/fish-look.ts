/** Per-species look shared by the 3D FishModel and the Blender inventory render. Pure data. */
export interface FishLook {
  back: string;
  flank: string;
  belly: string;
  /** Fraction of the tail cut away at the middle. Negative gives a rounded fan. */
  fork: number;
  fin: string;
  tail: string;
  /** Vertical bars across the flank. */
  bars?: { color: string; count: number; strength: number };
  /** Irregular patches (koi). */
  patches?: string;
  /** Half body height relative to body length. */
  aspect: number;
  /** Caudal fin length relative to body length. */
  tailLen: number;
  /** [start, end, height] along the body (0 = tail, 1 = head). */
  dorsal: [number, number, number];
  anal: [number, number, number];
  scales?: number;
  upturned?: boolean;
  glow?: string;
  metal: number;
  rough: number;
}

export const FISH_LOOKS: Record<string, FishLook> = {
  wader: {
    back: "#274943",
    flank: "#96b4ac",
    belly: "#fff4d9",
    fin: "#d29a46",
    tail: "#dc9b34",
    fork: 0.48,
    aspect: 0.12,
    tailLen: 0.22,
    dorsal: [0.4, 0.62, 0.07],
    anal: [0.3, 0.45, 0.05],
    metal: 0.36,
    rough: 0.25,
  },
  nila: {
    back: "#303c38",
    flank: "#8a9b83",
    belly: "#ece6cf",
    fin: "#657968",
    tail: "#b95647",
    fork: -0.09,
    bars: { color: "#223b39", count: 8, strength: 0.52 },
    aspect: 0.24,
    tailLen: 0.22,
    dorsal: [0.2, 0.7, 0.09],
    anal: [0.3, 0.5, 0.06],
    metal: 0.3,
    rough: 0.5,
  },
  perch: {
    back: "#203a2d",
    flank: "#91a751",
    belly: "#f7e6af",
    fin: "#db6829",
    tail: "#c54e1d",
    fork: 0.32,
    bars: { color: "#25301a", count: 6, strength: 0.7 },
    aspect: 0.22,
    tailLen: 0.2,
    dorsal: [0.3, 0.72, 0.1],
    anal: [0.3, 0.5, 0.07],
    metal: 0.25,
    rough: 0.5,
  },
  koi: {
    back: "#bfafa2",
    flank: "#fffaf0",
    belly: "#e1d5c4",
    fin: "#f2c6a5",
    tail: "#f5d4be",
    fork: 0.43,
    patches: "#e8451f",
    aspect: 0.2,
    tailLen: 0.38,
    dorsal: [0.25, 0.65, 0.1],
    anal: [0.3, 0.45, 0.06],
    metal: 0.2,
    rough: 0.45,
  },
  arwana: {
    back: "#633b1b",
    flank: "#dda448",
    belly: "#ffe7a5",
    fin: "#c77328",
    tail: "#bf461c",
    fork: -0.16,
    aspect: 0.12,
    tailLen: 0.16,
    dorsal: [0.05, 0.4, 0.07],
    anal: [0.1, 0.45, 0.06],
    scales: 14,
    upturned: true,
    metal: 0.5,
    rough: 0.25,
  },
  naga: {
    back: "#0b1741",
    flank: "#226b96",
    belly: "#86e5e3",
    fin: "#358db4",
    tail: "#2a7d99",
    fork: 0.58,
    glow: "#59e0ff",
    aspect: 0.18,
    tailLen: 0.35,
    dorsal: [0.15, 0.75, 0.14],
    anal: [0.25, 0.5, 0.09],
    scales: 10,
    metal: 0.4,
    rough: 0.3,
  },
};

export const FALLBACK_LOOK = FISH_LOOKS["nila"] as FishLook;
export const fishLook = (id?: string | null): FishLook =>
  (id && Object.hasOwn(FISH_LOOKS, id) ? FISH_LOOKS[id] : undefined) ?? FALLBACK_LOOK;

/** Prepared by art/world/fish_sketchfab.py: one mesh whose "Swim" morph sweeps the tail. */
export const MORPH_FISH: readonly string[] = [
  "gupi",
  "maskoki",
  "cupang",
  "diskus",
  "lele",
  "superred",
  "tuna",
  "todak",
  "emas",
  "palung",
];

export const hasFishAsset = (id: string) =>
  Object.hasOwn(FISH_LOOKS, id) || MORPH_FISH.includes(id);
export const fishAssetId = (id?: string | null) => (id && hasFishAsset(id) ? id : "nila");
