import { Color, MathUtils, Vector3 } from "three";
import type { ExplorerAppearance } from "../../identity/explorer";
import data from "./lensa-outfit.json";

const { lerp, smoothstep } = MathUtils;
type Panel = keyof typeof data;
const channels = { top: 1, bottom: 2, footwear: 3, neck: 4, bag: 5 };
const cache = new Map<Panel, { vertices: DataView; indices: DataView }>();
function decode(encoded: string) {
  return new DataView(Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0)).buffer);
}

// The different cuts share an atlas. Trim and leather carry their own vertex
// colours, allowing either accessory to be paired with another collection.
export function drawLensa<S extends Panel>(
  slot: S,
  skin: Color,
  fit: (x: number, y: number, z: number, c: Color, slot: S, sleeve: boolean) => void,
  indices: number[],
  uv: number[],
  slots: number[],
) {
  let mesh = cache.get(slot);
  if (!mesh) {
    mesh = { vertices: decode(data[slot].vertices), indices: decode(data[slot].indices) };
    cache.set(slot, mesh);
  }
  const v = mesh.vertices,
    start = slots.length,
    channel = channels[slot];
  const white = new Color(),
    dye = new Color();
  for (let i = 0; i < v.byteLength; i += 10) {
    const x = v.getInt16(i, true) / 20000,
      y = v.getInt16(i + 2, true) / 20000,
      z = v.getInt16(i + 4, true) / 20000;
    let color = skin;
    if (slot === "top" || slot === "bottom") {
      const u = v.getUint16(i + 6, true),
        w = v.getUint16(i + 8, true);
      if (u || w) color = white;
      uv.push(u / 65535, w / 65535, color === skin ? 0 : channel);
    } else {
      if (!v.getUint8(i + 9)) color = dye.setHex(v.getUint32(i + 6) >>> 8);
      uv.push(0, 0, 0);
    }
    fit(x, y, z, color, slot, slot === "top" && Math.abs(x) > 0.12 && y > 1.27);
    slots.push(channel);
  }
  for (let i = 0; i < mesh.indices.byteLength; i += 2)
    indices.push(start + mesh.indices.getUint16(i, true));
}

interface Joint {
  idx: number;
  p: Vector3;
}
type Limb = { arm: Joint; elbow: Joint; wrist: Joint; thigh: Joint; knee: Joint; ankle: Joint };
type Put = (c: Color, a: Joint, b?: Joint, t?: number) => void;

