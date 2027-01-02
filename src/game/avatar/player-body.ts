import type { Skeleton } from "three";
import type { ExplorerAppearance } from "../../identity/explorer.ts";
import cages from "./player-body.json";

// Packed in build-player-body.mjs. Share the control cages between players,
// never the index mapping into a particular GLB's live skeleton.
function decode(text: string) {
  const bytes = Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
  return new DataView(bytes.buffer);
}
const quads = decode(cages.quads);
const bodies = new Map<boolean, DataView>();
const shortSleeves = new Set([
  "tshirt",
  "sailor",
  "heart-tee",
  "baseball",
  "mariner",
  "vinyl",
  "oasis-bodice",
]);

// Use the existing upper chest rings under a lower crew opening.
// Only the visible cutoff changes. The bind pose and body cage stay fixed.
export function collarLimit(top?: string) {
  return top === "basic-casual-top" || top === "explorer-jacket" ? 1455 : 1480;
}

// Region boundaries follow the continuous loops of the Blender control cage.
// Leave the last ring inside each cuff, collar and sock as a flexible overlap.
export function appendPlayerBody(
  rig: Skeleton,
  female: boolean,
  clothes: ExplorerAppearance,
  indices: number[],
  collection: boolean,
  vertex: (
    x: number,
    y: number,
    z: number,
    a: number,
    b: number,
    t: number,
    shade: number,
    height: number,
    sock: number,
    lining: boolean,
    overlap: number,
  ) => number,
) {
  const data = female ? cages.female : cages.male;
  let points = bodies.get(female);
  if (!points) {
    points = decode(data.vertices);
    bodies.set(female, points);
  }
  const joints = new Map(rig.bones.map((bone, i) => [bone.name.replace(/_0\d+$/, ""), i]));
  const bones = data.names.map((name) => {
    const i = joints.get(name);
    if (i === undefined) throw Error("Missing body joint " + name);
    return i;
  });
  const open = clothes.top === "forest-dress";
  const short =
    shortSleeves.has(clothes.top) ||
    ["basic-casual-top", "toko-cung-starter-top", "bromo-sunrise-top"].includes(clothes.top) ||
    (collection && clothes.top === "explorer-jacket");
  const skirt =
    clothes.bottom === "senja-bottom" ||
    clothes.bottom === "awan-bottom" ||
    (female &&
      (clothes.bottom === "mampang-65-bottom" || clothes.bottom === "toko-cung-starter-bottom"));
  const cropped =
    clothes.bottom === "bromo-sunrise-bottom" ||
    clothes.bottom === "toko-cung-starter-bottom" ||
    skirt;
  const shorts = cropped || ["shorts", "skater", "sprint"].includes(clothes.bottom);
  const sock =
    clothes.footwear === "senja-footwear" || clothes.footwear === "lensa-footwear"
      ? 180
      : !cropped || clothes.footwear === "bromo-sunrise-footwear"
        ? 278
        : clothes.footwear === "toko-cung-starter-footwear" ||
            (female && clothes.footwear === "mampang-65-footwear")
          ? 165
          : clothes.footwear === "awan-footwear"
            ? 136
            : 85;
  const hem = skirt ? 940 : clothes.bottom === "bromo-sunrise-bottom" && female ? 772 : 690;
  const limit = open ? 1345 : collection ? collarLimit(clothes.top) : 1449;
  const count = points.byteLength / 11;
  const ids = new Int32Array(count).fill(-1);
  for (let i = 0; i < count; i++) {
    const offset = i * 11,
      y = points.getInt16(offset + 9, true);
    const limb = i < 668 ? -1 : (i - 668) % 1808;
    const visible =
      limb < 0
        ? y >= limit || (skirt && y <= 1020)
        : limb < 705
          ? shorts && limb < 484 && y >= sock && y <= hem
          : limb < 825
            ? open || (clothes.top === "oasis-bodice" && limb >= 777)
            : open ||
              (clothes.top === "arsa-top" && y <= 1170) ||
              (clothes.top === "awan-top" && limb >= 873) ||
              (short && (!collection || female || limb >= 849)) ||
              y <= 1030;
    if (!visible) continue;
    // Five 24-point rings bridge the torso to the sleeve. Draw the
    // underarm in sooner than the exposed slope at the top of the arm.
    let overlap = 0;
    if (limb >= 705 && limb < 825) {
      const ring = Math.floor((limb - 705) / 24);
      const inside = (1 + Math.cos(((limb - 709) * Math.PI) / 12)) / 2;
      overlap = 0.38 * Math.min(1, ring / 2) + (open ? 0.31 * inside : 0);
    } else if (limb >= 825 && limb < 945) {
      const cuff = clothes.top === "awan-top" ? 1185 : 1210;
      overlap = 0.28 * Math.min(1, Math.max(0, (y - cuff) / 70));
    }
    const collar =
      limb < 0 && y > 1400 && collection ? Math.min(1, Math.max(0.48, 0.56 + (y - 1480) / 80)) : 1;
    ids[i] = vertex(
      (points.getInt16(offset, true) / data.unit) * collar,
      points.getInt16(offset + 2, true) / data.unit,
      points.getInt16(offset + 4, true) / data.unit,
      bones[points.getUint8(offset + 6)]!,
      bones[points.getUint8(offset + 7)]!,
      points.getUint8(offset + 8) / 255,
      y > 1510 ? 1 - Math.min(0.22, (y - 1510) * 0.003) : 1,
      y,
      limb >= 0 && limb < 705 ? sock : 0,
      // Continue the same topology up to the waist under short skirts.
      // A dark lining stays attached to the thigh even when the hip bends.
      skirt && limb < 705 && y >= 720 && y < 1100,
      overlap,
    );
  }
  for (let i = 0; i < quads.byteLength; i += 8) {
    const a = ids[quads.getUint16(i, true)]!,
      b = ids[quads.getUint16(i + 2, true)]!,
      c = ids[quads.getUint16(i + 4, true)]!,
      d = ids[quads.getUint16(i + 6, true)]!;
    if (a >= 0 && b >= 0 && c >= 0 && d >= 0) indices.push(a, b, c, a, c, d);
  }
}
