import { Color, MathUtils, Vector3 } from "three";
import type { Slot } from "./collection-pattern";
import panels from "./senja-outfit.json";

const { lerp, smoothstep, clamp } = MathUtils;
function decode(text: string) {
  return new DataView(Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer);
}
const cache = new Map<Slot, { points: DataView; faces: DataView }>();

// Shared, source-indexed clothing only. Each part is appended independently
// to SharedOutfit. There is no second skeleton or hidden copy of the wearer.
export function drawSenja(
  slot: Slot,
  skin: Color,
  fit: (x: number, y: number, z: number, color: Color, slot: Slot, sleeve: boolean) => void,
  indices: number[],
  uv: number[],
  slots: number[],
) {
  let mesh = cache.get(slot);
  if (!mesh) {
    mesh = {
      points: decode(panels[slot].vertices),
      faces: decode(panels[slot].indices),
    };
    cache.set(slot, mesh);
  }
  const { points, faces } = mesh;
  const start = slots.length;
  const white = new Color(0xffffff),
    leather = new Color();
  const channel = slot === "top" ? 1 : slot === "bottom" ? 2 : 3;
  for (let i = 0; i < points.byteLength; i += 10) {
    const x = points.getInt16(i, true) / 20000,
      y = points.getInt16(i + 2, true) / 20000,
      z = points.getInt16(i + 4, true) / 20000;
    const u = points.getUint16(i + 6, true) / 65535,
      v = points.getUint16(i + 8, true) / 65535;
    const printed = slot !== "footwear" && (u !== 0 || v !== 0);
    const color = printed
      ? white
      : slot === "footwear"
        ? leather.setHex(
            (points.getUint8(i + 6) << 16) | (points.getUint8(i + 7) << 8) | points.getUint8(i + 8),
          )
        : skin;
    if (slot === "bottom") {
      // Keep the original pleats, including the check insets. Convert to the
      // wardrobe's hip/knee space for the same seated and running drape.
      const waist = smoothstep(y, 0.86, 1.035);
      fit(
        x * (lerp(1.68, 1.505, smoothstep(y, 0.6, 0.84)) + 0.085 * waist),
        0.566 + (y - 0.56) * 1.17,
        (z + 0.029) * lerp(1.08, 1.48, waist) +
          0.09 * smoothstep(y, 0.68, 0.88) * (1 - smoothstep(y, 0.91, 1.016)) * (z + 0.029),
        color,
        slot,
        false,
      );
    } else fit(x, y, z, color, slot, slot === "top" && Math.abs(x) > 0.129);
    slots.push(channel);
    if (printed) uv.push(u, v, channel);
    else uv.push(0, 0, 0);
  }
  for (let i = 0; i < faces.byteLength; i += 2) indices.push(start + faces.getUint16(i, true));
}

interface Joint {
  idx: number;
  p: Vector3;
}
type Put = (c: Color, a: Joint, b?: Joint, t?: number) => void;