export function lensaFit(
  look: ExplorerAppearance,
  female: boolean,
  width: number,
  q: Vector3,
  put: Put,
  hips: Joint,
  waist: Joint,
  spine: Joint,
  chest: Joint,
  neck: Joint,
) {
  const blazer = look.top === "lensa-top";
  const coat =
    look.top === "gloomy-hoodie" ||
    look.top === "midnight-comet-top" ||
    look.top === "mampang-65-top";
  const skirt =
    look.bottom === "forest-skirt" ||
    look.bottom === "oasis-skirt" ||
    look.bottom === "senja-bottom" ||
    look.bottom === "awan-bottom" ||
    (female && (look.bottom === "toko-cung-starter-bottom" || look.bottom === "mampang-65-bottom"));
  function torso(c: Color, y: number) {
    if (y < 1.055) put(c, hips, waist, smoothstep(y, 0.94, 1.055));
    else if (y < 1.157) put(c, waist, spine, smoothstep(y, 1.055, 1.157));
    else if (y < 1.26) put(c, spine, chest, smoothstep(y, 1.157, 1.26));
    else put(c, chest, neck, 0.46 * smoothstep(y, 1.305, 1.418));
  }
  // The two T poses have matching joint axes. Rescale only the imported
  // panels and transfer their weights to the live player's bind skeleton.
  function garment(x: number, y: number, z: number, c: Color, slot: Panel, limb: Limb) {
    const { arm, elbow, wrist, thigh, knee, ankle } = limb;
    const side = Math.sign(x),
      lateral = Math.abs(x);
    q.set(x, y, z).multiplyScalar(0.994);
    if (slot === "top") {
      const join = smoothstep(lateral, 0.077, 0.16) * smoothstep(y, 1.205, 1.282);
      if (join > 0) {
        const reach = smoothstep(lateral, 0.12, 0.18);
        q.z += (z + 0.059) * 0.045 * reach;
        if (lateral < 0.225) put(c, chest, arm, join);
        else if (lateral < 0.44) put(c, arm, elbow, smoothstep(lateral, 0.26, 0.36));
        else put(c, elbow, wrist, smoothstep(lateral, 0.46, 0.558));
        return;
      }
      // Leave room for the upper thigh and for the waist of a separate skirt.
      const vent = 1 - smoothstep(y, 0.88, 1.1);
      q.x *= 1 + vent * (skirt ? 0.22 : 0.052);
      q.z = hips.p.z + (q.z - hips.p.z) * (1 + vent * (skirt ? 0.33 : 0.12));
      if (y < 0.98) {
        // Lift the open front flaps with the thighs. Preserve the centre
        // back seam on the pelvis when the legs move in opposite directions.
        const front = smoothstep(z, -0.095, 0.02);
        const hem = 1 - smoothstep(y, 0.865, 0.98);
        put(c, hips, thigh, hem * lerp(0.26, 0.92, front) * smoothstep(lateral, 0.003, 0.046));
      } else torso(c, y);
    } else if (slot === "bottom") {
      // Ankle-length trousers meet the pumps. Lower the cuff to meet low
      // sneakers and tuck it inside tall boots when those are worn instead.
      const cuff = 1 - smoothstep(y, 0.192, 0.39);
      if (look.footwear === "senja-footwear") {
        q.x = lerp(q.x, ankle.p.x, 0.52 * cuff);
        q.z = lerp(q.z, ankle.p.z, 0.48 * cuff);
      } else if (look.footwear !== "lensa-footwear")
        q.y -=
          cuff *
          (look.footwear === "awan-footwear" ? 0.041 : look.footwear === "boots" ? 0.139 : 0.103);
      if (y > 0.975) put(c, hips, waist, 0.3 * smoothstep(y, 0.99, 1.046));
      else if (y > 0.68) {
        // The fly meets the hip at 0.876. Below the crotch both inside
        // seams must follow their own thigh through long strides.
        const fly = (1 - smoothstep(lateral, 0.002, 0.036)) * smoothstep(y, 0.84, 0.88);
        put(c, thigh, hips, Math.max(smoothstep(y, 0.846, 0.975), fly));
      } else if (y > 0.4) put(c, knee, thigh, smoothstep(y, 0.49, 0.62));
      else put(c, ankle, knee, smoothstep(q.y, 0.118, 0.205));
    } else {
      const shaft = smoothstep(y, 0.13, 0.205);
      q.x = ankle.p.x + (x - side * 0.0703) * 0.994;
      q.z = ankle.p.z + (z + 0.0654) * 0.994;
      // With a skirt the calf is exposed. Blend the upper ring of the
      // shoe's ankle inside the calf rather than leaving a visible lip.
      if (skirt && y > 0.146) {
        const t = smoothstep(y, 0.146, 0.218);
        q.x = lerp(q.x, ankle.p.x, 0.49 * t);
        q.z = lerp(q.z, lerp(ankle.p.z, knee.p.z, 0.21), 0.54 * t);
      }
      put(c, ankle, knee, shaft);
    }
  }
  function accessory(x: number, y: number, z: number, c: Color, panel: "neck" | "bag") {
    const t = (y - 0.9491) / 0.4217;
    q.lerpVectors(hips.p, neck.p, t);
    const front = smoothstep(z, -0.084, -0.031);
    if (panel === "neck") {
      // Dropping the pendant to chest level keeps it clear of closed collars.
      const drop = blazer ? 0.012 : coat ? 0.155 : 0.117;
      q.x += width * x * (female ? 1.97 : 2.17);
      q.y -= width * drop * front;
      const reach = blazer ? 0.016 : coat ? 0.148 : 0.118;
      q.z += width * ((z + 0.059) * 2.17 + reach * front);
      put(c, chest, neck, 0.38 * smoothstep(y, 1.333, 1.397));
    } else {
      // The leather satchel stays at the left hip. Only the strap follows
      // the upper torso. The flat brass buckles stay rigid with the case.
      const strap = smoothstep(y, 1.063, 1.37);
      const ease = (skirt ? 0.057 : coat ? 0.037 : 0) * (1 - strap);
      q.x += width * (x * (female ? 1.84 : 2.08) + ease - 0.026 * (1 - strap));
      q.z +=
        width *
        ((z + 0.059) * (female ? 1.89 : 2.04) +
          (front - 0.5) * strap * (coat ? 0.127 : 0.032) -
          0.061 * (1 - strap));
      q.y += width * (strap * (coat ? 0.068 : 0.023) + ease);
      if (y <= 1.059) put(c, hips);
      else torso(c, y);
    }
  }
  return { garment, accessory };
}
