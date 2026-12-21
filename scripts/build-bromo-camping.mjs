// node --import tsx scripts/build-bromo-camping.mjs ../toko-cung
// One bit per metre. Laravel checks the same terrain as the client without fetching the 3D map.
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { join } from "node:path";
import { setHeightData } from "../src/game/bromo/model.ts";
import { campGroundError } from "../src/game/bromo/camping-ground.ts";
setHeightData(readFileSync("public/assets/bromo/height.bin").buffer);
const bits = Buffer.alloc((9000 * 9500) / 8);
for (let z = -9900; z < -400; z++) {
  for (let x = -9900; x < -900; x++) {
    if (campGroundError(x, z)) continue;
    const i = (z + 9900) * 9000 + x + 9900;
    bits[i >> 3] |= 1 << (i & 7);
  }
}
writeFileSync(
  join(process.argv[2], "resources/world/bromo-camping.bin.gz"),
  gzipSync(bits, { level: 9 }),
);
