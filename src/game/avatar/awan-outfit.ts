import { Color, MathUtils, Vector3 } from "three";
import patterns from "./awan-outfit.json";

const { lerp, smoothstep } = MathUtils;
function decode(data: string) {
  return new DataView(Uint8Array.from(atob(data), (c) => c.charCodeAt(0)).buffer);
}
type Panel = keyof typeof patterns;
const channels = { top: 1, bottom: 2, footwear: 3, neck: 4, bag: 5 } as const;
const cache = new Map<Panel, { points: DataView; faces: DataView }>();

export function drawAwan<S extends Panel>(
  slot: S,
  skin: Color,
  fit: (x: number, y: number, z: number, color: Color, slot: S, sleeve: boolean) => void,
  indices: number[],
  uv: number[],
  slots: number[],
  female: boolean,
) {
  let panel = cache.get(slot);
  if (!panel) {
    panel = {
      points: decode(patterns[slot].vertices),
      faces: decode(patterns[slot].indices),
    };
    cache.set(slot, panel);
  }
  const { points, faces } = panel;
  const start = slots.length,
    channel = channels[slot];
  const white = new Color(0xffffff),
    leather = new Color();
  for (let i = 0; i < points.byteLength; i += 10) {
    const x = points.getInt16(i, true) / 20000,
      y = points.getInt16(i + 2, true) / 20000,
      z = points.getInt16(i + 4, true) / 20000;
    if (slot === "footwear") {
      const dye = points.getUint8(i + 9)
        ? skin
        : leather.setHex(
            (points.getUint8(i + 6) << 16) | (points.getUint8(i + 7) << 8) | points.getUint8(i + 8),
          );
      // Flare the ankle strap slightly over the moving calf and tuck the
      // last two skin rings underneath. Keep the original sole width.
      const strap =
        dye === skin ? -0.84 * smoothstep(y, 0.146, 0.166) : smoothstep(y, 0.121, 0.146);
      fit(
        x + (x - Math.sign(x) * 0.0716) * 0.15 * strap,
        y,
        z + (z + 0.0666) * (z > -0.0666 ? 0.31 : 0.15) * strap,
        dye,
        slot,
        false,
      );
      uv.push(0, 0, 0);
    } else {
      if (slot !== "bottom") {
        fit(x, y, z, white, slot, Math.abs(x) > 0.117 && y > 1.3);
      } else {
        // Map the original slanted hem into the shared skirt solver without
        // straightening the wrap, its lining or the two side buckles.
        const hip = smoothstep(y, 0.68, 0.94),
          waist = smoothstep(y, 0.96, 1.1073);
        const spread = lerp(1.66, 1.53, hip) + (female ? 0.13 : 0.24) * waist;
        const front = z + 0.038;
        const depth = lerp(front > 0 ? 1.3 : 1.04, 1.51, hip) + 0.14 * waist;
        fit(
          x * spread,
          0.57 + (y - 0.5621) * 1.015 - (female ? 0 : 0.019) * waist,
          front * depth + 0.043 * smoothstep(front, 0, 0.12) * (1 - smoothstep(y, 0.77, 0.94)),
          white,
          slot,
          false,
        );
      }
      uv.push(
        points.getUint16(i + 6, true) / 65535,
        points.getUint16(i + 8, true) / 65535,
        channel,
      );
    }
    slots.push(channel);
  }
  for (let i = 0; i < faces.byteLength; i += 2) indices.push(start + faces.getUint16(i, true));
}

// Ease for a crossbody chain and a neck scarf, in thousandths of the
// wearer's torso width. Sample the fitted clothing at the waist, lower
// rib, chest, knot and shoulder. The back includes jacket hoods and capes.
type Ease = readonly [number, number, number, number, number];
type Drape = { male: Ease; female: Ease; back: Ease; lift: number };
const knit: Drape = {
  male: [0, 8, 9, 6, 3],
  female: [0, 12, 17, 12, 3],
  back: [0, 0, 0, 0, 0],
  lift: 15,
};
const tee: Drape = {
  male: [0, 23, 35, 49, 44],
  female: [0, -31, -38, 8, 50],
  back: [0, 8, 23, 23, 16],
  lift: 10,
};
const shapes: Record<string, Drape> = {
  "explorer-jacket": {
    male: [22, 54, 71, 86, 126],
    female: [15, -9, -5, 79, 64],
    back: [0, 50, 64, 58, 63],
    lift: 28,
  },
  "basic-casual-top": tee,
  "toko-cung-starter-top": {
    ...tee,
    male: [0, 23, 35, 50, 71],
    female: [0, -31, -36, 15, 77],
  },
  "mampang-65-top": {
    male: [36, 40, 52, 66, 70],
    female: [12, -15, -28, 33, 75],
    back: [0, 24, 38, 38, 33],
    lift: 18,
  },
  "senja-top": {
    male: [0, 28, 58, 63, 7],
    female: [0, -28, -11, -9, 6],
    back: [0, 0, 0, 0, 9],
    lift: 5,
  },
  "bromo-sunrise-top": {
    male: [20, 35, 43, 59, 76],
    female: [0, -24, -32, 26, 78],
    back: [0, 12, 32, 32, 30],
    lift: 16,
  },
  "midnight-comet-top": {
    male: [58, 54, 63, 76, 112],
    female: [35, 4, -14, 43, 106],
    back: [16, 39, 57, 106, 150],
    lift: 22,
  },
  "gloomy-hoodie": {
    male: [14, 67, 82, 108, 131],
    female: [45, 8, 8, 72, 135],
    back: [0, 35, 144, 153, 128],
    lift: 30,
  },
  "forest-dress": {
    male: [20, 46, 100, 155, 64],
    female: [22, 4, 20, 105, 58],
    back: [0, 22, 88, 93, 38],
    lift: 19,
  },
  "oasis-bodice": {
    male: [20, 31, 89, 146, 103],
    female: [0, -25, 12, 107, 112],
    back: [0, 17, 75, 109, 72],
    lift: 21,
  },
};
function easeAt(values: Ease, y: number) {
  const a = MathUtils.clamp((y - 1.1) / 0.075, 0, 4);
  const i = Math.min(Math.floor(a), 3);
  return lerp(values[i]!, values[i + 1]!, a - i);
}

