// Run from the repository root with Node 22, Blender and gltf-transform on PATH.
import { execFileSync } from "node:child_process";
import { copyFile, mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { FISH_LOOKS } from "../../src/game/fishing/fish-look.ts";
import { skin, rays, outline } from "./fish-art.ts";

const work = await mkdtemp(join(tmpdir(), "cung-fish-"));
const output = "public/assets/fish";
await mkdir(output, { recursive: true });
for (const [id, look] of Object.entries(FISH_LOOKS)) {
  const svg = decodeURIComponent(skin(look).split(",")[1]);
  await sharp(Buffer.from(svg))
    .png()
    .toFile(join(work, id + ".png"));
  const body = Array.from({ length: 41 }, (_, i) =>
    [1, -1].map((side) => -outline(look, i / 40, side)[1] / 200),
  );
  const fins = Object.fromEntries(
    ["dorsal", "anal", "tail", "pectoral"].map((k) => [k, rays(look, k)]),
  );
  await writeFile(join(work, id + ".json"), JSON.stringify({ ...look, body, fins }));
}
execFileSync(
  process.env.BLENDER || "blender",
  [
    "--background",
    "--factory-startup",
    "--python-exit-code",
    "1",
    "-P",
    "art/world/fish.py",
    "--",
    work,
  ],
  { stdio: "inherit" },
);
for (const id of Object.keys(FISH_LOOKS)) {
  execFileSync("gltf-transform", ["meshopt", join(work, id + ".glb"), join(output, id + ".glb")]);
  await sharp(join(work, id + "-icon.png"))
    .resize(440, 232)
    .webp({ quality: 94 })
    .toFile(join(output, id + ".webp"));
}
await copyFile(join(work, "Ikan-Cung.blend"), "art/world/Ikan-Cung.blend");
console.log("Uncompressed assets:", work);