// Bind the dropped shoulder continuously across the armhole. The blouse
// was sewn in a T pose. Each target has its own clavicle spread and arm
// angle, so rotate the sleeve around the arm rather than shifting its cap.
export function senjaFit(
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
  const axis = new Vector3(),
    forearm = new Vector3(),
    across = new Vector3(),
    depth = new Vector3(),
    sleeve = new Vector3();
  function blouse(
    x: number,
    y: number,
    z: number,
    c: Color,
    arm: Joint,
    elbow: Joint,
    wrist: Joint,
  ) {
    const lateral = Math.abs(x),
      side = Math.sign(x);
    const u = clamp((y - 1.008) / 0.289, 0, 1.12);
    const t = 0.064 + 0.94 * u;
    const low = 1 - smoothstep(y, 1.02, 1.14);
    const breadth = lerp(female ? 1.84 : 2.15, female ? 2.23 : 2.05, low);
    const center = lerp(-0.026, -0.056, u);
    q.lerpVectors(hips.p, neck.p, t);
    // Keep the gathered hem broad and both side seams in line, fading
    // to the authored pleats and depth before reaching the printed front.
    const sideSeam = smoothstep(lateral, 0.064, 0.087) * (1 - smoothstep(y, 1.095, 1.15));
    const line = lerp(0.103, 0.093, smoothstep(y, 1.02, 1.089));
    q.x += side * width * breadth * lerp(lateral, line, 0.91 * sideSeam);
    q.z += (z - center) * width * lerp(female ? 1.85 : 1.73, 2.35, low);
    // Only the armhole shares weight with the chest. Farther out, even
    // the lowest points of the gathered sleeve must rotate with the arm.
    const underarm = smoothstep(y, 1.15, 1.221);
    const join =
      smoothstep(lateral, 0.074, 0.147) * lerp(underarm, 1, smoothstep(lateral, 0.117, 0.143));
    if (join > 0) {
      const edge = lerp(lateral, 0.496, smoothstep(lateral, 0.467, 0.489));
      const along = (edge - 0.1025) / 0.3952;
      const upper = along * 2,
        lower = upper - 1;
      if (lower <= 0) sleeve.lerpVectors(arm.p, elbow.p, upper);
      else sleeve.lerpVectors(elbow.p, wrist.p, lower);
      axis
        .subVectors(elbow.p, arm.p)
        .normalize()
        .lerp(forearm.subVectors(wrist.p, elbow.p).normalize(), smoothstep(along, 0.34, 0.66))
        .normalize();
      across.set(-axis.y, axis.x, 0).normalize().multiplyScalar(side);
      depth.crossVectors(axis, across).normalize().multiplyScalar(side);
      // The gathered panel has its own flare. Ease into the wristband
      // without giving that panel the extra clearance of the cuff.
      const gather = smoothstep(along, 0.48, 0.74) * (1 - smoothstep(along, 0.81, 0.89));
      const radius =
        width *
        lerp(2.05, 2.37, smoothstep(along, 0.82, 0.96)) *
        (1 - (female ? 0.18 : 0.11) * gather);
      // Straighten the two sewing lines up to the gathering. Keep the
      // original section between the ridges, including the embroidery.
      const ease = smoothstep(lateral, 0.122, 0.147) * (1 - smoothstep(lateral, 0.365, 0.42));
      const seam = y - 1.2616;
      const target = seam > 0 ? 0.064 + 0.014 * along : -0.093 + 0.01 * along;
      const rise = lerp(
        seam * radius,
        target * width,
        0.91 * ease * smoothstep(Math.abs(seam), 0.02, 0.03),
      );
      sleeve.addScaledVector(across, rise).addScaledVector(depth, (z + 0.056) * radius);
      // The wider wrist on the male rig grazes the back of the cuff.
      // Ease just that face, keeping the palm side and seam in place.
      if (!female) {
        const cuff = smoothstep(along, 0.8, 0.88) * (1 - smoothstep(z, -0.084, -0.055));
        sleeve.addScaledVector(depth, -0.012 * width * cuff);
      }
      q.lerp(sleeve, join);
      // Ease out the shoulder ridge without changing the wrist or the hem.
      q.y -=
        width *
        (female ? 0.055 : 0.074) *
        smoothstep(lateral, 0.069, 0.123) *
        (1 - smoothstep(lateral, 0.132, 0.189)) *
        smoothstep(y, 1.22, 1.297);
      // Span the shoulder in the local arm frame, without lifting the
      // whole sleeve when the arm swings down.
      const cap =
        smoothstep(lateral, 0.084, 0.127) *
        (1 - smoothstep(lateral, 0.139, 0.195)) *
        smoothstep(y, 1.22, 1.297);
      q.addScaledVector(across, width * (female ? 0.042 : 0.036) * cap);
      if (along < 0.33) put(c, chest, arm, join);
      else if (along > 0.8) put(c, elbow, wrist, smoothstep(along, 0.84, 1.045));
      else put(c, arm, elbow, smoothstep(along, 0.36, 0.63));
    } else if (t < 0.26) put(c, hips, waist, smoothstep(t, 0, 0.26));
    else if (t < 0.54) put(c, waist, spine, smoothstep(t, 0.26, 0.54));
    else if (t < 0.83) put(c, spine, chest, smoothstep(t, 0.54, 0.83));
    else put(c, chest, neck, smoothstep(t, 0.94, 1.17));
  }
  function boot(x: number, y: number, z: number, c: Color, knee: Joint, ankle: Joint) {
    const side = Math.sign(x);
    const shaft = smoothstep(y, 0.075, 0.17);
    const height = y * (female ? 1.05 : 11.8) - (female ? 0 : 0.08);
    const t = (height - ankle.p.y) / (knee.p.y - ankle.p.y);
    q.lerpVectors(ankle.p, knee.p, shaft * t);
    q.y = height;
    const scale = width * lerp(1.82, 2.05, shaft);
    q.x += (x - side * lerp(0.0666, 0.073, shaft)) * scale;
    q.z += (z + lerp(0.0619, 0.064, shaft)) * scale;
    put(c, ankle, knee, shaft);
  }
  return { blouse, boot };
}
