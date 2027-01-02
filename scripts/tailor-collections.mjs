// node --import tsx scripts/tailor-collections.mjs /tmp/atelier
// Use the identical pattern grids as the game. Only the finished displacement
// is shipped. All colours, printed details and rig assignments stay independent.
import { execFileSync } from "node:child_process";
import { writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { drawTop } from "../src/game/avatar/collection-tops.ts";
import { drawBottom } from "../src/game/avatar/collection-bottoms.ts";
import { collections as designs, sleeveGuide } from "../src/game/avatar/collection-pattern.ts";
import { garmentVariant } from "../src/identity/garment-variants.ts";
const work = resolve(process.argv[2] || "/tmp/tcw-atelier");
mkdirSync(work, { recursive: true });
const cuts = [];
for (const model of ["aether", "oguri"])
  for (const style of designs) {
    const female = model === "oguri";
    for (const [slot, draw] of [
      ["top", drawTop],
      ["bottom", drawBottom],
    ]) {
      const variant = garmentVariant(style + "-" + slot, female ? "female" : "male");
      if (variant !== (female ? "FEMALE" : "MALE"))
        throw Error("Unexpected cut " + style + "-" + slot + " " + model);
      const panels = [];
      const builder = {
        grid(cols, rows, surface, paint, side, part, sleeve) {
          const points = [],
            uv = [];
          for (let y = 0; y <= rows; y++)
            for (let x = 0; x <= cols; x++) {
              const u = x / cols,
                v = y / rows;
              points.push(surface(u, v));
              if (typeof paint !== "string") {
                const [px, py] = paint(u, v);
                uv.push([(px - 96) / 928, 1 - (py - 200) / 1100]);
              }
            }
          panels.push({
            cols,
            rows,
            points,
            uv,
            side,
            sleeve,
            trim: typeof paint === "string" ? paint : null,
          });
        },
      };
      draw(builder, style, female, style);
      if (!panels.some((p) => p.uv.length)) throw new Error("Missing pattern for " + style);
      cuts.push({ model, style, slot, panels, guide: sleeveGuide(female) });
    }
  }
writeFileSync(join(work, "patterns.json"), JSON.stringify(cuts));
execFileSync(
  process.env.BLENDER || "blender",
  [
    "-b",
    "--factory-startup",
    "--disable-autoexec",
    "--python-exit-code",
    "1",
    "--python",
    resolve("scripts/tailor-collections.py"),
    "--",
    work,
    resolve("public/assets/wardrobe/fabric"),
  ],
  { stdio: "inherit" },
);

if (process.argv.includes("--install"))
  copyFileSync(join(work, "collection-drape.json"), "src/game/avatar/collection-drape.json");
