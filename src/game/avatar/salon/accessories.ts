import * as T from "three";
import type { ExplorerAppearance } from "../../../identity/explorer.ts";

// Rigid gear follows the head, not individual animated locks. Measure the
// resting hair once per shared cut, excluding tails, buns and flyaways.
type Fit = { side: number; top: number; fringe: number; yaw: number; height: number };
const measurements = new WeakMap<T.BufferGeometry, Fit>();
// The arch passes between the peaks. Keep the ear cups level even when
// the upper half of the band has to rise well above a short haircut.
const archHeight: Record<string, number> = {
  "salon-crest": 0.64,
  "salon-hedgehog": 0.702,
  "salon-quiff": 0.774,
  "salon-sun": 0.843,
  "salon-scarlet": 0.831,
  "salon-snow": 0.668,
  "salon-bat": 0.705,
};
// The floral band sits on the upper slopes, below the very tallest
// peaks. Fit around each irregular outline without raising the hair.
// Horizontal scale, vertical offset and optional shift toward the brow.
const floralBand: Record<string, [number, number, number?]> = {
  "salon-forest": [1, 0],
  "salon-recede": [0.902, -0.024],
  "salon-visor": [0.997, 0.16, 0.059],
  "salon-flat": [1.07, 0.088],
  "salon-crest": [1.064, 0.091, 0.064],
  "salon-quiff": [1.153, 0.19, 0.09],
  "salon-scarlet": [0.931, 0.164],
  "salon-sun": [1.196, 0.24],
  "salon-vanilla": [1.101, 0.06, 0.033],
  "salon-puff": [1.172, 0.087],
  "salon-afro": [1.126, 0.073],
  "salon-snow": [1.039, 0.078],
};
const adjusted = new WeakMap<T.Object3D, T.Object3D>();

function measure(geometry: T.BufferGeometry, style: string) {
  const cached = measurements.get(geometry);
  if (cached) return cached;
  const p = geometry.getAttribute("position");
  // The visor overhangs the brow. Pin it and the receding style further
  // around the temple, where there is hair to fasten a barrette to.
  const temple = style === "salon-visor" || style === "salon-recede";
  const yaw = temple ? 1.24 : 0.64;
  const height = temple ? 0.215 : 0.31;
  const s = Math.sin(yaw),
    c = Math.cos(yaw);
  let side = 0,
    top = 0,
    fringe = 0;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    if (Math.abs(z) < 0.065) {
      if (y > 0.095 && y < 0.23) side = Math.max(side, Math.abs(x));
      if (Math.abs(x) < 0.17) top = Math.max(top, y);
    }
    // Sample along the normal to the clip socket at the left temple.
    if (Math.abs(y - height) < 0.047 && Math.abs(x * c + z * s) < 0.082)
      fringe = Math.max(fringe, -x * s + z * c);
  }
  const round = style === "salon-afro" || style === "salon-puff";
  // Tie the band under side ponytails and around the base of upright
  // braids. Their tips can extend several head radii above the scalp.
  const sideTies = ["salon-aqua", "salon-spiral", "salon-iris"].includes(style);
  const knot = ["salon-antenna", "salon-brush", "salon-peach", "salon-hawk"].includes(style);
  const fit = {
    side: T.MathUtils.clamp(side, 0.366, sideTies ? 0.38 : round ? 0.53 : 0.425),
    top: T.MathUtils.clamp(top, 0.535, knot ? 0.548 : round ? 0.7 : 0.63),
    fringe: T.MathUtils.clamp(fringe, 0.304, round ? 0.495 : 0.424),
    yaw,
    height,
  };
  measurements.set(geometry, fit);
  return fit;
}

export function fitSalonAccessories(head: T.Object3D, style: string, config: ExplorerAppearance) {
  // The V4 audio and headwear sockets share an identity rest transform.
  // ExplorerLook restores the independent barrette pose on every apply.
  const previous = adjusted.get(head);
  if (previous) {
    previous.scale.setScalar(1);
    previous.position.setScalar(0);
    adjusted.delete(head);
  }
  const { headwear, audio, hairDecoration } = config;
  // Fit the floral band independently of the ear cups. Restore its baked
  // pose when switching back from an inflated cut to the matching hair.
  const roses = headwear === "forest-crown" && head.getObjectByName(headwear);
  if (roses) {
    const smooth = style === "buzz" || style === "hijab";
    const radius = smooth ? 0.907 : style === "curls" ? 1.17 : 1.047;
    const lift = smooth ? -0.018 : style === "curls" ? 0.081 : 0.032;
    roses.scale.set(radius, 1, radius);
    roses.position.set(0, lift, 0);
  }
  if (!style.startsWith("salon-")) return;
  const headphones = audio === "headphones";
  if (!headphones && headwear === "none" && hairDecoration === "none") return;
  // Full hats already use the separate, cropped HairHat mesh.
  const hair = head.getObjectByName("HairLocks_" + style) as T.Mesh | undefined;
  if (!hair) return;
  const { side, top, fringe, yaw, height } = measure(hair.geometry, style);
  if (hairDecoration !== "none") {
    const clips = head.getObjectByName("Socket_hairDecoration");
    if (clips) {
      // Socket children were authored off-centre, in head coordinates.
      const bow = hairDecoration === "hair-bow";
      const pin = hairDecoration.endsWith("-pin") || hairDecoration === "daisy-chain";
      const x = bow ? 0.2 : 0.23;
      const depth = fringe - (bow ? 0.24 : pin ? 0.302 : 0.27);
      const s = Math.sin(yaw),
        c = Math.cos(yaw);
      clips.rotation.y = -yaw;
      clips.position.set(x * c - depth * s, height - 0.25, x * s + depth * c);
    }
  }
  if (roses) {
    const [radius, lift, forward = 0] = floralBand[style] ?? [
      T.MathUtils.clamp(side / 0.39, 1.032, 1.104),
      T.MathUtils.clamp(top - 0.545, -0.013, 0.055),
      0.014,
    ];
    roses.scale.set(radius, 1, radius);
    roses.position.set(0, lift, forward);
  }
  if (!headphones && (headwear === "none" || headwear === "oasis-veil" || roses)) return;
  const gear = head.getObjectByName(headphones ? "Socket_audio" : "Socket_headwear");
  if (!gear) return;
  adjusted.set(head, gear);
  if (headwear === "mini-crown" || headwear === "halo") {
    const crownHeight =
      style === "salon-quiff"
        ? 0.85
        : style === "salon-scarlet"
          ? 0.921
          : style === "salon-snow"
            ? 0.627
            : (archHeight[style] ?? 0);
    gear.position.y = Math.max(top, crownHeight) - 0.552;
  } else if (headwear === "flower-crown") {
    gear.scale.x = gear.scale.z = side / 0.396;
    gear.scale.y = (1 + gear.scale.x) / 2;
    gear.position.y = 0.335 * (1 - gear.scale.y);
  } else {
    // Scale the arch around ear height so the cups stay on the ears.
    gear.scale.x = side / (headphones ? 0.396 : 0.385);
    const seat = archHeight[style] ?? top;
    if (style === "salon-antenna") gear.position.z = 0.046;
    gear.scale.y = (seat + (headphones ? 0.031 : 0.052) - 0.08) / (headphones ? 0.479 : 0.515);
    gear.scale.z = Math.min(1.26, gear.scale.y);
    gear.position.y = 0.08 * (1 - gear.scale.y);
  }
}
