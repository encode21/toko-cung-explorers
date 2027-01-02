import { baraNape, baraTips, reserveBaraTips } from "./bara.ts";
import { reserveSuryaTips, suryaNape, suryaTips } from "./surya.ts";
import { combTips, reserveTips } from "./finishing.ts";
import { forestDrape } from "./forest.ts";
import { hairlines } from "./hairlines.ts";
import { growth } from "./crown.ts";
import { contour } from "./contours.ts";
import { MathUtils } from "three";
import type { Groom, Point } from "./groom.ts";

const { sin, cos, abs, min, max, PI, exp } = Math;
const { smoothstep, lerp } = MathUtils;
const bell = (x: number) => exp(-x * x);
const tau = 2 * PI;

type Pattern = "part" | "sweep" | "straight" | "tied" | "crop" | "quiff";
type Cut = {
  pattern: Pattern;
  brow: number; // Height at the free edge of the fringe
  comb: number; // Off-center part or signed sweep
  loft: number; // Height of the roll above the forehead
  nape: number;
  volume: number;
  length?: number; // Curtain running unbroken from the crown past the ear
  opening?: number;
  curl?: number;
  lift?: number;
  wave?: number;
  side?: number;
};

// Four landmarks set the path of each cut. The pattern selects how that
// path turns over the forehead. A bob is a longer outer section of the
// same surface, never another curtain added over a finished short cut.
const part = (comb: number, brow: number, loft: number, nape = 0.161, volume = 0.032): Cut => ({
  pattern: "part",
  comb,
  brow,
  loft,
  nape,
  volume,
});
const sweep = (comb: number, brow: number, loft: number, nape = 0.166, volume = 0.029): Cut => ({
  pattern: "sweep",
  comb,
  brow,
  loft,
  nape,
  volume,
});
const fringe = (comb: number, brow: number, loft: number, nape = 0.176, volume = 0.037): Cut => ({
  pattern: "straight",
  comb,
  brow,
  loft,
  nape,
  volume,
});
const tie = (comb: number, brow: number, loft: number): Cut => ({
  pattern: "tied",
  comb,
  brow,
  loft,
  nape: 0.133,
  volume: 0.021,
});
const crop = (comb: number, brow: number, loft: number, volume = 0.012): Cut => ({
  pattern: "crop",
  comb,
  brow,
  loft,
  nape: 0.119,
  volume,
});
const roll = (comb: number, brow: number, loft: number, lift: number): Cut => ({
  pattern: "quiff",
  comb,
  brow,
  loft,
  lift,
  nape: 0.134,
  volume: 0.021,
});
const bob = (front: Cut, length: number, opening: number, curl: number): Cut => ({
  ...front,
  length,
  opening,
  curl,
});

