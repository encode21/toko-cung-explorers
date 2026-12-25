// Downscale oversized textures inside a GLB without touching its geometry.
// node art/vehicles/shrink-textures.mjs file.glb...
import fs from "node:fs";
import sharp from "sharp";

const pad = (n) => (n + 3) & ~3;
const DISPLAYS = /gauge|display|dials|dash_text|geer_speed|^led$/;

function limit(file, uses) {
  if (uses.every((u) => u.slot !== "baseColor")) return /bbs-rims/.test(file) ? 1024 : 512;
  if (uses.some((u) => DISPLAYS.test(u.name))) return 1024;
  if (/rims|brakes|-lite|boats|camp_fire/.test(file)) return 512;
  // Line art and lettering with transparency need the extra pixels up close.
  return uses.some((u) => u.alpha) ? 2048 : 1024;
}

for (const file of process.argv.slice(2)) {
  const glb = fs.readFileSync(file);
  const jsonLength = glb.readUInt32LE(12);
  const json = JSON.parse(glb.subarray(20, 20 + jsonLength));
  let bin = glb.subarray(28 + jsonLength);
  const uses = {};
  for (const m of json.materials ?? []) {
    const visit = (o) => {
      for (const [key, value] of Object.entries(o)) {
        if (!value || typeof value !== "object") continue;
        if (!key.endsWith("Texture")) visit(value);
        else {
          const t = json.textures[value.index];
          (uses[t.extensions?.EXT_texture_webp?.source ?? t.source] ??= []).push({
            slot: key.replace("Texture", ""),
            name: m.name ?? "",
            alpha: !!m.alphaMode && m.alphaMode !== "OPAQUE",
          });
        }
      }
    };
    visit(m);
  }
  const views = json.bufferViews.flatMap((v) =>
    [v, v.extensions?.EXT_meshopt_compression].filter((o) => o?.buffer === 0),
  );
  let changed = false;
  for (const [i, list] of Object.entries(uses)) {
    const { bufferView, mimeType } = json.images[i];
    if (bufferView == null) continue;
    const view = json.bufferViews[bufferView];
    const start = view.byteOffset ?? 0;
    const end = start + view.byteLength;
    const input = bin.subarray(start, end);
    const { width, height, hasAlpha, isPalette } = await sharp(input).metadata();
    const max = limit(file, list);
    if (Math.max(width, height) <= max) continue;
    const size = { width: max, height: max, fit: "inside" };
    // Resize alpha apart, so the colour under transparent pixels survives.
    let image = sharp(await sharp(input).removeAlpha().resize(size).png().toBuffer());
    if (hasAlpha)
      image = image.joinChannel(await sharp(input).extractChannel(3).resize(size).png().toBuffer());
    image =
      mimeType === "image/jpeg"
        ? image.jpeg({ quality: 92, chromaSubsampling: "4:4:4" })
        : mimeType === "image/webp"
          ? image.webp({ quality: 92, alphaQuality: 100 })
          : image.png({ palette: !!isPalette, compressionLevel: 9 });
    const output = await image.toBuffer();
    const next = pad(end);
    const shift = next - pad(start + output.length);
    for (const v of views) {
      if (v === view || (v.byteOffset ?? 0) <= start) continue;
      if (v.byteOffset < next) throw new Error(`${file}: overlapping buffer views`);
      v.byteOffset -= shift;
    }
    view.byteLength = output.length;
    const gap = Buffer.alloc(pad(start + output.length) - start - output.length);
    bin = Buffer.concat([bin.subarray(0, start), output, gap, bin.subarray(next)]);
    changed = true;
    console.log(file, i, `${width}x${height} -> ${max}`, list[0].slot, list[0].name);
  }
  if (!changed) continue;
  const length = pad(Math.max(...views.map((v) => (v.byteOffset ?? 0) + v.byteLength)));
  json.buffers[0].byteLength = length;
  const text = Buffer.from(JSON.stringify(json));
  const head = Buffer.alloc(20);
  head.write("glTF");
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(28 + pad(text.length) + length, 8);
  head.writeUInt32LE(pad(text.length), 12);
  head.write("JSON", 16);
  const binHead = Buffer.alloc(8);
  binHead.writeUInt32LE(length);
  binHead.write("BIN\0", 4);
  const spaces = Buffer.alloc(pad(text.length) - text.length, 32);
  fs.writeFileSync(file, Buffer.concat([head, text, spaces, binHead, bin.subarray(0, length)]));
}