interface Joint {
  idx: number;
  p: Vector3;
}
type Put = (c: Color, a: Joint, b?: Joint, t?: number) => void;

export function awanFit(
  female: boolean,
  width: number,
  q: Vector3,
  put: Put,
  hips: Joint,
  waist: Joint,
  spine: Joint,
  chest: Joint,
  neck: Joint,
  top: string,
  bottom: string,
) {
  const axis = new Vector3(),
    across = new Vector3(),
    depth = new Vector3(),
    sleeve = new Vector3();
  const drape = shapes[top] ?? knit;
  const frontProfile = female ? drape.female : drape.male;
  const wide = top === "gloomy-hoodie" || top === "explorer-jacket" || top === "midnight-comet-top";
  const flared = bottom === "forest-skirt" || bottom === "oasis-skirt";
  const wrap = bottom === "awan-bottom" || bottom === "senja-bottom";
  const lift = flared ? 0.117 : wrap ? 0.059 : 0.023;
  const spread = flared ? 0.051 : wide ? 0.049 : wrap ? 0.018 : 0.008;
  const forward = wide ? 0.04 : flared ? 0.023 : 0.005;
  function blouse(
    x: number,
    y: number,
    z: number,
    c: Color,
    arm: Joint,
    elbow: Joint,
    panel: "top" | "neck" | "bag" = "top",
  ) {
    const side = Math.sign(x),
      lateral = Math.abs(x);
    const u = (y - 1.1073) / 0.288,
      t = lerp(female ? 0.183 : 0.141, 1, u);
    const belt = 1 - smoothstep(y, 1.107, 1.24);
    // Keep the bag close to the hip. Its two chain edges share the same
    // waist-to-shoulder mapping as the knit and scarf underneath.
    const center = lerp(-0.029, -0.06, smoothstep(y, 1.11, 1.36));
    const collar = smoothstep(y, 1.36, 1.391) * (1 - smoothstep(lateral, 0.036, 0.069));
    // The knit follows the natural waist below the ribs, with a little
    // negative ease only at the part tucked under the waistband.
    const midriff = female ? 1 - smoothstep(t, 0.08, 0.59) : 0;
    const breadth = lerp(female ? 1.79 : 2.03, female ? 1.8 : 1.91, belt);
    const bust = smoothstep(z, -0.025, 0.036) * (1 - smoothstep(y, 1.296, 1.353));
    const adjust = smoothstep(y, 1.131, 1.236) * bust;
    const radius = lerp(female ? 1.85 : 1.97, 1.91, belt) - (female ? 0.3 : 1.0) * adjust;
    const purse =
      panel === "top" ? 0 : (1 - smoothstep(y, 1.079, 1.147)) * smoothstep(-x, 0.064, 0.104);
    q.lerpVectors(hips.p, neck.p, t);
    // Reserve the strap offset for the accessory. Moving the knit with
    // it pinches just one side of the waistband even with no bag equipped.
    q.x += width * (x * (breadth + collar * 0.71) + purse * 0.023);
    q.z += width * ((z - center) * (radius + collar * 0.76) - purse * 0.087);
    if (panel === "top") {
      q.x *= 1 + 0.258 * midriff;
      // Relax just the side seam, retaining the depth of the knit and rib.
      const weight = smoothstep(lateral, 0.067, 0.097) * (1 - smoothstep(y, 1.192, 1.236));
      const seam = female ? 0.193 + 0.047 * (u - 0.4) ** 2 : 0.171 + 0.09 * u;
      q.x = lerp(q.x, side * width * seam, 0.84 * weight);
    } else {
      // Blend continuously from the back to the chest over the shoulder.
      const front = smoothstep(z, -0.085, -0.03);
      const shoulder = smoothstep(y, 1.342, 1.4);
      const dz = lerp(-easeAt(drape.back, y), easeAt(frontProfile, y), front) * 0.001;
      if (panel === "neck") {
        q.z += width * (dz + 0.011 * front);
        q.y += width * 0.001 * (drape.lift - 12) * shoulder;
      } else {
        // Lift the purse over a full skirt. Both buckles move with the bag
        // while the chain conforms to the jacket between waist and chest.
        const hip = 1 - smoothstep(y, 1.11, 1.25);
        const strap = 1 - smoothstep(y, 1.098, 1.36);
        const backEase = (1 - front) * smoothstep(y, 1.11, 1.2);
        q.x -= width * hip * (spread + (wrap ? 0.029 : 0.014) * midriff);
        q.z += width * (lerp(dz, forward, hip) - 0.021 * backEase);
        q.y += width * (0.001 * (drape.lift - 17) * shoulder + lift * strap);
      }
    }
    // Rotate the sleeve into each target arm axis from its T-pose source.
    // Blend across the armhole only, leaving the bag outside that blend.
    const blend =
      panel === "top"
        ? smoothstep(
            lateral,
            0.084,
            female ? 0.151 : lerp(0.166, 0.138, smoothstep(y, 1.27, 1.312)),
          ) * smoothstep(y, 1.21, 1.3)
        : 0;
    if (blend > 0) {
      const edge = lerp(lateral, 0.316, smoothstep(lateral, 0.31, 0.314));
      const along = (edge - 0.1102) / 0.2057;
      sleeve.lerpVectors(arm.p, elbow.p, along);
      axis.subVectors(elbow.p, arm.p).normalize();
      across.set(-axis.y, axis.x, 0).normalize().multiplyScalar(side);
      depth.crossVectors(axis, across).normalize().multiplyScalar(side);
      const scale =
        width * lerp(female ? 2.0 : 2.19, female ? 2.24 : 2.36, smoothstep(along, 0.52, 0.83));
      // Align the sides of the knit while leaving some relief at the ribbing.
      const seam = y - 1.3569;
      const ease =
        smoothstep(lateral, 0.101, 0.137) *
        (1 - smoothstep(lateral, 0.292, 0.313)) *
        smoothstep(y, 1.24, 1.311);
      const target = seam > 0 ? 0.068 : -0.077 + 0.009 * along;
      const rise = lerp(
        seam * scale,
        target * width,
        0.93 * ease * smoothstep(Math.abs(seam), 0.021, 0.03),
      );
      const front = z + 0.061;
      const offset = front * scale;
      const sectionRadius = Math.hypot(rise, offset);
      const wall = smoothstep(Math.abs(front), 0.006, 0.019);
      const trim = lerp(1, (width * 0.074) / Math.max(sectionRadius, 0.00001), 0.915 * wall * ease);
      sleeve.addScaledVector(across, rise * trim).addScaledVector(depth, offset * trim);
      q.lerp(sleeve, blend);
      q.y -=
        width *
        (female ? 0.025 : 0.032) *
        smoothstep(lateral, 0.062, 0.128) *
        (1 - smoothstep(lateral, 0.14, 0.216)) *
        smoothstep(y, 1.312, 1.39);
      // Keep the crown in line with the knit along the arm, even when
      // the rest pose has a sloping shoulder.
      const cap =
        smoothstep(lateral, 0.078, 0.108) *
        (1 - smoothstep(lateral, 0.14, 0.215)) *
        smoothstep(y, 1.312, 1.39);
      q.addScaledVector(across, width * (female ? 0.02 : 0.023) * cap);
      if (along < 0.43) put(c, chest, arm, blend);
      else put(c, arm, elbow, smoothstep(along, 0.72, 1.28));
    } else if (t < 0.26) put(c, hips, waist, smoothstep(t, 0, 0.26));
    else if (t < 0.54) put(c, waist, spine, smoothstep(t, 0.26, 0.54));
    else if (t < 0.83) put(c, spine, chest, smoothstep(t, 0.54, 0.83));
    else put(c, chest, neck, smoothstep(t, 0.94, 1.17));
  }
  function boot(x: number, y: number, z: number, c: Color, knee: Joint, ankle: Joint) {
    // Ankle strap, buckle, exposed toes and heel follow one foot. The
    // top of the strap meets the tapered calf, even on a flexed ankle.
    const strap = smoothstep(y, 0.115, 0.169);
    const height = y * (female ? 0.99 : 10.82) - (female ? 0 : 0.08);
    const factor = (height - ankle.p.y) / (knee.p.y - ankle.p.y);
    q.lerpVectors(ankle.p, knee.p, strap * factor);
    q.y = height;
    q.x += (x - Math.sign(x) * 0.0716) * width * lerp(1.82, female ? 2.16 : 2.34, strap);
    q.z += (z + 0.0666) * width * lerp(1.66, female ? 2.25 : 2.4, strap);
    put(c, ankle, knee, strap * 0.28);
  }
  return { blouse, boot };
}