const styles: Record<string, Cut> = {
  // Explorer's offline fallback has a different skull. Use its own growth
  // paths and LOD budget here. Player characters use the full Blender mesh.
  surya: { ...part(-0.22, 0.131, 0.067, 0.246, 0.041), wave: 0.031, side: -0.034 },
  "bara-pendek": { ...part(0.188, 0.136, 0.041, 0.252, 0.031), wave: 0.023, side: -0.019 },
  "midnight-shag": { ...fringe(-0.18, 0.164, 0.073, 0.229, 0.046), wave: 0.033 },
  "chestnut-curtains": { ...part(0.047, 0.161, 0.065, 0.154, 0.039), wave: 0.02 },
  "silver-crop": { ...fringe(0.28, 0.222, 0.038, 0.131, 0.022), wave: 0.021 },
  "copper-wolf-cut": { ...part(-0.19, 0.134, 0.087, 0.281, 0.055), wave: 0.036, side: -0.048 },
  "teal-top-knot": tie(-0.23, 0.248, 0.036),
  "champagne-quiff": roll(0.89, 0.266, 0.117, 0.114),
  gloomy: {
    ...sweep(0.52, 0.118, 0.079, 0.245, 0.052),
    wave: 0.024,
    side: -0.027,
  },
  forest: bob(fringe(0.014, 0.159, 0.023, 0.168, 0.028), 0.729, 1.714, -0.038),
  oasis: part(0.028, 0.28, 0.043, 0.244, 0.022),
  ivy: roll(-0.31, 0.246, 0.055, 0.051),
  wet: { ...part(-0.17, 0.174, 0.044, 0.128, 0.027), wave: 0.026 },
  bowl: { ...fringe(0.03, 0.19, 0.033, 0.165, 0.039), side: 0.081 },
  ink: bob(part(-0.14, 0.18, 0.038, 0.14, 0.03), 0.318, 1.245, -0.016),
  curtain: bob(part(0.018, 0.188, 0.044), 0.215, 1.39, -0.025),
  swirl: part(0.035, 0.183, 0.086, 0.164, 0.037),
  coral: sweep(-0.92, 0.142, 0.088, 0.138, 0.024),
  smart: roll(0.72, 0.238, 0.054, 0.055),
  part: part(-0.654, 0.197, 0.051, 0.126, 0.024),
  cornrows: crop(-0.06, 0.254, 0.006, 0.004),
  chic: bob(part(-0.14, 0.176, 0.041, 0.161, 0.024), 0.255, 1.26, 0.058),
  neat: part(-0.516, 0.196, 0.039, 0.135, 0.024),
  elite: { ...fringe(0.29, 0.166, 0.066, 0.197, 0.04), wave: 0.032 },
  baby: fringe(0.016, 0.181, 0.043, 0.155, 0.045),
  comet: part(-0.374, 0.152, 0.067, 0.183, 0.033),
  silver: crop(0.04, 0.254, 0.008, 0.006),
  breeze: { ...sweep(-0.95, 0.127, 0.081, 0.222, 0.033), wave: 0.032 },
  dandy: { ...sweep(0.85, 0.165, 0.06, 0.194, 0.026), side: 0.043 },
  chestnut: { ...fringe(0.08, 0.176, 0.037, 0.118, 0.05), wave: 0.026, side: 0.073 },
  bow: sweep(-0.8, 0.159, 0.047, 0.135, 0.022),
  perm: { ...part(-0.553, 0.153, 0.078, 0.193, 0.04), wave: 0.025 },
  crop: { ...fringe(0.535, 0.21, 0.027, 0.134, 0.022), wave: 0.022 },
  asym: { ...sweep(-1.09, 0.1, 0.073, 0.184, 0.034), wave: 0.025 },
  "curtain-bowl": { ...fringe(-0.077, 0.131, 0.051, 0.168, 0.045), side: 0.056 },

  cherry: { ...part(-0.39, 0.159, 0.09, 0.14, 0.034), wave: 0.024 },
  antenna: tie(0, 0.249, 0.008),
  vanilla: bob(sweep(0.93, 0.124, 0.071), 0.63, 1.638, -0.048),
  cocoa: part(0.49, 0.19, 0.043, 0.143, 0.026),
  onyx: bob(fringe(0.016, 0.165, 0.034), 0.344, 1.38, 0.013),
  sprout: { ...fringe(-0.047, 0.174, 0.042, 0.137, 0.028), wave: 0.026 },
};

const gathered = new Set(["teal-top-knot", "oasis", "bow", "antenna", "cocoa"]);

// The loose strands, braids and ponytails keep their own length. These
// styles need the hair beneath the tie to wrap around the base of the skull.
const roundedNapes = new Set([
  ...gathered,
  "surya",
  "bara-pendek",
  "chic",
  "coral",
  "cherry",
  "baby",
  "chestnut",
  "asym",
  "sprout",
  "curtain-bowl",
  "comet",
  "swirl",
  "perm",
  "bowl",
  "cornrows",
]);

