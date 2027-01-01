// Build T-pose sleeve charts inside the existing atlas. No runtime texture
// allocation. All source coordinates are in the old arms-down panel atlas.
import { join } from "node:path";
import sharp from "sharp";
const from = "art/characters/outfits/atlas",
  dest = "public/assets/wardrobe/fabric";
const clamp = (x) => Math.min(1, Math.max(0, x));
const blend = (a, b, w) => a.map((c, k) => c + (b[k] - c) * clamp(w));
const ramp = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const raised = (t, a, b, width) => ramp((t - a) / width) * ramp((b - t) / width);
const tones = {
  "basic-casual": [
    [249, 241, 241],
    [229, 136, 147],
  ],
  "toko-cung-starter": [
    [252, 225, 204],
    [253, 229, 209],
  ],
  "midnight-comet": [
    [50, 31, 62],
    [51, 31, 62],
  ],
  "mampang-65": [
    [247, 227, 211],
    [247, 227, 211],
  ],
  "bromo-sunrise": [
    [255, 184, 61],
    [255, 186, 66],
  ],
};
function sleeve(style, female, t, h) {
  const dark = style === "midnight-comet";
  const short = !dark && style !== "mampang-65";
  const base = tones[style][+female];
  // Narrow compression at the gusset. Broad highlights run out to the
  // cuff with one soft secondary fold where a long sleeve meets the elbow.
  let shade = 0.9 + 0.095 * ramp((h + 0.83) * 1.4) + 0.03 * ramp((h - 0.56) * 4);
  const gusset = t + (h + 0.76) * (short ? 0.39 : 0.12);
  shade -= 0.087 * raised(gusset, 0.08, 0.38, 0.125) * (1 - t);
  shade -= 0.052 * raised(gusset, 0.42, 0.55, 0.04) * (1 - t);
  shade += 0.031 * raised(gusset, 0.57, 0.73, 0.05) * (1 - t);
  if (!short) {
    const crease = t - 0.1 * h - 0.09 * h * h;
    const tuck = t + 0.2 * h;
    shade -= 0.067 * raised(crease, 0.575, 0.7, 0.04) * clamp((0.49 - h) * 1.35);
    shade += 0.042 * raised(crease, 0.7, 0.77, 0.05);
    shade -= 0.09 * raised(tuck, 0.735, 0.838, 0.034) * ramp((t - 0.62) * 4);
  }
  const grain = Math.sin(t * 991 + h * 153.1) * Math.sin(h * 362.7 + t * 199);
  let c = base.map((v) => shade * v + grain * 2);
  if (dark) {
    const stripe = t - (female ? 0.031 : 0) * h;
    const light = h - (0.97 - 1.79 * (0.9 - t) - 0.7 * (t - 0.83) ** 2);
    c = blend(
      c,
      [167, 94, 204],
      0.6 * Math.exp(-12 * Math.abs(light)) * raised(t, 0.25, 0.94, 0.08),
    );
    c = blend(
      c,
      [250, 222, 255],
      raised(light, -0.061, 0.06, 0.036) * raised(t, 0.275, 0.89, 0.023),
    );
    const ribbon = raised(stripe, 0.115, 0.316, 0.006);
    const border = raised(stripe, 0.133, 0.302, 0.006);
    c = blend(c, [227, 172, 255], ribbon);
    c = blend(
      c,
      [166, 107, 204].map((v) => v * shade + 14 * Math.cos(h * 2.3) + grain * 3),
      border,
    );
  }
  if (short && style !== "toko-cung-starter") {
    const roll = female && style === "basic-casual" ? 0.842 : 0.902;
    c = blend(
      c,
      base.map((v) => v * 0.72),
      raised(t, roll - 0.021, roll + 0.01, 0.009),
    );
    c = blend(
      c,
      base.map((v) => v * (shade + 0.02)),
      raised(t, roll, 1.1, 0.013),
    );
  }
  return c;
}
for (const style of Object.keys(tones))
  for (const model of ["aether", "oguri"]) {
    const female = model === "oguri";
    const file = style + "-" + model + ".webp";
    const {
      data,
      info: { width, height, channels },
    } = await sharp(join(from, file)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    if (width !== 928 || height !== 1100 || channels !== 3)
      throw Error("Unexpected atlas: " + file);
    const original = Buffer.from(data);
    for (let y = 0; y < 256; y++)
      for (let x = 0; x < 96; x++) {
        const rgb = sleeve(style, female, (y - 6) / 243, (x - 47.5) / 42);
        for (let i = 0; i < 3; i++)
          data[3 * (x + y * width) + i] = Math.round(255 * clamp(rgb[i] / 255));
      }
    // The studio tee's folds are painted into the cloth. Lift only those
    // shadows. The neckline, denim and handle of the original print stay intact.
    if (style === "basic-casual" || style === "toko-cung-starter") {
      for (let y = 80; y < (female ? 284 : 440); y++)
        for (let x = 130; x < 810; x++) {
          const n = 3 * (x + y * width);
          if (style === "toko-cung-starter" && (y < 162 || data[n + 2] < 110)) continue;
          const tint = tones[style][+female];
          const w = (female ? 0.15 : style === "basic-casual" ? 0.27 : 0.19) * ramp((y - 80) / 46);
          for (let i = 0; i < 3; i++) {
            const k = n + i;
            const soft =
              (original[k - 3] +
                original[k + 3] +
                original[k - 3 * width] +
                original[k + 3 * width]) *
              0.25;
            data[k] = Math.round((original[k] * 0.64 + soft * 0.36) * (1 - w) + w * tint[i]);
          }
        }
    }

    // Pad the body island into the unused margins of the old sleeve print.
    // Each row follows the armhole/pocket edge in source pixels. Never extend
    // the yellow undershirt or skin onto the side seams of the vest.
    function selvage(rows, tint) {
      for (let j = 1; j < rows.length; j++) {
        const [y0, l0, r0] = rows[j - 1],
          [y1, l1, r1] = rows[j];
        for (let y = y0; y < y1; y++) {
          const t = (y - y0) / (y1 - y0);
          const l = l0 + (l1 - l0) * t,
            r = r0 + (r1 - r0) * t;
          for (let x = Math.floor(l) - 70; x <= r + 70; x++) {
            const d = Math.max(l - x, x - r);
            if (d < -7 || x < 96 || x >= width) continue;
            const n = 3 * (x + y * width);
            for (let i = 0; i < 3; i++) {
              const w = ramp((d + 7) / 8);
              data[n + i] = Math.round(original[n + i] * (1 - w) + tint[i] * w);
            }
          }
        }
      }
    }
    if (style === "bromo-sunrise") {
      const green = [28, 51, 47];
      selvage(
        female
          ? [
              [62, 160, 305],
              [100, 145, 322],
              [150, 157, 312],
              [213, 155, 310],
              [265, 143, 320],
              [340, 144, 320],
            ]
          : [
              [32, 194, 323],
              [54, 180, 335],
              [85, 166, 357],
              [150, 172, 356],
              [205, 169, 357],
              [255, 153, 365],
              [325, 149, 365],
              [389, 139, 364],
            ],
        green,
      );
      selvage(
        female
          ? [
              [92, 629, 758],
              [200, 622, 763],
              [324, 621, 763],
            ]
          : [
              [58, 605, 763],
              [120, 597, 775],
              [274, 592, 780],
              [366, 589, 777],
            ],
        green,
      );
    }
    if (style === "mampang-65") {
      selvage(
        female
          ? [
              [64, 171, 309],
              [133, 157, 315],
              [200, 155, 315],
              [245, 148, 321],
              [296, 149, 321],
            ]
          : [
              [47, 180, 345],
              [90, 157, 354],
              [223, 160, 354],
              [253, 149, 362],
              [356, 142, 369],
              [385, 145, 364],
            ],
        [86, 17, 31],
      );
    }
    await sharp(data, { raw: { width, height, channels } })
      .webp({ quality: 95, smartSubsample: true, effort: 6 })
      .toFile(join(dest, file));
  }
