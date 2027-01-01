// Repack only the original UV atlas sources. Landscape T-pose sheets
// are for fitting and review. See docs/standar-outfit-t-pose.md.
// Usage: node scripts/pack-collection-textures.mjs /path/to/Outfit-Anime-Toko-Cung-World
import { join } from "node:path";
import { mkdir } from "node:fs/promises";
import sharp from "sharp";

const folder = process.argv[2];
if (!folder) throw Error("Provide the source folder containing Cewek and Cowok.");
const destination = "art/characters/outfits/atlas";
await mkdir(destination, { recursive: true });
const designs = [
  "01-Basic-Casual",
  "02-Toko-Cung-Starter",
  "03-Midnight-Comet",
  "04-Mampang-65",
  "05-Bromo-Sunrise",
];
for (const [model, group] of [
  ["aether", "Cowok"],
  ["oguri", "Cewek"],
]) {
  for (const design of designs) {
    const source = sharp(join(folder, group, design + "-" + group + ".png"));
    const { width, height } = await source.metadata();
    if (width !== 1122 || height !== 1402)
      throw Error("Expected 1122×1402 texture panels, not fitting sheets: " + design);
    const target = join(destination, design.slice(3).toLowerCase() + "-" + model + ".webp");
    // The UV converter in collection-mesh.ts uses this same crop.
    await source
      .extract({ left: 96, top: 200, width: 928, height: 1100 })
      .webp({ quality: 95, effort: 6, smartSubsample: true })
      .toFile(target);
    console.log(target);
  }
}

await import("./finish-collection-fabric.mjs");