// Drop, half-width and position of the temple lock ahead of each ear.
const faceFrame: Record<string, [number, number, number]> = {
  "copper-wolf-cut": [0.183, 0.189, 1.087],
  "midnight-shag": [0.134, 0.182, 1.112],
  "chestnut-curtains": [0.106, 0.231, 1.051],
  gloomy: [0.093, 0.133, 1.098],
  forest: [0.071, 0.152, 0.974],
  oasis: [0.14, 0.235, 1.034],

  neat: [0.059, 0.18, 1.029],
  curtain: [0.147, 0.328, 1.073],
  dandy: [0.112, 0.117, 1.065],
  chic: [0.107, 0.236, 0.962],
  breeze: [0.173, 0.184, 1.091],
  asym: [0.115, 0.206, 1.163],
  part: [0.039, 0.144, 1.024],
};
const flips: Record<string, number> = {
  "midnight-shag": 0.132,
  "copper-wolf-cut": 0.166,
  breeze: 0.164,
  cherry: 0.072,
  perm: 0.099,
  swirl: 0.131,
  elite: 0.103,
};
const hooks: Record<string, number> = {
  gloomy: 0.195,
  dandy: 0.17,
  asym: -0.285,
  comet: 0.079,
  part: 0.155,
  breeze: -0.181,
  bow: -0.196,
  coral: -0.222,
  vanilla: 0.213,
  cocoa: -0.231,
  smart: 0.234,
};
const darkFade: Record<string, number> = {
  "silver-crop": 0.224,
  "teal-top-knot": 0.191,
  "chestnut-curtains": 0.157,
  coral: 0.211,
  wet: 0.213,
  chestnut: 0.111,
  bowl: 0.154,
  ivy: 0.188,
  chic: 0.147,
};
// Cut-specific ridges, flicks and flared ends. Displace along the growth
// surface so an angular tip shares the edge and normals of its neighbours.
function sculpt(id: string, a: number, path: number, v: number) {
  const tip = (x: number) => max(0, 1 - abs(x));
  switch (id) {
    case "ivy":
      return 0.014 * bell((a + 0.89) / 0.7) * bell((path - 1) / 0.52);
    case "wet":
      return 0.011 * (0.5 + 0.5 * cos(22 * a + path * 1.3)) * bell((path - 1.54) / 0.278);
    case "part":
      return 0.014 * bell((path - 0.931) / 0.428) * cos(12 * a + 2.9 * path) ** 2;
    case "asym":
      return 0.083 * tip((a + 1.216) / 0.41) * tip((path - 1.114) / 0.382);
    case "elite":
    case "breeze":
    case "perm":
      return 0.036 * bell((abs(a) - 2.03) / 0.518) * bell((v - 0.833) / 0.239);
    case "vanilla":
      return 0.059 * tip((abs(a) - 1.984) / 0.37) * smoothstep(v, 0.813, 1);
    case "cherry":
      return 0.047 * bell((path - 1.34) / 0.37) * (0.5 + 0.5 * cos(12 * a + path * 1.95));
    default:
      return 0;
  }
}

// A single ring mesh sweeps a family of growth paths, with a common pole
// and a turned-in hem. Each column includes its part, fringe and sideburn.
// Waves are relief of the surface itself, so the tips share edges and normals.
export function flowCut(g: Groom, id: string) {
  const style = styles[id];
  const outline = hairlines[id];
  if (!style) throw new Error("Missing salon pattern for " + id);
  const { pattern, brow, comb, volume, loft, length = 0, opening = 1.01, curl = 0 } = style;
  const parted = pattern === "part",
    brushed = pattern === "sweep",
    lifted = pattern === "quiff";
  const straight = pattern === "straight",
    tight = pattern === "crop" || pattern === "tied";
  const backTie = gathered.has(id);
  const rounded = roundedNapes.has(id);
  const bobHem = id === "curtain";
  const oasis = id === "oasis";
  const wingSize = flips[id] ?? 0;
  const cheekDrop = faceFrame[id];
  const splitEar = length && opening > 1.6;
  const shadeAt = darkFade[id];
  const roots = growth(id, g.lod, backTie);

  const phase = Array.from(id).reduce((v, c) => v * 1.17 + c.charCodeAt(0) * 0.083, 0.17);
  const seam = parted ? comb : brushed ? -comb * 0.85 : 0;
  const n = straight ? 18 : parted ? 13 : lifted ? 11 : brushed ? 12 : tight ? 10 : 14;
  const strength =
    (style.wave ?? (tight ? 0.007 : straight ? 0.013 : 0.016)) *
    (g.lod === 2 ? 0.46 : g.lod ? 0.76 : 1);
  const settle = g.lod === 2 ? 0.018 : g.lod ? 0.006 : 0;
  const beads = id === "onyx" && !g.hat ? [14, 6, 0][g.lod]! : 0;
  let tips = 0;
  if (id === "surya") tips = reserveSuryaTips(g);
  else if (!g.hat) tips = id === "bara-pendek" ? reserveBaraTips(g.lod) : reserveTips(id, g.lod);
  const extra = oasis ? [795, 410, 164][g.lod]! : beads * (g.lod ? 40 : 88) + tips;
  // Favor samples across the six folded ends of the long forest cut.
  const { rows, sides } =
    oasis && g.lod === 2
      ? { rows: 8, sides: 19 }
      : id === "forest"
        ? { rows: [19, 14, 8][g.lod]!, sides: [66, 34, 18][g.lod]! }
        : g.resolution(!!length, extra);
  const border = g.lod === 2 ? 2 : g.lod === 1 ? 3 : 4;
  const shoulder = (rows - border) / rows;
  const rootOffset =
    brushed || parted ? sin(seam) * 0.124 : lifted ? -comb * 0.038 : 0.008 * cos(phase);
  const frontLift = min(0.106, 0.278 - brow);
  const directions = Array.from({ length: sides }, (_, index) => {
    const uniform = (index / sides - 0.5) * tau;
    let a = uniform - 0.314 * sin(uniform);
    if (oasis && !g.lod && abs(a) > 2.29) {
      // Bring the columns beside the part closer together at the back.
      const gap = PI - abs(a);
      a += Math.sign(a) * gap * 0.68 * bell(gap / 0.255);
    }
    const facing = cos(a),
      x = sin(a);
    const front = smoothstep(facing, 0.11, 0.81);
    const cheek = smoothstep(
      abs(a),
      opening - (splitEar ? 0.12 : 0.221),
      opening + (splitEar ? 0.117 : 0.186),
    );
    const groove = n * a + 0.69 * sin(4 * a + phase) + 0.27 * sin(7 * a - phase) + phase;
    const ridge = cos(groove) + 0.21 * cos(groove * 2 + 0.35);
    const d = a - seam;
    const split = parted ? bell(d / 0.242) : 0;
    const flow = brushed
      ? comb
      : parted
        ? -seam * 0.56
        : straight
          ? comb
          : lifted
            ? -comb * 0.69
            : comb * 0.32;
    const swept = brushed ? -0.084 * comb * x + 0.028 * sin(5 * a - 1.31 * comb) : 0;
    let edge = brow + split * frontLift + swept;
    if (parted) edge -= 0.028 * abs(x) + 0.009 * cos(5 * d);
    if (tight || lifted) edge += 0.017 * sin(3 * a) ** 2;
    if (outline) edge = outline(a);
    if (id === "ivy") edge = 0.255 - 0.108 * smoothstep(abs(a), 0.43, 1.06) + 0.009 * sin(7 * a);
    else if (id === "wet")
      edge =
        0.21 - 0.13 * bell((a + 0.38) / 0.116) - 0.08 * bell((a - 0.16) / 0.14) - 0.064 * x * x;
    else if (id === "ink") edge = 0.248 - 0.146 * smoothstep(abs(a + 0.09), 0.13, 0.8);
    else if (id === "smart")
      edge = 0.238 + 0.024 * sin(4.1 * a) - 0.125 * smoothstep(abs(a), 0.53, 1.22);
    else if (id === "chic" || id === "curtain")
      edge =
        0.26 -
        0.111 * smoothstep(abs(a + 0.08), 0.03, 0.54) -
        0.157 * smoothstep(abs(a), 0.59, 0.92);
    else if (
      id === "coral" ||
      id === "elite" ||
      id === "cherry" ||
      id === "perm" ||
      id === "breeze"
    )
      edge = 0.039 + 0.44 * edge + 0.28 * (outline!(a - 0.13) + outline!(a + 0.13));
    else if (id === "neat" || id === "part")
      edge = 0.032 + 0.56 * edge + 0.22 * (outline!(a - 0.105) + outline!(a + 0.105));
    // At the temples the boundary drops in front of the ear then rises
    // over the helix. The high point and depth are part of the same curve.
    const ear = bell((abs(a) - 1.59) / 0.223);
    const sideburn = bell((abs(a) - 1.253 + 0.028 * sin(phase)) / (tight ? 0.101 : 0.123));
    const earHeight = style.side ?? (backTie ? 0.064 : tight ? 0.088 : 0.067);
    const temple =
      earHeight +
      ((splitEar ? 0.095 : 0.082) - earHeight) * ear -
      (tight ? 0.059 : backTie ? 0.071 : 0.084) * sideburn;
    const neck = lerp(temple, -style.nape, smoothstep(-facing, 0.025, 0.87));
    const threshold = outline ? 0.13 : straight ? 0.274 : brushed ? 0.131 : 0.178;
    const fringe = lerp(
      neck,
      edge,
      smoothstep(facing, threshold, outline ? 0.486 : straight ? 0.558 : 0.761),
    );
    let hem = fringe;
    if (length) {
      const flick = id === "vanilla" || id === "curtain" ? 0.057 * sin(13 * a + phase) : 0;
      const end = -length + 0.018 * cos(a * 3 + phase) + 0.023 * facing + flick;
      hem = lerp(splitEar ? fringe : edge, end, cheek);
    }
    // A temple lock can reach below the jaw while the adjacent hair
    // arches above the ear. Both boundaries are sampled from one ring.
    if (cheekDrop) {
      const [drop, width, offset] = cheekDrop;
      const d = abs(abs(a) - offset) / width;
      if (d < 1) hem = lerp(hem, -drop, 1 - smoothstep(d, 0.26, 1));
    }
    if (id === "crop") hem -= 0.022 * front * (0.5 + 0.5 * sin(23 * a + sin(6 * a)));
    if (id === "wet") hem -= 0.033 * (1 - front) * (0.5 + 0.5 * sin(29 * a));
    if (id === "gloomy")
      hem -= 0.041 * smoothstep(abs(a), 1.92, 2.4) * sin(19 * a + 0.9 * sin(a * 3));
    if (id === "cocoa" && a < 0) hem -= 0.147 * bell((a + 1.133) / 0.174);
    const scallop = strength * (0.52 * sin(5 * a + phase) + 0.4 * cos(8 * a - 0.64) + 0.56 * ridge);
    hem -= (outline ? 0.3 + 0.7 * (1 - front) : 1) * (0.32 + 0.68 * (1 - split)) * scallop;
    if (!outline && abs(a) < 0.703) hem = max(hem, 0.084 + 0.046 * bell((abs(a) - 0.38) / 0.222));
    const tail = length ? cheek : 0;
    // Leave the ear clear. At the back, the rim rises slightly as it
    // turns under the skull. Only fill short gaps between longer tips.
    const wrap = rounded ? smoothstep(abs(a), 1.57, 2.04) : 0;
    if (rounded || bobHem || id === "gloomy") {
      const back = smoothstep(abs(a), 1.48, 1.92);
      const edge = -0.245 + 0.011 * (1 + facing) + (oasis ? 0 : 0.19 * scallop);
      const end = rounded ? edge : lerp(hem, min(hem, edge), 0.8);
      hem = lerp(hem, end, back);
    }
    const guide = contour(id, a, parted ? seam : null, phase);
    if (guide) hem -= guide.edge * tail + guide.tip;
    const fringeRoll = lerp(0.031, outline ? 0.019 : 0.043, front) + tail * 0.012;
    const radiusY = 0.418 + volume + settle;
    const end = (hem + fringeRoll - 0.113) / radiusY;
    const stop = end > 0 ? Math.acos(end) : PI * 0.5 - end;
    const wave = backTie ? -0.181 : 0.044 * sin(4 * a + phase);
    const twist = flow * (0.47 + 0.24 * front) + wave * x;
    const weight = id === "silver" ? 0 : backTie ? 0.02 : 0.063;
    return { a, front, tail, hem, stop, twist, split, radiusY, groove, weight, wrap, guide };
  });
  const section = (u: number) => directions[Math.round(u * sides) % sides]!;
  const at = (t: number, u: number): Point => {
    const { a, front, tail, hem, stop, twist, split, radiusY, groove, wrap, guide } = section(u);
    const v = min(t / shoulder, 1);
    const lip = max(0, (t - shoulder) / (1 - shoulder));
    const path = lerp(0.006, stop, v);
    const arc = min(PI * 0.5, path);
    const h = sin(arc);
    let y = 0.113 + radiusY * (cos(arc) - max(0, path - PI * 0.5));

    // Align twists by physical distance from the crown. A short fringe
    // and a shoulder-length strand must turn together before separating.
    const q =
      length || outline ? sin(min(1, path / 1.35) * PI * 0.5) : lerp(v, min(1, path / 1.59), 0.51);
    const bridge = sin(PI * q);
    // The clumps change direction at the brow and turn back towards the
    // ear. Every contour and strand samples this identical path.
    const flowAngle = a - twist * (1 - q ** 1.68) + 0.032 * cos(5 * a + phase) * bridge;
    const curtain = parted ? -0.29 * sin(a - seam) * bridge * front : 0;
    const cWave = parted ? 0.091 * sin(2 * PI * q) * Math.tanh(4 * (a - seam)) * front : 0;
    const sweepBack = hooks[id] ?? 0;
    // Comb the two sides away from the central part and into each tie.
    const rear = oasis ? smoothstep(abs(a), 1.57, 2.35) : 0;
    const pull = rear ? rear * sin(a * 2) * 0.31 * bell((y - 0.158) / 0.184) : 0;
    const baseAngle =
      flowAngle +
      pull +
      curtain +
      cWave -
      sweepBack * front * smoothstep(y, 0.156, 0.416) * smoothstep(path, 0, 0.78);
    const lock = guide?.at(path, v, tail);
    const underEar = smoothstep(abs(a), 0.75, 1.44) * (1 - tail);
    const direction = backTie
      ? -0.16
      : brushed
        ? 0.163 * comb
        : parted
          ? 0.114
          : lifted
            ? 0.16
            : 0.071;
    const bend = (direction * sin(a) + 0.053 * sin(3 * a + phase)) * underEar;
    const drift =
      bend * sin(PI * v) + (0.046 + 0.037 * front) * sin(2 * PI * v) * sin(2 * a + 0.61 * phase);
    const angle = (lock ? lerp(baseAngle, a + lock.angle + pull, 0.815) : baseAngle) + drift;
    const flute = groove + 0.39 * sin(PI * v + 2 * a) + 0.24 * sin(6 * v + phase);
    const swell =
      0.53 * cos(flute) + 0.19 * sin(flute * 2 - 0.3) + 0.42 * cos(5 * a + phase - 3.1 * v);
    const trace = strength * (swell + 0.25 * cos(flute)) * h * h * (0.76 + 0.46 * front);
    const curtainRoll = parted ? bell((abs(a - seam) - 0.461) / 0.399) * front : 0;
    const swellFront = brushed ? 0.022 * bell((a - 0.37 * comb) / 0.48) : 0;
    const crest = curtainRoll * 0.013 + swellFront;
    const arch = crest * sin(PI * v) ** 2;
    const wing = wingSize
      ? 0.36 * wingSize * bell((abs(a) - 1.455) / 0.295) * bell((v - 0.875) / 0.169)
      : 0;
    const roll = sin(PI * v * 0.94);
    const fan = 0.72 * loft * (0.22 + 0.78 * front) * roll * h * (1 - 0.88 * split);
    const crown = 0.54 * (style.lift ?? 0) * bell((path - 0.71) / 0.58) * h * (0.23 + 0.94 * front);
    const splitLine = split * 0.024 * h * roll;
    let rise = trace + fan - splitLine + arch + wing;
    if (lock) rise += lock.relief * h * (backTie ? 1 : 0.72) - 0.54 * trace;
    if (rear) {
      const part = bell((PI - abs(a)) / 0.06) * smoothstep(y, -0.162, 0.006);
      rise += (0.004 * rear - 0.014 * part) * h * h;
    }
    if (!g.hat) rise += sculpt(id, a, path, v) * h * (1 - lip);
    y += rise * cos(arc) + crown + arch * 0.37;
    const cutback = smoothstep(0.113 - y, 0.064, 0.359);
    const taper = 1 - cutback * (1 - tail) * (tight ? 0.245 : brushed ? 0.225 : 0.216);
    const r = h ** (outline && !length ? 0.951 : 0.831) * taper;
    const turn = lip * PI * 0.5;
    const tuck = 1 - cos(turn);
    const fall = tail * smoothstep(v, 0.37, 0.92);
    const cover = tail * bell((y - 0.006) / 0.164) * bell((abs(a) - 1.57) / 0.4);
    const curtainWidth =
      fall * (0.021 + 0.011 * cos(5 * a + phase) - curl * smoothstep(v, 0.77, 1)) + 0.031 * cover;
    const contour = volume + settle + rise + curtainWidth;
    if (wing) y += 0.072 * wing;
    const root = (1 - v) ** 2;
    const offX = root * rootOffset + comb * crown * 0.67;
    const offZ =
      -(backTie ? 0.113 : 0.046) * root -
      0.034 * fall +
      0.049 * tail * smoothstep(v, 0.8, 1) * cos(a);
    const radiusX = 0.355 + contour;
    const radiusZ = 0.332 + contour;
    let rx = radiusX * r;
    let rz = radiusZ * r;
    if (wrap && y < 0) {
      // Keep the rounded rim outside the jaw as it narrows into the neck.
      const turnIn = wrap * smoothstep(-y, 0.001, 0.17);
      const lower = Math.sqrt(max(0.09, 1 - ((y - 0.095) / 0.332) ** 2));
      rx = lerp(
        rx,
        0.385 * lower + (g.lod === 2 ? (id === "cornrows" ? 0.087 : 0.067) : 0.029),
        turnIn,
      );
      rz = lerp(
        rz,
        0.348 * lower + (g.lod === 2 ? (id === "cornrows" ? 0.094 : 0.072) : 0.024),
        turnIn,
      );
    }
    if (lip) {
      // Do not close the hem with a polygon across the face. Curl the
      // edge back locally at each longitude, extending under long tips.
      const under = tail * max(0, -hem - 0.081);
      y = lerp(y, hem, sin(turn)) + 0.022 * tuck + under * tuck ** 3 * 0.74;
      const inside = max(0.01, 1 - ((y - 0.113) / 0.41) ** 2) ** 0.428 * (1 - 0.66 * wrap);
      rx = lerp(rx, lerp(0.305 * inside, 0.298, tail), tuck);
      rz = lerp(rz, lerp(0.281 * inside, 0.293, tail), tuck);
    }
    let px = offX + rx * sin(angle),
      pz = -0.014 + offZ + rz * cos(angle);
    if (!g.hat) {
      if (id === "smart") {
        const curl = bell((a + 0.59) / 0.41) * bell((path - 1.047) / 0.247) * h;
        px -= 0.072 * curl;
        pz += 0.058 * curl;
        y += 0.041 * curl ** 3;
      } else if (id === "ivy") {
        const spike = (angle: number, at: number, width: number, height: number) =>
          bell((a - angle) / width) * bell((v - at) / height);
        const tufts =
          spike(-1.15, 0.75, 0.61, 0.139) +
          spike(-0.935, 0.5625, 0.56, 0.129) +
          0.91 * spike(-0.62, 0.3125, 0.65, 0.176);
        px -= 0.042 * tufts + 0.022 * bell((y - 0.492) / 0.117) * h * front;
        y += 0.011 * tufts * tufts;
        pz += 0.022 * tufts;
        const barb = spike(0.911, 0.5625, 0.661, 0.19);
        px += 0.024 * barb;
        y += 0.02 * barb;
      }
    }
    if (id === "forest" && tail) return forestDrape(a, tail, lip, px, y, pz);
    return roots.fit(section(u), px, y, pz, lip, v);
  };
  // Moving the underside farther than the outside folds a bob through
  // itself when running. Keep both faces of the turned edge together.
  const weight = (t: number, u: number, y: number) => {
    if (length) {
      if (id === "forest") return 0.83 * smoothstep(-y, -0.042, 0.765);
      return length * 0.59 * smoothstep(0.205 - y, 0, length + 0.19);
    }
    return section(u).weight * smoothstep(t, 0.33, shoulder) ** 2 * 0.76;
  };
  // Place each pearl directly on a sampled vertex of the cut, also
  // sharing its movement when the head tilts.
  if (beads) {
    // A single diagonal strand crosses the part and comes down the right
    // temple. Fit the links to the crown itself, even at medium detail.
    const path: Point[] = [];
    for (let i = 0; i <= beads * 2; i++) {
      const q = i / (beads * 2);
      const col = 0.5 + (q < 0.26 ? -0.164 : 0.199 + 0.018 * sin(PI * q));
      const u = Math.round(col * sides) / sides;
      const t = shoulder * (q < 0.26 ? 0.28 - q : 0.02 + 0.85 * (q - 0.26));
      const [x, y, z] = at(t, u);
      const anchor: Point = [x * 1.041, y + 0.013, z * 1.065];
      path.push(anchor);
      if (i % 2 === 0)
        g.oval(anchor, [0.013, 0.013, 0.013], {
          color: "#ffcd57",
          steps: 4,
          fiber: () => t,
          weight: () => weight(t, u, y),
        });
    }
    g.lock(path, 0.005, {
      color: "#f2ab33",
      out: [0, 1, 0],
      flow: 0,
      steps: beads * 2,
      widths: [1, 1],
    });
  }
  const streaks = accents(id, sides);

  g.surface(
    rows,
    sides,
    {
      repeat: tight || lifted ? 11 : backTie ? 7 : 5,

      openHem: true,
      weight,
      density: (t, u, y) => roots.density(section(u), y, t),
      comb: (t, u) =>
        u + (0.009 * sin(3 * section(u).a + phase) + 0.005 * cos(5 * section(u).a)) * sin(PI * t),
      ...(streaks ? { streaks } : {}),
      ...(id === "bara-pendek" ? { pigment: baraNape } : {}),
      ...(id === "surya" ? { pigment: suryaNape } : {}),
      fiber: (t) => min(1, t / (shoulder + 0.1)),
      tint: (t, u, y) =>
        1 -
        (oasis && (u === 0 || u === 1)
          ? (g.lod ? 0.1 : 0.33) * smoothstep(y, -0.161, 0) * smoothstep(t, 0, 0.19)
          : 0) -
        (shadeAt
          ? (id === "chestnut" ? 0.32 : 0.21) *
            (1 - smoothstep(y, shadeAt - 0.185, shadeAt + 0.146)) *
            (1 - section(u).front)
          : 0) +
        (0.029 * cos(section(u).groove + 0.49 * sin(PI * t)) +
          0.021 * cos(6 * section(u).a) +
          0.076 * (section(u).guide?.shade ?? 0)) *
          sin(t * 2.61),
    },
    at,
  );
  if (id === "bara-pendek") baraTips(g);
  else if (id === "surya") suryaTips(g);
  else combTips(g, id, sides, shoulder, at);
}

// Follow the same columns as the cut so the accent stays attached in motion.
function accents(id: string, sides: number) {
  if (id === "oasis") {
    const back = Math.round(0.912 * sides);
    const front = Math.round(0.374 * sides);
    return {
      color: "#af81ea",
      at: (t: number, c: number) =>
        t > 0.09 && ((c === front && t < 0.79) || (c === back && t < 0.56)),
    };
  }
  return undefined;
}
